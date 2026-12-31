import {voices} from './voice-bank.js';
import {Choices,RecordingStage} from './listen151.js';
import {roofAt} from './leaf-world.js';

// Four short, sparse beds of stereo micro-bursts. A single buffer source
// replaces dozens of one-shot filter graphs in a dense volley. Synthesize
// lazily and reuse only within this audio context.
const tails=new WeakMap();
function afterglow(ctx,kind){
  if(!tails.has(ctx))tails.set(ctx,new Map());
  const cache=tails.get(ctx);
  if(cache.has(kind))return cache.get(kind);
  const [span,count,pitch]={
    rain:[1.87,159,3410],crackle:[1.09,117,1930],petals:[.78,47,1460],silver:[1.56,64,4180]
  }[kind];
  const rate=24000,b=ctx.createBuffer(2,Math.ceil(rate*span),rate);
  const left=b.getChannelData(0),right=b.getChannelData(1);
  for(let k=0;k<count;k++){
    const u=(k+Math.random())/count;
    const at=Math.round((span-.08)*rate*(kind==='crackle'?u*u:u));
    const pan=Math.random()*1.92-.96,lag=Math.round(Math.abs(pan)*12);
    const amp=(.31+.62*Math.random())*(1-.72*u);
    const length=rate*(.008+Math.random()*(kind==='petals'?.054:.025))|0;
    const hz=pitch*(.61+.77*Math.random()),step=2*Math.PI*hz/rate;
    let lp=0;
    for(let j=0;j<length;j++){
      const t=j/length;
      lp+=.63*(Math.random()*2-1-lp);
      const tick=amp*(1-t)**4*Math.min(1,j/5)*(.72*lp+.43*Math.sin(step*j*(1-.29*t)));
      left[at+j+(pan>0?lag:0)]+=tick*(1-.64*pan);
      right[at+j+(pan<0?lag:0)]+=tick*(1+.64*pan);
    }
  }
  cache.set(kind,b);return b;
}
const soundSpeed=temp=>331.3+.606*(Number.isFinite(temp)?temp:19);
function gain(ctx,to,value=1){
  const node=ctx.createGain();
  node.gain.value=value;
  node.connect(to);
  return node;
}

function filter(ctx,to,type,hz,q=.7){
  const node=ctx.createBiquadFilter();
  node.type=type;
  node.frequency.value=hz;
  node.Q.value=q;
  node.connect(to);
  return node;
}

function sideAzimuth(x,z){
  // Both reflectors face the landing. The two walls meet at an oblique angle.
  return Math.atan2(x,z)+(x>0?-.48:.49);
}

function stereo(ctx,to,position){
  const node=ctx.createStereoPanner();
  node.pan.value=position;
  node.connect(to);
  return node;
}

function noise(ctx,seconds,room=false){
  const buffer=ctx.createBuffer(room?2:1,Math.floor(ctx.sampleRate*seconds),ctx.sampleRate);
  for(let side=0;side<buffer.numberOfChannels;side++){
    const data=buffer.getChannelData(side);
    for(let j=0;j<data.length;j++){
      const t=j/ctx.sampleRate;
      data[j]=(Math.random()*2-1)*(room?(t<.033?0:Math.exp(-2.62*t)):1);
    }
  }
  return buffer;
}

// The first reflections are already separate delay lines. Leave space for
// them and decorrelate only the late field. Outdoor returns lose highs faster.
export function roomResponse(ctx,id){
  const lake=id==='xianxia',city=id==='cyberpunk';
  const length=lake?1.62:city?1.23:2.47;
  const response=ctx.createBuffer(2,Math.ceil(ctx.sampleRate*length),ctx.sampleRate);
  const step=1/ctx.sampleRate;
  for(let channel=0;channel<2;channel++){
    const data=response.getChannelData(channel);
    let seed=45273+channel*3571+(lake?417:city?269:0),low=0;
    const onset=(lake?.121:city?.069:.092)+.007*channel;
    const k=1-Math.exp(-Math.PI*2*(city?2980:lake?1750:4290)*step);
    for(let j=Math.ceil(onset*ctx.sampleRate);j<data.length;j++){
      const t=j*step-onset;
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const x=seed/2147483648-1;
      low+=(x-low)*k;
      const direct=Math.exp(-t*(lake?10:city?7:4.7));
      const decay=Math.exp(-6.9*t/(length-onset));
      data[j]=(low+.48*direct*(x-low))*decay*Math.min(1,t*37);
    }
  }
  return response;
}

// Blend the last second into the first before playback. Only the field
// section is touched, so the calls following the water recording stay intact.
export function blendField(buffer,seconds){
  const rate=buffer.sampleRate;
  const first=Math.round(.25*rate),end=first+Math.round(rate*seconds);
  const fade=Math.round(.95*rate);
  if(end>buffer.length||end-first<2*fade)return;
  for(let ch=0;ch<buffer.numberOfChannels;ch++){
    const a=buffer.getChannelData(ch);
    for(let j=0;j<fade;j++){
      const u=j/(fade-1);
      a[end-fade+j]=Math.sqrt(1-u)*a[end-fade+j]+Math.sqrt(u)*a[first+j];
    }
  }
}

// Each world owns its sends and sources so the tail follows the fade.
class WorldMix {
  constructor(engine,id){
    this.engine=engine;
    this.id=id;
    const ctx=this.ctx=engine.ctx;
    this.sources=new Set();
    this.music=gain(ctx,engine.music,0);
    this.air=gain(ctx,engine.ambient,0);
    this.recordings=new RecordingStage(this);
    if(id!=='orrery'){
      const hall=ctx.createConvolver();
      hall.buffer=engine.response(id);
      this.recordings.contact.connect(hall);
      hall.connect(filter(ctx,gain(ctx,this.air,id==='xianxia'?.084:.107),'lowpass',3940));
    }
    this.scoreLevel=id==='orrery' ? .32 : id==='cyberpunk' ? .18 : .21;
    this.music.gain.setTargetAtTime(this.scoreLevel,ctx.currentTime,.46);
    this.air.gain.setTargetAtTime(1,ctx.currentTime,.48);
    this.beds=[];
    this.emitters=[];
    this.viewAt=-1;
    for(const side of [-.68,.68]){
      this.bed('low',side,178,.041);
      if(id==='orrery')continue;
      this.bed('breeze',side,610,.067);
      this.bed('leaves',side,1800,.104);
      if(id!=='orrery'){
        this.bed('rain',side,2740,.15);
        this.bed('wash',side,id==='xianxia'?950:245,.086);
      }
    }
    this.update();
  }

