// Paw, toy and muzzle targets are in the same right-handed metre frame as
// the bind pose. The projected wrist can move during contact without
// reclassifying a held finger as a stroke on the chest.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const {sin,cos,hypot,exp}=Math;
export const ease=(x,y,k,dt)=>x+(y-x)*-Math.expm1(-dt*k);
// Offer every response once per shuffled pass. Keep this small history
// between camera visits, and keep the most recent familiar variations across visits.
const repertoire=new WeakMap();
export function choose(p,key,n=3){
  let table=repertoire.get(p.m);
  if(!table){table=new Map();repertoire.set(p.m,table)}
  let bag=table.get(key);
  if(!bag){bag={left:[],last:p.voices?.[key]??-1};table.set(key,bag)}
  if(!bag.left.length){
    for(let i=0;i<n;i++)if(i!==bag.last)bag.left.push(i);
    if(bag.last!==-1)bag.left.push(bag.last);
  }
  const eligible=bag.left.length-(bag.left.at(-1)===bag.last?1:0);
  const index=Math.floor(Math.random()*eligible);
  bag.last=bag.left.splice(index,1)[0];
  if(p.voices&&Object.keys(p.voices).length<32)p.voices[key]=bag.last;
  return bag.last;
}
export function cue(v,e,kind,x,y,z,level,tone=1,variant=-1){
  const a=cos(v.yaw),b=sin(v.yaw);
  e.emit(kind,v.x+a*x+b*z,y+(v.y||0),v.z-b*x+a*z,level,tone,variant);
}
export function touchPad(v,hit,x,y){
  const p=v.company,t=v.time;
  const side=Math.sign(hit.point[2])||v.side;
  const again=p.palm&&p.handSide===side&&p.wave>.58&&t-p.downAt>.19;
  if(!again){
    p.wantedSide=side;p.downAt=t;p.padCount=0;
    p.salute=choose(p,'salute');
    p.reach=.122+.031*Math.random()+.014*p.m.trust;
    p.liftTime=.27+.125*Math.random();
    p.clasped=p.reply=false;
  }else{
    p.clasped=true;p.claspAt=t;p.reply=true;
  }
  p.palm=true;p.firstX=x;p.firstY=y;p.padX=p.padY=0;
  p.touchUntil=t+(again?.64:p.salute===2?1.15:.91);
}
export function invite(v,x,y,land,held=false){
  const p=v.company,t=v.time;
  if(!p||p.leaving||p.annoy>0)return;
  const old=p.toy;
  const side=held?Math.sign(land.z)||v.side:x>0?-1:1;
  if(old&&t-p.playAt<Math.max(1.58,old.attack+.31)){
    // A curved swipe can steer the approach up to the point of commitment.
    if(t-p.playAt<.28){
      old.side=side;
      old.slide=clamp(old.slide+.65*(x-old.last),-.66,.66);old.last=x;
      old.goal=clamp(.104+.069*Math.abs(x),.101,.161);
    }
    return;
  }
  const butterfly=p.prop==='Butterfly';
  const kind=choose(p,'pursuit');
  const s=held?Math.abs(land.z):land?clamp(Math.abs(land.z),.28,.41):.34;
  const z=side*s;
  const u=held?land.x:land?clamp(land.x,.193,.308):.273;
  const speed=.74+.32*Math.random();
  p.toy={side,x:u,z,goal:.105+.055*Math.abs(x),y:held?land.y:butterfly?.152:.065+.12*Math.abs(y),
    vx:(.246-u)*1.86,vz:-side*(s-.124)*2.51*speed,vy:held&&!butterfly?.94:.1,flutter:butterfly,held,
    spin:side*(1+1.6*Math.random()),angle:held?old?.angle??.12*side:0,last:x,slide:0,
    attack:.635+.183*Math.random()+.053*kind,kind,count:0,hit:false,age:0,weight:0};
  p.playAt=t;p.x=x;p.y=y;p.last=t;p.next=t+4;
  p.part='';p.touch=false;p.respondTo=-1;p.palm=false;
  p.falling=null;p.wantedSide=side;p.toySide=side;
  p.clasped=p.reply=false;
  v.tailStart=t;
}
function advance(v,e,o,t,dt){
  // One of the three chase patterns is a second bat after the first
  // rebound. Re-acquire the moving target, keeping its momentum.
  if(o.hit&&o.kind===2&&o.count===1&&t>o.attack+.55){
    o.hit=false;o.attack+=1.02;o.goal=.127;
    o.vz=-o.side*.26;o.vx=-.103;o.spin=-o.side*1.62;
  }
  const pre=t<o.attack&&!o.hit;
  const damping=o.hit?(o.flutter?2.6:e.wet?1.94:3.65):3.1;
  if(!o.hit){
    const target=o.goal*o.side;
    const sway=o.kind===1?.013*sin(t*11):0;
    o.vx+=((.252+sway-o.x)*29-o.vx*5.5)*dt;
    o.vz+=((target-o.z)*30-o.vz*4.7)*dt;
  }
  const drag=exp(-damping*dt);
  o.vx*=drag;o.vz*=drag;
  if(o.flutter){
    const y=o.hit?.158+.058*sin(6*t):.1+.021*sin(15*t);
    o.vy+=((y-o.y)*94-9*o.vy)*dt;
  }else o.vy-=9.81*dt;
  o.x+=o.vx*dt;o.z+=o.vz*dt;o.y+=o.vy*dt;
  if(o.y<.007){
    o.y=.007;
    if(o.vy<-.51){
      if(!o.landed)cue(v,e,'rustle',o.x,.009,o.z,.39);
      o.landed=true;
    }
    o.vy=o.vy<-.27?-.16*o.vy:0;
  }
  o.angle+=o.spin*dt;o.spin*=exp(-(o.flutter?.82:2.31)*dt);
  o.x=clamp(o.x,.208,.399);o.z=clamp(o.z,-.372,.372);
  // A withdrawing paw cannot draw a toy back through the contact surface.
  if(pre||!o.hit&&t-o.attack<.22){o.aimX=o.x;o.aimZ=o.z;o.aimY=o.y}
}
export function paws(v,e,dt){
  const p=v.company,t=v.time,o=p.toy;
  const tick=t-p.playAt;
  if(p.falling){
    const item=p.falling;
    item.hit=true;item.kind=-1;
    const steps=Math.max(1,Math.ceil(dt*100));
    for(let i=1;i<=steps;i++)advance(v,e,item,tick-dt+i*dt/steps,dt/steps);
    item.weight=item.size*smooth(1-(t-item.release)/.63);
    if(item.weight<.001)p.falling=null;
  }
  let up=0,curl=0;
  p.toyReach=0;
  if(o){
    const steps=Math.max(1,Math.ceil(dt*100));
    for(let i=1;i<=steps;i++)advance(v,e,o,tick-dt+i*dt/steps,dt/steps);
    o.age=tick;o.weight=(o.held?1:smooth(tick/.149))*smooth((4.03-tick)/.775);
    p.wantedSide=p.toySide=o.side;
    const a=tick-o.attack;
    const press=smooth((a+.201)/.205)*smooth((.294-a)/.154);
    p.toyReach=press;
    const lead=(o.count===1&&!o.hit)||o.count===2?o.attack-.646:.097;
    up=smooth((tick-lead)/.313)*smooth((.531-a)/.389);
    // Wait a fraction longer on a feint before striking.
    if(o.kind===1)up*=1-.184*smooth((tick-.42)*11)*smooth((.62-tick)*9);
    curl=(.25+.54*press)*up;
    if(tick>=4.03)p.toy=null;
  }else if(p.palm){
    const delay=t-p.downAt;
    const active=p.touch&&p.part==='paw'&&delay<2.9;
    const beat=!p.clasped&&p.salute===2?.26*smooth((delay-.44)/.099)*smooth((.708-delay)/.136):0;
    const phase=clamp((delay-.028)/p.liftTime,0,1)*32,j=Math.min(31,phase|0);
    const curve=v.tracks?.reach;
    const approach=curve?curve[j]+(curve[j+1]-curve[j])*(phase-j):smooth(phase/32);
    up=approach*(active?1:smooth((p.touchUntil+.24-t)/.29))*(1-beat);
    const hold=active?smooth((delay-.38)/.53):0;
    curl=up*(.81+.18*hold);
    if(p.reply&&p.wave>.4){
      p.reply=false;v.tailStart=t;
      cue(v,e,'pat',.25,p.reach,p.handSide*.123,.94);
    }
    if(!active&&up<.001&&delay>.48)p.palm=false;
  }
  if(p.leaving||p.annoy>0){up=curl=p.toyReach=0;p.palm=p.reply=false}
  // On damp ground the cat leans into the hand instead of rolling.
  // Tuck the toes briefly, keeping the wrist below the ruff at low angles.
  if(!o&&!p.palm&&!p.dry&&!p.leaving&&p.recline<.08&&p.part==='belly'&&p.annoy<=0&&p.touch){
    const age=t-p.bellyAt;
    const tuck=smooth((age-.27)/.41)*smooth((1.82-age)/.57);
    up=.245*tuck;curl=.65*tuck;
  }
  // Transfer weight through both feet before lifting the other one.
  if(p.wantedSide!==p.handSide&&p.wave<.04)p.handSide=p.wantedSide;
  const landing=p.wantedSide!==p.handSide;
  if(landing){up=curl=p.toyReach=0}
  p.wave=ease(p.wave,up,landing?22:up>p.wave?20:13,dt);
  p.grab=ease(p.grab,curl,14,dt);
  const weight=smooth(p.wave*1.36);
  p.support=ease(p.support,weight*p.handSide,10,dt);
  const squeeze=p.clasped?exp(-Math.max(0,t-p.claspAt-.064)*4.7):0;
  p.squeeze=ease(p.squeeze,squeeze,25,dt);
  p.curl=ease(p.curl,clamp(.36*p.grab+.69*p.squeeze+.26*(p.palm&&p.salute===1?1:0)*p.wave,0,1),14,dt);
  if(p.wave>.57)p.airborne=true;
  if(p.airborne&&p.wave<.041){
    p.airborne=false;cue(v,e,'pad',.18,.005,p.handSide*.079,.62);
  }
  return o?smooth(tick/.34)*smooth((o.attack+.66-tick)/.58):0;
}
// Resolve the distal pad against the moving object using the actual skinned
// pad centre. Rendering a reflection or a second view cannot replay a hit.
export function contact(v,e,side,at){
  const p=v.company,o=p?.toy;
  if(!o||o.hit||p.annoy>0||o.side!==side||o.age<o.attack-.16||o.age>o.attack+.224||p.leaving)return;
  const gap=hypot(at.x-o.x,at.y-o.y,at.z-o.z);
  o.closest=Math.min(o.closest??1,gap);
  if(gap>(o.flutter?.036:.034))return;
  o.hit=true;o.count++;o.gap=gap;o.hitAt=v.time;
  o.vx=.154+.045*o.kind;
  o.vz=o.side*(.287+.074*o.kind)-o.slide*.096;
  o.vy=o.flutter?.72:.41+.074*o.kind;o.spin=o.side*(4.1+3*o.kind);
  o.aimX=o.x;o.aimZ=o.z;o.aimY=o.y;
  v.tailStart=v.time;
  cue(v,e,o.flutter?'flutter':'rustle',o.x,o.y,o.z,.82+.07*o.kind);
}
export function reach(p,weight,pad){
  const lift=weight*p.wave,o=p.toy,side=p.handSide;
  const t=p.lastPose-p.downAt;
  const wave=!o&&p.salute===1?sin(t*7.31)*.017:0;
  const high=!o&&p.salute===0?.015:0;
  const h=o?[.118,.145,.114][o.kind]:p.reach;
  pad.x+=lift*(.068+high-.023*p.squeeze);
  pad.y+=lift*(h+.021*p.padY-.013*p.squeeze+.004*sin(t*5));
  pad.z+=lift*(side*(.044+wave)-p.padX*.039);
  const f=o?p.toyReach*weight:0;
  if(f>0){
    pad.x+=(o.aimX-.018-pad.x)*f;
    pad.z+=(o.aimZ-pad.z)*f;
    pad.y+=(o.aimY+.034-pad.y)*f;
  }
  return lift*(1.03+.458*p.grab-.19*p.squeeze)*(1-f);
}

