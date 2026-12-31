import * as THREE from 'three';

// Only one high-resolution plate can be resident. The lightweight textures
// remain valid as reflections, as the other half of dusk, and for fallback.
export function sceneryDetail(manager,city,u,ready){
  const slots={day:u.base,night:u.nightMap,winter:u.winter};
  const renderer=manager.renderer;
  let active,request,key,eco=false,after=0,retry=0,visible=false;
  function drop(){
    request?.controller.abort();
    request=null;
    if(!active)return;
    const slot=slots[active.key];
    if(slot.value===active.tex)slot.value=ready.get(active.key);
    active.tex.dispose();
    active.tex.image.close?.();
    active=null;
  }
  function select(next,low){
    if(key!==next||low!==eco){drop();retry=0;after=performance.now()+1900}
    key=next;eco=low;
    if(active)slots[key].value=active.tex;
  }
  function allow(still){
    const net=navigator.connection;
    if(!key||eco||!visible||document.hidden||!navigator.onLine||
       renderer.capabilities.maxTextureSize<3840||navigator.deviceMemory<=2||
       net?.saveData||/2g/.test(net?.effectiveType||''))return false;
    if(still)return true;
    if(manager.slow||manager.limited||net?.effectiveType==='3g'||net?.downlink<2.5)return false;
    return renderer.domElement.width>=1800||renderer.domElement.height>=1050;
  }
  async function acquire(still=false){
    if(active)return true;
    if(!allow(still)||performance.now()<retry)return false;
    if(request)return request.task;
    const job={key,controller:new AbortController()};
    request=job;
    const timer=setTimeout(()=>job.controller.abort(),still?5500:12000);
    job.task=(async()=>{
      let image;
      try{
        const url='./assets/uhd/'+(city?'metro-':'lake-')+key+'.webp';
        const res=await fetch(url,{signal:job.controller.signal,priority:'low'});
        if(!res.ok)throw Error('UHD '+res.status);
        const blob=await res.blob();
        if(request!==job)return false;
        if(typeof createImageBitmap==='function'){
          image=await createImageBitmap(blob,{imageOrientation:'flipY',premultiplyAlpha:'none'});
        }else{
          image=new Image();
          image.src=URL.createObjectURL(blob);
          try{await image.decode()}finally{URL.revokeObjectURL(image.src)}
        }
        if(image.width!==3840||image.height!==2160)throw Error('Invalid scenery size');
        if(request!==job||job.controller.signal.aborted||!visible||key!==job.key)return false;
        const tex=new THREE.Texture(image);
        tex.colorSpace=THREE.SRGBColorSpace;
        tex.flipY=image instanceof HTMLImageElement;
        tex.needsUpdate=true;
        tex.name='UHD '+job.key;
        active={key,tex};
        slots[key].value=tex;
        image=null;
        return true;
      }catch{
        if(request===job)retry=performance.now()+60000;
        return false;
      }finally{
        clearTimeout(timer);
        image?.close?.();
        if(request===job)request=null;
      }
    })();
    return job.task;
  }
  function update(){
    if(!visible){visible=true;after=performance.now()+1900}
    if(!key||performance.now()<after)return;
    after=performance.now()+1200;
    if(!allow(false)){if(active||request)drop();return}
    if(!active&&!request)acquire();
  }
  async function still(){
    visible=true;
    let timer;
    const timeout=new Promise(resolve=>{timer=setTimeout(()=>resolve(false),5600)});
    const loaded=await Promise.race([acquire(true),timeout]);
    clearTimeout(timer);
    // Never switch texture midway through the tiled render.
    if(!loaded&&request)drop();
    return !!active;
  }
  return {select,update,still,
    cancel(){if(request)drop()},
    hide(){visible=false;drop()}};
}
