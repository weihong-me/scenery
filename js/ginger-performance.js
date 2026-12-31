// Additive tracks in rig rest axes, 33 samples × 14 joints × XYZ.
// Contact and terrain are resolved afterwards. Keep one buffer per animal.
const {abs,exp,max,min,sin,cos,PI}=Math;
const sat=x=>min(1,max(0,x));
const ease=x=>(x=sat(x),x*x*(3-2*x));
function layer(out,clip,t,w,mirror=1){
  if(abs(w)<.0001)return;
  const pos=sat(t)*32,lo=min(31,Math.floor(pos)),f=pos-lo;
  for(let i=0;i<42;i++){
    const j=lo*42+i;
    out[i]+=(clip[j]+(clip[j+42]-clip[j])*f)*w*(i%3===2?1:mirror);
  }
}
export function perform(v,tracks,dt){
  const out=v.performance??new Float32Array(42);
  v.performance=out;out.fill(0);
  const walking=ease(v.speed*2.95);
  const spin=abs(v.turnRate||0),time=v.time;
  const beat=(v.phaseTravel||0)%1;
  const turn=(v.phaseTurn||0)%1;
  const nearby=v.cushion||0;
  v.pivotLoad=(v.pivotLoad||0)+(ease(spin/1.43)-(v.pivotLoad||0))*(1-exp(-dt*12));
  const side=Math.sign(v.turnRate||0)||v.turnSide||1;
  if(spin>.02)v.turnSide=side;
  layer(out,tracks.Walk,beat,.87*walking);
  layer(out,tracks.Wheel,turn,.67*v.pivotLoad,side);
  layer(out,tracks.Threshold,beat,walking*nearby*.81);
  if(v.seatedAt!=null)layer(out,tracks.Gather,(time-v.seatedAt)/1.44,
    ease(2.2*(1.44+v.seatedAt-time)),v.turnSide||1);
  const hand=v.company;
  if(hand)layer(out,tracks.Bunt,(time-(hand.hitAt??hand.downAt))/1.38,
    hand.show*(hand.nuzzle+.51*hand.pressFace),hand.focusSide||1);
  const micro=v.micro;
  if(micro){
    if(micro.missAt!=null&&time-micro.missAt<1.49)layer(out,tracks.Check,(time-micro.missAt)/1.49,micro.accents,micro.missSide);
    if(micro.flickAt!=null&&time-micro.flickAt<1.11)layer(out,tracks.Flick,(time-micro.flickAt)/1.11,micro.accents,micro.pinSide||1);
    if(micro.shiverAt!=null&&time>=micro.shiverAt&&time-micro.shiverAt<1.04)layer(out,tracks.Shiver,(time-micro.shiverAt)/1.04,micro.accents);
    if(micro.bounceAt!=null)layer(out,tracks.Fringe,(time-micro.bounceAt)/1.19,micro.accents);
    if(micro.pinAt!=null)layer(out,tracks.Pin,(time-micro.pinAt)/.83,micro.accents,micro.pinSide);
    if(hand?.noticedAt!=null&&hand.touch)layer(out,tracks.Recognise,(time-hand.noticedAt)/1.26,
      hand.show*hand.drive,hand.focusSide||1);
  }
  if(v.hop)layer(out,tracks.Spring,v.hop.clip,1);
  if(v.rollAmount)layer(out,tracks.Roll,v.rollProgress,v.rollAmount,v.rollSide);
  return out;
}

