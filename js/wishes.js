import { festival } from './climate.js';
import { theme, typeset } from './wish-theme.js';
import { createShow } from './wish-render.js';

const phrases=[
  ['生日快乐','愿你岁岁欢喜，万事胜意'],['我爱你','愿与你共看山海，细数朝夕'],
  ['新年快乐','岁岁平安，万事如意'],['纪念日快乐','往后余生，依然是你'],
  ['新婚快乐','良缘永结，岁岁相伴'],['平安喜乐','愿每一程都有好风景'],
  ['喜提新车','山海辽阔，一路顺风'],['福寿绵长','愿您春秋不老，笑口常开'],
  ['嫁给我好吗','往后的每一程，都想与你同行']
];

const holidays={
  qing:['春和景明','愿故人安，愿来日暖'],newyear:['元旦快乐','新岁启封，万事顺遂'],lunar:['新春快乐','阖家团圆，岁岁平安'],
  national:['山河同辉','愿山河锦绣，万家安宁'],lantern:['元宵快乐','灯火可亲，人月两圆'],love:['情人节快乐','愿每一个明天都有你'],
  qixi:['七夕快乐','星河作伴，朝暮与共'],moon:['中秋快乐','愿月圆人团圆'],
  xmas:['圣诞快乐','愿温暖与惊喜如期而至'],boat:['端午安康','愿年年无恙，岁岁安康'],
  hill:['重阳安康','愿岁月长安，福寿绵长'],pumpkin:['万圣节快乐','愿今晚的惊喜都带着甜味']
};