  source(node,to){
    node.connect(to);
    this.sources.add(node);
    node.onended=()=>this.sources.delete(node);
    return node;
  }

  retire(release=.25){
    this.recordings.retire(release);
    const now=this.ctx.currentTime;
    for(const bus of [this.music,this.air])bus.gain.setTargetAtTime(0,now,release);
    for(const s of this.sources)s.stop(now+1.75);
    setTimeout(()=>{this.music.disconnect();this.air.disconnect();},1900);
  }

  // Localised pairs represent the bank and trees. Keep diffuse beds
  // (rain, low wind) in stereo while the listener turns around the car.
  emitter(bus,side,radius){
    const pan=stereo(this.ctx,bus,side);
    if(this.id==='orrery')return pan;
    const distance=gain(this.ctx,pan,.87);
    const tone=filter(this.ctx,distance,'lowpass',6100,.63);
    // An image source on the opposite bank. Feed it from the attenuated
    // dry signal instead of a feedback loop. Trees and waves share the
    // same listener, but see different walls along the quay.
    const reflected=stereo(this.ctx,bus,-.54*side);
    const send=gain(this.ctx,reflected,0);
    const returnTone=filter(this.ctx,send,'lowpass',2300,.59);
    const echo=this.ctx.createDelay(.48);
    echo.delayTime.value=this.id==='cyberpunk'?.054:.151;
    echo.connect(returnTone);
    distance.connect(echo);
    const angle=.926-Math.sign(side)*(radius<10?1.27:.79);
    this.emitters.push({tree:radius<10?(side<0?"treeA":"treeB"):null,x:-Math.sin(angle)*radius,z:-Math.cos(angle)*radius,pan,distance,tone,reflected,send,returnTone,echo});
    return tone;
  }

  orient(camera,lighting){
    const now=this.ctx.currentTime;
    if(!this.emitters.length||now-this.viewAt<.1)return;
    this.viewAt=now;
    const p=camera.position,m=camera.matrixWorld.elements;
    const soft=['fog','snow'].includes(this.engine.climate.weather);
    const air=lighting?.airState?.value;
    if(air?.plan)this.weather(air,lighting,camera,now);
    for(const {tree,x,z,pan,distance,tone,reflected,send,returnTone,echo} of this.emitters){
      const crown=tree&&lighting?.[tree]?.value;
      const planted=crown&&(crown.x||crown.y);
      const dx=(planted?crown.x:x)-p.x,dz=(planted?crown.y:z)-p.z;
      const range=Math.max(1,Math.hypot(dx,dz,p.y-(tree?2.4:0)));
      const front=Math.max(0,-(dx*m[8]+dz*m[10])/range);
      const right=(dx*m[0]+dz*m[2])/range;
      const leaves=tree?(1-.44*(lighting?.snowBed?.value.y||0)+.085*(lighting?.wet?.value||0))*(air?.leaf*.52+.48||1):1;
      const strength=Math.min(1.18,18/(range+3))*(.62+.38*front)*leaves;
      const city=this.id==='cyberpunk';
      // The dry bank starts at 57.5 m and the first facades sit farther
      // back. Short winter branches reveal harder returns across the water.
      const lake=this.id==='xianxia';
      const canopy=Math.max(0,Math.min(1,air?.leaf??1));
      const plane=city?22:lake?(tree?63.5:57.5):39;
      const azimuth=sideAzimuth(x,z);
      const nx=Math.sin(azimuth),nz=Math.cos(azimuth);
      const extra=2*(plane-(dx+p.x)*nx-(dz+p.z)*nz);
      const ix=dx+extra*nx,iz=dz+extra*nz;
      const reflectedRange=Math.max(1,Math.hypot(ix,iz,p.y-(tree?2.4:0)));
      const speed=331.3+.606*(air?.temp??19);
      const lag=Math.min(.44,Math.max(.011,(reflectedRange-range)/speed));
      echo.delayTime.setTargetAtTime(lag,now,.5);
      reflected.pan.setTargetAtTime(.84*(ix*m[0]+iz*m[2])/reflectedRange,now,.3);
      const damp=lake?1-.43*(lighting?.snowBed?.value.w||0)-.13*(air?.rain||0):1;
      const hard=city?.54:lake?(.64-.16*canopy)*damp:.39;
      send.gain.setTargetAtTime(Math.min(.22,hard*range/reflectedRange)*(soft?.54:1),now,.49);
      const open=lake?(2710-655*canopy)*damp:city?3520:2430;
      returnTone.frequency.setTargetAtTime((soft?Math.min(1340,open):open)*(tree?.79:1),now,.6);
      pan.pan.setTargetAtTime(.81*right,now,.24);
      distance.gain.setTargetAtTime(strength,now,.37);
      const shelter=tree?(air?.shelter||0)*.18:0;
      tone.frequency.setTargetAtTime(((soft?1610:2830)+(soft?1840:4420)*front)*(1-shelter),now,.51);
    }
  }

