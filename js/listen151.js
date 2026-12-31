import {SkySound} from './sky-sound.js';
// Playback of curated recordings only. All clocks below are AudioContext seconds.
import {tracks,banks} from './library151.js';

const root='./assets/listen151/';
const clip=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const readers=new Map();
function decode(bytes,rate){
  if(!readers.has(rate))readers.set(rate,new OfflineAudioContext(2,1,rate));
  return readers.get(rate).decodeAudioData(bytes);
}
function ramp(ctx,dest,initial=0){
  const g=ctx.createGain();g.gain.value=initial;g.connect(dest);return g;
}
function fade(g,val,now,seconds=.12){
  g.gain.cancelScheduledValues(now);
  g.gain.setTargetAtTime(val,now,seconds);
}

// Recent history is bounded, deliberately excludes personal text and playback data.
export class Choices {
  constructor(draw=Math.random){
    this.draw=draw;
    try{this.past=JSON.parse(localStorage.getItem('yu7.listening.151'))||{}}catch{this.past={}}
    if(typeof this.past!=='object'||Array.isArray(this.past))this.past={};
    this.hits={};
  }
  pick(key,items,persist=false){
    if(!items.length)return;
    const list=persist?this.past:this.hits;
    const last=Array.isArray(list[key])?list[key]:[];
    const recent=last.filter(i=>items.includes(i)).slice(0,Math.min(3,items.length-1));
    const pool=items.filter(i=>!recent.includes(i));
    const value=pool[Math.floor(this.draw()*pool.length)];
    list[key]=[value,...recent].slice(0,3);
    if(persist)try{localStorage.setItem('yu7.listening.151',JSON.stringify(this.past))}catch{}
    return value;
  }
}

// Two slices per continuous strand. Each 160 ms crossfade uses identical source
// samples. Requests are plain files so the player also works without HTTP Range.
class Strand {
  constructor(stage,id,to,volume,role){
    this.stage=stage;this.id=id;this.role=role;
    this.ctx=stage.ctx;this.bus=ramp(this.ctx,to);
    this.volume=volume;this.playing=new Set();
    const [frames,count,loop]=tracks[id];
    this.frames=frames;this.count=count;this.loop=loop;
    this.cursor=loop?Math.floor(Math.random()*count):0;
    this.started=false;this.next=0;
    this.pump();
  }
  pump(){
    const now=this.ctx.currentTime;
    if(this.dead||this.request||this.ready||this.stage.hidden)return;
    if(this.ended){
      if(now>=this.next)this.stage.finish(this);
      return;
    }
    if(this.next>now+3.6||this.retry>now)return;
    const controller=this.request=new AbortController();
    const i=this.cursor;
    fetch(root+this.id+'-'+i+'.bank',{signal:controller.signal,priority:this.started?'low':'auto'})
    .then(r=>{if(!r.ok)throw Error(String(r.status));return r.arrayBuffer()})
    .then(b=>decode(b,32000)).then(b=>{
      if(this.dead)return;
      this.request=null;
      this.ready=b;
      this.stage.tick();
    }).catch(()=>{
      if(this.dead)return;
      this.request=null;
      if((this.failures=(this.failures||0)+1)>2)this.stage.finish(this);
      else this.retry=this.ctx.currentTime+this.failures*1.7;
    });
  }
  play(){
    if(!this.ready||this.dead||this.stage.hidden)return;
    const ctx=this.ctx,now=ctx.currentTime,i=this.cursor;
    const b=this.ready;
    const t=Math.max(this.next,now+.018);
    const dt=(Math.round((i+1)*this.frames/this.count)-Math.round(i*this.frames/this.count))/32000;
    const n=ctx.createBufferSource(),g=ramp(ctx,this.bus);
    const overlap=Math.max(0,Math.min(.16,b.duration-dt));
    const gap=t-this.next>.02;
    n.buffer=b;n.connect(g);
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(1,t+(this.started&&!gap?.16:.065));
    g.gain.setValueAtTime(1,t+dt-(overlap<.02?.025:0));
    g.gain.linearRampToValueAtTime(0,t+dt+overlap);
    n.onended=()=>{this.playing.delete(n);n.disconnect();g.disconnect()};
    this.playing.add(n);n.start(t,0,dt+overlap);
    this.next=t+dt;this.ready=null;this.failures=0;
    this.cursor=(i+1)%this.count;
    if(!this.loop&&!this.cursor)this.ended=true;
    if(this.started&&gap)this.stage.stats.late++;
    if(!this.started){this.started=true;this.stage.arrive(this)}
    this.stage.stats.segments++;
    if(this.role==='field'&&this.loop&&this.cursor===0&&['shore','cove'].includes(this.id))
      this.stage.swapAt=this.next-1.65;
  }
  retire(sec=.18){
    if(this.dead)return;
    this.dead=true;this.ready=null;this.request?.abort();
    fade(this.bus,0,this.ctx.currentTime,sec);
    for(const n of this.playing)n.stop(this.ctx.currentTime+5*sec+.1);
    setTimeout(()=>this.bus.disconnect(),(5*sec+.2)*1000);
  }
}

