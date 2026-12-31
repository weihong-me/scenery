import * as THREE from 'three';
import {MeshoptDecoder} from '../vendor/meshopt/meshopt_decoder.module.js';

// Copy accessibility from the nearest point with a comparable normal. The
// white paint, glass and other body panels retain their original baked UVs.
export function details(buffer,objects){
  let cursor=buffer.indexOf(10);
  if(cursor<2||cursor>2048)throw Error('Unexpected detail header');
  const table=JSON.parse(new TextDecoder().decode(buffer.subarray(0,cursor)));
  cursor++;
  function read(length){
    const pos=cursor;cursor+=length;
    if(cursor>buffer.length||length<=0)throw Error('Invalid detail block');
    return buffer.subarray(pos,cursor);
  }
  function unpack(bytes,count,stride,mode,filter){
    const raw=new Uint8Array(count*stride);
    MeshoptDecoder.decodeGltfBuffer(raw,count,stride,read(bytes),mode,filter);
    return raw.buffer;
  }
  const next=[];
  for(const [id,base,n,m,pBytes,nBytes,iBytes,aBytes] of table){
    const obj=objects.get(id),old=obj?.geometry;
    if(old?.attributes.position.count!==base||n>50000||m>300000||aBytes!==2*n)
      throw Error('Unexpected vehicle layout '+id);
    const pos=new Float32Array(unpack(pBytes,n,12,'ATTRIBUTES','EXPONENTIAL'));
    const normals=new Int16Array(unpack(nBytes,n,8,'ATTRIBUTES','OCTAHEDRAL'));
    const idx=new Uint32Array(unpack(iBytes,m,4,'TRIANGLES','NONE'));
    const g=new THREE.BufferGeometry();
    const xyz=new Int16Array(n*3);
    for(let i=0;i<n;i++)xyz.set(normals.subarray(i*4,i*4+3),i*3);
    g.setIndex(new THREE.BufferAttribute(idx,1));
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    g.setAttribute('normal',new THREE.BufferAttribute(xyz,3,true));
    const donor=new Uint16Array(read(aBytes).slice().buffer);
    const baked=old.attributes.carAccess?.array;
    if(baked){
      const ao=new Uint8Array(4*n);
      for(let i=0;i<n;i++)ao.set(baked.subarray(4*donor[i],4*donor[i]+4),i*4);
      g.setAttribute('carAccess',new THREE.BufferAttribute(ao,4,true));
    }
    next.push([obj,g]);
  }
  if(cursor!==buffer.length||next.length!==9)throw Error('Incomplete vehicle details');
  return next;
}

export async function refineAccessories(car,frozen){
  try{
    const res=await fetch('./assets/models/yu7-detail-v1.dat',{priority:'low'});
    if(!res.ok)throw Error('Detail HTTP '+res.status);
    const data=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const parts=new Map();
    car.snowBody.traverse(o=>{if(o.isMesh)parts.set(o.userData.sourcePart,o)});
    const next=details(new Uint8Array(data),parts);
    while(frozen()||document.hidden)await new Promise(resolve=>setTimeout(resolve,180));
    for(const [mesh,geometry] of next){
      mesh.geometry.dispose();mesh.geometry=geometry;
    }
    car.accessoryDetail=next.length;
    performance.mark('yu7-accessories');
  }catch(e){console.warn('保留基础座椅与卡钳',e)}
}
