// Independent of display cadence. Input only changes intent. All motion,
// voice events and contact timers advance on the existing ecology clock.
import {choose,cue,paws,touchPad,ease} from './paw-play.js';
export {invite} from './paw-play.js';
import {voices} from './voice-bank.js';
import {introduce,released,interrupt,decide} from './cat-mind.js';
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=x=>sat(x)**2*(3-2*sat(x));

const memoryKey='yu7.marmalade.v1';
export function friendship(){
  let raw={};
  try{raw=JSON.parse(localStorage.getItem(memoryKey))||{}}catch{}
  const name=typeof raw.name==='string'&&raw.name.trim()?raw.name.slice(0,16):'大橘';
  const routine=['chin','rub','play','palm'].includes(raw.routine)?raw.routine:'';
  const m={routine,repeats:Math.min(16,Math.max(0,Number(raw.repeats)||0)),name,lastSeen:Number(raw.lastSeen)||0,holiday:raw.holiday,giftDay:raw.giftDay,trust:sat(Number(raw.trust)||0),visits:Math.max(0,Number(raw.visits)||0),spots:{}};
  for(const k of ['head','chin','cheek','back','chest','belly','paw'])m.spots[k]=Math.min(500,Math.max(0,Number(raw.spots?.[k])||0));
  m.save=()=>{try{localStorage.setItem(memoryKey,JSON.stringify(m));return true}catch{return false}};
  return m;
}
// Only count the first deliberate invitation of an encounter.
function rememberRoutine(p,key){
  if(p.learned)return;
  const m=p.m;
  m.repeats=m.routine===key?Math.min(16,(m.repeats||0)+1):1;
  p.learned=true;m.routine=key;
}
export function meet(v,m,c){
  const p={m,part:'',touch:false,pressure:0,pleasure:0,start:v.time,last:v.time,release:v.time,
    x:0,y:0,nod:0,turn:0,chin:0,nuzzle:0,arch:0,flinch:0,wave:0,grab:0,roll:0,call:0,
    voiceAt:Infinity,voices:v.life?.album?.voices,meows:0,taps:0,annoy:0,distance:1,show:0,ready:false,
    aim:0,focus:0,twitch:0,rub:0,zone:[.21,.4,0],comb:[0,0,0],strength:0,
    next:v.time+5.8,playAt:-100,respondTo:-1,celebrate:c.event||'none'};
  const gift=!['none','auto','qing'].includes(p.celebrate);
  p.prop=gift?'Knot':c.season==='summer'&&!v.shelter?'Butterfly':
    c.season==='autumn'||c.season==='summer'?'Maple':c.season==='winter'?'Knot':'Camellia';
  Object.assign(p,{manner:0,drive:.8+.2*Math.random(),bias:Math.random()*2-1,
    handSide:v.side,wantedSide:v.side,downAt:v.time,lastPose:v.time,reach:.14,padX:0,padY:0,support:0,curl:0,squeeze:0,
    shadow:p.zone.slice(),drag:[0,0,0],speed:0,travel:0,flow:0,trail:0,tapForce:.68,
    fore:0,cheek:0,skull:0,eyeX:0,eyeY:0,pupils:0,scanAt:v.time+.6,fixX:0,fixY:0,ear:0,
    focusSide:v.side,pulse:0,relax:0,breath:0,hitAt:-10,lastCall:0});
  introduce(v,p,c);
  const l=v.life;
  // Silences are part of the greeting. Neither a re-entry during a doze
  // nor a repeat visit in the same minute should always draw a call.
  const mood=(l?.energy??.65)*.33+(l?.interest??.61)*.28+.19*m.trust;
  const hello=p.returning?.88:sat(.13+mood-(c.night?.17:0)-(v.shelter?.14:0));
  if(v.act!=='nap'&&Math.random()<hello)p.voiceAt=v.time+1.18+Math.random()*(p.returning?1.32:2.68);
  if(!gift){
    const pool=c.season==='autumn'?['Maple','Russet','Samara']:c.season==='winter'?['Knot','Samara','Russet']:
      c.season==='summer'?['Samara','Maple','Knot']:['Camellia','Peach','Samara'];
    p.prop=pool[choose(p,'object',3)];
    if(v.discovery?.object?.kind===p.prop)p.prop=c.season==='spring'?'Camellia':'Maple';
  }
  m.visits++;m.save();
  const left=v.next-v.time;
  if(['nap','loaf','wash','knead','sniff'].includes(v.act)&&left>.28){
    p.savedRest={act:v.act,left,phase:v.time-v.eventAt};
    p.next=v.time+Math.min(6,left);
    if(v.act==='nap')p.voiceAt=Infinity;
  }else{v.act='notice';v.eventAt=v.time}
  v.company=p;v.watching=v.attend=0;
  v.flickStart=v.time;v.earSide=v.side===1?0:1;
  return p;
}
export function stroke(v,hit,phase,x,y){
  const p=v.company,t=v.time;
  if(!p||p.leaving)return;
  p.last=t;p.x=x;p.y=y;
  if(phase==='up'||phase==='cancel'){
    if(phase==='up')released(p,v);
    if(p.touch&&phase==='up'&&p.annoy<=0&&p.part in p.m.spots){
      const gentle=t-p.down>.29;
      p.m.spots[p.part]+=gentle?2:1;
      if(gentle&&!p.learned){
        const key=p.part==='chin'?'chin':p.part==='paw'?'palm':['head','cheek','chest'].includes(p.part)?'rub':'';
        if(key)rememberRoutine(p,key);
      }
      p.m.trust=sat(p.m.trust+(gentle?.031:.006));p.m.save();
    }
    if(phase==='cancel'){
      interrupt(p);p.respondTo=-1;p.palm=false;p.travel=0;p.reply=false;p.hitAt=-10;
    }
    else if(p.touch)p.respondTo=Math.max(t,p.down+(p.part==='paw'?.92:p.part==='belly'?.76:.51));
    p.touch=false;p.release=t;return;
  }
  if(phase==='down'){
    if(p.recline>.32&&hit&&['belly','chest','back'].includes(hit.name))p.rollUntil=t+2.3;
    else interrupt(p);
    if(!p.touch&&v.act==='nap'&&!p.woke){
      v.flickStart=t;v.tailStart=t;p.woke=true;p.slept=false;
      if(Math.random()>.42){v.next=t+1.9;p.next=v.next;p.down=t;return}
    }
    p.respondTo=-1;
    p.taps=hit&&t-p.down<.43?p.taps+1:1;p.down=t;
    if(p.taps>=4){p.annoy=2.1;p.taps=0;p.pleasure=0;p.touch=false;v.flickStart=t;return}
  }
  if(p.annoy>0)return;
  if(!hit){
    if(p.touch)stroke(v,null,'up',x,y);
    return;
  }
  if(!p.touch){
    p.down=t;p.rub=p.travel=0;p.flow=0;
    p.manner=choose(p,hit.name,4);
    p.bellyWait=p.manner===3?.94:p.manner===2?.68:.34;
    p.tentative=p.manner===3&&p.m.trust<.21;
    p.invited=false;p.offeredAt=0;p.sniffAt=0;
    p.drive=.77+Math.random()*.21+.065*p.m.trust;
    p.bias=2*Math.random()-1;
    p.focusSide=Math.sign(hit.point[2])||v.side;
    p.handled=true;p.hitAt=t;p.tapForce=hit.force??.73;
    p.trail=0;p.shadow=hit.point.slice();p.drag.fill(0);
    if(hit.name==='paw')touchPad(v,hit,x,y);
    else p.palm=false;
    if(hit.name==='belly')p.wantedSide=p.focusSide;
  }
  if(hit.name==='paw'&&p.part!=='paw'&&p.touch)touchPad(v,hit,x,y);
  if(hit.name==='paw'&&p.palm){
    p.padX=Math.max(-1,Math.min(1,(x-p.firstX)*5));
    p.padY=Math.max(-1,Math.min(1,(p.firstY-y)*3.5));
  }
  // Let a batted toy settle when a hand interrupts its flight.
  if(p.toy){p.falling=p.toy;p.falling.release=t;p.falling.size=p.toy.weight;p.toy=null}
  if(hit.name==='belly'&&(!p.touch||p.part!=='belly'))p.bellyAt=t;
  p.touch=true;p.part=hit.name;
  if(phase==='down'||p.part==='ear')v.earSide=hit.point[2]<0?0:1;
  if(phase==='down'){
    v.flickStart=t;
    if(hit.name==='tail'||hit.name==='nose')v.tailStart=t;
    if(hit.name==='nose'){v.startBlink=t;v.slowBlink=false;v.blinkLength=.18+.16*Math.random()}
    if(t-p.start>4&&t-(p.called||0)>9&&p.meows<3&&hit.name!=='tail')p.voiceAt=t+.25;
  }
  // Integrate brush travel in metres, independent of touchscreen event rate.
  if(phase==='move'){
    const length=Math.hypot(hit.point[0]-p.zone[0],hit.point[1]-p.zone[1],hit.point[2]-p.zone[2]);
    p.travel+=Math.min(.042,length);
    p.flow+=Math.min(.039,length);
    p.tapForce=hit.force??p.tapForce;
  }else p.travel=0;
  for(let i=0;i<3;i++){
    const next=hit.point[i];
    const dx=next-p.zone[i];
    p.drag[i]=phase==='down'?0:Math.max(-1,Math.min(1,p.drag[i]+dx*26));
    p.zone[i]=next;
  }
  p.rub=Math.min(1,p.rub+.13);
  p.next=t+4;
}
// A slow contact first compresses the coat, then the skin slides under it.
// Direction matters even if several pointer samples arrive in one frame.
function groom(p,t,gentle,dt){
  p.speed=ease(p.speed,sat(p.flow/Math.max(.008,dt*.53)),11,dt);
  p.flow=0;
  p.pressure=ease(p.pressure,gentle?p.tapForce:0,gentle?17:5.5,dt);
  p.rub*=Math.exp(-dt*5.5);
  p.strength=ease(p.strength,gentle?sat(.39*p.tapForce+.31+.16*p.speed+.18*p.rub):0,16,dt);
  p.trail=ease(p.trail,p.touch?.22*p.speed+.57*p.strength:0,p.touch?6:3.7,dt);
  for(let i=0;i<3;i++){
    p.comb[i]=ease(p.comb[i],p.drag[i],21,dt);
    p.drag[i]*=Math.exp(-dt*6.3);
    p.shadow[i]=ease(p.shadow[i],p.zone[i],6.4,dt);
  }
  p.pulse=smooth((t-p.hitAt)*8)*Math.exp(-Math.max(0,t-p.hitAt-.14)*2.4);
}
// Eyes lead, ears turn, and the head follows. A quiet animal holds each
// fixation instead of rolling its pupils once per animation frame.
function attend(v,p,t,dt,track,gaze){
  const o=p.toy;
  const intent=p.touch||p.offer||p.annoy||track>.14;
  if(t>=p.scanAt){
    p.fixX=(Math.random()-.5)*(intent?.062:.196);
    p.fixY=(Math.random()-.5)*(intent?.039:.112);
    p.scanAt=t+.44+1.81*Math.random();
  }
  const focusX=o?Math.max(-1,Math.min(1,-o.z*4)):p.x;
  const focusY=o ? .9-o.y*3.2 : p.y;
  const snap=p.manner===1?.075:p.manner===2?-.055:0;
  const since=t-p.hitAt;
  const sidestep=p.annoy?.27*v.side:p.flinch*.18*v.side;
  const watch=(1-.83*p.pleasure)*(1-p.flinch*.71);
  p.eyeX=ease(p.eyeX,watch*(.245*focusX*gaze+p.fixX),23,dt);
  p.eyeY=ease(p.eyeY,watch*(-.205*focusY*gaze+p.fixY),20,dt);
  p.pupils=ease(p.pupils,.26*p.pulse+.38*track+.14*p.speed-.058*p.pleasure,3.9,dt);
  p.ear=ease(p.ear,.13*p.eyeX+.21*track*p.handSide+.174*p.pulse*p.focusSide,11,dt);
  const twitch=.164*p.twitch*Math.sin(since*18)*Math.exp(-2.87*since);
  const bend=(p.touch&&p.part==='cheek'?-.137*p.focusSide:0)+snap*p.pressure;
  p.turn=ease(p.turn,.31*focusX*gaze+sidestep+twitch+bend,5.6,dt);
  p.nod=ease(p.nod,.049+.112*p.chin-.159*focusY*gaze-.19*track+.073*p.pulse*p.bias,6.2,dt);
  p.focus=-p.eyeX;
}
export function play(v,e,c,dt){
  const p=v.company,t=v.time;
  const run=t-p.start;
  p.annoy=Math.max(0,p.annoy-dt);
  const gentle=(p.touch||t<p.respondTo)&&!p.annoy&&!p.leaving;
  const pick=key=>+(gentle&&p.part===key);
  const pet=pick('head')+pick('cheek')+pick('chin')+pick('chest')+pick('back');
  groom(p,t,gentle,dt);
  decide(v,p,e,c,dt);
  const side=p.focusSide,style=p.manner;
  const hold=t-p.hitAt;
  const rhythm=.5+.5*Math.sin((3.03+style*.53)*hold+.8*p.bias);
  p.pleasure=ease(p.pleasure,pet?1:gentle?.23:0,pet?2.7:.61,dt);
  p.chin=ease(p.chin,(pick('chin')+.51*pick('chest'))*(.91+.09*rhythm),7,dt);
  const seek=pick('cheek')+.64*pick('head')+.18*pick('chin');
  // A tentative check, a deep cheek press, a double rub or a slow lean.
  // Wrist speed shortens the pause without speeding up the whole animal.
  // Wait for the hand to stop before offering the cheek. Release can
  // interrupt the sniff without teleporting the muzzle into the finger.
  const holdTime=hold*(1+.22*p.speed);
  const nearHand=!!seek&&p.touch&&p.speed<.42&&!p.annoy&&!p.toy&&!p.palm;
  const familiarScent=p.m.visits>1&&p.m.trust>.23;
  const pace=.82+.21*p.m.trust+.11*p.bias+(familiarScent?.095:0);
  const hesitation=familiarScent?.19:.34;
  const timeAtHand=hold*pace;
  if(nearHand&&p.noticedAt!==p.hitAt){
    p.noticedAt=p.hitAt;v.earSide=p.focusSide>0?1:0;v.flickStart=t;
  }
  if(nearHand&&timeAtHand>.64&&p.blinkedAt!==p.hitAt){
    p.blinkedAt=p.hitAt;v.slowBlink=true;v.startBlink=t+.035;v.blinkLength=.54+.16*p.m.trust;
  }
  p.breatheIn=ease(p.breatheIn||0,nearHand?smooth(timeAtHand*6)*smooth((.69-timeAtHand)*3.5):0,13,dt);
  p.offerCheek=ease(p.offerCheek||0,nearHand?smooth((timeAtHand-hesitation)*2.7):0,nearHand?6:3.7,dt);
  const nuzzle=style===0?.71+.26*p.pulse:style===1?.76+.24*smooth(holdTime*2.55):
    style===2?.97-.38*smooth((holdTime-.29)*5)*smooth((.79-holdTime)*5):.59+.41*smooth(holdTime/.89);
  p.nuzzle=ease(p.nuzzle,seek*(nearHand?.29+.71*smooth(timeAtHand*2.27):1)*(.78+.22*rhythm)*nuzzle*p.drive,style===3?5:8,dt);
  p.arch=ease(p.arch,pick('back')*(.85+.15*rhythm),4.4,dt);
  p.flinch=ease(p.flinch,p.annoy?1:pick('nose')*.54*(1-.87*smooth((hold-.27)*3))+pick('tail')*.48,9,dt);
  p.twitch=ease(p.twitch,pick('ear')+pick('tail'),12,dt);
  const play=paws(v,e,dt);
  p.lastPose=t;
  p.roll=ease(p.roll,pick('belly')?(.27+.43*sat(p.m.trust*3)):0,4.2,dt);
  const track=p.toy?smooth((t-p.playAt)*5)*smooth((3.05-t+p.playAt)/1.44):0;
  const gaze=(1-smooth((t-p.last-2.5)/3))*(1-p.flinch);
  attend(v,p,t,dt,track,gaze);
  // Small opposing tissue shifts, followed by a slower recovery of the
  // loose scruff. Keep the shoulder on the planted side under load.
  p.cheek=ease(p.cheek,p.drive*(pick('cheek')+.42*pick('head')+.74*pick('chin')),8,dt);
  p.skull=ease(p.skull,.64*p.pulse+.27*track+.19*p.flinch,7,dt);
  p.fore=ease(p.fore,p.drive*(pick('chest')+.36*p.arch+.64*play),6,dt);
  p.relax=ease(p.relax,p.pleasure*(1-p.speed*.42),4,dt);
  p.breath=ease(p.breath,play*.57+p.pulse*.38+.28*p.annoy,4,dt);
  const greet=smooth((run-.09)/1.1)*smooth((4.1-run)/2.2);
  const familiar=p.m.trust>.23&&p.m.visits>1;
  const settle=familiar&&run<4?1:0;
  p.aim=ease(p.aim,.014*p.breatheIn+.009*p.offerCheek+greet*(p.savedRest?.009:.052)*(1+.62*p.m.trust)+(.037+.027*rhythm)*p.nuzzle-.064*p.flinch+.038*play,6,dt);
  // A returning guest gets a quiet, slow blink and a tail flick.
  if(settle&&!p.greeted&&p.show>.88){
    p.greeted=true;v.startBlink=t;v.slowBlink=true;v.blinkLength=.81;
    v.tailStart=t;
  }
  const cuddle=style===0?.14:style===1?.27:style===2?-.107:.07;
  const offer=p.palm?p.wave*p.handSide*(p.salute===0?.044:p.salute===1?-.128:.109):0;
  const slowNod=Math.sin(Math.PI*smooth((run-1.6)/1.7))*.13*v.side*(1-p.pleasure);
  p.tilt=ease(p.tilt||0,slowNod+offer+side*cuddle*p.nuzzle-side*.14*pick('cheek')+
    .09*track*p.handSide+.076*p.support+.085*p.comb[2]*p.pressure,6,dt);
  if(p.leaving){p.touch=false;p.call=ease(p.call,0,15,dt);return}
  if(t>=p.voiceAt&&p.show>.59){
    p.voiceAt=Infinity;
    if(!p.annoy&&v.act!=='nap'&&e.alarm<.04){
      p.called=t;p.meows++;
      const reply=choose(p,'reply');
      p.rate=[.982,1.006,1.026][reply]+.013*p.bias;
      const group=p.bunt>.1||p.pleasure>.47||p.recline>.2?0:p.returning||p.toy?2:1;
      p.voiceIndex=8*group+choose(p,'voice'+group,8);
      cue(v,e,'meow',.28,.29,0,(.72+.11*reply)*(1-.21*p.pleasure),p.rate,p.voiceIndex);
    }
  }
  const age=(t-(p.called??-100)+.024)*(p.rate||1);
  const recorded=voices[p.voiceIndex];
  if(recorded&&age>=0&&age<recorded[1]){
    // Synchronise jaw opening to the envelope measured on the actual clip.
    const u=age/recorded[1]*15,i=Math.floor(u),level=recorded[2];
    p.call=ease(p.call,.0082*(level[i]+(level[i+1]-level[i])*(u-i)),29,dt);
  }else p.call=ease(p.call,0,18,dt);
  if(p.touch&&p.travel>.022&&t>(p.rustleAt||0)){
    p.rustleAt=t+.21-.056*p.speed;p.travel=0;
    cue(v,e,'fur',p.zone[0],p.zone[1],p.zone[2],.41+.31*p.rub+.17*p.speed,.74+.64*p.speed);
  }
  if(p.toy&&!p.learned&&t-p.playAt>.61&&p.annoy<=0){rememberRoutine(p,'play');p.m.save()}
  const favourite=p.m.spots[p.part]>4;
  v.purr=Math.max(v.purr,sat((p.pleasure-.15)*1.25)*(favourite?1:.8));
  if((v.ribbon||v.discovery?.engaged&&!v.discovery.byHand)&&!p.touch&&!p.palm){
    p.next=t+4.15;p.voiceAt=Infinity;
  }else if(gentle||p.annoy||track||p.offer||run<3&&!p.savedRest&&v.act!=='wash'){
    v.act='notice';v.next=t+4;v.eventAt=t;
    v.watching=0;v.attend=0;
  }else if(t>=p.next){
    v.act=t-p.last>17?'nap':p.pleasure>.06?'knead':p.m.trust>.2&&t-p.last<8?'loaf':['loaf','wash','sniff','knead'][Math.floor(Math.random()*4)];
    v.eventAt=t;v.next=t+(v.act==='nap'?20:5.1);p.next=v.next+.05;
  }
  if(v.act==='nap')p.slept=true;
  if(p.annoy)v.purr=0;
  p.call=Math.max(p.call,p.yawn*.88);
  const soften=style===0?.73:style===1?.92:style===2?.64:.83;
  if(p.chin>.09||p.nuzzle>.118||p.arch>.1||p.fore>.37&&pet){
    v.closure=Math.max(v.closure,p.pleasure*sat(soften+.23*rhythm-.09*p.speed));
  }
  if(p.squeeze>.26)v.closure=Math.max(v.closure,.74*p.squeeze);
  if(p.annoy>0)v.closure=Math.max(v.closure,p.annoy*.21);
  v.pose=Math.max(0,v.pose-.03*dt*p.arch);
  v.tailBeat=Math.max(v.tailBeat,p.twitch,play);
  if(p.twitch>.1)v.earFlick=Math.max(v.earFlick,Math.max(0,Math.sin(t*13))*p.twitch);
}