  // Low-rate control of continuous sources. Target ramps run on the audio
  // clock even when a frame is late. A puddle can outlive the last raindrop.
  weather(state,u,camera,now){
    const c=this.engine.climate,city=this.id==='cyberpunk';
    const snow=u.snowBed?.value?.x||0;
    const {wind,rain,splash,traffic,temp,drip}=state;
    this.localAir=state;
    const velocity=331.3+.606*temp;
    const m=camera.matrixWorld.elements,p=camera.position;
    const at=(x,z,h=.02)=>{
      const dx=x-p.x,dz=z-p.z,dy=h-p.y;
      const range=Math.max(1,Math.hypot(dx,dy,dz));
      const pan=Math.min(.95,Math.max(-.95,(dx*m[0]+dy*m[1]+dz*m[2])/range));
      const front=Math.max(0,-(dx*m[8]+dy*m[9]+dz*m[10])/range);
      return {range,pan,t:now+range/velocity,gain:(.39+.61*front)*Math.min(1,15/range)};
    };
    const gust=.47+1.67*wind+.41*(state.gust||0);
    const cross=state.dx*m[0]+state.dz*m[2];
    // Keep the lake recording independent of the synthetic wind bed.
    // The rustle and its spectral centre follow actual leaf area and
    // wetness at the same slow rate as the existing spatial controls.
    const lake=this.id==='xianxia';
    const canopy=lake?Math.max(0,Math.min(1,state.leaf??1)):1;
    const dryLeaf=lake?1-.48*(state.wet||0):1;
    const ripple=lake?Math.min(1,wind+.27*Math.max(0,state.gust||0)):0;
    for(const [name,node,band,side] of this.beds){
      if(node.nominal==null)continue;
      const target=name==='rain'?Math.min(1.24,rain*1.67):
        name==='leaves'||name==='breeze'?gust*(1-.24*cross*side)*(1-.36*snow):name==='wash'?(city?.6+.4*traffic:.71+wind):1;
      const mask=name==='leaves'?(.28+.72*canopy)*dryLeaf:1;
      node.gain.setTargetAtTime(node.nominal*target*mask*(1-.24*(state.ecology?.cat?.company?.show||0)),now,.29);
      if(name==='leaves')band.frequency.setTargetAtTime(node.center*(.65+.83*wind)*(1-.27*snow)*(.8+.2*dryLeaf),now,.26);
    }

    const eco=state.ecology;
    this.light=u;this.recordings.ambience(state,camera,at,now,snow);
    if(this.engine.wish||!this.engine.levels[1]){
      if(this.rumble){this.rumble.volume.gain.setTargetAtTime(0,now,.034);this.rumble.voice.stop(now+.22);this.rumble=null}
      return;
    }
    // Sample a few audible impacts from the same height/material map used by
    // the leaves. Don't fall back to a guessed windshield during a vehicle swap.
    if(eco?.leaves?.map&&now>=(this.roofAt||0)&&rain>.035){
      const hit=this.roofSample??={};
      for(let attempt=0;attempt<4;attempt++){
        const x=(Math.random()-.5)*2.18,z=(Math.random()-.5)*5.18;
        if(!roofAt(eco.leaves.map,x,z,hit))continue;
        const p=at(x,z,hit.y),r=Math.random();
        const impact=Math.min(1.27,Math.max(.17,(1-hit.sx*state.dx*wind*.5-hit.sz*wind*(state.dz||0)*.5)/Math.hypot(1,hit.sx,hit.sz)));
        const family=hit.mat===2||hit.mat===4?'glass':hit.mat===1?'metal':'rubber';
        const weight=(.029+.093*r*r)*p.gain*Math.sqrt(rain*impact)*(1-.8*snow)/(1+.053*p.range);
        if(this.recordings.emit(family,p,weight*1.19,1,1.15-.32*r,13700-5100*state.film))
          this.roofHits=(this.roofHits||0)+1;
        break;
      }
      this.roofAt=now+.072+Math.random()**2*.53/(.2+rain);
    }
    // Only a settled animal within earshot. Track the same chest phase
    // as the mesh and use the active camera for range and stereo.
    const cat=eco?.cat;
    const throat=cat?.micro?.muzzle;
    const source=cat?.purr>.005&&!eco.quiet&&!eco.alarm&&cat.mode==='rest'?
      at(throat?.x??cat.x+.17*Math.cos(cat.yaw),throat?.z??cat.z-.17*Math.sin(cat.yaw),throat?.y??.19):null;
    if(source&&source.range<24&&this.engine.ariadne){
      if(!this.rumble){
        const pan=stereo(this.ctx,this.air,source.pan),volume=gain(this.ctx,pan,0);
        const voice=this.source(this.ctx.createBufferSource(),volume);
        const take=this.recordings.files.get('breath')?.buffer;
        const clip=take&&this.engine.choices.pick('purr',[true,false])?take:this.engine.ariadne;
        voice.buffer=clip;
        voice.loopStart=clip===take?0:1.2;voice.loopEnd=clip===take?clip.duration:Math.floor(clip.duration)-1;
        voice.loop=true;voice.start(source.t);
        this.rumble={voice,pan,volume};
      }
      const {voice,pan,volume}=this.rumble;
      const breath=Math.sin(cat.breath+.16*Math.sin(.39*cat.time));

      const proximity=Math.max(0,1-source.range/24)**1.6;
      const level=(voice.buffer===this.engine.ariadne?.134*this.engine.ariadneLevel:.29)*source.gain*proximity*cat.purr*(.45+.38*Math.abs(breath)+.15*Math.max(0,breath))*(1-.71*wind);
      // The breath drops out briefly on a paw lick or a sneeze.
      const occlusion=Math.max(cat.tongue||0,cat.micro?.duck||0);
      volume.gain.setTargetAtTime(level*(1-.61*occlusion),now,.11);
      pan.pan.setTargetAtTime(source.pan,now,.135);
      voice.playbackRate.setTargetAtTime(.96+.054*breath+.016*cat.coat+.029*(cat.company?.speed||0),now,.19);
    }else if(this.rumble){
      this.rumble.volume.gain.setTargetAtTime(0,now,.063);
      this.rumble.voice.stop(now+.42);this.rumble=null;
    }

    const voice=u.habitatVoice?.value;
    const canSing=voice?.enabled&&!eco?.alarm&&!c.night&&rain<.16&&snow<.24;
    if(this.birdIndex!==voice?.index||!!canSing!==this.songActive){
      this.birdIndex=voice?.index;this.songActive=!!canSing;
      this.nextBird=now+2+Math.random()*4;
      if(!canSing)this.recordings.silence('bird');
    }
    if(canSing&&now>=this.nextBird){
      const a=at(voice.x,voice.z,voice.y);
      if(this.recordings.emit('bird',a,(voice.quiet?.042:c.time==='dawn'?.096:.07)*a.gain,1,1,9600,'life')){
        this.birdCalls=(this.birdCalls||0)+1;
        this.recordings.focus(.86,1.67);
      }
      this.nextBird=now+(voice.quiet?28:12)+Math.random()*24;
    }
    if(splash?.strength&&splash.age<.36&&this.lastSplash!==splash.id){
      this.lastSplash=splash.id;
      const a=at(splash.x,splash.z);
      this.recordings.emit('puddle',a,.154*a.gain*splash.strength,1,.86);
    }
    if(now<(this.nextDrip||0)||drip<.051||rain>.72)return;
    this.nextDrip=now+.81+Math.random()*2.18/(.19+drip*2);
    const plot=state.plan.plots[Math.floor(Math.random()*state.plan.plots.length)];
    if(!plot)return;
    const a=at(plot.x,plot.z,.4);
    this.recordings.emit('wet',a,.034*a.gain*Math.sqrt(drip),1,.86);
  }

