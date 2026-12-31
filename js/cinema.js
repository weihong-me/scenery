import {atShot,pose} from './director.js';
export const filmShots=['hero','side','rear'];
const radians=Math.PI/180;
export function cinemaPose(world,key){
  const s=atShot(world,key);
  return s?pose(s):null;
}
export function frameLimits(controls,world,key,travel=false){
  const pose=cinemaPose(world,key);
  const fixed=pose&&!travel;
  const first=cinemaPose(world,'hero')?.angle,last=cinemaPose(world,'rear')?.angle;
  controls.enableRotate=!pose;
  controls.enableZoom=!travel||!pose;
  controls.minAzimuthAngle=pose?(fixed?pose.angle-3*radians:first-7*radians):-Infinity;
  controls.maxAzimuthAngle=pose?(fixed?pose.angle:last)+3*radians:Infinity;
  controls.minPolarAngle=fixed?pose.polar:pose?1.34:.25;
  controls.maxPolarAngle=fixed?pose.polar:pose?1.68:Math.PI*.485;
  controls.minDistance=pose?(fixed?pose.distance*.82:5.25):key==='wheel'?.8:4.4;
  controls.maxDistance=pose?(fixed?pose.distance*1.15:26):18.5;
}

// Small single-finger movements trim the current composition. Long swipes
// advance one shot, even when the finger travels the full screen width.
export function cinemaGesture(app){
  const canvas=app.canvas,pointers=new Set();
  let swipe=null;
  const eligible=()=>!app.still&&app.currentSceneId!=='orrery'&&(!app.camTransition||app.camTransition.travel)&&
    !app.wishes?.active&&app.controls.enabled;
  const cancel=()=>{pointers.clear();swipe=null};
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||!eligible())return;
    pointers.add(e.pointerId);
    if(pointers.size!==1||!e.isPrimary){swipe=null;return}
    const p=app.camera.position,t=app.controls.target;
    swipe={id:e.pointerId,x:e.clientX,y:e.clientY,start:Math.atan2(p.x-t.x,p.z-t.z),
      key:app.activeCamKey,limit:Math.max(48,Math.min(112,canvas.clientWidth*.095))};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!swipe||!eligible()||e.pointerId!==swipe.id)return;
    const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
    if(Math.abs(dx)<Math.max(8,Math.abs(dy)*1.2))return;
    if(app.camTransition)return;
    const c=app.controls,p=app.camera.position,t=c.target;
    const theta=Math.min(c.maxAzimuthAngle,Math.max(c.minAzimuthAngle,swipe.start-dx*3*radians/swipe.limit));
    const radius=Math.hypot(p.x-t.x,p.z-t.z);
    p.x=t.x+radius*Math.sin(theta);
    p.z=t.z+radius*Math.cos(theta);
    c.update();
  });
  function release(e){
    pointers.delete(e.pointerId);
    if(swipe?.id!==e.pointerId)return;
    const first=swipe;swipe=null;
    if(e.type!=='pointerup'||!eligible()||first.key!==app.activeCamKey)return;
    const dx=e.clientX-first.x;
    if(Math.abs(dx)<Math.max(first.limit,Math.abs(e.clientY-first.y)*1.3))return;
    const next=filmShots[filmShots.indexOf(first.key)-Math.sign(dx)];
    if(next)app.animateCameraTo(next);
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release);
  window.addEventListener('blur',cancel);
  document.addEventListener('visibilitychange',cancel);
  return {cancel,get moving(){return !!swipe}};
}