// A doorway turn is planned on the bed, with the head leading the rear
// by two short arcs. Anchor the endpoint in site space, never camera space.
export function chooseSide(v,e){
  const r=e.shelter,home=v.intent==='nest'||v.intent==='shelter';
  if(!home||!r||Math.hypot(v.x-r.x,v.z-r.z)>.08)return;
  const memory=v.life?.bedSide;
  let side=memory||((v.trips+(e.city?1:0))%2?1:-1);
  if(abs(v.z-r.z)>.018)side=Math.sign(v.z-r.z);
  // Prefer the side with more room. Reverse if the flank would hit a post.
  const span=s=>{
    let gap=Infinity;
    for(let j=0;j<=10;j++){
      const f=j/10,angle=v.yaw+s*2.99*f;
      for(const distance of [-.23,.12,.29]){
        const x=v.x-.039*sin(f*PI)+distance*cos(angle),z=v.z+.047*s*sin(f*PI)-distance*sin(angle);
        for(const p of r.posts)gap=min(gap,Math.hypot(x-p.x,z-p.z));
      }
    }
    return gap;
  };
  if(span(-side)>span(side)+.017)side*=-1;
  const final=.065*side+.131*sin(v.trips*2.41+v.tag);
  const angle=Math.atan2(sin(final-v.yaw),cos(final-v.yaw));
  const sweep=abs(angle)>2.6&&Math.sign(angle)!==side?angle+2*PI*side:angle;
  if(abs(sweep)<.36)return;
  v.wheel={age:0,from:v.yaw,sweep,side:Math.sign(sweep),x:v.x,z:v.z,duration:1.06+.43*abs(sweep)};
  v.earSide=side<0?1:0;v.flickStart=v.time;v.finalYaw=final;
  if(v.life)v.life.bedSide=side;
}
export function wheelStep(v,dt){
  const w=v.wheel;
  w.age+=dt;
  const u=sat(w.age/w.duration);
  // A brief look, paw reach, two weight changes, then settle.
  const f=ease((u-.045)/.955);
  const q=f-.015*sin(6*PI*f);
  v.x=w.x-.048*sin(q*PI)-.012*sin(q*2*PI);
  v.z=w.z+w.side*(.041*sin(q*PI)+.009*sin(4*PI*q));
  v.turnRate=dt?w.sweep*(q-(w.last||0))/dt:0;
  w.last=q;
  v.yaw=w.from+w.sweep*q;
  v.remainingTurn=w.sweep*(1-q);
  v.turn+=abs(v.turnRate)*dt*.34;
  v.pivoting=true;
  if(u>=1){
    v.yaw=v.finalYaw;v.x=w.x;v.z=w.z;v.seatedAt=v.time;v.wheel=null;
    v.pivoting=false;v.turnRate=0;
  }
}


// A short ballistic bound, measured in metres. Latch the landing point
// before takeoff. Midair changes of weather/target can only affect recovery.
export function startBound(e,v,to,clear,blocked){
  if(v.route.length!==1||v.intent!=='pursue'||v.company||e.wet||e.snow||
     e.rain||e.alarm>.04||v.time<(v.nextBound||0)||!v.discovery?.engaged||
     v.discovery.object?.kind==='Powder'||v.life?.energy<.22)return;
  const dx=to.x-v.x,dz=to.z-v.z,d=Math.hypot(dx,dz);
  if(d>.389||d<.23||abs(v.remainingTurn)>.19||v.speed<.26)return;
  if(!clear(e,to,.081)||!clear(e,v,.065)||blocked(e,v,to))return;
  const nx=dx/d,nz=dz/d;
  if(!clear(e,{x:to.x+.09*nx,z:to.z+.09*nz}))return;
  const h=.079+.042*(.5+.5*sin(v.discovery.seed+v.trips*1.8));
  const launch=Math.sqrt(19.62*h),duration=2*launch/9.81;
  v.hop={x:v.x,z:v.z,dx,dz,d,age:0,launch,duration,speed:v.speed,
    phase:'gather',clip:0,arc:0,load:0,front:0,back:0,land:0};
  v.nextBound=v.time+13;v.tailStart=v.time;
}
export function boundStep(v,dt){
  const h=v.hop;
  h.age+=dt;
  const t=h.age-.272,d=h.duration,u=sat(t/d);
  const brake=.119*h.speed/h.d;
  const f=t<0?brake*(1-(1-sat(h.age/.272))**2):brake+u*(1-brake);
  h.arc=max(0,t*(h.launch-4.905*t));
  h.front=ease((t+.074)/.098)*ease((d-t)/.085);
  h.back=ease(t/.119)*ease((d+.072-t)/.127);
  h.phase=t<0?'gather':t<d?'air':t<d+.085?'fore':'recover';
  h.load=ease(h.age/.156)*ease((.03-t)/.119);
  h.land=ease((t-d+.031)/.094)*ease((d+.336-t)/.257);
  h.clip=t<0?.35*sat(h.age/.272):t<d?.35+.36*u:.71+.29*sat((t-d)/.34);
  const moved=(f-(h.last||0))*h.d;
  h.last=f;v.x=h.x+h.dx*f;v.z=h.z+h.dz*f;v.path+=moved;
  v.speed=moved/max(.00001,dt);v.accel=0;v.turnRate=0;v.pivoting=false;
  if(t>=d+.34){
    v.lastJump={at:v.time,range:h.d,height:h.launch*h.launch/19.62};
    v.hop=null;v.speed=0;
  }
}