  // Consume only new events. Simulation and skinned paw contacts can arrive
  // on opposite sides of the reflection pass within a single visual frame.
  contacts(camera,u){
    const state=u?.airState?.value,eco=state?.ecology;
    if(!eco?.sounds.length)return;
    if(this.engine.wish||!this.engine.levels[1]||eco.quiet){eco.sounds.length=0;return}
    if(eco!==this.actors){this.actors=eco;this.lastSerial=0}
    const now=this.ctx.currentTime,velocity=soundSpeed(state.temp);
    const m=camera.matrixWorld.elements,p=camera.position;
    for(const sound of eco.sounds){
      if(sound.serial<=(this.lastSerial??0)||eco.time-sound.t>.16)continue;
      this.lastSerial=sound.serial;
      const dx=sound.x-p.x,dz=sound.z-p.z,dy=sound.y-p.y;
      const range=Math.max(1,Math.hypot(dx,dy,dz));
      const delay=Math.max(0,(performance.now()-(sound.at??performance.now()))/1000);
      if(delay>.16)continue;
      const t=Math.max(now+.002,now-delay+range/velocity);
      const pan=Math.min(.95,Math.max(-.95,(dx*m[0]+dy*m[1]+dz*m[2])/range));
      const point={range,pan,t,gain:Math.min(1,14/range)};
      if(sound.kind==='meow'){
        const clip=this.engine.ginger143,slice=voices[sound.variant];
        if(!clip||!slice)continue;
        const a=stereo(this.ctx,this.air,pan);
        const path=filter(this.ctx,a,'lowpass',(4050+10500/(1+.08*range))*(eco.cat?.shelter?.84:1),.68);
        const v=this.source(this.ctx.createBufferSource(),gain(this.ctx,path,.206*point.gain*sound.gain*(1-.54*state.rain)));
        v.buffer=clip;v.playbackRate.value=sound.tone||1;
        v.start(t,slice[0],slice[1]);
        this.recordings.focus(.71,slice[1]+.18);
        this.samplesPlayed=(this.samplesPlayed||0)+1;this.replies=(this.replies||0)+1;
      }else this.recordings.contactAt(sound,point,eco,state,u.snowBed?.value?.x||0);
      const stats=this.recordings.stats;
      if(stats.delays.length===256)stats.delays.shift();
      stats.delays.push(Math.round((performance.now()-(sound.at??performance.now()))*10)/10);
      this.naturalCues=(this.naturalCues||0)+1;
    }
    eco.sounds.length=0;
  }

  bed(name,side,hz,rate){
    const ctx=this.ctx;
    const sink=name==='leaves'?this.emitter(this.air,side,7):name==='wash'?this.emitter(this.air,side,17):stereo(ctx,this.air,side);
    const volume=gain(ctx,sink,0);
    const swell=gain(ctx,volume,.68);
    const depth=gain(ctx,swell.gain,name==='leaves' ? .29:.14);
    const lfo=this.source(ctx.createOscillator(),depth);
    lfo.frequency.value=rate*(side<0?.82:1.17)*(.94+.12*Math.random());
    lfo.start();
    const band=filter(ctx,swell,'bandpass',hz,.74);
    // A gust changes the spectrum as well as volume, anchored to the two
    // banks. Modulate octaves so climate transitions can still retune Hz.
    if(this.id!=='orrery'&&(name==='leaves'||name==='wash')){
      lfo.connect(gain(ctx,band.detune,name==='leaves'?263:128));
    }
    const loop=this.source(ctx.createBufferSource(),band);
    loop.buffer=this.engine.noise;
    loop.loop=true;
    loop.playbackRate.value=.9+Math.random()*.2;
    loop.start(0,Math.random()*5);
    this.beds.push([name,volume,band,side]);
  }

  update(){
    const c=this.engine.climate;
    const city=this.id==='cyberpunk',studio=this.id==='orrery';
    const wet=c.weather==='rain'||c.weather==='storm',storm=c.weather==='storm';
    const fog=c.weather==='fog',snow=c.weather==='snow';
    const frost=snow||c.season==='winter',fall=c.season==='autumn';
    const warm=c.season==='summer',quiet=c.time==='late';
    // Spectral balance, independent of music tempo. Equalisation glides across weather changes.
    // Distant sounds lose high frequencies in fog and snow. Keep near
    // sounds present without pushing up the overall night-time level.
    this.scoreLevel=studio?.26:(city?.168:.247)*(quiet?.69:wet?.95:frost?.84:1);
    const amount={
      low:studio?.021:city?(quiet?.049:.072):storm?.112:frost?.067:.058,
      rain:storm?.082:wet?.057:0,
      breeze:studio?.043:storm?.129:frost?.086:fall?.074:fog?.039:.056,
      leaves:studio?.009:snow?.006:wet?.012:fog?.008:fall?.048:warm?.02:.029,
      wash:city?(wet?.118:c.night?.082:.11):snow?.016:c.night?.066:.078
    };
    const center={
      low:studio?142:city?126:frost?166:222,
      breeze:studio?448:fog?342:storm?497:frost?410:fall?790:630,
      leaves:frost?1050:fall?1680:warm?2350:1910,
      wash:city?(wet?410:255):890,
      rain:storm?1830:2530
    };

    amount.breeze*=.45;amount.leaves*=.58;
    amount.rain*=.11;
    amount.wash*=.13;
    for(const [name,node,band] of this.beds){
      node.nominal=amount[name];node.center=center[name];
      node.gain.setTargetAtTime(amount[name],this.ctx.currentTime,.85);
      band.frequency.setTargetAtTime(center[name],this.ctx.currentTime,1.2);
    }
    this.recordings.configure();
    if(!this.engine.wish)this.music.gain.setTargetAtTime(this.scoreLevel,this.ctx.currentTime,.8);
  }

