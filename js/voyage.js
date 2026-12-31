// Distances in metres. The clock integrates current and visibility once per
// simulation step. Camera swaps and reflection passes only read the result.
const {sin,cos,PI}=Math,TAU=PI*2;
const mod=(x,n)=>x-Math.floor(x/n)*n;
export const berth=1.292;
export function bladePose(beat){
  const p=mod(beat,1),swing=cos(TAU*p);
  // Catch at the first beat, drive underwater, lift towards the recovery.
  const h=sin(TAU*p);
  return {swing,y:h>0?-.213*h:.344*-h,lift:Math.max(0,-h),
    spray:p<.183?p/.183:p>.5&&p<.666?(p-.5)/.166:0};
}

export function voyage(clock,rate,variant,dragon){
  let theta,r,beat,power=1,turn,lean=0,tied=false;
  if(dragon){
    // Stride follows the stroke, without ever reversing through the boat.
    beat=.905*clock+.124*sin(.39*clock);
    const phase=beat*TAU;
    theta=2.136+.146*variant-(2.29*beat-.043*cos(phase))/28;
    turn=(2.29+.043*TAU*sin(phase))*(.905+.04836*cos(.39*clock))/28;
    r=28+1.138*sin(theta*3+.19);
    lean=Math.atan2(3.414*cos(theta*3+.19),r);
  }else{
    // Spend 11 s alongside the mooring, then accelerate gently. Analytical
    // integration of the speed ramp keeps position and tangent continuous.
    const transit=174,ramp=8,wait=11,cycle=transit+wait;
    const clockAtBuoy=clock-31-variant*6;
    const p=mod(clockAtBuoy,cycle);
    const edge=Math.min(p,transit-p),t=Math.max(0,Math.min(1,edge/ramp));
    const near=.5*ramp*(t-sin(PI*t)/PI);
    const path=p<ramp?near:p>transit-ramp?transit-ramp-near:p-.5*ramp;
    const laps=Math.floor(clockAtBuoy/cycle)+path/(transit-ramp);
    power=.5-.5*cos(PI*t);
    tied=p>=transit+1&&p<cycle-.85;
    turn=power*TAU/(transit-ramp);
    theta=berth-TAU*laps;
    beat=104*laps;
    const a=theta-berth;
    r=23.3+1.72*(1-cos(2*a));
    lean=Math.atan2(3.44*sin(2*a),r);
  }
  const yaw=theta-lean;
  return {dragon,beat,theta,yaw,power,tied,x:-r*sin(theta),z:-r*cos(theta),
    speed:turn*rate*r/cos(lean),curvature:1/r};
}

export function crossings(previous,current){
  if(previous==null||current<=previous||current-previous>.19)return 0;
  return (Math.floor(current)>Math.floor(previous)?1:0)|
    (Math.floor(current+.083)>Math.floor(previous+.083)?2:0);
}

