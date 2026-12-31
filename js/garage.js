import {identify} from './interface.js';
import * as T from 'three';
import {YU7System,PAINT_PRESETS} from './car-system.js';
import {cars,groups,finishes,designs,hides,models} from './fleet-catalog.js';
import {loadDraws,releaseCar,releaseDraws} from './fleet-assets.js';
import {trimKit} from './fleet-surfaces.js';
import {ricePaints} from './wheels.js';

const $=id=>document.getElementById(id);
const storage='stardust.garage.123';
function finish(key){
  if(PAINT_PRESETS[key])return PAINT_PRESETS[key];
  const [name,hex,metalness]=finishes[key];
  return {name,hex,metalness,roughness:key==='black'?.171:.223,clearcoat:.89,clearcoatRoughness:.112};
}
function button(text,key,value,selected){
  const b=document.createElement('button');
  b.type='button';b.dataset[key]=value;b.textContent=text;
  b.setAttribute('aria-pressed',String(value===selected));
  return b;
}
function color(car,key){
  if(!car.fleet.colors.includes(key))key=car.fleet.colors[0];
  car.setPaint(key,car.currentPalette,finish(key));
}
function kitOptions(car){
  if(car.fleet?.group!=='sky')return [];
  if(['butterfly','mountain'].includes(car.currentPaint))return [['body','车身同色'],['silver','银色拉丝饰板']];
  if(car.currentPaint==='black')return [['body','标准饰件'],['black','武士黑套装']];
  return [];
}
function wheel(car,id){
  if(!car.fleet.wheels.includes(id))id=car.fleet.wheels[0];
  if(id==='rice'&&!ricePaints.includes(car.currentPaint))id='plum';
  if(id==='warrior'&&car.kit!=='black')id='star';
  car.setWheel(id);
}
export function mountGarage(app){
  const original=app.yu7;
  original.vehicleId='yu7';
  const saved=new Map(['paintSwatches','trimOptions','wheelOptions'].map(id=>[id,[...$(id).children]]));
  let prefs={},family='yu',current='yu7',controller,serial=0,requested;
  try{prefs=JSON.parse(localStorage.getItem(storage))||{}}catch{}
  if(typeof prefs!=='object'||Array.isArray(prefs))prefs={};
  const remember=()=>{
    const car=app.yu7;
    if(car.fleet)prefs[current]={paint:car.currentPaint,wheel:car.wheelId,trim:car.trimId,kit:car.kit};
    prefs.selected=current;
    const url=new URL(location.href);
    if(url.searchParams.has('car')&&url.searchParams.get('car')!==current){
      url.searchParams.set('car',current);
      try{history.replaceState(history.state,'',url)}catch{}
    }
    try{localStorage.setItem(storage,JSON.stringify(prefs))}catch{}
  };
  function menu(){
    $('series').replaceChildren(...Object.entries(groups).map(([id,title])=>button(title,'family',id,family)));
    $('variants').replaceChildren(...models.filter(k=>cars[k].group===family).map(k=>{
      const b=button(k==='n90-explorer'?'N90 探索版':cars[k].name,'model',k,current);
      b.setAttribute('aria-label',cars[k].name);
      if(k===requested)b.classList.add('pending');return b;
    }));
    $('variants').classList.toggle('sky',family==='sky');
  }
  function swatches(){
    const car=app.yu7,spec=car.fleet;
    const alt=!!spec;
    const title=cars[current].name;
    $('vehicleName').textContent=title;
    identify(app);
    $('paintSwatches').setAttribute('aria-label',title+' 车漆');
    $('wheelOptions').setAttribute('aria-label',title+' 轮毂');
    $('kit').hidden=true;
    if(!alt){
      for(const [id,children] of saved)$(id).replaceChildren(...children);
      app.setPaint(app.settings.p.paint);app.setTrim(app.settings.p.trim);
      return;
    }
    const paint=finish(car.currentPaint);
    $('paintName').textContent=paint.name;$('paintDot').style.background=paint.hex;
    $('paintSwatches').replaceChildren(...spec.colors.map(k=>{
      const f=finish(k),b=button('','paint',k,car.currentPaint);
      b.className='swatch'+(k===car.currentPaint?' is-active':'');
      b.style.setProperty('--swatch',f.hex);b.title=f.name;b.setAttribute('aria-label',f.name);return b;
    }));
    $('trimOptions').replaceChildren(...spec.trims.map(k=>{
      const [name,c,e]=hides[k],b=button(name,'trim',k,car.trimId);
      b.style.setProperty('--trim','linear-gradient(120deg,#'+c.toString(16).padStart(6,'0')+' 58%,#'+e.toString(16).padStart(6,'0')+' 60%)');return b;
    }));
    const kit=kitOptions(car);
    $('kit').hidden=!kit.length;
    $('kit').replaceChildren(...kit.map(([key,name])=>button(name,'kit',key,car.kit)));
    $('wheelOptions').replaceChildren(...spec.wheels.map(k=>{
      const [size,name]=designs[k],b=button(size+'″ '+name,'wheel',k,car.wheelId);
      const inactive=k==='rice'&&!ricePaints.includes(car.currentPaint)||k==='warrior'&&car.kit!=='black';
      b.setAttribute('aria-disabled',String(inactive));
      b.classList.add('rim-text');
      return b;
    }));
    $('tyreSpec').textContent=$('tyreSpec').dataset.spec=spec.note+' · '+(car.nativeRim?'参考模型轮圈':'轮圈按造型拟合');
  }
  function adjust(type,k){
    const car=app.yu7;
    if(type==='paint'){
      color(car,k);
      trimKit(car,'body');wheel(car,car.wheelId);
    }else if(type==='trim'){if(car.fleet.trims.includes(k))car.setTrim(k)}
    else if(type==='kit'){
      if(!kitOptions(car).some(([v])=>v===k))return;
      trimKit(car,k);wheel(car,k==='black'?'warrior':car.wheelId);
    }else wheel(car,k);
    swatches();remember();
  }
  function message(value){
    $('garageStatus').textContent=value;
    $('garageStatus').hidden=!value;
    if(value&&($('vehicle').hidden||$('models').hidden))app.exhibit.message(value);
  }
  async function select(id,reset=false){
    if(!models.includes(id)||!app.isLoaded)return false;
    const ticket=++serial;
    controller?.abort();controller=new AbortController();
    const {signal}=controller;
    const spec=cars[id];
    family=spec.group;requested=current===id?null:id;menu();
    if(current===id&&!reset){message('');return true}
    const curtain=app.passage.begin('car',spec.name,'car');
    const timer=setTimeout(()=>{if(ticket===serial)controller.abort()},45000);
    signal.addEventListener('abort',curtain.cancel,{once:true});
    message('');
    let next=original,raw;
    try{
      if(id!=='yu7'){
        const status=n=>{if(!signal.aborted)curtain.update(n<76?'正在载入车辆':n<99?'正在装配车身':'正在匹配光照')};
        status(0);raw=await loadDraws(id,signal,status);
        signal.throwIfAborted();
        next=new YU7System(new T.Scene());
        await next.mountFleet(id,spec,raw);
        signal.throwIfAborted();
        next.root.name=spec.name;
        const p=prefs[id]||{};
        color(next,p.paint);
        next.setTrim(spec.trims.includes(p.trim)?p.trim:spec.trims[0]);
        trimKit(next,kitOptions(next).some(([k])=>p.kit===k)?p.kit:'body');
        wheel(next,p.wheel);
        status(99);
      }
      signal.throwIfAborted();
      const old=app.yu7;
      next.pixelRatio.value=old.pixelRatio.value;
      next.setSceneLift(app.currentSceneId,old.targetLift);
      next.applyPalette(old.currentPalette,app.currentSceneId);
      next.setMode(app.currentMode,true);next.update(app.elapsed,0);
      next.root.visible=!app.wishes.active;
      old.root.removeFromParent();
      app.scene.add(next.root);app.yu7=next;
      current=id;requested=null;
      if(app.currentMode==='particles')next.replayConvergence();
      menu();swatches();remember();message('');
      if(!app.wishes.active)app.animateCameraTo(app.activeCamKey,true);
      else app.frameExterior();
      if(old!==next)releaseCar(old);
      curtain.commit();
      return true;
    }catch(error){
      curtain.cancel();
      if(next!==original&&next!==app.yu7)releaseCar(next);
      else if(raw&&next===original)releaseDraws(raw);
      if(ticket===serial){
        requested=null;menu();
        message('未能切换到 '+spec.name+'，请点按车型重试');
        console.warn('切换车型失败',error);
      }
      return false;
    }finally{clearTimeout(timer)}
  }
  $('series').onclick=e=>{const id=e.target.closest('[data-family]')?.dataset.family;if(id){family=id;menu()}};
  $('variants').onclick=e=>{const id=e.target.closest('[data-model]')?.dataset.model;if(id)select(id)};
  $('kit').onclick=e=>{const id=e.target.closest('[data-kit]')?.dataset.kit;if(id)adjust('kit',id)};
  menu();
  return {select,adjust,get current(){return current},restore(){
    const query=new URLSearchParams(location.search);
    const id=query.get('car')||prefs.selected;
    if(id&&models.includes(id)&&id!=='yu7')return select(id);
    return Promise.resolve(true);
  },reset(){prefs={};return select('yu7',true)}};
}

