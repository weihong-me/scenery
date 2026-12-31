// One source of truth for the built bridge, shadow receivers, and pedestrians.
// Geometry is authored before scale. All locomotion distances are in metres.
const {cos,sin,PI,hypot,atan2}=Math;
const angle=1.185,heading=angle-.18,scale=.78;
const U=cos(heading),W=sin(heading),X=-44*sin(angle),Z=-44*cos(angle);
export const bridgePlan={angle,heading,scale,X,Z,U,W,step:.46,half:18};
export const quayPlan={x:-7.44,z:3.51,height:.465};
export const crownAt=x=>3.93-.047*x*x;
export function setQuayTransform(mesh,dock=false){
  const {x,z}=dock?quayPlan:{x:0,z:0};
  mesh.position.set(X+x*U+z*W,0,Z-x*W+z*U);
  mesh.rotation.y=heading;
  mesh.scale.setScalar(dock?1:scale);
  return mesh;
}
const pitch=bridgePlan.step*scale,edge=pitch*bridgePlan.half;
const end=7.398,lane=.468;
const heights=Array.from({length:19},(_,i)=>scale*crownAt(i*bridgePlan.step));
const stations=[0];
for(let i=1;i<heights.length;i++)
  stations.push(stations[i-1]+hypot(pitch,heights[i]-heights[i-1]));
const slopeEnd=stations[18],length=slopeEnd+end-edge;
const turn=PI*lane,halfPath=2*length+turn;
const mod=(a,n)=>a-n*Math.floor(a/n);
export function deckY(x){
  x=Math.abs(x);
  if(x>=edge)return (x>10.3*scale?.715:.72)*scale;
  const k=Math.min(17,Math.floor(x/pitch));
  const slab=heights[k]+(heights[k+1]-heights[k])*(x/pitch-k);
  // The end block slightly overlaps the final slab.
  return x>=8.2*scale?Math.max(.72*scale,slab):slab;
}
function deckX(distance){
  const d=Math.abs(distance);
  if(d>=slopeEnd)return Math.sign(distance)*(edge+d-slopeEnd);
  let i=Math.min(17,Math.floor(d/pitch));
  while(i>0&&stations[i]>d)i--;
  return Math.sign(distance)*pitch*(i+(d-stations[i])/(stations[i+1]-stations[i]));
}
// A rounded walking circuit on the stone approaches keeps direction
// continuous and the two paths on opposing sides of the narrow deck.
function path(dist,side,out){
  const p=mod(dist,2*halfPath),sign=p<halfPath?1:-1;
  const d=p<halfPath?p:p-halfPath;
  const a=Math.max(0,d-2*length)/lane;
  const radius=lane-side;
  out.x=sign*(a?end+radius*sin(a):deckX(d-length));
  out.z=-sign*radius*cos(a);
  out.yaw=(sign===1?0:PI)-a;
  return out;
}
const footprint=Array.from({length:8},(_,k)=>.044+.131*cos(k*PI/7));
// A one-way journey via the two long piers behind the bridge. Both end
// points are behind the waterfront buildings. Reuse the slab contact solver.
function through(s,side,out,trip){
  const q=s-trip.length*.5;
  const radius=8.15-end;
  const f=Math.abs(q)-length;
  const dir=trip.reverse?-1:1;
  if(f<=0){out.x=dir*deckX(q);out.z=-side;out.yaw=dir>0?0:PI;return}
  const a=Math.min(PI*.5,f/radius),d=Math.sign(q);
  out.x=dir*d*(end+(radius-side)*sin(a));
  out.z=(radius-side)*cos(a)-radius-Math.max(0,f-radius*PI*.5);
  out.yaw=(dir===1?0:PI)+d*dir*a;
}
export function passagePose(o,trip){
  const s=trip.s,stride=.949+.014*(trip.id%5);
  through(s,0,o,trip);
  stepPoint(o.left,s,-1,stride,trip);
  stepPoint(o.right,s,1,stride,trip);
  o.y=deckY(o.x);
  o.phase=s*PI*2/stride;
  o.slope=(deckY(o.x+.14*cos(o.yaw))-deckY(o.x-.14*cos(o.yaw)))/.28;
  return o;
}
export function stepPoint(out,s,side,stride,trip=null){
  const cycle=mod(s/stride+(side>0?.5:0),1),ground=.593;
  const start=s+(ground*.5-cycle)*stride;
  const f=Math.max(0,(cycle-ground)/(1-ground)),blend=f*f*(3-2*f);
  if(trip)through(start+blend*stride,side*.098,out,trip);
  else path(start+blend*stride,side*.098,out);
  const x=out.x,t=cos(out.yaw);
  // Rotate the flat sole to the local grade. Sample both ends to straddle
  // the joins between the 36 physical slabs without toe penetration.
  let angle=0;
  for(let i=0;i<3;i++){
    const projection=cos(angle);
    const rise=deckY(x+.175*t*projection)-deckY(x-.087*t*projection);
    angle=atan2(rise,.262*projection);
  }
  out.pitch=angle;
  const run=t*cos(angle),rise=sin(angle);
  let sole=-Infinity;
  for(const d of footprint)sole=Math.max(sole,deckY(x+d*run)-d*rise);
  out.lift=.089*16*f*f*(1-f)*(1-f);
  out.y=sole+out.lift+.001;
  out.down=cycle<=ground;
  return out;
}
export function crossingPose(o,i,travel,route){
  const s=travel+route*halfPath*2+i*(halfPath+.132);
  const stride=i?.906:.843;
  path(s,0,o);
  stepPoint(o.left,s,-1,stride);
  stepPoint(o.right,s,1,stride);
  o.y=deckY(o.x);
  o.phase=s*PI*2/stride;
  o.slope=(deckY(o.x+.14*cos(o.yaw))-deckY(o.x-.14*cos(o.yaw)))/.28;
  return o;
}