export const rests=['loaf','curl','side','pillow','belly','long'];
export function repose(v,e,c,a,draw,dt){
  const nap=v.act==='nap'&&v.mode==='rest'&&!v.pivoting;
  const open=v.rollSpace&&!e.rain&&!e.snow&&!e.wet&&!v.shelter;
  const room=open&&!v.discovery?.engaged&&!v.company?.touch&&!v.company?.palm;
  if(nap&&v.sleepAt!==v.eventAt){
    v.sleepAt=v.eventAt;
    const hot=a.temp>23||c.season==='summer',cold=a.temp<10||c.season==='winter';
    const choices=cold?[1,0,3,1,1]:hot?[5,2,3,5,4]:[0,1,2,3,4,5];
    let n=choices[Math.floor(draw(v.tag+Math.floor(v.time*31)+4)*choices.length)];
    if(v.life?.sleepStyle===n)n=(n+1)%6;
    if(!open&&[2,4,5].includes(n))n=cold?1:3;
    v.sleepStyle=n;
    if(v.life)v.life.sleepStyle=n;
    v.rollSide=v.life?.side||v.side;
  }
  const posture=nap?v.sleepStyle:0;
  const clock=v.time-v.eventAt;
  const duration=v.next-v.time;
  const stage=nap?ease(clock*.69)*ease(duration*.7):0;
  if(v.act==='roll'&&!room){
    v.act='notice';v.eventAt=v.time;v.next=v.time+2.25;
  }
  const roll=v.act==='roll'&&room;
  if(roll&&v.rollAt!==v.eventAt){
    v.rollAt=v.eventAt;v.rollSide=draw(v.tag+Math.floor(v.time*11))<.5?-1:1;
    v.lastRoll=v.time;
  }
  const t=roll?sat(clock/(v.next-v.eventAt)):0;
  const rock=roll?ease(t/.32)*ease((1-t)/.31):0;
  const target=rock*(.87-.12*sin(15*t))+(room?stage*(posture===2?.525:posture===4?.85:0):0);
  v.rollProgress=t;v.rollAmount=(v.rollAmount||0)+(target-(v.rollAmount||0))*(1-exp(-dt*8));
  if(v.rollAmount<.0005)v.rollAmount=0;
  if(v.rollAmount>.42&&!v.rollSound){
    v.rollSound=true;e.emit('rustle',v.x,.063,v.z,roll?.38:.23,.78);
  }else if(v.rollAmount<.12)v.rollSound=false;
  const blends=v.restPose??=new Float32Array(6);
  for(let i=0;i<6;i++)blends[i]+=((i===posture?stage:0)-blends[i])*(1-exp(-dt*5.5));
  v.sleepPose=nap?rests[posture]:null;
  v.dream=stage*ease((sin(.46*clock+v.tag)-.85)*7);
}

