import {mountReel} from './reels.js';
import {commissioned} from './shot-state.js';
// Only the commissioned combination has matching photography. The interactive
// renderer retains ownership of time, configuration, audio and all touch input.
export function matchesCut(app,aspect=innerWidth/innerHeight) {
  const car=app.yu7;
  return car.currentPaint==='titanium'&&car.wheelId==='diamond'&&car.trimId==='blue'&&
    !app.settings.p.eco&&!navigator.connection?.saveData&&aspect>=1.49&&aspect<=2.4&&
    !matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function screening(app){
  let next,playing,opaque=false,epoch=0;
  const bad=new Set();
  function dispose(v){
    if(!v)return;
    v.onplaying=v.onwaiting=v.onerror=null;
    v.disposeReel?.();
    v.pause();v.removeAttribute('src');v.load();v.remove();
  }
  function release(){
    epoch++;opaque=false;
    dispose(playing);playing=null;
  }
  function queue(index){
    if(!matchesCut(app)||bad.has(index)||next?.index===index)return;
    dispose(next);next=null;
    const v=document.createElement('video');
    if(!v.canPlayType('video/mp4; codecs="avc1.640033"'))return;
    v.index=index;
    v.preload='auto';v.playsInline=true;v.muted=true;v.defaultMuted=true;
    v.disablePictureInPicture=true;v.setAttribute('aria-hidden','true');
    v.className='screening';v.style.visibility='hidden';
    v.onerror=()=>{
      bad.add(index);
      if(next===v){next=null;dispose(v)}
    };
    const reel=document.getElementById?.('reels');
    const manifest=reel?JSON.parse(reel.textContent)[index]:null;
    // Keep the incoming surface connected while it buffers. It is
    // hidden and paused, so it neither consumes the timeline nor obscures
    // the outgoing cut. A failed preload must not mask the live renderer.
    document.body.append(v);
    next=v;
    if(manifest)mountReel(v,manifest,()=>v.onerror?.());
    else{v.src='./assets/film/shot-'+index+'.mp4?v=114';v.load()}
  }
  function cut(s){
    release();
    const v=next;
    if(!v||v.index!==s.index||v.error||!matchesCut(app)||!commissioned(app,s.index)){
      dispose(next);next=null;return;
    }
    playing=v;next=null;
    const token=epoch;
    const retreat=()=>{if(token===epoch)release()};
    v.onerror=()=>{bad.add(s.index);retreat()};
    // A waiting event can also occur while a decoder is attaching.
    // Compare clocks in sync() before treating it as a sustained stall.
    v.onplaying=()=>{
      if(epoch!==token)return;
      const late=(performance.now()-s.start)/1000-v.currentTime;
      if(late>.14&&!s.caught&&v.seekable.length&&v.seekable.end(0)>late+.3){
        if(late>1.6)return retreat();
        s.caught=true;
        v.currentTime+=late+.045;
      }
    };
    if(!v.isConnected)document.body.append(v);
    // Hand off the two display surfaces in one task, without exposing
    // the last WebGL fallback between release() and the next RAF.
    if(v.readyState>=2&&v.videoWidth===3840&&v.videoHeight===2160&&!v.seeking&&v.currentTime<.09){
      v.style.visibility='visible';opaque=true;
    }
    const begin=()=>{if(token===epoch&&!document.hidden)v.play().catch(retreat)};
    if(v.reelAttached===false)v.reelTask.then(begin);
    else begin();
  }
  function sync(t){
    const v=playing;
    if(!v)return false;
    const skew=t-v.currentTime;
    if(!matchesCut(app)||!commissioned(app,v.index)||t>1.9&&!opaque||opaque&&Math.abs(skew)>.27){
      release();return false;
    }
    if(!opaque&&!v.paused&&!v.seeking&&v.readyState>=2&&v.videoWidth===3840&&Math.abs(skew)<.09){
      v.style.visibility='visible';opaque=true;
    }
    // A cold decoder gets a short lead before the first outdoor GPU
    // compilation. A stalled decode cannot suppress live drawing indefinitely.
    return opaque||t<.29&&!v.error;
  }
  async function ready(index){
    const v=next;
    if(!v||v.index!==index||v.error)return false;
    if(v.readyState<3)await new Promise(resolve=>{
      const end=()=>{
        v.removeEventListener('canplay',end);v.removeEventListener('error',end);
        clearTimeout(timeout);resolve();
      };
      const timeout=setTimeout(end,950);
      v.addEventListener('canplay',end);v.addEventListener('error',end);
    });
    if(v!==next||v.error||v.readyState<2||!matchesCut(app))return false;
    // Keep the first frame on screen while compiling the two fallback
    // scenes. Never spend a long shader link inside a running camera move.
    if(!v.isConnected)document.body.append(v);
    v.style.visibility='visible';
    return true;
  }
  return {queue,cut,sync,ready,
    pending(index){return next?.index===index&&!next.error&&matchesCut(app)},
    pause(){playing?.pause()},
    resume(){const v=playing;if(v?.reelAttached===false)return;v?.play().catch(()=>{if(v===playing)release()})},
    close(){release();dispose(next);next=null;bad.clear()}
  };
}

export {filmSound} from './film-sound.js';
