// An encounter advances on the same simulation clock as the animal.
// Times below are seconds. A still finger is an invitation, not a drag.
import {choose,cue,ease} from './paw-play.js';
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const envelope=(age,d,inTime,outTime)=>smooth(age/inTime)*smooth((d-age)/outTime);
const keepsakes={lunar:'Lucky',lantern:'Bauble',moon:'Hare',love:'Rose',qixi:'Rose',
  newyear:'Pinwheel',boat:'Knot',pumpkin:'Squash',xmas:'Parcel',hill:'Lotus'};
export function introduce(v,p,c){
  const m=p.m,now=Date.now();
  const live=v.life;
  p.returning=m.lastSeen>0&&now-m.lastSeen>86400000;
  m.lastSeen=now;
  p.preferred=Object.keys(m.spots).sort((a,b)=>m.spots[b]-m.spots[a])[0];
  const present=keepsakes[c.event];
  if(present)p.prop=present;
  const date=new Date().toDateString();
  let surprise=!!present;
  if(surprise&&m.giftDay===date&&m.holiday===c.event)surprise=Math.random()<.32;
  Object.assign(p,{surprise,day:date,affection:0,snuggle:0,reachSide:v.side,rollTime:0,
    recline:0,bellyPress:0,rollUntil:0,rock:0,fold:0,rise:0,
    wish:'',wishAt:0,wishEnd:0,askAt:v.time+(p.returning?2.7:4.1)+Math.random()*1.9,
    yawn:0,expect:0,stretchPaw:0,offer:false,chirp:0,listen:0,bunt:0,flop:0,
    curiosity:live?.interest??(.36+.56*Math.random()),spirit:live?.energy??(.55+.37*Math.random()),
    patience:live?.calm??1,comfort:.8,drowsy:v.act==='nap'?.93:c.night?.44:.13,courage:.35+.65*m.trust,
    content:live?.affection??.21,shy:0,impulse:0,softness:0,glance:0});
}
function request(p,v,name,duration){
  p.wish=name;p.wishAt=v.time;p.wishEnd=v.time+duration;
  p.askAt=p.wishEnd+3.1+Math.random()*4.2;
  p.reachSide=p.focusSide||v.side;
  p.rhythm=1.63+.57*Math.random();
  p.turnBack=choose(p,'approach',3);
  if(name==='ask'&&p.preferred==='chin')p.rhythm*=.78;
  v.flickStart=v.time;v.tailStart=v.time;
}
export function released(p,v){
  if(!p.touch||p.annoy||p.leaving)return;
  if(['cheek','chin','head','chest'].includes(p.part)&&v.time-p.down>.49&&p.patience>.33){
    p.followAt=v.time+.45+.35*Math.random();
    p.followPart=p.part;
  }
}
export function interrupt(p){
  p.wish='';p.followAt=0;p.offer=false;p.offeredAt=0;p.rollUntil=0;
}
function consider(p,v,e,c,t){
  const options=[['scan',1],['sniff',.58],['slowBlink',.76],
    ['watch',p.curiosity],['pawDream',p.drowsy],['shake',e.wet?2:.13],
    ['ask',.34+1.1*p.content],['lean',p.courage],
    ['knead',p.content],['wash',.33],['stretch',.24],['yawn',p.drowsy],
    ['listen',e.rain?1.55:c.night?.51:.32],['settle',.39+p.drowsy],
    ['sprawl',p.dry&&!e.wind&&p.m.trust>.22&&t-(p.lastRoll??-60)>14?.34*p.comfort:0],
    ['chase',p.spirit*p.curiosity*(e.snow?.27:.59)]];
  // Familiar rituals bias a free choice but never override fatigue.
  if(p.m.repeats>=2&&p.patience>.55&&p.drowsy<.72){
    const bias={chin:'ask',rub:'lean',play:'chase',palm:'pawDream'}[p.m.routine];
    const row=options.find(o=>o[0]===bias);
    if(row)row[1]+=Math.min(1.24,p.m.repeats*.19)*p.spirit;
  }
  let n=0;
  for(const o of options){
    if(o[0]===p.previous||o[0]===p.earlier)o[1]=0;
    if(v.life?.album?.recent.slice(0,5).some(r=>r.action===o[0]))o[1]*=.14;
    n+=o[1];
  }
  let draw=Math.random()*n;
  const name=options.find(o=>(draw-=o[1])<0)?.[0]||'scan';
  p.earlier=p.previous;p.previous=name;
  request(p,v,name,1.8+Math.random()*1.9);
  if(name==='sprawl'){p.rollUntil=t+3.65;p.rollTime=t;p.rollVariant=choose(p,'bellyPose')}
  if(name==='slowBlink'){v.startBlink=t;v.slowBlink=true;v.blinkLength=.97}
  if(['wash','stretch','knead','sniff','settle'].includes(name)){
    v.act=name==='settle'?'loaf':name;v.eventAt=t;v.next=p.wishEnd;p.next=v.next;
  }
}
export function decide(v,p,e,c,dt){
  const t=v.time,idle=t-p.last,age=t-p.start;
  const {sin,abs,max,min}=Math;
  p.dry=!e.rain&&!e.snow&&!e.wet&&!v.shelter&&c.season!=='winter'&&
    (v.rollSpace??(abs(v.z)>3.05))&&v.mode==='rest'&&e.alarm<.04;
  p.patience=ease(p.patience,p.annoy?.04:1,p.annoy?5:.24,dt);
  p.comfort=ease(p.comfort,p.dry?.97:v.shelter?.68:.36,.82,dt);
  p.spirit=ease(p.spirit,p.toy?.92:idle>10?.24:v.life?.energy??.52,.18,dt);
  p.drowsy=ease(p.drowsy,clamp((c.night?.39:.06)+idle*.041-p.spirit*.17),.25,dt);
  p.content=ease(p.content,clamp(p.pleasure+.28*p.m.trust)*p.patience,1.32,dt);
  p.courage=ease(p.courage,clamp(p.m.trust*.68+.37+p.content*.23),.89,dt);
  p.curiosity=ease(p.curiosity,p.toy?1:clamp(.47+p.spirit*.32-p.drowsy*.3),.92,dt);
  const quiet=!p.leaving&&p.annoy<=0&&e.alarm<.045&&p.show>.84;
  const busy=p.palm||p.toy;
  const sniffing=(p.offer||p.touch&&['cheek','nose'].includes(p.part))&&p.speed<.31;
  const elapsed=t-(p.offeredAt||t);
  p.sniffHand=ease(p.sniffHand||0,sniffing&&elapsed<1.14?
    .39+.61*Math.max(0,sin(17*elapsed)):0,13,dt);
  if(p.echo&&p.touch&&p.part!=='paw')p.echo=false;
  if(p.palm&&p.clasped&&t-p.claspAt<.46&&!p.echo){
    p.echo=true;p.echoAt=t+1.19+Math.random()*.68;p.echoSide=-p.handSide;
  }
  if(p.echo&&t>=p.echoAt&&!busy){
    p.echo=false;
    if(quiet&&!p.touch&&p.patience>.57&&p.spirit>.34){
      const name=v.life?.album.pick(e,[['pawDream',.5+p.m.trust],['slowBlink',.5],['lean',.46]])||'lean';
      request(p,v,name,1.78);p.reachSide=p.echoSide;
      if(name==='slowBlink'){v.startBlink=t;v.slowBlink=true;v.blinkLength=.9}
    }
  }
  if(!quiet||busy){interrupt(p);p.askAt=t+3.6}
  if(quiet&&!busy){
    if(p.surprise&&age>2.15&&!p.given&&age<5){
      p.given=true;p.m.giftDay=p.day;p.m.holiday=c.event;p.m.save();
      if(!p.touch)request(p,v,'gift',2.8);
    }
    const hold=t-(p.bellyAt??p.hitAt);
    if(p.touch&&p.part==='belly'&&hold>(p.bellyWait||.4)&&p.dry&&!p.tentative){
      if(!p.rollUntil){p.rollTime=t;p.rollVariant=choose(p,'bellyPose');p.wish=''}
      p.layDown=true;p.rollUntil=t+2.71;
    }
    if(p.touch&&p.part==='belly'&&hold>.4&&(!p.dry||p.tentative)&&!p.wish)request(p,v,'lean',1.71);
    if(sniffing){
      if(!p.offeredAt){p.offeredAt=t;p.invited=false;p.sniffDelay=.32+.39*(1-p.m.trust)+.31*Math.random()}
      if(elapsed>.11&&!p.sniffAt){
        p.sniffAt=t;cue(v,e,'sniff',.33,.35,0,.38,1.08);
      }
      if(!p.invited&&elapsed>p.sniffDelay&&!p.wish&&p.recline<.03){
        const trust=p.m.trust+.32*p.content;
        const dusk=c.time==='dusk';
        const name=v.life?.album.pick(e,[['bump',.32+trust],['rub',.34+trust],
          ['lean',.33+p.content],['ask',.25],['pawDream',trust>.2&&dusk?.72:.07],['sniff',max(0,.49-trust)]])||'rub';
        p.invited=true;request(p,v,name,1.84+Math.random()*.87);
        if(name==='sniff'){v.scent=1;v.earSide=p.focusSide>0?1:0}
        v.tailStart=t;
      }
    }else {p.offeredAt=0;p.sniffAt=0;p.invited=false}
    if(p.followAt&&t>=p.followAt&&!p.touch){
      p.followAt=0;
      if(p.patience>.41&&p.recline<.03&&!p.offer){
        const key=choose(p,'follow',4);
        const name=key===0?'ask':key===1?'bump':key===2?'lean':'settle';
        if(name==='settle'){v.act='loaf';v.next=t+5;v.eventAt=t;p.next=v.next}
        request(p,v,name,1.99+.71*Math.random());
      }
    }
    if(!v.discovery?.engaged&&v.act!=='nap'&&!p.touch&&!p.offer&&!p.wish&&t>p.askAt&&idle>2.85&&idle<16&&p.recline<.02)
      consider(p,v,e,c,t);
  }
  if(t>=p.wishEnd)p.wish='';
  if(p.logged!==p.wish){
    if(p.logged&&p.loggedAt<t-.28&&p.show>.65)
      v.life?.album.log(e,v,p.logged,p.loggedReason,p.loggedPart,t>=p.loggedEnd?'completed':'interrupted',p.loggedAt,true);
    p.logged=p.wish;p.loggedAt=t;p.loggedEnd=p.wishEnd;
    p.loggedReason=p.offer||p.touch?'hand':'idle';p.loggedPart=p.part;
  }
  const down=quiet&&p.dry&&t<p.rollUntil;
  if(!down)p.rollUntil=0;
  else p.lastRoll=t;
  const prior=p.recline;
  p.fold=clamp(p.fold+(down?dt/.89:-dt/(p.leaving||busy?.45:.83)));
  p.recline=smooth(p.fold);
  if(prior<.61&&p.recline>=.61)cue(v,e,'flop',0,.065,v.side*.034,.81);
  if(prior>.16&&p.recline<=.16&&!p.leaving)cue(v,e,'pat',.1,.02,0,.84);
  if(!busy&&p.wave<.012&&(p.bunt>.001||p.stretchPaw>.01||p.push>.001))
    p.handSide=p.wantedSide=p.reachSide;
  const moving=p.touch&&p.part==='belly';
  p.bellyPress=ease(p.bellyPress,moving?p.pressure:0,7,dt);
  const clock=t-p.rollTime;
  const variant=p.rollVariant||0;
  p.rock=p.recline*(.11*sin(clock*(2.51+.24*variant))+.074*sin(clock*4.28)+p.bellyPress*.15-.092*variant);
  // A damped belly follows changes of support; never advance in the draw pass.
  const dt0=min(.022,dt),steps=max(1,Math.ceil(dt/.022));
  for(let i=0;i<steps;i++){
    const sub=min(dt0,dt/steps);
    p.impulse+=((p.recline+.34*p.wave-.27*p.bellyPress-p.softness)*91-12*p.impulse)*sub;
    p.softness+=p.impulse*sub;
  }
  const w=p.wish,life=t-p.wishAt,duration=p.wishEnd-p.wishAt;
  const env=w?envelope(life,duration,.69,.73):0;
  const stroke=.5-.5*Math.cos(life*(p.rhythm||2)*Math.PI);
  const head=['ask','bump','rub','lean'].includes(w);
  // Different invitations use distinct approach paths; settle the paw
  // before sliding across to the other cheek.
  const greet=w==='gift'&&p.surprise;
  const push=greet?envelope(life,1.91,.73,.64):0;
  p.push=push;
  const strength=head?env*(w==='bump'?(.36+.78*stroke):w==='rub'?(.62+.43*stroke):.82):0;
  const direction=p.turnBack===1&&w==='rub'?1-2*smooth((life-1.11)/.79):1;
  p.affection=ease(p.affection,strength*direction*p.reachSide,8,dt);
  p.bunt=ease(p.bunt,strength,10,dt);
  const u=duration>0?Math.min(1,Math.max(0,life/duration)):0;
  const curves=v.tracks;
  const sample=key=>{
    if(!curves)return env;
    const f=u*32,i=Math.min(31,Math.floor(f)),track=curves[key];
    return track[i]+(track[i+1]-track[i])*(f-i);
  };
  p.probe=ease(p.probe||0,head?sample('snout'):p.sniffHand*.82,10,dt);
  p.pressFace=ease(p.pressFace||0,head?sample('cheek'):0,10,dt);
  p.snuggle=ease(p.snuggle,(w==='ask'||w==='lean')?env:0,9,dt);
  p.expect=ease(p.expect,w==='gift'||w==='chase'?env:0,9,dt);
  p.yawn=ease(p.yawn,w==='yawn'?env:0,9,dt);
  p.listen=ease(p.listen,w==='listen'||w==='watch'?env:0,7,dt);
  p.stretchPaw=ease(p.stretchPaw,w==='pawDream'||w==='chase'?env*(.31+.69*stroke):0,9,dt);
  p.glance=ease(p.glance,w==='scan'?env*sin(life*1.74):w==='watch'?.76*env:0,7,dt);
  p.shy=ease(p.shy,w==='shake'?env*sin(21*life):0,20,dt);
  if(head||p.recline>.1){
    v.next=t+2;v.act='notice';p.next=v.next;
    v.purr=max(v.purr,(.69*p.bunt+.51*p.recline)*p.patience);
    v.closure=max(v.closure,clamp(.8*p.bunt+.27*p.recline+.34*p.bellyPress));
  }
  if(p.bunt>.48&&t>(p.brushed||0)+1.27){
    p.brushed=t;cue(v,e,'fur',.271,.315,.08*p.reachSide,.65,.93);
  }
  if(w==='ask'&&life>.67&&p.meows<3&&t-(p.called||0)>8.1)p.voiceAt=t;
}

