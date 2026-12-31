// Relative displacements, solved in the body frame. Contact impulses are
// delivered once by the foot solver, never once per shading / mirror pass.
const {min,max,sin,cos,abs}=Math;
const bound=x=>min(1,max(-1,x));
function spring(p,i,target,rate,damping,dt){
  const v=i+8;
  p[v]+=(rate*rate*(target-p[i])-2*rate*damping*p[v])*dt;
  p[i]=bound(p[i]+p[v]*dt);
}
export function weight(v,air,dt){
  const s=v.mass??={p:new Float32Array(16),pose:v.pose,roll:0,fore:0,rear:0,side:0};
  const p=s.p,pet=v.company,show=pet?.show||0;
  const roll=(pet?.recline||0)*show,press=(pet?.bellyPress||0)*show;
  const land=dt>0?bound((v.pose-s.pose)/dt):0;
  const twist=dt>0?bound((roll-s.roll)/dt):0;
  const turn=bound((v.turnRate||0)*(.25+.39*v.speed));
  const brake=bound(-.49*(v.accel||0)),support=show*(pet?.support||0);
  const wind=(v.shelter?.1:1)*min(1,air.wind||0);
  const flutter=wind*(.56*sin(v.time*4.12+.31*v.x)+.28*sin(v.time*8.75+v.z));
  const sway=sin(v.beat||0)*min(1,v.speed*2);
  const n=Math.ceil(dt*100);
  for(let i=0;i<n;i++){
    const h=dt/n;
    // Scapular sling, haunch, abdomen, lateral fat pad.
    spring(p,0,.67*s.fore+.42*brake+.31*abs(support)+.2*land,26,.72,h);
    spring(p,1,.56*s.rear-.27*brake+.61*land+.28*roll,20,.7,h);
    spring(p,2,.76*brake+.38*land-.32*press+.25*p[0],13,.52,h);
    spring(p,3,.44*turn+.64*twist*v.side+.28*sway+.24*s.side-.38*support,11,.57,h);
    // Tail root and three independent tangential guide fields.
    spring(p,4,.67*turn+.3*sway+.29*p[3],9,.61,h);
    spring(p,5,.76*brake-.46*p[2]+.28*s.fore+.32*flutter,23,.56,h);
    spring(p,6,.48*turn+.33*flutter-.46*p[3]+.28*twist,16,.61,h);
    spring(p,7,.45*twist+.41*s.rear-.24*p[1]+.51*flutter,18,.52,h);
    s.fore*=1-15*h;s.rear*=1-14*h;s.side*=1-18*h;
  }
  s.pose=v.pose;s.roll=roll;
  return p;
}
export function landing(v,front,side){
  const s=v.mass;
  if(!s)return;
  const force=min(1,.16+.72*v.speed+.11*abs(v.turnRate||0));
  s[front?'fore':'rear']=force;s.side=side*force;
}