function musicList(id,c){
  const night=c.night||c.time==='late',cold=c.season==='winter'||c.weather==='snow';
  if(id==='orrery')return ['studio','bloom'];
  const festive=['lunar','newyear','lantern','boat'].includes(c.event);
  const romance=['love','qixi'].includes(c.event);
  const quiet=['moon','hill','qing'].includes(c.event);
  const base=id==='cyberpunk'?['city',night?'studio':'bloom']:
    cold?['winter','lake']:['rain','storm','fog'].includes(c.weather)?['lake','bloom']:c.season==='spring'?['bloom','lake']:
      c.season==='summer'&&!night?['lake','festive']:['lake','bloom'];
  const head=c.event==='xmas'?'winter':festive?'festive':romance?'bloom':
    quiet?'lake':c.event==='pumpkin'?'city':null;
  return [...new Set([head,...base].filter(k=>tracks[k]))];
}

export class RecordingStage {
  constructor(mix){
    this.m=mix;this.e=mix.engine;this.ctx=mix.ctx;this.choices=this.e.choices;
    this.music=ramp(this.ctx,mix.music,1);this.field=ramp(this.ctx,mix.air,1);
    this.contact=ramp(this.ctx,mix.air,1);
    this.sky=new SkySound(this);
    this.slots={};this.queue={};this.files=new Map();this.voices=new Set();
    this.stats={segments:0,late:0,events:0,peak:0,rejected:0,byKind:{},delays:[],passes:0,changes:0};
    this.silentUntil=0;
  }
  get hidden(){return typeof document!=='undefined'&&document.hidden}
  request(id,path,rate=24000,attempt=0){
    if(this.files.has(id))return;
    const token={controller:new AbortController()};
    this.files.set(id,token);
    fetch(path,{signal:token.controller.signal,priority:id==='touch'?'auto':'low'})
      .then(r=>{if(!r.ok)throw Error(String(r.status));return r.arrayBuffer()})
      .then(b=>decode(b,rate)).then(buffer=>{
        if(this.files.get(id)!==token||this.dead)return;
        token.buffer=buffer;
        if(id==='ginger143'||id==='ariadne'||id==='silas'){
          let peak=.001;const d=buffer.getChannelData(0);
          for(let j=0;j<d.length;j++)peak=Math.max(peak,Math.abs(d[j]));
          this.e[id+'Level']=Math.min(12,.78/peak);
          this.e[id]=buffer;
        }
        if(id==='shellBuffer')this.e.shellBuffer=buffer;
      }).catch(()=>{
        // Retry a lost packet only while its scene and material are wanted.
        // A late download must never replay the original interaction.
        if(this.dead||this.files.get(id)!==token)return;
        token.failed=true;
        if(attempt<2){
          token.retryAt=this.ctx.currentTime+(attempt?6:1.4);
          token.retry=()=>{
            this.files.delete(id);
            this.request(id,path,rate,attempt+1);
          };
        }
      });
  }
  release(k){
    const f=this.files.get(k);if(!f)return;
    f.controller.abort();this.files.delete(k);
    if(this.e[k]===f.buffer)this.e[k]=null;
  }
  cache(){
    const e=this.e,c=e.climate,ambient=e.levels[1]&&this.m.id!=='orrery';
    const wants=new Set();
    const add=(id,path=root+id+'.bank',rate)=>{wants.add(id);this.request(id,path,rate)};
    if(ambient){
      add('touch');
      if(this.catReady||this.ctx.currentTime>=this.detailAt)add('ginger143','./assets/field/ginger143.dat');
      if(this.ctx.currentTime>=this.detailAt){
        add('life');add('ariadne','./assets/field/ariadne.dat');
        if(this.m.id==='cyberpunk'){
          add('train');
          if(this.wetUntil>this.ctx.currentTime||['rain','storm'].includes(c.weather))add('wake');
        }
        if(c.weather==='storm')add('thunder');
        if(c.weather==='snow'||c.season==='winter')add('frost');
        if(c.event==='xmas')add('holiday');
        if(c.season==='summer'&&c.night&&!['snow','storm','rain'].includes(c.weather))add('nature');
        if(this.m.id==='xianxia')add('boat');
        add('breath');
      }
      if(e.wish?.plan.medium==='drones')add('formation');
      if(e.wishFire||c.fire&&c.fire!=='off'||this.manualUntil>this.ctx.currentTime){
        add('shellBuffer','./assets/shells-108.dat');add('ember');
      }
    }
    this.sky.assets(add);
    for(const k of this.files.keys())if(!wants.has(k))this.release(k);
  }
  route(role,id,bus,vol){
    if(this.queue[role]?.id===id&&id)return;
    this.queue[role]?.retire(.04);delete this.queue[role];
    const cur=this.slots[role];
    if(!id){cur?.retire(.12);delete this.slots[role];return}
    if(cur?.id===id)return;
    if(tracks[id])this.queue[role]=new Strand(this,id,bus,vol,role);
  }
  arrive(s){
    if(this.queue[s.role]!==s)return;
    const old=this.slots[s.role];old?.retire(s.role==='music'?1.17:.55);
    this.slots[s.role]=s;delete this.queue[s.role];
    fade(s.bus,s.volume,this.ctx.currentTime,old?s.role==='music'?1.45:.7:s.role==='field'?.36:.19);
    this.stats.changes++;
  }
  finish(s){
    if(this.slots[s.role]===s)delete this.slots[s.role];
    if(this.queue[s.role]===s)delete this.queue[s.role];
    if(s.role==='music')this.silentUntil=this.ctx.currentTime+30+60*Math.random();
    if(s.role==='field'&&s.failures>2)this.fieldRetry=this.ctx.currentTime+15;
    s.retire(.15);
  }
  configure(){
    const e=this.e,c=e.climate,m=this.m;
    const ambient=e.levels[1]&&m.id!=='orrery';
    this.detailAt??=this.ctx.currentTime+1.4;
    if(['rain','storm'].includes(c.weather))this.wetUntil=this.ctx.currentTime+35;
    const mood=[c.season,c.event,c.night].join('/');
    if(this.mood&&mood!==this.mood&&e.levels[0]&&!e.wish){
      this.moodAt=this.ctx.currentTime+2.8;
      if(this.mood.split('/')[1]!==String(c.event))this.silence('jingle');
    }
    this.mood=mood;
    this.cache();
    if(!e.levels[0]){this.route('music');this.route('wish')}
    const weather=['rain','storm'].includes(c.weather)?'rain':m.id==='xianxia'?
      (this.slots.field?.id==='cove'?'cove':'shore'):'town';
    this.route('field',ambient?weather:null,this.field,.135);
    if(this.slots.field?.id==='rain'&&weather!=='rain')this.silence('drop');
    if(!ambient){
      for(const n of this.voices)n.stop(this.ctx.currentTime+.1);
      this.stopRail();
    }
    this.tick();
  }
  tick(){
    if(this.dead||this.hidden)return;
    const e=this.e,now=this.ctx.currentTime;
    for(const token of this.files.values())if(token.retryAt<=now)token.retry();
    if(this.fieldRetry&&now>=this.fieldRetry){
      this.fieldRetry=0;
      if(!this.slots.field&&!this.queue.field&&e.levels[1])return this.configure();
    }
    if(this.detailAt<=now&&!this.details){
      this.details=true;this.cache();
    }
    if(this.wetUntil&&now>=this.wetUntil){this.wetUntil=0;this.cache()}
    if(this.moodAt&&now>this.moodAt&&!e.wish&&e.levels[0]){
      this.moodAt=0;
      const list=musicList(this.m.id,e.climate);
      if(this.slots.music&&this.slots.music.id!==list[0]){
        this.route('music',this.choices.pick('music/'+this.m.id,[list[0]],true),this.music,1.15);
      }
    }
    if(e.levels[0]&&!e.wish&&!this.slots.music&&!this.queue.music&&now>=this.silentUntil){
      const list=musicList(this.m.id,e.climate);
      const key='music/'+this.m.id;
      const id=this.choices.past[key]?.length?this.choices.pick(key,list,true):this.choices.pick(key,list.slice(0,1),true);
      this.route('music',id,this.music,1.15);
    }
    for(const s of [...Object.values(this.queue),...Object.values(this.slots)]){
      s.play();s.pump();
    }
    if(this.swapAt&&now>this.swapAt){
      this.swapAt=0;
      const cur=this.slots.field?.id;
      if(!this.queue.field&&['shore','cove'].includes(cur))
        this.route('field',cur==='shore'?'cove':'shore',this.field,.125);
    }
    if(this.manualUntil&&this.manualUntil<now){this.manualUntil=0;this.cache()}
    if(this.releaseAt&&now>this.releaseAt&&!e.wish){
      fade(this.music,1,now,.52);this.releaseAt=0;
    }
  }
  focus(amount=.79,duration=.53){
    if(this.e.wish)return;
    const now=this.ctx.currentTime;
    if(!this.releaseAt)fade(this.music,amount,now,.055);
    this.releaseAt=now+duration;
  }
  wish(plan){
    const now=this.ctx.currentTime;
    this.route('wish');
    this.silence('rotors');
    if(plan){
      this.silence('bird');this.silence('insect');
      for(const kind of ['metal','glass','rubber','jingle'])this.silence(kind);
    }
    this.cache();
    fade(this.music,plan?.1:1,now,plan?.22:.68);
    if(plan&&this.e.levels[0])this.route('wish','wish',this.m.music,1.15);
  }
  silence(kind){
    for(const n of this.voices)if(n.kind===kind){
      fade(n.out,0,this.ctx.currentTime,.018);n.stop(this.ctx.currentTime+.1);
    }
  }
  budget(priority){
    const limit=this.e.wish||this.e.climate.fire==='show'?16:12;
    if(this.voices.size<limit-(priority<2?2:0))return true;
    const old=[...this.voices].find(v=>v.priority<priority);
    if(!old){this.stats.rejected++;return false}
    fade(old.out,0,this.ctx.currentTime,.005);
    old.stop(this.ctx.currentTime+.028);this.voices.delete(old);
    return true;
  }
  emit(kind,p,level,priority=1,rate=1,cut=15500,bank='touch'){
    const f=this.files.get(bank)?.buffer,rows=banks[bank]?.[kind];
    if(!f||!rows||level<.0006||!this.e.levels[1]||this.dead||!this.budget(priority))return false;
    const ctx=this.ctx,t=Math.max(ctx.currentTime+.002,p.t);
    const [offset,len]=this.choices.pick(kind,rows);
    const src=ctx.createBufferSource(),pan=ctx.createStereoPanner(),g=ramp(ctx,this.contact,0);
    src.buffer=f;src.playbackRate.value=clip(rate*(.977+Math.random()*.046),.7,1.28);
    pan.pan.value=clip(p.pan,-.94,.94);
    if(p.endPan!=null)pan.pan.linearRampToValueAtTime(clip(p.endPan,-.94,.94),t+len);
    if(cut<14000){
      const b=ctx.createBiquadFilter();b.frequency.value=clip(cut,720,ctx.sampleRate*.45);
      b.Q.value=.48;src.connect(b);b.connect(pan);
    }else src.connect(pan);
    pan.connect(g);
    const end=t+len/src.playbackRate.value;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.002);
    g.gain.setValueAtTime(level,Math.max(t+.003,end-.018));g.gain.linearRampToValueAtTime(0,end);
    this.voices.add(src);src.kind=kind;src.priority=priority;src.out=g;
    src.onended=()=>{this.voices.delete(src);src.disconnect();pan.disconnect();g.disconnect()};
    src.start(t,offset,len);
    this.stats.peak=Math.max(this.stats.peak,this.voices.size);
    this.stats.events++;this.stats.byKind[kind]=(this.stats.byKind[kind]||0)+1;
    if(priority>1&&level>.026)this.focus();
    return true;
  }

  contactAt(s,p,e,state,snow){
    const cat=e.cat,kind=s.kind,wet=s.wet??e.wet;
    const soft=s.rug;
    const damp=snow>.15&&!soft;
    const mat=soft?'cushion':damp?'snow':wet?'wet':'stone';
    const dist=1/(1+.084*Math.max(0,p.range-1)**1.4);
    const near=clip(s.gain,0,1.6)*p.gain*(.095+.94*dist)*(1-.32*state.rain);
    const cut=soft?4400:damp?3100:wet?7300:10100;
    const sound=(key,v,r=1,bank='touch',priority=2)=>this.emit(key,p,v*near,priority,r,cut*(.54+.46*dist),bank);
    if(kind==='pad'||kind==='pat'){
      if(!sound(kind==='pat'&&!soft?'palm':mat,kind==='pat'?.24:.195,clip(s.tone,.79,1.12),mat==='snow'?'frost':'touch')&&mat==='snow')sound('cushion',.095);
    }else if(kind==='flop'){
      sound('settle',.25,.9);if(!soft)sound(mat,.123,.78,mat==='snow'?'frost':'touch');
    }else if(kind==='ornament'){
      if(!s.event||s.event!==e.event)return;
      const type={lunar:'silk',lantern:'paper',boat:'silk',moon:'seed',newyear:'paper',hill:'leaf',qixi:'silk',love:'silk',pumpkin:'palm',xmas:'cushion'}[s.event];
      if(type)sound(type,.21,s.tone,type==='paper'||type==='leaf'?'life':'touch');
      if(s.event==='xmas'&&this.ctx.currentTime>(this.nextChime||0)){
        this.nextChime=this.ctx.currentTime+.79;
        this.emit('jingle',{...p,t:p.t+.051},.093*near,2,1,11200,'holiday');
      }
    }else if(kind==='petal'||kind==='rustle'||kind==='flutter'){
      if(soft){sound('cushion',.19);return}
      if(s.blade==='Peach'&&kind==='petal'&&s.gain<.52)return;
      const leaf=s.blade==='Russet'||this.e.climate.season==='autumn';
      sound(leaf?'leaf':'paper',(leaf?.14:.058)*(wet?.39:1),s.tone,'life',1);
    }else if(kind==='sniff'){
      if(p.range<5)sound('sniff',.12);
    }else if(kind==='fur'||kind==='lick'){
      if(p.range<9)sound(kind==='lick'?'wet':'silk',kind==='lick'?.055:.157,s.tone);
    }else if(kind==='drip'||kind==='plink'||kind==='splash'||kind==='water'){
      const splash=kind==='splash'||kind==='water';
      // Most falling water merges with the continuous wash. Reserve a clear
      // bubble transient for an occasional entrained drop or the paw itself.
      const small=kind==='drip'&&(s.gain<.44||p.t<(this.nextBubble||0));
      if(kind==='drip'&&!small)this.nextBubble=p.t+1.2+Math.random()*2.1;
      const level=splash?.187:small?.049:kind==='plink'?.118:.078;
      this.emit(splash?'puddle':small?'wet':'drop',p,level*s.gain*p.gain,2,s.tone,small?5200:9400);
    }else if(kind==='bean'||kind==='seed')sound('seed',.125,s.tone);
    else if(kind==='wing')this.emit('wing',p,.092*p.gain,1,.95,6300,'life');
  }
  train(x,strength,range,time){
    if(x<0||!Number.isFinite(range)||!this.e.levels[1]){this.stopRail();return}
    const ctx=this.ctx,now=ctx.currentTime;
    const f=this.files.get('train')?.buffer;
    if(!f)return;
    if(!this.rail){
      const n=ctx.createBufferSource(),pan=ctx.createStereoPanner(),tone=ctx.createBiquadFilter(),amp=ramp(ctx,pan);
      tone.frequency.value=1600;pan.connect(this.m.air);
      n.buffer=f;n.connect(tone);tone.connect(amp);
      const delay=ctx.createDelay(.24);delay.delayTime.value=.088;
      const bounce=ctx.createStereoPanner();amp.connect(delay);delay.connect(ramp(ctx,bounce,.19));bounce.connect(this.m.air);
      n.loop=true;n.loopStart=9;n.loopEnd=14;
      n.start(now+range/343,strength>.38?7:3.4);
      this.rail={n,pan,amp,tone,bounce,time,range};this.stats.passes++;
    }
    const r=this.rail,dt=time-r.time,dr=range-r.range;
    const v=dt>0&&dt<.45&&Math.abs(dr/dt)<18?dr/dt:0;
    const pan=clip(x*2-1,-1,1),far=['snow','fog'].includes(this.e.climate.weather);
    r.time=time;r.range=range;
    r.n.playbackRate.setTargetAtTime(343/(343+v),now,.15);
    r.pan.pan.setTargetAtTime(.85*pan,now,.11);
    r.bounce.pan.setTargetAtTime(-.54*pan,now,.16);
    r.tone.frequency.setTargetAtTime((1650+5500*strength)*(far?.64:1),now,.28);
    r.amp.gain.setTargetAtTime((this.e.climate.time==='late'?.125:.19)*strength*(1-.42*pan*pan),now,.24);
  }
  stopRail(){
    const r=this.rail;if(!r)return;
    const t=this.ctx.currentTime;this.rail=null;
    fade(r.amp,0,t,.29);r.n.loop=false;r.n.stop(t+1.65);
    r.n.onended=()=>{r.n.disconnect();r.pan.disconnect();r.bounce.disconnect()};
  }
  ambience(state,camera,at,now,snow){
    const e=state.ecology,c=this.e.climate,city=this.m.id==='cyberpunk';
    const gust=clip(state.wind+.35*(state.gust||0)),rain=clip(state.rain);
    const night=c.time==='late',open=!this.e.wish&&this.e.levels[1];
    const field=this.slots.field;
    if(field){
      const v=field.id==='rain'?.032+.092*rain:city?.047+.043*state.traffic:.091+.069*gust;
      field.bus.gain.setTargetAtTime(v*(night?.73:1)*(1-.25*snow)*(this.e.wish?.75:1)*(e?.cat?.company?.ready?.64:1),now,.58);
    }
    if(!open||!e||e.quiet)return;
    if(now>=(this.nextBug||0)&&this.files.get('nature')?.buffer&&state.temp>12&&rain<.09&&gust<.51&&!e.alarm){
      this.nextBug=now+11+Math.random()*21;
      this.emit('insect',at(city?6.2:-5.4,3.8,.28),city?.018:.04,0,1,8700,'nature');
    }
    if(now>=(this.nextLeaf||0)&&gust>.19&&rain<.48&&state.leaf>.12){
      this.nextLeaf=now+2+Math.random()*6;
      const tree=this.m.emitters.filter(x=>x.tree);
      const emitter=tree[Math.floor(Math.random()*tree.length)];
      const anchor=emitter&&this.m.light?.[emitter.tree]?.value;
      if(anchor&&(anchor.x||anchor.y)){
        const autumn=c.season==='autumn';
        this.emit(autumn?'leaf':'paper',at(anchor.x,anchor.y,2.6),(.013+.043*gust)*state.leaf*(1-.59*snow),0,autumn?.89:1.07,7400,'life');
      }
    }
    if(city&&state.wet>.15&&snow<.11){
      this.wetUntil=now+12;
      if(!this.files.has('wake')&&this.details)this.cache();
      const lane=state.audibleLane;
      if(lane&&now>=(this.nextPass||0)){
        const p=at(lane.x,lane.z,lane.h);
        p.endPan=at(lane.x,lane.z+lane.sign*14,lane.h).pan;
        if(this.emit('spray',p,.17*state.wet*p.gain,0,1,4350,'wake'))this.nextPass=now+6.2;
      }
    }
    if(c.weather==='snow'&&snow>.1&&gust>.38&&now>=(this.nextSnow||0)){
      this.nextSnow=now+7+Math.random()*12;
      this.emit('snow',at(-3,2,.3),.018*gust,0,.79,2440,'frost');
    }
  }
  bytes(){
    const b=new Set();
    for(const f of this.files.values())if(f.buffer)b.add(f.buffer);
    for(const s of [...Object.values(this.slots),...Object.values(this.queue)]){
      if(s.ready)b.add(s.ready);
      for(const n of s.playing)b.add(n.buffer);
    }
    for(const n of this.voices)b.add(n.buffer);
    return [...b].reduce((a,v)=>a+v.length*v.numberOfChannels*4,0);
  }
  retire(sec){
    this.sky.stop();this.dead=true;this.stopRail();
    for(const s of [...Object.values(this.slots),...Object.values(this.queue)])s.retire(sec);
    for(const k of this.files.keys())this.release(k);
    for(const v of this.voices)v.stop(this.ctx.currentTime+sec*4+.08);
  }
}
