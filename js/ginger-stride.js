// Horizontal anchors are pad centres in world metres. A new swing must
// release an old contact vertically before travelling sideways.
const {min,max,abs,sin,cos,hypot,PI}=Math;
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
export function track(values,u){
  const k=min(32,max(0,u*32)),i=min(31,k|0);
  return values[i]+(values[i+1]-values[i])*(k-i);
}
export function mattress(e,x,z){
  const home=e.shelter;
  if(!home)return 0;
  return smooth((.359-abs(x-home.x+.099))/.048)*smooth((.318-abs(z-home.z))/.065);
}
export function compression(e,x,z){
  const seat=e.garden?.seat,r=e.shelter;
  if(!seat||!r)return 0;
  let press=0;
  const dx=x-r.x-.04,dz=z-r.z;
  for(let i=0;i<3;i++)press+=seat[i]*Math.exp(-42*(dx+.17*i)**2-33*dz*dz);
  return .0063*press;
}
export function advanceGait(v,dt){
  const bend=abs(v.turnRate),speed=v.speed;
  const rate=smooth((speed-.29)/.55);
  const span=(.303+.137*rate+.022*sin(2.71*v.path+v.tag))*(1-.21*smooth(bend/3));
  v.phaseTravel=(v.phaseTravel||0)+dt*speed/span;
  v.phaseTurn=(v.phaseTurn||0)+dt*bend*1.26;
  v.footSpan=span;
  v.beat=v.phaseTravel*2*PI;
}
export function padStep(e,v,o,i,dt,reset,ground,emit){
  const side=i%2?1:-1,front=i<2,t=v.time;
  const stride=v.footSpan||.348,turn=abs(v.turnRate),swift=smooth((v.speed-.31)/.62);
  const walking=v.speed>.032,twist=turn>.09&&!walking;
  const step=v.phaseTravel||0;
  const phase=step+(v.phaseTurn||0)+(front?(i?.5:0):(i===2?.76:.26)-.14*swift);
  const rx=.018*cos(v.yaw),rz=-.018*sin(v.yaw);
  const goal=o.goal;
  goal.x+=rx;goal.z+=rz;
  // Keep the load-bearing front toes off the piping at the doorstep.
  if(front&&v.cushion>.75&&!walking&&goal.x>e.shelter.x+.17)
    goal.x-=min(.036,(goal.x-e.shelter.x-.17)*.86);
  const depth=mattress(e,goal.x,goal.z);
  const h=ground+.034+.022*depth;
  goal.y=h;
  if(reset||!o.lock){
    o.lock=goal.clone();o.next=goal.clone();o.old.copy(goal);
    o.swing=false;o.cycle=phase-.5;o.ready=t;
  }
  const p=o.lock;
  const jump=v.hop;
  if(jump){
    const floating=jump.phase==='air'||front&&jump.front>0||!front&&jump.back>0;
    // Complete a swing already in progress at entry to the crouch.
    // A frozen midair toe is not a load-bearing contact.
    if(o.swing&&!floating){
      const w=smooth((jump.age-.019)/.108);
      p.lerp(o.next,w);
      if(w>=1)o.swing=false;
    }
    if(floating||o.flight){
      // Rejoin the world at a fixed contact point. The two pairs plant
      // separately. Preserve each contact for the entire recovery.
      o.swing=false;o.cycle=phase;
      const reach=front?jump.front:jump.back;
      p.copy(goal);
      const span=front?.067*reach:-.051*reach;
      p.x+=span*cos(v.yaw);p.z-=span*sin(v.yaw);
      p.y+=jump.arc+(front?.038:.062)*reach;
      if(!floating&&o.flight){
        o.ready=t+.12;
        if(!(i%2))emit(p,front,side,i);
      }
      o.flight=floating;
    }
    o.pin.copy(p);o.pin.x-=rx;o.pin.z-=rz;o.support=!floating&&!o.swing;
    return;
  }
  o.flight=false;
  if(dt>0&&!reset){
    const delta=hypot(goal.x-p.x,goal.z-p.z);
    const edge=Math.floor(phase)-Math.floor(o.cycle);
    o.cycle=phase;
    const direction=(front?1:-1)*side*v.turnRate;
    const lateral=((p.x-v.x)*sin(v.yaw)+(p.z-v.z)*cos(v.yaw))*side;
    const inside=lateral<.016||direction<-.12&&lateral<.059-.018*direction;
    // Only unload after the other diagonal has caught the mass. A tiny
    // inward correction at a tight turn can borrow a third foot briefly.
    const feet=v.paws;
    const airborne=feet?(+feet[0].swing + +feet[1].swing + +feet[2].swing + +feet[3].swing):0;
    const safe=airborne<2||airborne===2&&(inside||delta>.112);
    // In close contact an offered paw is lifted by the gesture solver.
    // Do not also reposition its supporting partner for an idle pose.
    const brace=front&&v.company&&v.mode==='rest'&&!v.pivoting&&
      (v.company.palm||v.company.touch||v.company.wave>.02||v.company.toy||v.company.offer);
    if(!o.swing&&!brace&&safe&&(t>o.ready||inside)){
      const lift=walking||twist;
      const gather=!lift&&delta>.012&&((i===0||i===3?0:1)===(Math.floor(t*5.7)&1));
      const drag=walking?.092+.028*swift:twist?.073:.042;
      if(inside||(lift&&edge>0&&delta>.007)||delta>drag||gather){
        o.swing=true;o.liftAt=t-min(dt*.53,.021);o.old.copy(p);
        const dur=inside||turn>1.47?.127:walking?min(.266,max(.128,(.354+.063*swift)*stride/max(.25,v.speed))):twist?.137:.18;
        o.seconds=dur*(1+.041*sin(phase*2.7+i));
        o.high=(walking?.039+.021*swift:twist?.033:.022)*(front?1.06:.92);
        const ahead=walking?min(v.runout??2,stride*(.58+.033*side*v.turnRate)*min(1,v.speed*2.38)):0;
        const angle=Math.sign(v.turnRate)*min(abs(v.remainingTurn),turn*(inside?.179:twist?.128:.09));
        const x=goal.x-v.x,z=goal.z-v.z;
        const push=direction<-.1?.019:0;
        o.next.set(v.x+x*cos(angle)+z*sin(angle)+ahead*cos(v.yaw+angle)+side*push*sin(v.yaw),h,
          v.z+z*cos(angle)-x*sin(angle)-ahead*sin(v.yaw+angle)+side*push*cos(v.yaw));
        // Reserve space for the other paw before either leg takes weight.
        const other=v.paws?.[i^1],peer=other?.swing?other.next:other?.lock;
        if(peer){
          const dx=o.next.x-peer.x,dz=o.next.z-peer.z;
          const separation=side*(dx*sin(v.yaw+angle)+dz*cos(v.yaw+angle));
          if(separation<.097&&hypot(dx,dz)<.132){
            const bias=side*(.097-separation);
            o.next.x+=bias*sin(v.yaw+angle);o.next.z+=bias*cos(v.yaw+angle);
          }
        }
        const mat=mattress(e,o.next.x,o.next.z);
        o.next.y=ground+.034+.022*mat;
        if(abs(mat-depth)>.14||mat>.1)o.high+=.014;
        o.hurry=swift>.65;
      }
    }
    if(o.swing){
      const f=min(1,(t-o.liftAt)/o.seconds);
      const lift=track(v.tracks.padArc,f),progress=track(o.hurry?v.tracks.rushStep:v.tracks.quietStep,(f-.123)/.754);
      p.lerpVectors(o.old,o.next,progress);
      p.y+=lift*o.high;
      const arc=(.012+.013*min(1,turn))*side*lift;
      p.x+=arc*sin(v.yaw);p.z+=arc*cos(v.yaw);
      // Arc around a planted partner when the path bends during flight.
      const other=feet?.[i^1];
      if(other?.support){
        const dx=p.x-other.lock.x,dz=p.z-other.lock.z;
        const room=smooth((.139-hypot(dx,dz))/.082)*lift;
        p.x+=.041*room*side*sin(v.yaw);p.z+=.041*room*side*cos(v.yaw);
        p.y+=.029*room;
      }
      if(f>=1){
        o.swing=false;o.ready=t+.045;p.copy(o.next);
        if(o.old.distanceTo(p)>.012)emit(p,front,side,i);
      }
    }
  }
  // A planted pad follows the indentation vertically without drifting along the bed.
  o.pin.copy(p);
  if(!o.swing&&v.cushion>.01)o.pin.y-=compression(e,p.x,p.z);
  o.pin.x-=rx;o.pin.z-=rz;
  o.support=!o.swing;
}