  // Short sources have a separate release, including at MP3 slice boundaries.
  envelope(to,t,len,peak,attack,release){
    const node=gain(this.ctx,to,0);
    const a=Math.min(attack,len*.42);
    node.gain.setValueAtTime(0,t);
    node.gain.linearRampToValueAtTime(peak,t+a);
    node.gain.setValueAtTime(peak,t+Math.max(a,len-release));
    node.gain.linearRampToValueAtTime(0,t+len);
    return node;
  }

  sample(buffer,dest,t,key,slice,len,level,bend,attack,release){
    const ctx=this.ctx;
    const [base,offset,duration]=slice;
    const rate=2**((key-base)/12);
    len=Math.min(len,duration/rate);
    const src=this.source(ctx.createBufferSource(),this.envelope(dest,t,len,level,attack,release));
    src.buffer=buffer;
    src.playbackRate.value=rate;
    if(bend){
      src.detune.setValueAtTime(bend*100,t);
      src.detune.linearRampToValueAtTime(0,t+.16);
    }
    src.start(t,offset,duration);
    src.stop(t+len);
  }

  hit(t,len,hz,vol,to,attack=.003,q=.78){
    const ctx=this.ctx;
    const band=filter(ctx,to,'bandpass',hz,q);
    const src=this.source(ctx.createBufferSource(),this.envelope(band,t,len,vol,attack,len));
    src.buffer=this.engine.noise;
    src.start(t,Math.random()*3,len);
  }

}

export class SoundtrackEngine {
  constructor(){
    this.enabled=false;
    this.climate={};
    this.sceneId='orrery';
    this.levels=[.64,.75];
    this.reportsLeft=[];
    this.choices=new Choices();
  }

  setup(ctx){
    this.ctx=ctx;
    const limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-12;
    limiter.knee.value=9;
    limiter.ratio.value=5;
    limiter.attack.value=.004;
    limiter.release.value=.32;
    this.output=gain(ctx,ctx.destination,.91);
    limiter.connect(this.output);
    // Level-match the sparse city score before the compressor. Its attack
    // catches the reports without turning down the continuous ambience.
    this.trim=gain(ctx,limiter,1.8);
    // Remove sub-audible rumble before the bus compressor. Keep the very
    // low thump of a real report while leaving room for dialogue-free music.
    const sub=filter(ctx,this.trim,'highpass',28,.67);
    this.duck=gain(ctx,sub);
    this.music=gain(ctx,this.duck,this.levels[0]);
    this.ambient=gain(ctx,sub,this.levels[1]);
    this.noise=noise(ctx,7);
    this.rooms=new Map();
  }

  response(id){
    if(!this.rooms.has(id))this.rooms.set(id,roomResponse(this.ctx,id));
    return this.rooms.get(id);
  }

  catSounds(){
    const rec=this.mix?.recordings;
    if(rec){rec.catReady=true;rec.cache()}
  }
  load(name){
    if(name!=='shellBuffer'||!this.mix)return;
    this.mix.recordings.manualUntil=this.ctx.currentTime+14;
    this.mix.recordings.cache();
  }

  async toggle(sceneId){
    if(this.enabled){this.disable();return false}
    if(!this.ctx){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return false;
      this.setup(new Audio());
    }
    this.sceneId=sceneId;
    this.enabled=true;
    try {await this.ctx.resume()}catch{this.disable();return false}
    if(!this.enabled)return false;
    this.setScene(this.sceneId,this.climate);
    clearInterval(this.timer);
    this.timer=setInterval(()=>this.tick(),150);
    return true;
  }

  disable(){
    this.endWish();
    this.enabled=false;
    clearInterval(this.timer);
    this.mix?.retire(.026);
    this.mix=null;
    this.rooms.clear();
    clearTimeout(this.idle);
    this.idle=setTimeout(()=>{if(!this.enabled)this.ctx?.suspend().catch(()=>{})},2100);
  }

  volumes(music,ambience){
    this.levels=[music/100,ambience/100];
    this.mix?.recordings.configure();
    if(!this.ctx)return;
    this.music.gain.setTargetAtTime(this.levels[0],this.ctx.currentTime,.06);
    this.ambient.gain.setTargetAtTime(this.levels[1],this.ctx.currentTime,.06);
  }

  setScene(id,c){
    if(this.mix&&(this.sceneId!==id||!c?.canFire&&c?.fire==='off'))this.cancelBursts();
    this.sceneId=id;
    this.climate=c||{};
    if(!this.enabled)return;
    const wetCity=id==='cyberpunk'&&['rain','storm'].includes(this.climate.weather);
    const trim=id==='cyberpunk'?(wetCity?1.97:2.21):id==='orrery'?1.62:1.8;
    this.trim.gain.setTargetAtTime(trim,this.ctx.currentTime,1.1);
    if(this.mix?.id===id){this.mix.update();return}
    if(this.wish)this.endWish();
    this.mix?.retire();
    this.mix=new WorldMix(this,id);
    this.tick();
  }

  tick(){
    if(this.enabled)this.mix?.recordings.tick();
  }

  startWish(plan,fireworks){
    this.endWish();if(!this.mix)return;
    this.wishFire=fireworks;
    const m=this.mix;
    this.wish={plan,rate:plan.rate||1,phase:-1};
    m.recordings.wish(plan);
    if(m.rumble)m.rumble.volume.gain.setTargetAtTime(0,this.ctx.currentTime,.08);
    this.updateWish(0);
  }

  updateWish(t){
    if(!this.wish||!this.mix)return;
    const w=this.wish,sec=t*w.rate;
    const phase=sec<2?0:sec<6?1:sec<11?2:sec<16?3:sec<20?4:5;
    if(phase===w.phase)return;
    w.phase=phase;
    if(phase===5){
      this.mix.recordings.wish(null);
      this.mix.air.gain.setTargetAtTime(.91,this.ctx.currentTime,.94);
      return;
    }
    const rec=this.mix.recordings,now=this.ctx.currentTime;
    const medium=w.plan.medium;
    this.mix.air.gain.setTargetAtTime([.89,.81,.68,.77,.91][phase],now,.47);
    const score=rec.slots.wish;
    if(score)score.bus.gain.setTargetAtTime([1,1.14,.78,.92,.56][phase],now,.47);
    if((phase===1||phase===4)&&medium==='leaf'){
      rec.emit('paper',{t:now+.02,pan:phase===1?-.37:.38},.032,1,.84,6500,'life');
    }
    if(phase===1&&medium==='water')rec.emit('puddle',{t:now+.03,pan:.17},.055);
    if(phase===1&&medium==='drones')rec.emit('rotors',{t:now+.09,pan:-.17},.042,1,1,5100,'formation');
  }

