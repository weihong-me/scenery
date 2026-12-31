import {sceneName} from './interface.js';
// Scene switching, clean viewing and short-lived transition layers.
export function exhibition(app){
  const root=document.body;
  const status=document.getElementById('notice');
  let noticeTimer,lock,request=0,contact,abort,loading;
  const art={xianxia:'lake',cyberpunk:'city',orrery:'star'};
  const progress='首次准备场景中…';
  const message=(text,ms=1800)=>{
    clearTimeout(noticeTimer);
    status.textContent=text;
    if(text){
      if(!app.companion?.current)document.getElementById('catHint').hidden=true;
      noticeTimer=setTimeout(()=>status.textContent='',ms);
    }
  };
  const seen=new Set();
  function first(key){
    if(seen.has(key))return false;
    seen.add(key);
    const name='stardust.hint.'+key;
    try{
      if(localStorage.getItem(name))return false;
      localStorage.setItem(name,'1');
    }catch{}
    return true;
  }
  let hint;
  function introduce(id){
    clearTimeout(hint);
    hint=setTimeout(()=>{
      if(app.currentSceneId!==id||status.textContent||document.hidden||app.camTransition||
        root.matches('.idle,.with-cat,.hud-hidden')||document.querySelector('dialog[open],.tray:not([hidden]),#catHint:not([hidden])'))return;
      const studio=id==='orrery';
      if(first(studio?'studio':'landscape'))message(studio?'拖动环视，双指缩放':'左右滑动换镜头，双指缩放',2600);
    },2300);
  }
  async function wake(){
    if(!app.settings.p.awake||document.hidden||lock||!root.classList.contains('hud-hidden'))return;
    try{
      const token=await navigator.wakeLock.request('screen');
      if(!root.classList.contains('hud-hidden')||lock){token.release();return}
      lock=token;
      token.addEventListener('release',()=>{if(lock===token)lock=null});
    }catch{}
  }
  function clean(on){
    root.classList.toggle('hud-hidden',on);
    root.classList.remove('idle');
    if(on){
      message('');
      app.closePanels();
      wake();
    }else{
      document.getElementById('cleanHint').hidden=true;
      app.settings.wake();
      lock?.release();
      lock=null;
    }
  }
  document.addEventListener('visibilitychange',wake);

  async function change(id,params){
    cancelPending();
    const ticket=request;
    const tab=document.querySelector('[data-scene-id="'+id+'"]');
    if(id===app.currentSceneId&&!params)return true;
    const curtain=loading=id!==app.currentSceneId?app.passage?.begin('scene',sceneName(id),art[id]):null;
    if(id!=='orrery'){
      tab.setAttribute('aria-busy','true');
      // Program linking may finish well after the initial network fetch on
      // a cold GPU. Keep the old view live and let a new tap win immediately.
      const tip=setTimeout(()=>{if(ticket===request&&!curtain)message(progress)},3500);
      let timer;
      try{
        const stop=new Promise((resolve,reject)=>{
          abort=resolve;
          timer=setTimeout(reject,45000);
        });
        await Promise.race([app.worldManager.prepareWorld(id,app.settings.resolve(params),false,curtain),stop]);
      }catch{
        curtain?.cancel();
        if(ticket===request)message('场景暂时无法加载，轻点重试');
        return false;
      }finally{
        clearTimeout(tip);clearTimeout(timer);
        if(ticket===request){
          abort=null;
          tab.removeAttribute('aria-busy');
          if(status.textContent===progress)status.textContent='';
        }
      }
    }
    if(ticket!==request)return false;
    loading=null;
    app.previewClimate=params;
    try{
      app.applyScene(id);
      curtain?.commit();
      introduce(id);
    }catch(err){
      curtain?.cancel();throw err;
    }
    return true;
  }

  // Capture in the same frame as render. No permanent preserveDrawingBuffer
  // allocation is needed, even at the head unit's full pixel density.
  function snapshot(overlay){
    const copy=document.createElement('canvas');
    copy.width=app.canvas.width;
    copy.height=app.canvas.height;
    const g=copy.getContext('2d');
    app.composer.render();
    overlay?.();
    g.drawImage(app.canvas,0,0);
    const rain=document.getElementById('precipitation');
    if(!rain.hidden&&app.climate){
      g.globalAlpha=overlay?.42:1;
      g.drawImage(rain,0,0,copy.width,copy.height);
    }
    return copy;
  }

  let ownFullscreen=false;
  document.getElementById('hudButton').onclick=async()=>{
    if(app.autoRotate)app.toggleAutoRotate();
    // Entering clean viewing must preserve the current wildlife and planting.
    clean(true);
    if(first('clean')){
      const tip=document.getElementById('cleanHint');tip.hidden=false;
      setTimeout(()=>tip.hidden=true,1750);
    }
    if(document.fullscreenEnabled&&!document.fullscreenElement){
      try{
        await document.documentElement.requestFullscreen();
        ownFullscreen=!!document.fullscreenElement;
        if(!root.classList.contains('hud-hidden'))leaveFullscreen();
      }catch{} // Embedded browsers can still hide the HUD.
    }
  };
  function leaveFullscreen(){
    if(ownFullscreen&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
    ownFullscreen=false;
  }
  document.addEventListener('fullscreenchange',()=>{
    if(!document.fullscreenElement&&ownFullscreen){
      ownFullscreen=false;
      clean(false);
    }
  });
  app.canvas.addEventListener('pointerdown',e=>{
    // A tap dismissing a panel should never launch a shell behind it.
    contact=e.isPrimary&&e.button===0&&!document.querySelector('.tray:not([hidden])')?e:null;
  });
  app.canvas.addEventListener('pointermove',e=>{
    if(contact&&Math.hypot(e.clientX-contact.clientX,e.clientY-contact.clientY)>9)contact=null;
  });
  app.canvas.addEventListener('pointercancel',()=>{contact=null});
  app.canvas.addEventListener('pointerup',e=>{
    const first=contact;
    contact=null;
    if(first?.pointerId!==e.pointerId||e.timeStamp-first.timeStamp>500||
      Math.hypot(e.clientX-first.clientX,e.clientY-first.clientY)>9)return;
    const c=app.climate;
    const x=e.clientX/innerWidth,y=e.clientY/innerHeight;
    if(c?.canFire&&y<.34){
      if(app.audio.enabled&&app.audio.levels[1])app.audio.load('shellBuffer','shells-108');
      app.worldManager.activeWorld.effects.launch(x,1-y,app.viewCamera());
      return;
    }
    if(root.classList.contains('hud-hidden')){clean(false);leaveFullscreen()}
  });
  function cancelPending(){
    request++;
    loading?.cancel();loading=null;
    abort?.();abort=null;
    if(status.textContent===progress)status.textContent='';
    document.querySelectorAll('.scene-card').forEach(tab=>tab.removeAttribute('aria-busy'));
  }
  return {change,snapshot,clean,cancelPending,message,introduce};
}
