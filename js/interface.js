import {atShot} from './director.js';

const el=id=>document.getElementById(id);
const angles={hero:'前侧',side:'侧面',rear:'后侧',front:'正前',wheel:'轮毂特写'};
export function sceneName(id){
  return document.querySelector('[data-scene-id="'+id+'"]').textContent.trim();
}
export function identify(app){
  const studio=app.currentSceneId==='orrery';
  const car=el('vehicleName').textContent;
  if(app.isLoaded)document.title='一车一景 · '+sceneName(app.currentSceneId)+' · '+car;
  app.canvas.setAttribute('aria-label',car+(studio?'，拖动环视，双指缩放':'，左右滑动切换镜头，双指缩放'));
}
export function labelViews(app){
  for(const button of el('cameraPills').children){
    const key=button.dataset.cam;
    button.hidden=!app.cameraAvailable(key);
    if(button.hidden)continue;
    const shot=atShot(app.currentSceneId,key);
    button.textContent=shot?.label||angles[key];
    if(shot){
      const dir=document.createElement('small');
      dir.textContent=angles[key];
      button.append(dir);
    }
  }
}
export function showView(app){
  const key=app.activeCamKey;
  const shot=atShot(app.currentSceneId,key);
  if(shot&&!document.body.matches('.hud-hidden,.idle,.with-cat')&&!document.querySelector('.tray:not([hidden]),dialog[open]')){
    app.exhibit.message(shot.label+' · '+angles[key]+'　'+(shot.index%3+1)+' / 3',1550);
  }
}
export function audioState(app){
  const on=app.audio.enabled&&app.audio.levels.some(n=>n>0);
  for(const id of ['audioButton','catAudio']){
    const btn=el(id);
    btn.setAttribute('aria-pressed',String(on));
    btn.title=on?'关闭声音':'开启声音';
    btn.setAttribute('aria-label',btn.title);
  }
}
export function bindInterface(app){
  const tabs=el('garageTabs');
  function select(page){
    for(const button of tabs.children){
      const chosen=button.dataset.page===page;
      button.setAttribute('aria-pressed',String(chosen));
      el(button.dataset.page).hidden=!chosen;
    }
    const spec=el('tyreSpec');
    if(spec.dataset.spec)spec.textContent=spec.dataset.spec;
    el('vehicle').scrollTop=0;
  }
  tabs.onclick=ev=>{
    const button=ev.target.closest('[data-page]');
    if(button)select(button.dataset.page);
  };
  const triggers=document.querySelectorAll('[data-tray]');
  function show(id){
    const wasOpen=!el('vehicle').hidden;
    if(id){
      app.settings.wake();
      el('catHint').hidden=true;
      app.exhibit.message('');
    }
    for(const btn of triggers){
      const open=btn.dataset.tray===id;
      const panel=el(btn.dataset.tray);
      panel.hidden=!open;
      btn.setAttribute('aria-expanded',String(open));
      if(open)panel.scrollTop=0;
    }
    if(wasOpen!==(id==='vehicle'))app.frameExterior();
  }
  app.closePanels=()=>show(null);
  for(const b of document.querySelectorAll('[data-close]'))b.onclick=app.closePanels;
  for(const b of triggers)b.onclick=()=>show(b.getAttribute('aria-expanded')==='true'?null:b.dataset.tray);
  // Consume an outside dismissal before OrbitControls, cat gestures or the
  // night-sky launcher can claim that pointer. Dock actions remain one tap.
  document.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.target.closest('.tray,[data-tray],dialog'))return;
    if(e.target===app.canvas&&document.body.classList.contains('idle')){
      e.stopPropagation();e.preventDefault();app.settings.wake();return;
    }
    if(!document.querySelector('.tray:not([hidden])'))return;
    if(e.target===app.canvas){
      e.stopPropagation();e.preventDefault();
    }
    show(null);
  },true);
  for(const [button,id] of [['aboutButton','about'],['resetSettings','confirmReset']]){
    const dialog=el(id);
    el(button).onclick=()=>{
      el('systemPanel').classList.add('behind');
      dialog.showModal();dialog.scrollTop=0;
    };
    dialog.querySelector('[data-dismiss]').onclick=()=>dialog.close();
    dialog.onclose=()=>{
      el('systemPanel').classList.remove('behind');
      app.settings.wake();
    };
  }
  el('applyReset').onclick=()=>{
    el('confirmReset').close();
    select('models');
    app.settings.reset();
  };
  el('audioButton').onclick=async()=>{
    const muted=app.audio.levels.every(v=>v===0);
    if(!muted||!app.audio.enabled)await app.toggleAudio();
    if(muted){
      show('systemPanel');
      el('pref-ambience').focus({preventScroll:true});
    }
  };
  // IME overlays can shrink the visual viewport without resizing the canvas.
  const viewport=window.visualViewport;
  if(viewport){
    for(const dialog of [el('greeting'),el('catEditor')]){
      const fit=()=>{
        if(!dialog.open)return;
        const height=Math.min(innerHeight,viewport.height);
        if(height>=innerHeight-2){
          dialog.style.removeProperty('--keyboard-height');
          dialog.style.removeProperty('bottom');
          dialog.style.removeProperty('top');
          return;
        }
        dialog.style.setProperty('--keyboard-height',Math.max(90,height-16)+'px');
        dialog.style.top=viewport.offsetTop+'px';
        dialog.style.bottom=Math.max(0,innerHeight-height-viewport.offsetTop)+'px';
        if(dialog.contains(document.activeElement))document.activeElement.scrollIntoView({block:'nearest'});
      };
      viewport.addEventListener('resize',fit);
      viewport.addEventListener('scroll',fit);
      dialog.addEventListener('focusin',fit);
      dialog.addEventListener('close',()=>{
        dialog.style.removeProperty('--keyboard-height');
        dialog.style.removeProperty('bottom');
        dialog.style.removeProperty('top');
      });
    }
  }
  audioState(app);
  return {show,select};
}