  endWish(keepFire=false){
    if(!keepFire){this.wishFire=false;this.cancelBursts()}
    if(!this.wish)return;
    this.wish=null;
    if(!this.mix)return;
    this.mix.recordings.wish(null);
    this.mix.music.gain.setTargetAtTime(this.mix.scoreLevel,this.ctx.currentTime,.52);
    this.mix.air.gain.setTargetAtTime(1,this.ctx.currentTime,.52);
  }

  snow(powder){
    const m=this.mix,ctx=this.ctx;
    if(!m||!this.enabled||m.id==='orrery')return;
    const snow=this.climate.weather==='snow'&&powder?.level&&this.levels[1];
    const now=ctx.currentTime;
    if(!snow){
      if(m.flurry?.active){
        m.flurry.active=false;
        m.flurry.volume.gain.setTargetAtTime(0,now,.37);
      }
      return;
    }
    if(!m.flurry){
      const volume=gain(ctx,m.air,0),bands=[];
      // Separate left and right wind, dry snow passing over the roof and
      // low sheltered eddies. The loops do not return to phase together.
      for(const side of [-1,1]){
        const pan=stereo(ctx,volume,side*.72);
        for(const [hz,q,speed] of [[226,.79,.72],[845,.56,.94],[2650,.68,1.11]]){
          const amp=gain(ctx,pan,0);
          const band=filter(ctx,amp,'bandpass',hz,q);
          const loop=m.source(ctx.createBufferSource(),band);
          loop.buffer=this.noise;loop.loop=true;
          loop.playbackRate.value=speed*(side<0?.961:1.054);
          loop.start(now,Math.random()*5);
          bands.push({amp,band,hz,side});
        }
      }
      m.flurry={volume,bands,next:0,active:false,brush:0};
    }
    const f=m.flurry;
    if(now<f.next&&f.active)return;
    f.next=now+.14;
    if(!f.active){
      f.active=true;
      f.volume.gain.setTargetAtTime(1,now,.64);
    }
    const {flux,wind,cover}=powder;
    const city=m.id==='cyberpunk';
    for(const {amp,band,hz,side} of f.bands){
      const drift=1+.23*side*Math.sin(.43*now+.51*wind);
      const amount=hz<300?.051+.123*wind:hz<1000?.012+.055*wind:.004+.013*flux;
      amp.gain.setTargetAtTime(amount*drift*(city?.92:1),now,.46);
      band.frequency.setTargetAtTime(hz*(.77+.53*wind-.16*cover),now,.56);
    }
  }

  water(x,motion){
    const m=this.mix;
    if(!m||m.id!=='xianxia'||!this.levels[1])return;
    const ctx=this.ctx,now=ctx.currentTime;
    if(!m.wake){
      if(!motion)return;
      const pan=stereo(ctx,m.air,0);
      const volume=gain(ctx,pan,0);
      const band=filter(ctx,volume,'bandpass',670,.67);
      // A single, darker return from the opposite bank. Follow the wake
      // continuously without starting new audio nodes on each turn.
      const back=stereo(ctx,m.air,0);
      const bank=ctx.createDelay(.32);
      bank.delayTime.value=.172;
      volume.connect(bank);
      bank.connect(filter(ctx,gain(ctx,back,.19),'lowpass',1590,.6));
      const src=m.source(ctx.createBufferSource(),band);
      src.buffer=this.noise;
      src.loop=true;
      src.start();
      m.wake={pan,back,volume,band,creak:now+5+Math.random()*5};
    }
    const {pan,volume,band}=m.wake;
    const side=Math.max(-1,Math.min(1,2*x-1));
    const gentle=this.climate.night||this.climate.weather==='fog';
    const level=(gentle?.014:.026)*motion*(1-.53*side*side);
    if(motion>.21&&now>m.wake.creak){
      m.wake.creak=now+15+Math.random()*19;
      m.recordings.emit('creak',{pan:side,t:now+.063},.045*motion,1,.94,2300,'life');
    }
    pan.pan.setTargetAtTime(.87*side,now,.24);
    m.wake.back.pan.setTargetAtTime(-.61*side,now,.41);
    band.frequency.setTargetAtTime(380+motion*520,now,.42);
    volume.gain.setTargetAtTime(level*(.81+.19*Math.sin(1.73*now)),now,.46);
  }

  // Distant stone, slush and damp fabric are deliberately quieter than
  // the near-bank wash. No loop: a planted sole is the only trigger.
  porcelain(pan,range){
    const m=this.mix;
    if(!m||!this.enabled||!this.levels[1]||m.id!=='xianxia'||range>68)return;
    const ctx=this.ctx,t=ctx.currentTime+range/soundSpeed(m.localAir?.temp);
    const bus=stereo(ctx,m.air,Math.max(-1,Math.min(1,pan)));
    const level=Math.min(1,(37/range)**1.56)*(this.climate.night?.73:1);
    // A wooden transient and two short inharmonic, hand-damped modes.
    const pitch=.985+.03*Math.random();
    m.hit(t,.066,418,.014*level,bus,.002,1.74);
    for(const [freq,peak,len] of [[1276,.0037,.231],[2347,.0016,.086]]){
      const osc=m.source(ctx.createOscillator(),m.envelope(bus,t,len,peak*level,.003,len));
      osc.frequency.value=freq*pitch;
      osc.start(t);osc.stop(t+len);
    }
  }

