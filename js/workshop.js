import * as T from 'three';

// Shared, immutable CPU data only. Mesh instances and materials are owned by
// the active car and can be disposed independently during a fast switch.
let library,inflight;
export async function loadWorkshop(){
  if(!inflight)inflight=(async()=>{
    const request=await fetch('./assets/fleet/workshop-124.dat');
    if(!request.ok)throw Error('workshop '+request.status);
    const data=await new Response(request.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const bytes=new DataView(data).getUint32(0,true);
    library={...JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,bytes))),data,base:4+bytes};
  })().catch(err=>{
    console.warn('保留原有车轮与车身',err);
    inflight=null;
  });
  return inflight;
}
function pieces(key,materials){
  const groups=library?.meshes[key];
  if(!groups)return;
  return Object.entries(groups).map(([finish,[offset,count,indices]])=>{
    const start=library.base+offset;
    const part=new T.BufferGeometry(),raw=new Int16Array(library.data,start,count*6);
    const p=new Float32Array(count*3),n=new Int16Array(count*3);
    for(let i=0;i<count;i++)for(let k=0;k<3;k++){
      p[i*3+k]=raw[i*6+k]*.0001;
      n[i*3+k]=raw[i*6+k+3];
    }
    part.setAttribute('position',new T.BufferAttribute(p,3));
    part.setAttribute('normal',new T.BufferAttribute(n,3,true));
    part.setIndex(new T.BufferAttribute(new Uint16Array(library.data,start+count*12,indices),1));
    part.computeBoundingBox();
    return [part,materials[finish],finish];
  });
}
function finish(name,color,metalness,roughness){
  return new T.MeshStandardMaterial({name,color,metalness,roughness,envMapIntensity:.84});
}
export function milledSpokes(id,alloy,aero,inlay){
  if(!library?.layout[id])return;
  const [count,phase]=library.layout[id];
  const spec={
    alloy,aero,inlay,forged:finish('Forged face',id==='alloy'?0xa18d70:0x44464b,.78,.263),black:finish('Wheel lacquer',0x16181d,.28,.33),
    ink:finish('Recess',0x080a0d,.18,.47),
    graphite:finish('Wheel graphite',0x27292d,.61,.29),
    satin:finish('Milled shoulder',0x63656a,.74,.3)
  };
  return {count,phase,layers:pieces(id,spec)};
}
function numberPlate(){
  const c=document.createElement('canvas');
  c.width=1024;c.height=320;
  const ctx=c.getContext('2d');
  const gradient=ctx.createLinearGradient(0,0,0,320);
  gradient.addColorStop(0,'#a7a8ac');gradient.addColorStop(.56,'#d2d2d4');gradient.addColorStop(1,'#bfc1c5');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,1024,320);
  ctx.fillStyle='#14151b';ctx.textAlign='center';ctx.font='550 90px Arial,sans-serif';ctx.letterSpacing='4px';
  ctx.fillText('XIAOMI  SU7',512,194);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshStandardMaterial({name:'SU7 Plate',map,roughness:.59,metalness:.16});
}
export function installParts(car){
  const id=car.vehicleId,key='body/'+id;
  if(!library?.meshes[key])return;
  const palette={
    hide:finish('Seat bolster',0x343539,.0,.65),
    pillow:finish('Seat pad',0x35363a,.0,.64),
    ink:finish('Duct edge',0x121316,.17,.38),
    black:finish('Intake baffle',0x12151b,.26,.36),
    radar:finish('Radar cover',0x1e2024,.07,.39),
    sensor:finish('Camera',0x0a0e15,.5,.11),
    graphite:finish('Grille',0x1e2023,.15,.43),
    satin:finish('Gas strut',0x575a5f,.7,.28),
    rubber:finish('Window seal',0x13141a,.04,.54)
  };
  if(id==='max')palette.plate=numberPlate();
  const model=new T.Group();model.name='Coachwork '+id;
  for(const [g,m,k] of pieces(key,palette)){
    const part=new T.Mesh(g,m);
    if(k==='plate'){
      const p=g.attributes.position,uv=[];
      for(let i=0;i<p.count;i++){
        const rear=p.getZ(i)<0;
        uv.push(.5+(rear?-1:1)*p.getX(i)/.454,.5+(p.getY(i)-(rear?.445:.503))/.137);
      }
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    }
    if(k==='hide'||k==='pillow'){
      car.trimMaterials.push([m,k==='hide'?1:0]);
      car.mirrorOmit.push(part);m.envMapIntensity=.24;
    }
    part.name=m.name;model.add(part);
  }
  car.workshop=model;
  car.modelGroup.add(model);
}
