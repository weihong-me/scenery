import {reaction} from './ginger-moments.js';
import {attendPlace} from './ginger-resident.js';
import {discover} from './ginger-discovery.js';
import {vitality,restChoice,sight} from './ginger-life.js';
import {arrive,chooseWalk,travel,terrace} from './ginger-court.js';
import {play} from './feline.js';
import {hash} from './almanac.js';

const {min,max,sin,cos,PI,abs}=Math;
const expPulse=(time,centre,width)=>Math.exp(-(((time-centre)/width)**2));
const sat=x=>max(0,min(1,x));
export const smooth=x=>sat(x)**2*(3-2*sat(x));
const mod=(a,b)=>a-b*Math.floor(a/b);
const publicDays=new Set(['lunar','lantern','moon','newyear','hill','boat','qixi']);

// One clock for a whole visit. The visibility pass, six sides of a
// reflection, switches of camera and hiding controls must never advance it.
import {repose} from './ginger-performance.js';
export function naturalHistory(city=false){
  const e={time:0,seed:null,walk:null,tea:false,cat:null,ducks:null,heron:null,
    perch:null,swifts:null,insects:null,alarm:0,noiseDue:Infinity,prints:[],sounds:[],
    train:true,sail:false,atRest:false,city,step,disturb,hear,emit,track};
  let nextWalk=0,nextTea=0,nextCat=0,round=0,stopUntil=0,lastTrip=-1,departure=0,
    lastTrain=-1,lastT=-1,serial=0,regatta=-1,first=true,retire=0;
  const next={},counts={},wear=new Map();
  const draw=n=>hash(e.seed+Math.imul(n,21841));
  const arrivals=[];
  function hear(event){
    const {position:p,temp=19,power=1,range=240}=event;
    const cat=e.cat;
    const distance=p?Math.hypot(p.x-(cat?.x||0),p.y-.22,p.z-(cat?.z||0)):range;
    const strength=Math.min(1,(.57+.43*power)*Math.min(1,345/Math.max(1,distance)));
    disturb(distance/(331.3+.606*temp),strength);
  }
  function disturb(delay,weight=1){
    const when=e.time+max(.04,delay);
    const close=arrivals.find(a=>abs(a.when-when)<.066);
    if(close)close.weight=max(close.weight,weight);
    else if(arrivals.length<32)arrivals.push({when,weight});
    e.noiseDue=min(e.noiseDue,when);
  }
  let emittedAt=-1,emitted=0;
  function emit(kind,x,y,z,gain=1,tone=1,variant=-1){
    if(emittedAt!==e.time){emittedAt=e.time;emitted=0}
    if(e.quiet||e.sounds.length>=8||emitted>=8)return;
    emitted++;
    if(kind==='meow'&&e.cat&&variant>=0)e.cat.callRecord={at:e.cat.time,variant,rate:tone};
    const bed=e.shelter;
    const rug=!!bed&&abs(bed.x-x)<.44&&abs(bed.z-z)<.32;
    e.sounds.push({kind,x,y,z,gain,tone,variant,t:e.time,serial:++serial,at:performance.now(),
      rug,wet:e.wet,event:e.event,blade:kind==='petal'?e.cat?.discovery?.object?.kind:null});
    e.onContact?.();
  }
  function track(x,z,yaw,foot,old=false){
    if(!e.snow&&!e.wet&&!(e.cat?.discovery?.wetL>.22||e.cat?.discovery?.wetR>.22))return;
    if(e.prints.length>=32)e.prints.shift();
    e.prints.push({x,z,yaw,foot,age:old?19:0,ttl:e.snow?72:8,ice:e.snow});
  }
  function habitat(key,ok,id,minRest,delay,duration,spread,odds){
    const a=e[key];
    if(a){
      const now=e.time;
      if(!ok||e.alarm>.36){
        // Keep the position continuous on an alarm. A new deadline may
        // change velocity but can never move the flock on the same tick.
        const escape=key==='insects'?2.4:key==='ducks'?7:2.6;
        if(a.end>now+escape){
          a.end=now+escape;
          a.retreat=now;
          a.depart=a.phase;
        }
      }
      a.age=now-a.start;a.left=a.end-now;
      a.phase=a.retreat==null?a.age/a.length:a.depart+(1-a.depart)*(now-a.retreat)/(a.end-a.retreat);
      if(a.left<=0){
        next[key]=e.time+minRest+delay*draw(id+counts[key]*93+7);
        e[key]=null;
      }
      return;
    }
    if(next[key]===undefined){
      next[key]=e.time+(draw(id)<odds?0:minRest*.38+delay*.51*draw(id+1));counts[key]=0;
    }
    if(e.time<next[key]||!ok||e.alarm>.08)return;
    const tag=id+93*(++counts[key]),length=duration+spread*draw(tag+3);
    const age=first?draw(tag+1)*length*.29:0;
    e[key]={start:e.time-age,end:e.time+length-age,age,left:length-age,length,phase:age/length,
      variant:draw(tag+5),bias:draw(tag+23),hue:draw(tag+13),called:false};
  }
  function schedulePeople(c,a,open,dt){
    const feasible=open&&!city&&!c.night&&!e.quiet&&!e.snow&&!e.rain&&!e.wind&&c.season!=='winter';
    // Use the side lanes behind the bridge as entrances. A traveller gets
    // a destination exactly once. Crossing distance is independent of FPS.
    if(e.walk){
      const w=e.walk;
      if(c.season!==w.climate.season||e.quiet||c.time==='late'){
        e.walk=null;nextWalk=max(nextWalk,e.time+426);
      }else{
        if(e.rain)w.cover=true;
        w.hurry+=((feasible?0:1)-w.hurry)*min(1,dt*1.9);
        w.s+=dt*w.speed*(1+w.hurry*.48);
        if(w.s>=w.length){e.walk=null;nextWalk=max(nextWalk,e.time+426)}
      }
    }else if(feasible&&!e.tea&&e.time>=nextWalk){
      const tag=++round*71+3200;
      nextWalk=e.time+505+draw(tag)*540;
      if(draw(tag+1)<(publicDays.has(c.event)?.63:.21)){
        const id=Math.floor(draw(tag+2)*10);
        if((wear.get(id)??-5000)<e.time-2400){
          wear.set(id,e.time);
          e.walk={s:0,length:36.6,reverse:draw(tag+4)<.5,id,hurry:0,speed:1.12+draw(tag+5)*.25,
            climate:{...c},temp:a.temp};
        }
      }
    }
    const trade=feasible&&c.time!=='dawn'&&c.time!=='dusk';
    if(e.tea&&(!trade||e.time>e.tea.end)){e.closing=e.tea;e.tea=false}
    if(e.closing&&(e.blind>=.999||e.quiet))e.closing=null;
    if(e.blind==null)e.blind=1;
    e.blind=max(0,min(1,e.blind+(e.tea?-1:1)*dt*.67));
    if(trade&&e.time>nextTea&&!e.tea&&!e.walk){
      nextTea=e.time+295+draw(91+round)*535;
      if(publicDays.has(c.event)&&draw(234+Math.floor(nextTea))<.57)
        e.tea={start:e.time,end:e.time+28,sortAt:e.time+8+draw(331+round)*5};
    }
  }
  function transport(c,a,dt){
    const now=e.time;
    if(city){
      // Draw from a timetable at the hidden section behind the camera.
      const lap=2*PI/.215;
      const trip=Math.floor((a.trainTime+a.plan.trainPhase-63.48)/lap);
      if(first||trip!==lastTrain||e.previewTrain){
        lastTrain=trip;
        if(now>=departure||e.previewTrain||!!e.skyAct&&c.time!=='late'){
          e.previewTrain=false;
          e.train=true;departure=now+lap*(1.12+draw(460+trip)*2.4)/(a.traffic+.38);
        }else e.train=false;
      }
      return;
    }
    const race=c.event==='boat';
    if(regatta!==+race){regatta=+race;lastTrip=-1;stopUntil=0;e.sail=false;retire=0}
    const allowed=c.season!=='winter'&&c.time!=='late'&&!e.quiet&&
      c.weather!=='storm'&&c.weather!=='snow'&&c.weather!=='rain'&&a.wind<.72&&a.rain<.25&&(!race||!c.night);
    if(!allowed){
      e.sail=false;stopUntil=0;lastTrip=-1;e.atRest=false;retire=0;return;
    }
    const variant=a.plan.boatPhase;
    let clock=a.boatTime;
    if(race){
      // At most one traversal for a heat, followed by an off-stage break.
      const lap=Math.floor((clock-(2.136+.146*variant+1.56)*28/2.07245)/84.89);
      if(lap!==lastTrip||!retire){
        lastTrip=lap;e.sail=now>=retire;
        if(e.sail)retire=now+188+draw(741+lap)*182;
      }
      e.atRest=false;
    }else{
      const pos=clock-31-variant*6,lap=Math.floor(pos/185),p=mod(pos,185);
      if(!stopUntil&&!e.sail){e.sail=true;lastTrip=lap}
      if(stopUntil&&now<stopUntil){
        a.boatTime=stopClock;
        e.sail=false;e.atRest=false;
      }else{
        if(stopUntil){stopUntil=0;e.sail=true}
        // Pause between services on the back of the waterway. An eleven
        // second mooring stays in view, long breaks happen off-camera.
        if(p>=82&&p<83&&lastDock!==lap){
          lastDock=lap;stopClock=clock;
          stopUntil=now+99+draw(1801+lap)*263;
        }
        e.atRest=p>175&&p<184;
      }
    }
  }
  let lastDock=-Infinity,stopClock=0;
  function feline(c,a,dt,open){
    // A wish temporarily hides the animal. Resume from the same paving
    // afterwards instead of rolling a new visitor at the entrance.
    if(e.quiet){e.leaves?.step(c,a,dt);return}
    const danger=e.alarm>.09||c.weather==='storm';
    // Keep the existing dry spot for a few seconds after the last rain.
    // Wind by itself should move the ears and coat without forcing cover.
    if(e.rain||e.snow||c.weather==='storm')e.stayDry=e.time+3.5;
    const wet=e.stayDry>e.time;
    terrace(e);
    if(!e.cat){
      const tag=1260+serialCat++*43;
      e.cat={...arrive(e,c,a,draw,tag,wet),path:0,speed:0,turn:0,
        age:0,time:0,tag,coat:0,next:3+draw(tag+2)*3,
        act:'notice',eventAt:0,attend:0,pace:0,lick:0,stimulus:0};
    }
    const b=e.cat;if(!b)return;
    e.welcome=false;
    b.time+=dt;b.age+=dt;
    if(b.company?.touch)b.rest=max(b.rest,b.age+2.6);
    e.leaves?.step(c,a,dt);
    attendPlace(e,b,c,dt);
    e.leaves?.attach(b,e.garden);
    chooseWalk(e,b,c,a,draw,wet);
    const home=b.mode==='rest';
    b.target=sight(b,e.perch,e);
    vitality(b,e,c,dt);
    let target=home&&!b.pivoting?.88:0;
    if(home&&!b.outing&&!b.company&&!b.discovery?.engaged&&b.time>=b.next){
      const j=b.tag+Math.floor(b.time*8);
      // Finish a nap with a stretch and a groom with a look around.
      const act=restChoice(b,e,c,a,draw,j);
      b.priorAct=b.act;b.act=act;
      if(act==='wash')b.washSide=draw(j+6)<.5?-1:1;
      const length=b.act==='roll'?3.17+draw(j+3)*1.14:b.act==='nap'?24+41*draw(j+3):b.act==='stretch'?2.35+1.1*draw(j+3):
          b.act==='wash'?4.2+4.8*draw(j+3):b.act==='loaf'?8+11*draw(j+3):
          b.act==='knead'?3.8+2.45*draw(j+3):2.6+4.4*draw(j+3);
      b.next=b.time+length;b.eventAt=b.time;
    }
    // Eye saccades precede head rotation. Ears and tail have independent
    // arrivals so a cat at rest does not share a loop with the birds.
    const t=b.time,seed=b.tag+Math.floor(33*t);
    if(b.blinkAt==null){
      b.blinkAt=t+1+draw(seed)*2;b.flickAt=t+.16;b.twice=false;
      b.glanceAt=t;b.tailAt=t+1.23;
    }
    // Remember one moving bird. Peripheral motion alerts the near ear,
    // then the eyes, then the neck. Ignore a stationary distant bird and
    // protect voluntary rest until there is a genuine departure cue.
    const bird=b.target;
    const awake=home&&!danger&&!['nap','wash','knead','stretch','loaf'].includes(b.act);
    if(bird&&Number.isFinite(bird.x)&&Number.isFinite(bird.z)){
      const dx=bird.x-b.x,dz=b.z-bird.z,r=Math.hypot(dx,dz);
      const az=Math.atan2(dz,dx)-b.yaw;
      const heading=Math.atan2(sin(az),cos(az));
      if(awake&&bird!==b.seen&&r<6.2&&abs(heading)<1.52&&bird.left>.52){
        b.seen=bird;b.noticeAt=t+.134+.11*draw(seed+86);
        b.earSide=heading>0?0:1;b.flickStart=t;b.flickAt=t+1.05;
      }
      if(b.noticeAt!=null&&t>=b.noticeAt&&b.seen===bird){
        b.noticeAt=null;
        if(awake){b.watching=1.13+draw(seed+66)*1.49;b.glanceAt=t+b.watching}
      }
    }else{b.seen=null;b.noticeAt=null}
    // Two short sampling breaths, separated by a pause. In a breeze
    // the nose lifts into the air. In still air it dips to the paving.
    const scan=t-b.eventAt;
    const sample=scan%2.68;
    const whiff=expPulse(sample,.39,.146)+.82*expPulse(sample,.84,.173);
    b.scent=awake&&b.act==='sniff'?whiff*smooth(scan*4)*smooth((b.next-t)*3):0;
    b.windSense=smooth((a.wind-.084)/.26);
    if(t>=b.glanceAt){
      b.focus=(draw(seed+14)-.5)*1.42;
      b.glanceAt=t+.63+draw(seed+15)*2.48;
      b.watching=awake&&bird&&b.seen===bird&&draw(seed+16)<.36?1.45+draw(seed+19):0;
      b.cock=(draw(seed+52)-.5)*(b.watching?.32:.23);
    }
    b.watching=awake&&bird?max(0,(b.watching||0)-dt):0;
    if(t>=b.blinkAt){
      const relaxed=home&&b.attend<=0&&!b.watching&&b.act!=='wash';
      b.startBlink=t;
      b.slowBlink=relaxed&&!b.twice&&(b.act==='loaf'||draw(seed+40)<.35);
      b.blinkLength=b.slowBlink?.86+draw(seed+22)*.63:.184+draw(seed+23)*.212;
      b.twice=!b.slowBlink&&!b.twice&&draw(seed+28)<.21;
      b.blinkAt=t+(b.twice?.53:2.24+draw(seed+43)*3.85);
    }
    const p=(t-(b.startBlink??-3))/(b.blinkLength||1);
    b.closure=smooth(p/(b.slowBlink?.44:.34))*smooth((1-p)/(b.slowBlink?.52:.42));
    if(b.slowBlink&&b.act!=='nap')b.closure*=.86+.13*draw(b.tag+63);
    b.squint=smooth((a.temp-17)/17)*max(0,.65+.32*sin(.82*t))*(c.night?0:1);
    b.skyLook=null;
    const show=e.skyAct;
    if(show&&!b.company&&!b.watching&&!b.shelter&&b.act!=='nap'&&b.act!=='wash'&&home&&e.alarm<.04){
      const point=show.target,az=Math.atan2(b.z-point.z,point.x-b.x)-b.yaw;
      if(Math.cos(az)>.27&&show.gain>.36){
        if(t>(b.skyNext||0)){
          b.skyUntil=t+.83+draw(seed+469)*1.7;b.skyNext=t+8+draw(seed+473)*9;
          b.earSide=sin(az)>0?1:0;b.flickStart=t;
        }
        if(t<b.skyUntil)b.skyLook=point;
      }
    }
    if(t>=b.flickAt){
      b.flickStart=t;b.earSide=draw(seed+47)<.5?1:0;
      b.flickAt=t+.96+draw(seed+21)*(e.perch?2.4:6.9);
    }
    const flick=t-(b.flickStart??-2);
    b.earFlick=smooth(flick/.095)*smooth((.39-flick)/.29);
    if(t>=b.tailAt){b.tailStart=t;b.tailAt=t+2.55+draw(seed+4)*5}
    const wave=t-(b.tailStart??-3);
    b.tailBeat=smooth(wave/.32)*smooth((2.14-wave)/1.64);
    b.attend=max(0,b.attend-dt);
    if(e.alarm>.1)b.attend=.6;
    if(b.attend>0&&home&&b.act!=='wash'&&b.act!=='notice'){
      b.act='notice';b.eventAt=t;b.next=t+2.35;
    }
    const settled=home&&(b.act==='loaf'||b.act==='nap'||b.act==='knead');
    const tilt=home&&!settled&&b.act!=='wash'?(b.cock||0):0;
    b.tilt=((b.tilt||0)-tilt)*Math.exp(-dt*4.7)+tilt;
    // One breath clock for chest excursions, eye narrowing and sound.
    b.breath=(b.breath||0)+dt*((settled?1.87:2.14)+.085*b.coat+.119*sin(.62*t)+(b.company?.breath||0));
    b.purr=settled&&b.attend<=0&&e.alarm<.04?smooth((t-b.eventAt)*1.3)*smooth((b.next-t)*1.8):0;
    const companion=home&&b.company&&!b.company.leaving;
    if(home&&b.company)play(b,e,c,dt);
    if(companion)target=.88-.45*b.company.arch-.28*b.company.flinch-.124*b.company.wave+.087*b.company.fore;
    if(home&&b.act==='stretch')target=.57;
    if(b.brushed){
      const since=t-b.brushed;
      b.archWide=smooth(since/.14)*smooth((1.78-since)/1.35);
      if(home&&b.act!=='nap')target-=.27*b.archWide;
      if(since>1.8)b.brushed=0;
    }
    discover(b,e,c,a,dt);
    reaction(b,e,dt);
    if(b.micro.reach>.01)target-=.27*b.micro.reach;
    b.pose+=max(-dt*1.28,min(dt*.75,target-b.pose));
    if(home&&b.company?.layDown&&b.company.leaving)b.rest=max(b.rest,b.age+36);
    repose(b,e,c,a,draw,dt);
    travel(e,b,draw,dt);
  }
  let serialCat=0;
  function step(c,a,t,dt,wish,depth=0){
    if(lastT===t&&dt===0)return;
    lastT=t;dt=max(0,min(.10,dt));e.time+=dt;
    e.snow=depth>.13||c.weather==='snow';e.rain=c.weather==='rain'||c.weather==='storm'||a.rain>.19;
    e.wet=a.wet>.31;e.wind=a.wind>.51||a.wind>.34&&a.gust>.79;
    e.quiet=wish>=0;
    if(e.seed===null){
      e.seed=a.plan.seed;
      nextWalk=95+draw(33)*555;nextTea=87+draw(34)*192;
      nextCat=draw(345)<(city?.58:c.season==='spring'?.82:.68)?0:16+draw(310)*41;
    }
    const key=c.season+'-'+c.weather;
    const changed=key!==e.climate;
    if(changed){
      e.climate=key;
      if(e.snow&&!city){
        e.prints.length=0;
        const side=draw(510)>.5?1:-1,offset=.21+.48*draw(512);
        for(let j=0;j<22;j++){
          const x=offset+.081*(j%2)+.132*sin(j*.29);
          const z=side*(3.31+j*.166+.034*draw(574+j));
          track(x,z,side*(-PI/2+.23*cos(j*.29)),j%4,true);
        }
      }else if(!e.wet&&!e.snow)e.prints.length=0;
      if(e.cat)e.cat.attend=.5;
    }
    for(let i=e.prints.length-1;i>=0;i--){
      const p=e.prints[i];
      p.age+=dt*(p.ice?(e.snow?1+2*max(0,a.wind):17):1+4*a.rain);
      if(p.age>=p.ttl)e.prints.splice(i,1);
    }
    while(e.sounds.length&&e.sounds[0].t<e.time-.34)e.sounds.shift();
    e.alarm=max(0,e.alarm-.24*dt);
    if(e.time>=e.noiseDue){
      e.noiseDue=Infinity;
      for(let i=arrivals.length-1;i>=0;i--){
        const a=arrivals[i];
        if(a.when<=e.time){e.alarm=max(e.alarm,a.weight);arrivals.splice(i,1)}
        else e.noiseDue=min(e.noiseDue,a.when);
      }
    }
    const open=c.time!=='late'&&c.weather!=='storm',day=!c.night&&open&&!e.quiet;
    const dry=day&&!e.rain&&!e.snow&&!e.wind;
    schedulePeople(c,a,open,dt);transport(c,a,dt);
    feline(c,a,dt,open);
    const warm=c.season!=='winter';
    habitat('perch',day&&!e.rain&&!e.wind&&(!e.snow||c.weather==='clear'||(a.wind<.26&&depth<.17)),830,33,89,12,35,.65);
    habitat('swifts',dry&&warm,430,60,87,6,9,.26);
    habitat('insects',dry&&warm&&a.temp>11,650,18,52,17,38,.64);
    habitat('heron',!city&&dry&&warm&&!e.swifts,2080,92,142,13,11,.31);
    habitat('ducks',!city&&day&&!e.snow&&warm&&a.wind<.52&&a.rain<.34,3050,81,149,43,39,.67);
    if(e.ducks&&e.ducks.brood==null)e.ducks.brood=c.season==='spring';
    if(first&&e.cat?.target)e.cat.attend=1.5;
    if(c.event!==e.event){
      e.event=c.event;e.since=e.time;
    }
    e.festivalTime=e.time-e.since;
    first=false;
    return e;
  }
  return e;
}