  footstep(pan,range,foot){
    const m=this.mix;
    if(!m||!this.enabled||!this.levels[1]||m.id!=='xianxia'||range>75)return;
    const snow=this.climate.weather==='snow',wet=this.climate.weather==='rain';
    const ctx=this.ctx,t=ctx.currentTime+range/soundSpeed(m.localAir?.temp);
    const bus=stereo(ctx,m.air,Math.max(-1,Math.min(1,pan)));
    const level=Math.min(.027,.014*(42/range)**1.41)*(.8+.24*Math.random());
    const pitch=1+(foot>1?.15:0)+.054*Math.random();
    m.hit(t,snow?.145:.084,(snow?302:211)*pitch,level,bus,snow?.017:.004,1.36);
    m.hit(t+.021,snow?.139:wet?.094:.048,(wet?1320:snow?782:523)*pitch,level*(wet?.77:.52),bus,.013,.81);
  }

  // A hull is one spatial emitter. The drum leads the blade and both
  // propagate from the moving source, independent of the music fader.
  stroke(x,power=1,range=30,cues=3,dragon=true){
    const m=this.mix;
    if(!m||!this.levels[1]||m.id!=='xianxia'||power<.018||
       dragon!==(this.climate.event==='boat')||['snow','storm'].includes(this.climate.weather))return;
    const ctx=this.ctx,pan=Math.max(-1,Math.min(1,x));
    const t=ctx.currentTime+range/soundSpeed(m.localAir?.temp);
    const amp=power*(this.climate.night?.78:1);
    const bus=stereo(ctx,m.air,pan);
    const far=filter(ctx,bus,'lowpass',Math.max(1530,6980-83*range),.66);
    if((cues&2)&&dragon){
      const echo=stereo(ctx,m.air,-.52*pan);
      m.hit(t,.219,137,.108*amp,far,.003,2.51);
      m.hit(t+.008,.066,753,.044*amp,far,.002);
      m.hit(t+.174,.487,167,.028*amp,echo,.021,1.46);
    }
    if(cues&1){
      const strength=amp*(dragon?1:.69);
      m.recordings.emit('oar',{pan,t},.142*strength,1,dragon?1.09:.93,Math.max(1480,7220-72*range),'boat');
    }
  }

  train(x,gainAtEye=1,range,stamp){
    if(this.mix?.id==='cyberpunk')this.mix.recordings.train(x,gainAtEye,range,stamp);
  }

  thunder({range=470,azimuth=1,temp=19}={},listener){
    if(!this.mix||!this.levels[1]||this.sceneId==='orrery')return;
    const m=this.mix,axis=listener?.matrixWorld?.elements;
    const side=axis?-.85*(Math.sin(azimuth)*axis[0]+Math.cos(azimuth)*axis[2]):0;
    const t=this.ctx.currentTime+range/(331.3+.606*temp);
    const peak=Math.min(1.21,493/range);
    if(m.recordings.emit('peal',{pan:side,t},.34*peak,2,.96,Math.max(1200,6100-range*4),'thunder')){
      m.recordings.focus(.79,1.1);return;
    }
    const direct=stereo(this.ctx,m.air,side),echo=stereo(this.ctx,m.air,-side*.65);
    m.hit(t,.42,349,.097*peak,direct,.013);
    m.hit(t+.038,3.32,86,.22*peak,direct,.132);
    m.hit(t+(this.sceneId==='cyberpunk'?.126:.38),3.46,148,.113*peak,echo,.41);
    m.hit(t+.82,3.63,59,.081*peak,echo,.84);
  }

  cancelBursts(){
    this.mix?.recordings.silence('willow');
    if(this.duck){
      this.duck.gain.cancelScheduledValues(this.ctx.currentTime);
      this.duck.gain.setTargetAtTime(1,this.ctx.currentTime,.12);
    }
    const m=this.mix;
    if(!m?.reports)return;
    const bus=m.reports;
    bus.gain.setTargetAtTime(0,this.ctx.currentTime,.023);
    setTimeout(()=>bus.disconnect(),240);
    m.reports=null;m.recoverAt=0;m.lastBurst=m.lastLift=-Infinity;
  }

  fireworkLift({x,power,manual,range,type,temp}){
    const m=this.mix;
    if(!this.enabled||!m||!this.levels[1]||m.id==='orrery'||this.climate.canFire===false)return;
    const ctx=this.ctx,now=ctx.currentTime;
    if(now-(m.lastLift??-Infinity)<.43)return;
    m.lastLift=now;
    if(manual&&!this.shellBuffer)this.load('shellBuffer','shells-108');
    const bus=m.reports??=gain(ctx,m.air);
    const pan=stereo(ctx,bus,(x-.5)*1.34);
    const t=now+(range??132)/soundSpeed(temp),scale=(.65+.35*power)*(this.wishFire?.74:1);
    const multi=['spiral','rainbow','comet','helix','peacock','swarm','phoenix'].includes(type);
    m.hit(t,.195,132,.071*scale,pan,.006);
    m.hit(t+.033,.58,640,.021*scale,pan,.053,.88);
    const band=filter(ctx,pan,'bandpass',1520,multi?7:3.6);
    const pitch=.86+.29*Math.random();
    band.frequency.setValueAtTime((multi?2480:1640)*pitch,t);
    if(multi)band.frequency.exponentialRampToValueAtTime(3330*pitch,t+.17);
    band.frequency.exponentialRampToValueAtTime((type==='helix'?1380:770)*pitch,t+.73);
    const tail=m.source(ctx.createBufferSource(),m.envelope(band,t,.78,(multi?.074:.049)*scale,.12,.52));
    tail.buffer=this.noise;
    tail.start(t,Math.random()*3,.78);
  }

