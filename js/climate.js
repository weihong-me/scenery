import {audioState} from './interface.js';
import {skyDate,forecast,visit} from './almanac.js';
const options={
  season:['季节',{auto:'自动',spring:'春',summer:'夏',autumn:'秋',winter:'冬'}],
  time:['时段',{auto:'自动',dawn:'清晨',day:'白天',dusk:'黄昏',night:'夜晚',late:'深夜',cycle:'轮转'}],
  weather:['天气',{auto:'自动',clear:'晴',cloud:'多云',fog:'薄雾',rain:'小雨',storm:'雷雨',snow:'飘雪'}],
  fire:['夜空表演',{off:'关闭',soft:'浪漫',show:'盛典',auto:'自动'}],
  festival:['节日',{auto:'跟随日期',none:'无',newyear:'元旦',lunar:'春节',lantern:'元宵',love:'情人节',qing:'清明',boat:'端午',qixi:'七夕',moon:'中秋',hill:'重阳',national:'国庆',pumpkin:'万圣节',xmas:'圣诞'}]
};
const defaults={world:'orrery',season:'auto',time:'auto',weather:'auto',fire:'auto',festival:'auto',music:64,ambience:75,eco:false,idle:true,awake:true,cover:false,paint:'titanium',trim:'blue',wheel:'diamond'};
const key='yu7.seasons.1';
// Hong Kong Observatory annual conversion tables. Use the local civil date
// even on systems whose Intl uses a different zone for Chinese month starts.
// https://www.hko.gov.hk/tc/gts/time/conversion.htm
const holidays={
  2024:[210,224,610,810,917,1011,404],
  2025:[129,212,531,829,1006,1029,404],
  2026:[217,303,619,819,925,1018,405],
  2027:[206,220,609,808,915,1008,405],
  2028:[126,209,528,826,1003,1026,404],
  2029:[213,227,616,816,922,1016,404],
  2030:[203,217,605,805,912,1005,405],
  2031:[123,206,624,824,1001,1024,405],
  2032:[211,225,612,812,919,1012,404],
  2033:[131,214,601,801,908,1001,404],
  2034:[219,305,620,820,927,1020,405],
  2035:[208,222,610,810,916,1009,405],
  2036:[128,211,530,828,1004,1027,404],
  2037:[215,301,618,817,924,1017,404],
  2038:[204,218,607,807,913,1007,405],
  2039:[124,207,527,826,1002,1026,405],
  2040:[212,226,614,814,920,1014,404],
};
export function festival(date){
  const md=(date.getMonth()+1)*100+date.getDate();
  const fixed={101:'newyear',214:'love',1001:'national',1031:'pumpkin',1224:'xmas',1225:'xmas',1231:'newyear'};
  const row=holidays[date.getFullYear()];
  if(row){
    const ny=new Date(date.getFullYear(),Math.floor(row[0]/100)-1,row[0]%100);
    const day=Math.round((new Date(date.getFullYear(),date.getMonth(),date.getDate())-ny)/86400000);
    if(day>=-1&&day<=6)return 'lunar';
    return ['lunar','lantern','boat','qixi','moon','hill','qing'][row.indexOf(md)]||fixed[md]||'none';
  }
  // Gregorian approximation of the April solar term for 2001–2099.
  const y=date.getFullYear()%100;
  if(md===400+Math.floor(y*.2422+4.81)-Math.floor(y/4))return 'qing';
  try{
    const fmt=new Intl.DateTimeFormat('en-u-ca-chinese',{month:'numeric',day:'numeric'});
    if(fmt.resolvedOptions().calendar==='chinese'){
      const parts=Object.fromEntries(fmt.formatToParts(date).map(x=>[x.type,x.value]));
      const d=Number(parts.month)*100+Number(parts.day);
      if(d>=101 && d<=107)return 'lunar';
      if(d===1229||d===1230){
        const next=new Date(date.getFullYear(),date.getMonth(),date.getDate()+1,12);
        const p=Object.fromEntries(fmt.formatToParts(next).map(x=>[x.type,x.value]));
        if(+p.month===1&&+p.day===1)return 'lunar';
      }
      const holiday={115:'lantern',505:'boat',707:'qixi',815:'moon',909:'hill'}[d];
      if(holiday)return holiday;
    }
  }catch{}
  return fixed[md]||'none';
}

