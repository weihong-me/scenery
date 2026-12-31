// Each file is an immutable same-origin piece. A slow server can serve
// ordinary GETs without byte ranges, custom MIME types, workers or CORS.
const type='video/mp4; codecs="avc1.640033"';

function waitFor(target,ok,signal){
  return new Promise((resolve,reject)=>{
    const stop=()=>{
      target.removeEventListener(ok,complete);
      target.removeEventListener('error',failed);
      signal.removeEventListener('abort',failed);
    };
    const complete=()=>{stop();resolve()};
    const failed=()=>{stop();reject(Error('media append interrupted'))};
    target.addEventListener(ok,complete);
    target.addEventListener('error',failed);
    signal.addEventListener('abort',failed,{once:true});
    if(signal.aborted)failed();
  });
}

export function mountReel(video,cut,fail){
  const controller=new AbortController();
  const {signal}=controller;
  let url;
  video.disposeReel=()=>{
    controller.abort();
    if(url)URL.revokeObjectURL(url);
    video.disposeReel=null;
  };
  async function part(i){
    const path='./assets/film/'+cut.base+'-'+i+'.mp4';
    for(let attempt=0;attempt<3;attempt++){
      // The first retry can reuse a broken connection. Allow a new connection
      // to be established before giving the shot back to the live renderer.
      if(attempt===2)await new Promise(resolve=>setTimeout(resolve,180));
      if(signal.aborted)throw Error('cancelled');
      const fetcher=new AbortController();
      const stop=()=>fetcher.abort();
      const timer=setTimeout(stop,12500);
      signal.addEventListener('abort',stop,{once:true});
      try{
        if(signal.aborted)throw Error('cancelled');
        const r=await fetch(path,{signal:fetcher.signal,cache:attempt?'reload':'default'});
        if(!r.ok)throw Error('media status '+r.status);
        const data=await r.arrayBuffer();
        if(data.byteLength!==cut.sizes[i])throw Error('short movie fragment');
        return data;
      }catch(e){
        if(signal.aborted||attempt===2)throw e;
      }finally{
        clearTimeout(timer);signal.removeEventListener('abort',stop);
      }
    }
  }
  function attach(object){
    if(signal.aborted)return;
    video.src=url=URL.createObjectURL(object);
    video.load();
  }
  async function assemble(){
    const chunks=[];
    for(let i=0;i<cut.sizes.length;i++)chunks.push(await part(i));
    attach(new Blob(chunks,{type:'video/mp4'}));
  }
  async function stream(){
    const source=new MediaSource();
    const opened=waitFor(source,'sourceopen',signal);
    attach(source);
    await opened;
    const track=source.addSourceBuffer(type);
    let data=await part(0);
    for(let i=0;i<cut.sizes.length;i++){
      if(signal.aborted)return;
      track.appendBuffer(data);
      // While the decoder accepts this fragment, start exactly one
      // subsequent GET. A busy shader compiler must not starve the film.
      data=null;
      const next=i+1<cut.sizes.length?part(i+1):null;
      [,data]=await Promise.all([waitFor(track,'updateend',signal),next]);
    }
    if(!signal.aborted&&source.readyState==='open')source.endOfStream();
  }
  const progressive=cut.stream&&globalThis.MediaSource?.isTypeSupported?.(type);
  video.reelMode=progressive?'segments':'blob';
  video.reelAttached=progressive;
  const work=progressive?stream():assemble().then(()=>{video.reelAttached=true});
  video.reelTask=work.catch(()=>{if(!signal.aborted)fail()});
}