  firework({x,power,manual,range,position,type,phase,soft,temp},listener){
    const m=this.mix;
    if(!this.enabled||this.climate.canFire===false||!this.levels[1]||!m||m.id==='orrery'||(!manual&&!this.wishFire&&this.climate.fire==='off'))return;
    const now=this.ctx.currentTime;
    const split=phase==='split';
    // Keep the off-centre companion in a volley. Only merge reports
    // arriving within a few audio blocks of each other.
    if(now-m.lastBurst<(split?.116:.078))return;
    const cluster=Math.exp(-(now-(m.lastBurst??-Infinity))/.83);
    m.lastBurst=now;
    const bus=m.reports??=gain(this.ctx,m.air);
    // Light arrives first, then the direct report and two reflected
    // paths. The chosen shell range also controls high frequency loss.
    if(position&&listener){
      const v=position.clone().sub(listener.position),r=listener.matrixWorld.elements;
      range=v.length();v.normalize();x=.5+.5*(v.x*r[0]+v.y*r[1]+v.z*r[2]);
    }
    const metres=range??(220+(1-power)*270);
    const speed=soundSpeed(temp),t=now+metres/speed;
    if(type==='fountain'){
      const pan=stereo(this.ctx,bus,(x-.5)*1.5);
      m.hit(t,.28,157,.043,pan,.022);
      m.hit(t+.043,1.14,1730,.027,pan,.149,1.1);
      for(let j=0;j<6;j++)m.hit(t+.28+.085*j,.083,2710+Math.random()*2300,.009,pan);
      return;
    }
    const rain=['blueFalls','redFalls','silk','cascade'].includes(type);
    const shimmer=rain||['jelly','ghost','butterfly','vows','fireflies','eclipse','love'].includes(type);
    const flowers=['senrin','blossom','peony5','pearls','peacock','lotus'].includes(type);
    const heavy=['iris','brocade','saturn','cross','palm','rainbow','snow','aster','phoenix','senrin'].includes(type);
    const level=Math.max(.51,power)*(manual?.208:this.wishFire?.146:.163)
      *(soft?.86:1)*(split?.39:shimmer?.73:1)/Math.sqrt(1+1.91*cluster);
    const urban=m.id==='cyberpunk',side=Math.max(-1,Math.min(1,x*2-1));
    const pan=stereo(this.ctx,bus,side*.71);
    const damp=Math.min(1,132/metres)*(this.climate.weather==='cloud'?.93:1);
    const ctx=this.ctx;
    // A sharp pressure front, a descending low register and two independently
    // damped, decorrelated tails. Keep the lowest frequencies near centre.
    const weight=level*(heavy?1.13:shimmer?.62:.87);
    if(!split&&(shimmer||heavy||flowers)&&t>(m.emberEnd||0)){
      m.emberEnd=t+1.96;
      m.recordings.emit('willow',{pan:side*.66,t:t+.19},level*.58*damp,1,shimmer?1.06:.89,4900,'ember');
    }
    // Let the report arrive at the listener before ducking. Only modulate
    // music, not the field, and never stack attenuation across a salvo.
    if(!split&&this.duck&&t>(m.recoverAt||0)){
      this.duck.gain.setTargetAtTime(heavy?.76:.87,t,.044);
      this.duck.gain.setTargetAtTime(1,t+.18,.48);
      m.recoverAt=t+.55;
    }
    const core=stereo(ctx,bus,side*.25);
    m.hit(t,.052,2350+Math.random()*1140,level*.43*damp,pan,.001,1.05);
    if(!split){
      const start=t+.012,body=heavy?.46:.34;
      const boom=m.source(ctx.createOscillator(),m.envelope(core,start,body,weight*.59,.009,body));
      const sub=(heavy?46:shimmer?72:56)+Math.random()*10;
      boom.frequency.setValueAtTime(sub*2.76,start);
      boom.frequency.exponentialRampToValueAtTime(sub*1.29,start+.055);
      boom.frequency.exponentialRampToValueAtTime(sub,start+body);
      boom.start(start);boom.stop(start+body);
      const width=urban?.67:.86;
      for(const sign of [-1,1]){
        const far=sign*side<0;
        const late=((urban?31:89)+(far?28:9)+Math.random()*9)/speed;
        const out=stereo(ctx,bus,sign*width);
        m.hit(t+late,urban?.88:1.69,urban?187:124,weight*.46,out,.072,.73);
        m.hit(t+late*1.77,urban?.61:1.24,urban?463:377,weight*.185,out,.096,.66);
      }
    }
    m.hit(t+.018,split?.49:1.16,split?192:83,level*.61,pan,.027,.69);
    // The late multibreak is triggered by the same cue as the stars.
    // Let the closing ring and floating lights fade more gently than a
    // peal of small flowers, even in an otherwise loud show.
    if(heavy||shimmer||flowers||split||type==='comet'||type==='swarm'){
      const kind=split||flowers?'petals':rain?'rain':shimmer?'silver':'crackle';
      const bed=afterglow(ctx,kind),length=bed.duration;
      const spread=stereo(ctx,bus,side*(split?.34:.48));
      const filtered=filter(ctx,spread,'lowpass',damp*(split?4880:rain?6190:5230));
      const tail=t+(split?.015:flowers?.13:rain?.31:.194);
      const power=(split?.68:rain?.47:shimmer?.32:.51)*level*damp;
      m.sample(bed,filtered,tail,Math.random()*3.8-1.91,[0,0,length],length*1.15,power,0,.007,.139);
      if(rain&&!split)m.hit(t+.13,1.94,2130,level*.106,pan,.22,.68);
      if(split&&flowers){
        for(let k=0;k<3;k++)m.hit(t+.058+k*.134+Math.random()*.067,.155,473+Math.random()*390,
          level*(.39-.064*k),k%2?pan:spread,.003,1.18);
      }
    }
    if(!this.shellBuffer){
      if(manual)this.load('shellBuffer','shells-108');
      m.hit(t,.29,1380,level*.36*damp,pan,.002,.57);
      m.hit(t+.23,1.55,186,level*.45,stereo(this.ctx,bus,-.55*side),.078);
      return m.hit(t,1.24,156,level,pan);
    }
    // Shuffle the eight field recordings without an immediate repeat.
    if(!this.reportsLeft?.length){
      const bag=[0,1,2,3,4,5,6,7];
      for(let i=7;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [bag[i],bag[j]]=[bag[j],bag[i]];
      }
      if(bag[7]===this.lastReport)bag.unshift(bag.pop());
      this.reportsLeft=bag;
    }
    const slice=[0,(this.lastReport=this.reportsLeft.pop())*2,split?.57:1.97];
    const echo=(urban?41:107)/speed*(.91+.17*side+Math.random()*.19);
    for(const [delay,vol,hz,pan] of [[0,1,4510,side],[echo,.31,urban?1420:910,-side*.52-.24],[echo*2.24,.21,490,.43+.29*side]]){
      const out=filter(this.ctx,stereo(this.ctx,bus,pan),'lowpass',hz*(.47+.53*power)*damp);
      m.sample(this.shellBuffer,out,t+delay,(split?3:shimmer?0:heavy?-2.8:-1)-Math.random()*2,slice,2.18,vol*level,0,.004,.16);
    }
  }
}