export function wishes(app){
  const el=id=>document.getElementById(id);
  const dialog=el('greeting'),stage=el('wishStage'),bar=stage.firstElementChild;
  const {titleLine,secondLine}=el('wishForm').elements;
  let active=false,show,plan,t=0,previous,timer,fade,dimensions,text;
  const effects=()=>app.worldManager.activeWorld.effects;

  const preview=el('wishPreview'),extra=el('extraPhrases');
  let template,previousClock,paused=false;
  function lettering(){
    const medium=theme(app.currentSceneId,app.climate,titleLine.value,secondLine.value,template).medium;
    const forms={stars:'星光',drones:'无人机',hologram:'光幕',snow:'雪花',water:'雨滴',mist:'薄雾',leaf:'落叶',firefly:'萤火',butterfly:'蝴蝶'};
    el('wishMedium').textContent='车辆将暂时隐去，由'+forms[medium]+'为你写下祝福。';
    const {lines,byline}=typeset(titleLine.value.trim(),secondLine.value.trim(),innerWidth/innerHeight);
    preview.hidden=!lines[0];
    preview.replaceChildren();
    for(const row of [...lines,...byline]){
      if(!row)continue;
      const line=document.createElement(preview.childElementCount<lines.length?'strong':'small');
      line.textContent=row;
      preview.append(line);
    }
  }
  function suggest(){
    const event=app.currentSceneId==='orrery'?'none':app.climate?.event??festival(new Date());
    const featured=holidays[event];
    el('phrases').replaceChildren();
    el('otherPhrases').replaceChildren();
    extra.open=false;
    lettering();
    const choices=featured?[featured,...phrases.filter(([name])=>name!=='新年快乐')]:phrases;
    for(const [index,[main,sub]] of choices.entries()){
      const b=document.createElement('button');
      b.type='button';b.textContent=main;
      b.onclick=()=>{titleLine.value=main;secondLine.value=sub;titleLine.setCustomValidity('');
        template=featured&&index===0?event:undefined;extra.open=false;lettering()};
      el(index<3?'phrases':'otherPhrases').append(b);
    }
  }
  function transition(duration,overlay){
    fade?.remove();
    fade=app.exhibit.snapshot(overlay);
    fade.className='scene-fade';fade.style.animationDuration=duration+'ms';
    document.body.append(fade);
    const copy=fade;
    setTimeout(()=>copy.remove(),duration+100);
  }
  el('wishButton').onclick=()=>{
    app.exhibit.cancelPending();
    app.closePanels();app.exhibit.message('');el('catHint').hidden=true;suggest();
    dialog.showModal();dialog.scrollTop=0;
  };
  el('closeWish').onclick=()=>dialog.close();
  titleLine.oninput=()=>{template=undefined;titleLine.setCustomValidity('');lettering()};
  secondLine.oninput=lettering;
  window.addEventListener('resize',()=>{if(dialog.open)lettering()});
  el('wishForm').onsubmit=e=>{
    e.preventDefault();
    text=[titleLine.value.trim(),secondLine.value.trim()];
    if(!text[0]){
      titleLine.setCustomValidity('请输入祝福语');
      titleLine.reportValidity();return;
    }
    dialog.close();
    transition(app.climate?1750:1100);
    app.stage?.invalidate?.();
    active=true;salutes=[];
    stage.hidden=false;
    document.body.classList.add('blessing');
    app.exhibit.clean(true);
    app.controls.enabled=false;
    app.yu7.root.visible=false;
    restart();
  };

  function build(){
    show?.dispose();
    plan=theme(app.currentSceneId,app.climate,...text,template);
    dimensions=[innerWidth,innerHeight];
    show=createShow(app,plan,...text);
    const u=app.worldManager.activeWorld.lighting;
    if(u?.wishMask){
      u.wishMask.value=show.titleMask;
      u.wishCenter.value=show.center;
      u.wishTint.value.set(plan.base).lerp(u.wishTint.value.clone().set(plan.light),.42);
    }
  }
  function fire(mode){
    if(app.climate)effects().configure({...app.climate,greeting:true,fire:mode},plan.city);
  }
  function hide(){bar.hidden=true;clearTimeout(timer)}
  // One clock for motion and score. Rebase on visibility changes, never
  // replay expired cues after a backgrounded tab or a stalled frame.
  function clock(){
    const ctx=app.audio.ctx;
    return app.audio.enabled&&ctx?.state==='running'?ctx:null;
  }
  function sync(){
    previousClock=clock();
    previous=previousClock?.currentTime??performance.now()/1000;
  }
  function buttons(){
    el('skipWish').hidden=t>=20;
  }
  let salutes=[],nextCue=0;
  function restart(){
    hide();t=0;
    if(!show)build();
    fire(plan.fireworks?(app.climate.fire==='show'?'show':'soft'):'off');
    salutes=plan.fireworks?effects().planWish(plan.motif,salutes.length?salutes:null):[];
    nextCue=0;
    app.audio.startWish(plan,plan.fireworks);
    sync();buttons();frame();
  }
  function advance(){
    const ctx=clock();
    const now=ctx?.currentTime??performance.now()/1000;
    const old=t;
    if(!paused&&!document.hidden&&ctx===previousClock)t+=Math.max(0,now-previous)*plan.rate;
    previous=now;previousClock=ctx;
    if(dimensions[0]!==innerWidth||dimensions[1]!==innerHeight)build();
    if(old<20)app.audio.updateWish(t/plan.rate);
    if(old<20&&t>=20)buttons();
    if(app.climate)effects().showTime=t;
  }
  function draw(){if(active)show.draw(t)}
  // Some embedded Chromium shells freeze a page without changing visibility.
  // Rebase both clocks on either signal, including a back/forward cache restore.
  function pause(value){
    if(paused===value)return;
    paused=value;
    const {enabled,ctx}=app.audio;
    if(enabled&&ctx){
      const transition=paused?ctx.suspend():ctx.resume();
      transition.then(()=>{if(active)sync()}).catch(()=>{});
    }
    if(active)sync();
  }
  const visible=()=>pause(document.hidden);
  document.addEventListener('visibilitychange',visible);
  document.addEventListener('freeze',()=>pause(true));
  document.addEventListener('resume',visible);
  window.addEventListener('pagehide',()=>pause(true));
  window.addEventListener('pageshow',visible);
  stage.onclick=e=>{
    if(e.target!==stage)return;
    if(!bar.hidden)return hide();
    bar.hidden=false;timer=setTimeout(hide,3000);
  };
  el('skipWish').onclick=()=>{
    nextCue=salutes.length;
    fade?.remove();hide();t=23;sync();app.audio.endWish();fire('off');buttons();frame();
  };
  el('repeatWish').onclick=()=>{
    transition(820,()=>show.draw(t));
    restart();
  };
  el('exitWish').onclick=()=>{
    hide();
    transition(740,()=>show.draw(t));
    active=false;
    app.audio.endWish();
    stage.hidden=true;
    document.body.classList.remove('blessing');
    show.dispose();show=null;app.renderPass.camera=app.camera;
    const u=app.worldManager.activeWorld.lighting;
    if(u?.wishZoom){
      u.wishZoom.value=u.wishPan.value=0;
      u.wishTime.value=-1;
      u.wishMask.value=null;
    }
    app.yu7.root.visible=true;
    app.controls.enabled=true;
    if(app.climate)effects().configure(app.climate,plan.city);
    app.exhibit.clean(false);
    document.body.classList.remove('idle');
    app.settings.refresh();
  };
  function frame(){
    advance();
    const u=app.worldManager.activeWorld.lighting;
    if(!u?.wishZoom)return;
    // Ease forward through the emblem, then settle before the final photograph.
    const ease=(start,end)=>.5-.5*Math.cos(Math.PI*Math.max(0,Math.min(1,(t-start)/(end-start))));
    const rise=ease(.3,6.4),settle=ease(8.3,15.9);
    u.wishTime.value=t;
    if(show.camera){
      show.place(t);
      // Project once at ignition through the current lens. When returning
      // from a hidden tab, skip missed launches instead of firing a salvo.
      while(nextCue<salutes.length&&t>=salutes[nextCue].at-.84){
        const cue=salutes[nextCue++];
        if(t>=cue.at-.1)continue;
        const sites=show.salute(cue);
        if(sites.length)effects().wish(sites,show.camera,plan.seed,cue);
      }
      u.wishZoom.value=u.wishPan.value=0;
      return;
    }
    u.wishZoom.value=.205*rise+.034*settle-.014*ease(17,22);
    u.wishPan.value=(plan.city?-.016:.021)*rise*(1-settle);
  }
  return {
    get time(){return t},get program(){return plan},
    get camera(){return show?.camera},get active(){return active},draw,frame};
}
