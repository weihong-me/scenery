import * as THREE from 'three';

// Scene-specific, immutable vertex data. A shared tree atlas is retained
// across the two outdoor scenes, like the original shoreline assets.
let atlas,relief,rooms;
function suites(){
  rooms??=new THREE.TextureLoader().loadAsync('./assets/suites-v1.webp').then(t=>{
    if(t.image.width!==640||t.image.height!==640){
      t.dispose();throw Error('Room atlas dimensions');
    }
    // The atlas encodes illumination ratios and coverage. Keep both
    // unpremultiplied when filtering furniture over its matching wall.
    return t;
  }).catch(e=>{rooms=null;throw e});
  return rooms;
}
function flagstone(){
  relief??=new THREE.TextureLoader().loadAsync('./assets/slate-v1.webp').then(t=>{
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.anisotropy=2;
    return t;
  }).catch(e=>{relief=null;throw e});
  return relief;
}
function crowns(){
  const read=async(path,size)=>{
    const t=await new THREE.TextureLoader().loadAsync('./assets/'+path);
    if(t.image.width!==size||t.image.height!==size){t.dispose();throw Error('Canopy dimensions')}
    t.anisotropy=4;
    return t;
  };
  atlas??=read('film/canopy-16.webp',2048).catch(()=>read('canopy-v2.webp',640))
    .catch(e=>{atlas=null;throw e});
  return atlas;
}

export function unpackTransfer(raw,mesh){
  const target=mesh.geometry.getAttribute('transport');
  const header=new DataView(raw);
  if(raw.byteLength!==target.count*4+8||header.getUint32(0,true)!==target.count||
     header.getUint32(4,true)!==mesh.userData.layout)throw Error('Transfer mismatch');
  // Reverse the stable material buckets without sorting or storing a
  // per-face index. Interiors were stored one channel at a time.
  const style=mesh.geometry.getAttribute('style'),count=target.count;
  const corners=new Uint32Array(256);
  for(let i=0;i<count;i+=4)corners[style.getX(i)]+=4;
  let sum=0;
  for(let k=0;k<corners.length;k++){
    const n=corners[k];corners[k]=sum;sum+=n;
  }
  const hull=corners[12],rooms=count-hull;
  const lookup=new Uint8Array(raw,8),result=new Uint8Array(count*4);
  const bytes=new Uint32Array(raw,8,hull),words=new Uint32Array(result.buffer);
  for(let i=0;i<count;i+=4){
    const k=style.getX(i),at=corners[k];
    corners[k]+=4;
    if(k<12){
      for(let j=0;j<4;j++)words[i+j]=bytes[at+j];
    }else{
      const start=3*hull+at;
      for(let c=0;c<4;c++)for(let j=0;j<4;j++)
        result[4*(i+j)+c]=lookup[start+c*rooms+j];
    }
  }
  return result;
}

export function unpackReturn(raw,mesh){
  const attr=mesh.geometry.getAttribute('cyclesLight'),header=new DataView(raw);
  if(raw.byteLength!==attr.count*3/4+8||header.getUint32(0,true)!==attr.count||
     header.getUint32(4,true)!==mesh.userData.layout)throw Error('Cycles layout mismatch');
  const data=new Uint8Array(raw,8);
  for(let i=0;i<attr.count;i++){
    const q=3*(i>>2);
    attr.array[3*i]=data[q];attr.array[3*i+1]=data[q+1];attr.array[3*i+2]=data[q+2];
  }
  attr.needsUpdate=true;
}
export function indirectDetail(city,u){
  u.cyclesGain={value:0};
  u.transferGain={value:0};
  u.forestGain={value:0};
  u.forestMap={value:null};
  u.pavingGain={value:0};
  u.slate={value:null};
  u.roomGain={value:0};
  u.roomMap={value:null};
  const gains=[u.transferGain,u.forestGain,u.pavingGain,u.roomGain,u.cyclesGain];
  const maps=[null,u.forestMap,u.slate,u.roomMap];
  const sources=[null,crowns,flagstone,suites];
  const wait=gains.map(()=>0),started=gains.map(()=>0),busy=gains.map(()=>false);
  async function load(i,mesh){
    busy[i]=true;
    try{
      if(i===4){
        const res=await fetch('./assets/'+(city?'metro':'lake')+'-cycles-v7.dat',{cache:'no-cache'});
        if(!res.ok)throw Error('Diffuse return '+res.status);
        const data=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        if(u.snapshot)await u.snapshot;
        unpackReturn(data,mesh);
      }else if(i===0){
        const res=await fetch('./assets/'+(city?'metro':'lake')+'-transfer-v10.dat',{priority:'low',cache:'no-cache'});
        if(!res.ok)throw Error('Transfer HTTP '+res.status);
        const stream=res.body.pipeThrough(new DecompressionStream('gzip'));
        const clean=unpackTransfer(await new Response(stream).arrayBuffer(),mesh);
        if(u.snapshot)await u.snapshot;
        const a=mesh.geometry.getAttribute('transport');
        a.array.set(clean);
        a.needsUpdate=true;
      }else{
        const t=await sources[i]();
        if(u.snapshot)await u.snapshot;
        maps[i].value=t;
      }
      started[i]=performance.now();
    }catch(e){
      busy[i]=false;wait[i]=performance.now()+60000;
      console.warn('Optional waterfront resource unavailable',e);
    }
  }
  return (mesh,prime=false)=>{
    if(u.snapshot||document.hidden||(!prime&&u.slow!==false)||!mesh||navigator.connection?.saveData||
       navigator.deviceMemory<=2||(!prime&&u.shoreGain.value<.36))return;
    const now=performance.now();
    for(let i=0;i<gains.length;i++){
      const field=gains[i];
      if(started[i])field.value=Math.min(1,(now-started[i])/620);
      else if(!busy[i]&&now>wait[i]&&(prime||!i||u.shoreGain.value===1)){
        load(i,mesh);
        // Stagger image upload and decompression on adjacent frames.
        break;
      }
    }
  };
}
