import {album} from './ginger-album.js';
// One animal per application. The camera, the weather and mesh LOD are
// replaceable views of this state. Nothing runs on an independent timer.
const key='yu7.ginger.day.1';
const safe=(n,x)=>Number.isFinite(n)?Math.max(0,Math.min(1,n)):x;
const approach=(n,v,seconds,dt)=>n+(v-n)*-Math.expm1(-dt/seconds);
const activities=new Set(['loaf','nap','wash','sniff','scan','knead','stretch']);
const clampTime=t=>Math.max(0,Math.min(t,86400));
// Clip a sightline to the vehicle's main cabin. A bird behind the
// windscreen cannot become a gaze target just because we know its position.
export function sight(v,b,env,range=Math.sqrt(60)){
  if(!b||!Number.isFinite(b.x)||!Number.isFinite(b.z))return null;
  const dx=b.x-v.x,dz=b.z-v.z;
  if(dx*dx+dz*dz>range*range)return null;
  if(dx*Math.cos(v.yaw)-dz*Math.sin(v.yaw)<-.17*Math.hypot(dx,dz))return null;
  const x=1/(dx||1e-8),z=1/(dz||1e-8);
  const nx=-v.x*x,nz=-v.z*z;
  const enter=Math.max(0,nx-(env?.foot?.x||.94)*Math.abs(x),nz-(env?.foot?.y||2.18)*Math.abs(z));
  const exit=Math.min(1,nx+(env?.foot?.x||.94)*Math.abs(x),nz+(env?.foot?.y||2.18)*Math.abs(z));
  return enter<=exit&&.29+((b.y??0)-.29)*enter<1.39?null:b;
}
export function animal(clock=Date.now){
  let old={};
  try{old=JSON.parse(localStorage.getItem(key))||{}}catch{}
  const now=clock();
  const places={};
  const usable=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<4&&Math.abs(p.z)<6;
  for(const key of ['city','lake']){
    const p=old.places?.[key];
    if(!usable(p))continue;
    const nooks={};
    for(const hour of ['day','dusk','night']){
      const q=p.nooks?.[hour];
      if(usable(q))nooks[hour]={x:q.x,z:q.z};
    }
    places[key]={x:p.x,z:p.z,returns:Math.min(200,Math.max(0,Math.floor(Number(p.returns)||0))),
      meeting:usable(p.meeting)?{x:p.meeting.x,z:p.meeting.z}:null,
      bonds:Math.min(200,Math.max(0,Math.floor(Number(p.bonds)||0))),at:Number.isFinite(p.at)?p.at:0,nooks,
      favourite:usable(p.favourite)?{x:p.favourite.x,z:p.favourite.z}:null};
  }
  const visitNo=Math.min(1e8,Math.max(0,Math.floor(Number(old.visitNo)||0)))+1;
  const charms={};
  for(const id of ['lunar','lantern','moon','boat','xmas','pumpkin','hill','newyear','love','qixi','oops','tongue','birds','dream','tail','miss'])
    if(Number.isInteger(old.charms?.[id])&&old.charms[id]>0&&old.charms[id]<visitNo)charms[id]=old.charms[id];
  const life={visitNo,charms,sleepStyle:Number.isInteger(old.sleepStyle)?old.sleepStyle:-1,bedSide:old.bedSide===1||old.bedSide===-1?old.bedSide:0,album:album(clock,old.album),energy:safe(old.energy,.63),calm:safe(old.calm,.72),interest:safe(old.interest,.66),
    affection:safe(old.affection,.23),saved:now,seen:now,gap:0,attention:null,episodes:0,
    rest:activities.has(old.rest)?old.rest:'',phase:safe(old.phase/90,0)*90,left:safe(old.left/90,0)*90,washSide:old.washSide===-1?-1:1,side:old.side===-1?-1:1,elapsed:0,places,version:2};
  life.recent=p=>p&&clock()>=p.at&&clock()-p.at<120000;
  function recover(seconds){
    const dt=clampTime(seconds);
    life.energy=approach(life.energy,.73,2100,dt);
    life.calm=approach(life.calm,.79,120,dt);
    life.interest=approach(life.interest,.68,630,dt);
    life.affection=approach(life.affection,.32,7200,dt);
    if(dt>70||life.left<=dt)life.rest='';
    else{life.phase+=dt;life.left-=dt}
    life.gap=dt;
  }
  recover((now-(Number.isFinite(old.saved)?old.saved:now))/1000);
  let previous=null;
  function keep(){
    const v=previous?.cat;
    if(!v||!usable(v)||previous.quiet)return;
    const id=previous.city?'city':'lake',p=places[id]??={};
    p.x=v.x;p.z=v.z;p.at=clock();
    if(v.mode==='rest'&&!v.shelter&&(v.company?.pleasure>.23||v.age>26&&v.act==='nap')){
      p.favourite={x:v.x,z:v.z};
      (p.nooks??={})[v.hour||'day']=p.favourite;
    }
  }
  function save(){
    keep();
    const {energy,calm,interest,affection,rest,phase,left,washSide,side}=life;
    life.saved=clock();life.album.remember(previous);
    try{localStorage.setItem(key,JSON.stringify({charms,visitNo,sleepStyle:life.sleepStyle,bedSide:life.bedSide,energy,calm,interest,affection,rest,phase,left,washSide,side,places,album:life.album.data,saved:life.saved}))}catch{}
  }
  life.bind=env=>{
    if(previous!==env){
      if(previous){previous.life=null;previous.detachedAt=clock();save();if(life.rest!=='nap'&&life.rest!=='loaf')life.rest=''}
      previous=env;
      life.attention=null;
      if(env){
        env.life=life;
        if(env.cat){
          env.cat.life=null;
          if(env.detachedAt&&clock()-env.detachedAt>=120000)env.cat.discovery=null;
        }
      }
    }
    const now=clock();
    if(env&&now-life.seen>3000){
      if(env.cat&&now-life.seen>120000)env.cat.discovery=null;
      recover((now-life.seen)/1000);
    }
    if(env)life.seen=now;
    if(env&&now-life.saved>30000)save();
  };
  life.visit=(env,v,brush=false)=>{
    if(!env||!v||!usable(v)||env.quiet)return;
    const p=places[env.city?'city':'lake']??={};
    if(brush||v.time-(v.answered??-100)<12){
      p.bonds=Math.min(200,(p.bonds||0)+1);
      if(!v.shelter&&v.mode==='rest'&&(!p.meeting||brush||p.bonds<3||v.hour==='dusk'))p.meeting={x:v.x,z:v.z};
      life.affection=Math.min(1,life.affection+.022);
    }
    keep();save();
  };
  life.keep=keep;
  life.save=save;
  return life;
}
function remember(v,life){
  life.rest=activities.has(v.act)&&v.mode==='rest'?v.act:'';
  life.phase=Math.max(0,v.time-v.eventAt);
  life.left=Math.max(0,v.next-v.time);
  life.washSide=v.washSide===-1?-1:1;
}
export function resume(v,p){
  const life=v.life;
  const carry=p.savedRest;
  // Never wind a groom back to the instant we zoomed in.
  const passed=Math.max(0,v.time-p.start);
  if(p.annoy>0||v.attend>.14||v.mode!=='rest')return;
  if(p.slept||p.layDown||p.pleasure>.11||v.act==='loaf'||v.act==='nap'){
    v.act=p.slept||v.act==='nap'?'nap':'loaf';
    v.next=v.time+(v.act==='nap'?32:14);v.eventAt=v.time-1;
  }else if(carry&&!p.handled&&p.playAt<0&&carry.left>passed){
    v.act=carry.act;v.next=v.time+carry.left-passed;v.eventAt=v.time-carry.phase-passed;
  }else{
    v.act=p.playAt>0?'sniff':'notice';v.eventAt=v.time;v.next=v.time+3.7;
  }
  if(life){remember(v,life);life.save()}
}
export function vitality(v,e,c,dt){
  v.hour=c.time==='dusk'?'dusk':c.night?'night':'day';
  const life=e.life;
  if(!life)return;
  if(v.life!==life){
    v.life=life;life.episodes++;
    if(life.rest&&!v.outing&&v.mode==='rest'&&!v.company&&e.alarm<.04){
      v.act=life.rest;v.eventAt=v.time-life.phase;v.next=v.time+life.left;v.washSide=life.washSide;
    }
  }
  const p=v.company;
  life.attention=p?.toy?'play':p?.touch?'hand':v.target&&v.watching>0?'bird':null;
  const excited=v.discovery?.weight>.2||!!p?.toy||p?.palm||v.speed>.18;
  const quiet=v.act==='nap'||v.act==='loaf';
  const safe=e.alarm<.07;
  life.elapsed+=dt;
  life.energy=approach(life.energy,excited?.09:quiet?.97:c.night?.23:.38,excited?32:quiet?135:310,dt);
  life.interest=approach(life.interest,excited?.94:quiet?.21:v.watching?.84:.6,16,dt);
  life.calm=approach(life.calm,!safe?.03:p?.annoy?.15:p?.touch?.95:e.wind?.5:.8,safe&&!p?.annoy?11:.53,dt);
  life.affection=approach(life.affection,p?.annoy?0:p?.pleasure>.25?.94:.34,p?.touch?9:315,dt);
  if(p?.touch&&p.focusSide)life.side=p.focusSide;
  if(v.mode==='rest'&&v.act==='nap'&&v.age>26&&!v.shelter&&!v.memNap){
    life.keep?.();v.memNap=true;
  }
  if(p&&p.pleasure>.23&&!p.knownPlace){life.visit?.(e,v,true);p.knownPlace=true}
  if(v.act!=='nap')v.memNap=false;
  if(!p&&!v.paused&&!v.discovery?.engaged)remember(v,life);
  if(!safe||v.mode!=='rest'){v.paused=null;v.birdHold=0;return}
  // A real nearby moving bird may interrupt a wash. Resume the *same*
  // lick after the bird goes away. Store no world pointers between scenes.
  const bird=v.target;
  if(!p&&v.act==='wash'&&bird&&bird!==v.seen&&bird.left>.62&&v.next-v.time>1.06){
    const dx=bird.x-v.x,dz=v.z-bird.z;
    const az=Math.atan2(dz,dx)-v.yaw;
    if(Math.cos(az)>.23&&Math.hypot(dx,dz)<5.3){
      v.paused={phase:v.time-v.eventAt,left:v.next-v.time,at:v.time};
      v.act='notice';v.eventAt=v.time;v.next=v.time+2.95;
      v.birdHold=v.time+1.94;
    }
  }
  if(v.paused){
    if(p)v.paused=null;
    else if(v.time>v.birdHold){
      v.act='wash';v.next=v.time+v.paused.left;v.eventAt=v.time-v.paused.phase;v.paused=null;
    }
  }
  if(!p&&v.act==='wash'&&v.next-v.time<.18)v.washSide=v.washSide||life.side;
}
export function restChoice(b,e,c,a,draw,j){
  const state=b.life;
  const curiosity=state?.interest??.5,energy=state?.energy??.6,relaxed=state?.calm??.8;
  if(b.act==='nap')return 'stretch';
  if(b.act==='wash')return 'scan';
  if(b.act==='knead')return 'loaf';
  const options=[
    ['roll',b.rollSpace&&!e.rain&&!e.snow&&!e.wet&&!b.shelter&&b.time-(b.lastRoll??-90)>77&&energy>.29?.93*relaxed:0],
    ['loaf',.67+(a.temp<12||e.wet?1.2:0)],
    ['wash',relaxed*(e.wet?1.83:1.17)],['knead',.58*relaxed],
    ['nap',(.64+(1-energy)*1.21+(c.night?.62:0))*relaxed],
    ['sniff',.43+curiosity*(e.wind?1.53:.68)],
    ['scan',.58+curiosity*(b.target?1.9:.86)],['stretch',.32],['notice',.29]
  ];
  let sum=0;
  for(const a of options){if(a[0]===b.act||a[0]===b.priorAct)a[1]=0;sum+=a[1]}
  let f=draw(j)*sum;
  return options.find(it=>(f-=it[1])<0)?.[0]||'loaf';
}
