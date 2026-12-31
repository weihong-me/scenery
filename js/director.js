// Authored centreline in metres. Film gate is 36 mm wide at 16:9.
export const shotList = [
  //               azimuth, radius, eye, mm, principal point offsets, seconds
  ['xianxia','hero', 46, 8.51, 1.13, 39, .112,.095,8,'柳岸初见'],
  ['xianxia','side', 90,21.45,2.24, 65,-.095,.126,10,'山水归舟'],
  ['xianxia','rear',128,11.25,1.14, 54, .039,.1,8,'回望古镇'],
  ['cyberpunk','hero',51, 7.53,.88,32, .029,.102,6,'天际初见'],
  ['cyberpunk','side',90,10.8,1.19,48,.084,.077,8,'流光掠影'],
  ['cyberpunk','rear',136,15.95,1.16,75,.043,.098,8,'回望云轨']
].map(([id,key,yaw,radius,eye,mm,x,y,seconds,label],i)=>({
  id,key,yaw,radius,eye,mm,x,y,seconds,label,index:i,
  start:[0,8,18,26,32,40][i],params:id==='xianxia'?
    {season:'spring',time:'dusk',weather:'clear',festival:'none',fire:'off',cover:false}:
    {season:'summer',time:'night',weather:'rain',festival:'none',fire:'off',cover:false}
}));
export const atShot=(id,key)=>shotList.find(p=>p.id===id&&p.key===key);
export function smooth(t){
  t=Math.min(1,Math.max(0,t));
  return t*t*t*(10+t*(6*t-15));
}
export function pose(s){
  const angle=s.yaw*Math.PI/180,lift=s.eye-.85;
  return {...s,angle,polar:Math.atan2(s.radius,lift),distance:Math.hypot(s.radius,lift)};
}
export function cameraGate(shot,aspect){
  // Preserve horizontal clearance on wide consoles and keep the tyres in frame on portrait tablets.
  const wide=Math.min(1.98,Math.max(1.52,aspect));
  const scale=Math.min(1,aspect/1.52);
  const angle=Math.min(96,Math.max(14,Math.atan(18/(shot.mm*Math.min(aspect,wide)))*360/Math.PI));
  return {fov:angle,x:shot.x*scale,y:shot.y*scale};
}
export function mixGate(a,b,p){
  return {mm:a.mm+(b.mm-a.mm)*p,x:a.x+(b.x-a.x)*p,y:a.y+(b.y-a.y)*p};
}
export function dolly(i,time){
  const s=shotList[i],t=Math.max(0,Math.min(time,s.seconds));
  const u=smooth(t/(s.seconds-[1.85,2.2,1.35,1.16,1.08,3][i]));
  const slide=[-.94,-.43,.49,.34,-.72,.36][i]*(1-u);
  const distance=s.radius+[.51,.45,.63,.34,.19,-.28][i]*(1-u);
  const rise=[.16,.18,.06,-.26,-.034,.077][i]*(1-u);
  const yaw=s.yaw+Math.atan2(slide,distance)*180/Math.PI;
  const lead=[.025,-.017,.026,.021,-.029,.023][i]*(1-u);
  return pose({...s,radius:Math.hypot(slide,distance),eye:s.eye+rise,yaw,x:s.x+lead});
}
// Camera runs on presentation time, never physics dt. Freeze on hidden tabs.
export function transition(now,from,goal){
  const arc=Math.abs(goal.angle-from.theta);
  return {now,seconds:.79+.68*Math.min(1,arc/1.28)};
}
export function shootingTime(s,local){
  // Dusk on the lake and city rail have separate simulation clocks.
  // The express passes the broadside camera at film second 36.
  return s.start+local+(s.id==='xianxia'?4:13);
}