function occasion(date,active,automatic){
  if(active!=='none')return {decor:active,festivalGain:1};
  if(automatic){
    for(const offset of [1,-1,2]){
      const other=new Date(date.getFullYear(),date.getMonth(),date.getDate()+offset,12);
      const id=festival(other);
      if(!['none','qing'].includes(id))return {decor:id,festivalGain:offset===1?.55:offset===2?.24:.32};
    }
  }
  return {decor:'none',festivalGain:0};
}
export function resolveClimate(p,date=new Date(),elapsed=0){
  const month=date.getMonth();
  const localSeason=['winter','spring','summer','autumn'][Math.floor(((month+1)%12)/3)];
  const season=p.season==='auto'?localSeason:p.season;
  // A manual season is a different calendar. Suppress both today's
  // decorations and the early/late preview in that other season.
  const follow=p.festival==='auto'&&season===localSeason;
  const sky=skyDate(p,date,season,elapsed),time=sky.time;
  const night=time==='night'||time==='late';
  const event=follow?festival(date):p.festival==='auto'?'none':p.festival;
  const weather=p.weather==='auto'?forecast(sky,season,event):p.weather;
  const canFire=night&&['clear','cloud'].includes(weather)&&event!=='qing'&&p.fire!=='off';
  const fire=!canFire?'off':p.fire!=='auto'?p.fire:
    ['lunar','lantern','newyear','national'].includes(event)?'show':['qixi','love','xmas','boat','moon','hill','pumpkin'].includes(event)?'soft':'off';
  return {season,time,night,event,weather,fire,sky,...occasion(date,event,follow),canFire,automaticFire:p.fire==='auto',eco:p.eco,cover:p.cover};
}

export function setEnvironment(p,id,value){
  if(id==='season'&&p.season!==value){
    // A deliberately selected theme can be previewed in any season until
    // the next season choice. Respect a persistent “no festivals” choice.
    if(p.festival!=='none')p.festival='auto';
    p.cover=false;
    if(p.weather==='snow'&&value!=='winter')p.weather='auto';
  }
  p[id]=value;
}

// Environment overrides live only until reload. Keep display and audio preferences.
export function savedPreferences(p){
  return Object.fromEntries(Object.entries(p).filter(([k])=>k in defaults&&!(k in options)&&k!=='cover'));
}

