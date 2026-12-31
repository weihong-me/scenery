import * as T from 'three';
import {MeshoptDecoder as codec} from '../vendor/meshopt/meshopt_decoder.module.js';

const sep=()=>new Promise(r=>requestAnimationFrame(r));
export async function loadDraws(id,signal,progress){
  const response=await fetch('./assets/fleet/'+id+'-124.dat',{signal});
  if(!response.ok)throw Error('HTTP '+response.status);
  const total=Number(response.headers.get('Content-Length'));
  let received=0;
  const stream=response.body.pipeThrough(new TransformStream({transform(chunk,c){
    received+=chunk.byteLength;
    if(total)progress(Math.min(74,Math.round(received*74/total)));
    c.enqueue(chunk);
  }})).pipeThrough(new DecompressionStream('gzip'));
  const data=await new Response(stream).arrayBuffer();
  signal.throwIfAborted();await codec.ready;
  const head=new DataView(data),at=head.getUint32(4,true)+8;
  if(head.getUint32(0)!==0x56463031||at>data.byteLength)throw Error('车身数据损坏');
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(data,8,at-8)));
  if(id!==meta.id||meta.ground[1]!==224*388)throw Error('车型不匹配');
  const read=(offset,size)=>new Uint8Array(data,at+offset,size);
  const root=new T.Group(),textures=new Map(),images=new Map(),materials=[];
  const resources={root,images,textures,materials};
  try{
    progress(76);
    const texture=async spec=>{
      const [index,ch,space,x,y,sx,sy,angle,s,t]=spec;
      if(!images.has(index))images.set(index,createImageBitmap(new Blob([read(...meta.images[index])],{type:'image/webp'}),{premultiplyAlpha:'none',colorSpaceConversion:'none'}));
      const pic=await images.get(index);
      const key=spec.join('/');
      if(!textures.has(key)){
        const tex=new T.Texture(pic);
        tex.flipY=false;tex.channel=ch;tex.colorSpace=space;
        tex.offset.set(x,y);tex.repeat.set(sx,sy);tex.rotation=angle;
        tex.wrapS=s;tex.wrapT=t;tex.anisotropy=4;tex.needsUpdate=true;
        textures.set(key,tex);
      }
      return textures.get(key);
    };
    await Promise.all(meta.mats.map(async(d,index)=>{
      const m=d.coat?new T.MeshPhysicalMaterial({clearcoat:d.coat,clearcoatRoughness:d.blur??.18}):new T.MeshStandardMaterial();
      materials[index]=m;m.name=d.name;
      Object.assign(m,{metalness:d.m,roughness:d.r,opacity:d.alpha,alphaTest:d.cut,side:d.side,transparent:d.transparent,emissiveIntensity:d.ei,aoMapIntensity:.36});
      m.color.fromArray(d.c);m.emissive.fromArray(d.e);
      await Promise.all(Object.entries(d.maps).map(async([slot,spec])=>{m[slot]=await texture(spec)}));
    }));
    let tick=performance.now();
    for(const [index,[mat,stride,count,tris,v,l,f,b]] of meta.draws.entries()){
      signal.throwIfAborted();
      const bytes=new Uint8Array(count*stride),ix=new Uint32Array(tris);
      codec.decodeVertexBuffer(bytes,count,stride,read(v,l));
      codec.decodeIndexBuffer(new Uint8Array(ix.buffer),tris,4,read(f,b));
      const geo=new T.BufferGeometry(),p=new Float32Array(count*3),n=new Int16Array(count*3);
      const ao=new Uint8Array(count*4),uv=new Uint16Array(count*2),uv1=stride===24?new Uint16Array(count*2):null;
      const signed=new Int16Array(bytes.buffer),words=new Uint16Array(bytes.buffer);
      for(let i=0;i<count;i++){
        const a=i*stride/2;
        for(let k=0;k<3;k++){p[i*3+k]=signed[a+k]*.0001;n[3*i+k]=signed[a+3+k]}
        for(let k=0;k<4;k++)ao[4*i+k]=bytes[a*2+12+k];
        uv[i*2]=words[a+8];uv[i*2+1]=words[a+9];
        if(uv1){uv1[i*2]=words[a+10];uv1[i*2+1]=words[a+11]}
      }
      geo.setAttribute('position',new T.BufferAttribute(p,3));
      geo.setAttribute('normal',new T.BufferAttribute(n,3,true));
      geo.setAttribute('uv',new T.BufferAttribute(uv,2,true));
      if(uv1)geo.setAttribute('uv1',new T.BufferAttribute(uv1,2,true));
      geo.setAttribute('carAccess',new T.BufferAttribute(ao,4,true));
      geo.setIndex(new T.BufferAttribute(count>65535?ix:Uint16Array.from(ix),1));
      geo.computeBoundingBox();
      const mesh=new T.Mesh(geo,materials[mat]);mesh.name=id+'_'+index;
      root.add(mesh);
      if(performance.now()-tick>10){progress(83+Math.floor(14*index/meta.draws.length));await sep();tick=performance.now()}
    }
    return {...resources,foot:read(...meta.ground).slice()};
  }catch(e){releaseDraws(resources);throw e}
}

export function releaseDraws(resources){
  if(!resources)return;
  resources.root.traverse(o=>o.geometry?.dispose());
  for(const pic of resources.images.values())pic.then(x=>x.close(),()=>{});
  for(const t of resources.textures.values())t.dispose();
  for(const m of resources.materials)m?.dispose();
}

export function releaseCar(car){
  if(!car?.fleet)return;
  car.root.removeFromParent();
  const owned=new Set(),visit=o=>{
    if(o.isInstancedMesh)owned.add(o);
    if(o.geometry)owned.add(o.geometry);
    for(const m of [o.material].flat())if(m){
      owned.add(m);
      for(const t of Object.values(m))if(t?.isTexture)owned.add(t);
    }
  };
  car.root.traverse(visit);
  for(const kit of car.rims?.values()||[]){
    kit.group.traverse(visit);
    owned.add(kit.inlay);
  }
  for(const texture of car.sidewalls?.values()||[])owned.add(texture);
  if(car.darkPanel)owned.add(car.darkPanel);
  if(car.snowpack)owned.add(car.snowpack.receiver);
  for(const o of owned)o.dispose();
  car.trayTexture?.dispose();
  car.paneFilm?.dispose();
  releaseDraws(car.resources);
}

