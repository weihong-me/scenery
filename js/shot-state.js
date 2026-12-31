import {shotList} from './director.js';

const climates=['season','time','weather','fire','cover'];
export function commissioned(app,index){
  const s=shotList[index];
  if(!s||app.currentSceneId!==s.id||app.activeCamKey!==s.key||
    app.wishes?.active||app.currentMode!=='showcase')return false;
  const c=app.previewClimate||app.climate;
  return !!c&&(c.festival??c.event)===s.params.festival&&climates.every(k=>c[k]===s.params[k]);
}

// Whitelist only resolved properties, never storage, raw user input or a URL.
// The same seed and camera matrices accompany each still or stream request.
export function snapshot(app,cam){
  const c=app.climate;
  if(!c||app.wishes.active||app.currentMode!=='showcase'||
    !['xianxia','cyberpunk'].includes(app.currentSceneId)||app.still)return null;
  const subject=app.yu7;
  const value={revision:112,scene:app.currentSceneId,key:app.activeCamKey,
    paint:subject.currentPaint,wheel:subject.wheelId,trim:subject.trimId,
    season:c.season,time:c.time,weather:c.weather,fire:c.fire,cover:!!c.cover,festival:c.event,
    seed:237421,world:cam.matrixWorld.toArray(),projection:cam.projectionMatrix.toArray()};
  return {value,signature:JSON.stringify(value),clock:app.elapsed};
}
export function validState(s){
  const matrix=m=>Array.isArray(m)&&m.length===16&&m.every(v=>Number.isFinite(v)&&Math.abs(v)<512);
  if(!s||s.revision!==112||s.seed!==237421||!matrix(s.world)||!matrix(s.projection))return false;
  if(!shotList.some(p=>s.scene===p.id&&s.key===p.key))return false;
  for(const k of ['paint','wheel','trim','season','time','weather','fire','festival']){
    if(typeof s[k]!=='string'||!/^\w{1,28}$/.test(s[k]))return false;
  }
  return typeof s.cover==='boolean'&&s.projection[0]>0&&s.projection[5]>0&&s.world[15]===1;
}