export function environmentUI(app){
  const p={...defaults};
  try{Object.assign(p,savedPreferences(JSON.parse(localStorage.getItem(key))||{}))}catch{}
  const el=id=>document.getElementById(id);
  const panel=el('environment'),toggle=el('climateToggle'),restore=el('autoClimate');
  const quick=el('quickClimate'),extra=el('extraClimate');
  const save=()=>{try{localStorage.setItem(key,JSON.stringify(savedPreferences(p)))}catch{}};
  let storage;
  try{storage=localStorage}catch{}
  const session=visit(storage,crypto.getRandomValues(new Uint32Array(1))[0]);
  const resolve=overrides=>({...resolveClimate({...p,...overrides},new Date(),performance.now()/1000),...session});
  const inputs={};
  function choices(id,keys,parent,label=options[id][0]){
    const row=document.createElement('div');
    row.className='choice';
    row.id='env-'+id;
    row.setAttribute('role','group');
    row.setAttribute('aria-label',label);
    row.innerHTML='<span>'+label+'</span>';
    for(const value of keys){
      const btn=document.createElement('button');
      btn.textContent=options[id][1][value];
      btn.dataset.option=id;
      btn.dataset.value=value;
      btn.onclick=()=>change(id,value);
      row.append(btn);
    }
    parent.append(row);
  }
  for(const id of ['season','time','weather'])choices(id,Object.keys(options[id][1]),quick);
  const festivalRow=document.createElement('label');
  festivalRow.id='env-festival';festivalRow.textContent='节日';
  const select=document.createElement('select');
  for(const [id,name] of Object.entries(options.festival[1]))select.add(new Option(name,id));
  select.onchange=()=>change('festival',select.value);
  festivalRow.append(select);quick.append(festivalRow);
  choices('fire',['auto','soft','show','off'],extra);
  for(const [id,name] of [['cover','立即积满雪'],['music','背景音乐'],['ambience','环境与互动'],['idle','10 秒后收起界面'],['awake','静赏时保持亮屏'],['eco','省电模式']]){
    const label=document.createElement('label');
    const slider=typeof defaults[id]==='number';
    label.textContent=name;
    const input=document.createElement('input');
    input.type=slider?'range':'checkbox';
    input.id='pref-'+id;
    inputs[id]=input;
    input.oninput=()=>change(id,slider?Number(input.value):input.checked);
    label.append(input);
    (id==='cover'?extra:el('preferences')).append(label);
  }
  const help=document.createElement('small');
  extra.append(help);
  const muted=document.createElement('small');
  muted.textContent='两项音量均为零，向右滑动可调高音量。';
  el('pref-ambience').parentElement.after(muted);
  function volumes(){
    app.audio.volumes(p.music,p.ambience);
    muted.hidden=!!(p.music||p.ambience);
    audioState(app);
  }
  const icons={
    rain:'M5 15a4 4 0 0 1-1-7 7 7 0 0 1 13-1 4.5 4.5 0 0 1 1 9h-1M8 15l-1 4m5-3-1 5m5-6-1 4',
    storm:'M5 15a4 4 0 0 1-1-7 7 7 0 0 1 13-1 4.5 4.5 0 0 1 1 9h-1M13 11l-4 5h5l-4 6',
    snow:'M12 2v20M3 7l18 10M3 17l18-10M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4m10 14-1-4 4-1M4 14l4 1-1 4M17 5l-1 4 4 1',
    fog:'M4 6h13M2 10h20M5 14h14M3 18h13',
    cloud:'M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13-1 5.5 5.5 0 0 1 0 11Z',
    moon:'M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z',
    clear:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0'
  };
  function sync(){
    for(const [id,input] of Object.entries(inputs)){
      if(input.type==='range')input.value=p[id];else input.checked=p[id];
    }
    select.value=p.festival;
    for(const b of panel.querySelectorAll('[data-option]'))
      b.setAttribute('aria-pressed',String(b.dataset.value===p[b.dataset.option]));
    restore.disabled=Object.keys(options).every(k=>p[k]==='auto')&&!p.cover;
    restore.textContent=restore.disabled?'已自动':'恢复自动';
  }
  let last='',idleTimer;
  function refresh(force=false){
    if(app.wishes?.active)return;
    const studio=app.currentSceneId==='orrery';
    const c=studio?null:resolve(app.previewClimate);
    const signature=JSON.stringify(c&&{...c,sky:undefined})+app.currentSceneId;
    if(!force&&last===signature){
      if(c&&app.climate)app.climate.sky=c.sky;
      return;
    }
    last=signature;
    sync();
    toggle.hidden=studio;
    if(studio){
      panel.hidden=true;toggle.setAttribute('aria-expanded','false');
      delete document.documentElement.dataset.light;
    }else{
      document.documentElement.dataset.light=c.night?'night':'day';
      const names=['season','time','weather'].map(k=>options[k][1][c[k]]);
      if(c.event!=='none')names.push(options.festival[1][c.event]);
      if(restore.disabled)names.unshift('自动');
      toggle.querySelector('span').textContent=names.join(' · ');
      toggle.querySelector('path').setAttribute('d',icons[c.night&&c.weather==='clear'?'moon':c.weather]);
      toggle.setAttribute('aria-label','时光与天气 '+names.join(' '));
      prior=-1;
      inputs.cover.parentElement.hidden=c.weather!=='snow'&&c.season!=='winter';
      el('env-fire').hidden=!c.night||c.event==='qing';
      const tips=['自动天气按季节模拟。'];
      if(p.time==='cycle')tips.push('每 32 秒切换时段。');
      if(c.weather==='snow')tips.push('雪量随时间变化，车身和地面会逐渐积雪。');
      if(!el('env-fire').hidden){
        if(c.canFire)tips.push(c.fire==='off'?'轻点夜空可放烟花。':'无人机与烟花自动联演，轻点夜空可加放烟花。');
        if(!['clear','cloud'].includes(c.weather))tips.push('雨雪雾中暂停空中表演，天气转晴后恢复。');
      }
      help.textContent=tips.join('');
    }
    volumes();
    app.applyClimate(c);
  }
  function change(id,value){
    if(id in options||id==='cover')app.previewClimate=undefined;
    setEnvironment(p,id,value);
    save();wake();
    if(id==='music'||id==='ambience'){volumes();return}
    if(id==='eco')app.handleResize();
    if(id!=='idle'&&id!=='awake')refresh(true);
  }
  restore.onclick=()=>{
    app.previewClimate=undefined;
    for(const k of Object.keys(options))p[k]='auto';
    p.cover=false;
    refresh(true);wake();
  };
  function reset(){
    app.previewClimate=undefined;
    Object.assign(p,defaults);
    app.closePanels();
    app.exhibit.cancelPending();
    if(app.autoRotate)app.toggleAutoRotate();
    app.setMode('showcase');
    app.garage?.reset();
    app.setPaint(p.paint);
    app.setTrim(p.trim);
    app.applyScene(p.world,false);
    app.animateCameraTo('hero',true);
    app.handleResize();
    if(app.audio.enabled)app.toggleAudio();
    save();wake();
  };
  function wake(){
    document.body.classList.remove('idle');
    clearTimeout(idleTimer);
    if(p.idle&&app.isLoaded)idleTimer=setTimeout(()=>{
      if(p.idle&&!app.companion?.current&&!document.querySelector('.tray:not([hidden]),dialog[open]')&&!document.body.classList.contains('hud-hidden'))
        document.body.classList.add('idle');
      else wake();
    },10000);
  }
  document.addEventListener('pointerdown',wake);
  document.addEventListener('pointerup',wake);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!app.still){wake();refresh()}});
  let minute=-1;
  setInterval(()=>{
    const now=Math.floor(Date.now()/60000);
    if(app.still||app.currentSceneId==='orrery'||document.hidden||(p.time!=='cycle'&&now===minute))return;
    minute=now;refresh();
  },1000);
  wake();
  const snowKey=panel.querySelector('[data-option="weather"][data-value="snow"]');
  let prior=-1;
  function snowLevel(level){
    if(level===prior)return;
    prior=level;
    const name=['飘雪','小雪','中雪','大雪'][level];
    snowKey.textContent=name;
    toggle.querySelector('span').textContent=toggle.querySelector('span').textContent.replace(/飘雪|小雪|中雪|大雪/,name);
    toggle.setAttribute('aria-label','时光与天气 '+toggle.querySelector('span').textContent);
  }
  return {p,save,refresh,resolve,wake,snowLevel,reset};
}
