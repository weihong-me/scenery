// One physical curiosity at a time. Positions are in court metres. The object
// height is measured above the stone plane, independent of the lens or cat.
import {GROUND} from './site.js';
import {paving} from './ginger-ground.js';
import {sight} from './ginger-life.js';
import {depart,clear,inSight,route,unblocked,terrace} from './ginger-court.js';
const {hypot,sin,cos,min,max,abs,exp,PI}=Math;
const random=()=>Math.random();
const sat=t=>max(0,min(1,t));
const curve=t=>sat(t)**2*(3-2*sat(t));
const ease=(x,y,k,dt)=>x+(y-x)*-Math.expm1(-k*dt);
const dist=(p,q)=>hypot(p.x-q.x,p.z-q.z);
const wet=o=>o?.kind==='Pearl';
const cold=o=>o?.kind==='Powder';
function world(v,x,z){
  const a=cos(v.yaw),b=sin(v.yaw);
  return {x:v.x+a*x+b*z,z:v.z-b*x+a*z};
}
function relative(v,q,d){
  const a=cos(v.yaw),b=sin(v.yaw),x=q.x-v.x,z=q.z-v.z;
  d.x=a*x-b*z;d.z=a*z+b*x;
}
function create(v,e,c,context){
  return {context,city:e.city,at:v.time,next:v.time+3.8+random()*2.9,object:null,seen:false,
    finished:true,engaged:false,phase:'rest',wetL:0,wetR:0,side:v.side,
    weight:0,gather:0,load:0,lift:0,flick:0,focus:0,scent:0,ring:-10,splash:-10,
    nextSense:0,probe:null,scanUntil:0,pause:0,look:0,up:0,contacts:0,attempt:0,
    lastSound:-20,restored:false,twist:0};
}
const contextOf=(e,c)=>[c.season,c.time,e.rain?'wet':e.snow?'snow':'dry',c.event||'none'].join('-');
// Moving objects published by the scene expire when their source is hidden.
// Sample a small set at 6 Hz. Fast contacts below are resolved every pose.
export function observe(e,name,x,y,z){
  if(!e||!e.cat||e.quiet)return;
  const pool=e.motions??=Object.create(null),q=pool[name]??={at:-10,speed:0};
  const h=e.time-q.at;
  if(!h)return;
  q.speed=h>0&&h<.45?min(18,hypot(x-q.x,y-q.y,z-q.z)/h):0;
  q.x=x;q.y=y;q.z=z;q.at=e.time;q.kind=name;
}
function sense(v,e,d){
  if(v.time<d.nextSense)return;
  d.nextSense=v.time+.166;
  if(!e.motions)return;
  let score=.035,best=null;
  for(const k in e.motions){
    const q=e.motions[k];
    if(e.time-q.at>.31)continue;
    const r=dist(q,v);
    if(r<.12||r>40||!sight(v,q,e,41))continue;
    const s=(.43+min(2,q.speed*.65))/(r+.6)*(q===d.probe?1.6:1);
    if(s>score){best=q;score=s}
  }
  if(d.probe!==best){
    d.probe=best;
    if(best&&v.time>d.pause){
      d.scanUntil=v.time+.85+random()*1.27;
      d.pause=v.time+5.3+random()*6.4;v.earSide=best.z<v.z?0:1;v.flickStart=v.time;
    }
  }
  if(!best)d.scanUntil=0;
}
function options(v,e,d,c){
  const l=v.life,p=v.company,trust=p?.m.trust||0;
  const strength=l.energy*l.interest,drive=strength*l.calm*(1-.48*(p?.drowsy||0));
  const familiar=trust*.42+l.affection;
  if(e.rain)return [['dip',.4+drive],['shake',drive+.17],['lick',.65*l.calm],['listen',.13+(1-l.energy)*.45]];
  if(e.snow)return [['snow-test',.64],['snow-flick',.21+drive],['listen',.19]];
  const autumn=c.season==='autumn',spring=c.season==='spring';
  const returning=l.album.recent.find(r=>r.place===(e.city?'city':'lake')&&r.hour==='day'&&
    ['Russet','Samara','Peach'].includes(r.object)&&['pinned','tossed','returned'].includes(r.end));
  const toy=l.album.favourite(e);
  d.keepsake=toy?.kind||returning?.object;
  return [['pin',drive*2.4],['bat',1.8*drive],['peek',.49*l.interest],
    ['retry',drive*1.1],['scent',.31*l.calm],['follow',drive*(autumn?2:.63)],
    ['wings',!c.night&&(spring||c.season==='summer')&&!e.wind?.56*l.interest:0],
    ['share',d.keepsake&&familiar>.24&&(c.time==='dusk'||toy?.strength>1)?
      (.7+familiar)*(c.time==='dusk'?1.42:.5)+.21*(toy?.strength||0):0],
    ['listen',.085+(1-l.energy)*.17]];
}
// A stem, drain and loose specimen belong to the terrace. Looking closer
// never creates a new one. Time belongs to the animal's simulation clock.
function actionFor(v,e,d,c){
  const rows=options(v,e,d,c).filter(([id])=>id!=='share'||d.keepsake===d.object?.kind);
  return v.life.album.pick(e,rows);
}
function start(v,e,d,c,why){
  const t=v.time,o=d.object;
  d.byHand=false;d.action=actionFor(v,e,d,c);d.reason=why;d.side=o.z>=0?1:-1;
  d.at=t;d.ended='';d.finished=false;d.engaged=true;d.phase='listen';d.held=false;
  d.time=0;d.attempt=0;d.release=0;d.invitedCast=false;d.chaseAt=0;
  d.due=t+.66+Math.random()*.76;d.heading=v.yaw;d.close=!!v.company;
  v.earSide=d.side>0?0:1;v.flickStart=t;v.next=t+7;
  v.eventAt=t;v.act='notice';v.rest=max(v.rest,v.age+7);
}
function stage(v,e,d,c,old){
  const g=e.garden,t=v.time;
  const recent=v.life.album.recent.find(r=>r.place===(e.city?'city':'lake'));
  const spring=recent?.object==='Peach'&&random()<.55?'Samara':'Peach';
  const kind=old?.kind||(e.rain?'Pearl':e.snow?'Powder':c.season==='spring'?spring:c.season==='summer'?'Samara':'Russet');
  const drip=kind==='Pearl',snow=kind==='Powder',dir=g.watch;
  const base=drip?g.lip:{x:dir.x+.247+random()*.048,z:dir.z+.10+random()*.047};
  const origin=g.tip;
  const o={kind,x:old?.x??base.x,z:old?.z??base.z,y:old?.y??.005,toX:base.x,toZ:base.z,
    spin:old?.spin??random()*6,vx:0,vz:0,vy:0,visible:true,scale:1,wet:0,roll:0,hit:0};
  const wing=!drip&&!snow&&!old&&!e.wind&&(e.city||!c.night)&&c.season!=='winter';
  const fall=!drip&&!old&&!snow;
  if(fall){o.x=origin.x;o.z=origin.z;o.y=origin.y}
  const fly=wing?{x:origin.x,z:origin.z,y:origin.y+.025,size:1}:null;
  Object.assign(d,{action:old?.action||'rest',reason:'weather',side:1,object:o,fly,origin,
    born:t,at:t,dropAt:t+2.1+random()*2.2,fall,duration:1.67+.42*random()-.37*(e.wind?1:0),
    ring:-10,splash:-10,ended:'',seen:false,finished:true,engaged:false,restored:!!old,
    phase:'settled',time:0,held:false,flightStarted:false,chaseAt:0,close:false,release:0,
    next:t+(old?13:drip?2.4:1.27)+random()*1.3,gust:t+27+random()*16,
    drops:0,dripAt:t+.34,impact:-1,flight:-1,wingAway:0,seed:random()*PI*2});
  if(drip){o.y=0;o.wet=g.moisture}
  if(old){
    o.vx=old.vx||0;o.vz=old.vz||0;o.vy=old.vy||0;o.spinRate=old.spinRate||0;
    if(old.duration>1&&Number.isFinite(old.lag+old.seed+old.toX+old.toZ)){
      d.fall=true;d.dropAt=t+old.lag;d.seed=old.seed;d.duration=old.duration;
      d.flightStarted=old.lag<0;o.toX=old.toX;o.toZ=old.toZ;
    }
  }
  g.visits++;
}
function garden(v,e,c){
  const g=e.garden,context=contextOf(e,c);
  let d=g.active;
  const mode=e.rain?'wet':e.snow?'snow':c.season;
  if(!d||g.mode!==mode){
    if(d?.engaged)end(v,e,d,'weather');
    if(d){
      if(wet(d.object)){
        g.moisture=d.object.wet;
        g.residual=mode==='snow'?null:{next:d.dripAt,remaining:2,bead:0};
      }
      else if(d.object?.leased){
        e.leaves?.release(d.object);g.saved=null;
      }else if(!cold(d.object))g.saved=d;
    }
    d=g.saved?.season===mode?g.saved:create(v,e,c,context);
    if(d.object?.leased&&!e.leaves?.list.includes(d.object))d=create(v,e,c,context);
    d.season=c.season;d.context=context;
    if(!d.object){
      const old=v.outing==='wake'?null:v.life?.album.restore(e,context);
      stage(v,e,d,c,old&&old.kind!=='Pearl'&&mode!=='wet'&&dist(old,g.bed)>.22?old:null);
    }
    const prior=g.active;
    if(mode==='wet'||mode==='snow')g.residual=null;
    if(prior){d.wetL=prior.wetL;d.wetR=prior.wetR}
    g.active=d;g.mode=mode;
  }
  d.context=context;v.discovery=d;return d;
}

function end(v,e,d,outcome){
  if(d.evade){
    if(d.phase==='reach'&&outcome==='missed'&&v.micro&&e.alarm<.04&&!v.company?.touch){
       v.micro.missAt=v.time;v.micro.missSide=d.side;
       v.missed={at:v.time,side:d.side,goal:[d.evade.x,d.evade.z],object:[d.object.x,d.object.z],kind:d.object.kind};
       v.flickStart=v.time;v.tailStart=v.time+.21;
       v.restUntil=v.time+3.65;v.afterMiss=v.time+.94;
    }
    d.evade=null;
  }
  if(!d.finished&&d.seen)v.life?.album.log(e,v,d.action,d.byHand?'finger':d.reason,d.object?.kind||'',outcome,d.at,d.close);
  d.finished=true;d.engaged=false;d.ended=outcome;d.phase='settled';d.held=false;
  d.next=v.time+17+random()*38;d.gust=v.time+17+random()*18;
  if(v.company)v.company.askAt=max(v.time+.91,v.company.askAt);
}
function ripple(v,e,d,source){
  const o=d.object,t=v.time;
  d.ring=t;
  if(source==='splash')d.splash=t;
  if(source==='splash'||t-d.lastSound>.082){
    e.emit(source,o.x,GROUND,o.z,source==='splash'?.98:source==='drip'?.76:.54,.85+.34*random());
    d.lastSound=t;
  }
}
function launch(o,v,dx,dz,force){
  const k=force/max(.001,hypot(dx,dz));
  o.vx=dx*k;o.vz=dz*k;o.vy=.21+force*.34;o.spinRate=(dx>0?1:-1)*(5+random()*7);
}
function settle(v,e,d,a,dt){
  const t=v.time,o=d.object;
  if(!o)return;
  if(wet(o)){
    const age=t-d.dripAt;
    if(age>=0){
      o.drop=max(.005,.473-4.905*age*age);o.bead=1;
      if(o.drop<=.005){
        o.bead=0;d.drops++;o.wet=min(1,o.wet+.46);ripple(v,e,d,'drip');
        d.dripAt=t+.22+random()*.63/(.61+a.rain);d.impact=t;
      }
    }else{o.drop=.474;o.bead=curve(1+age*6)}
    return;
  }
  if(d.fall){
    const elapsed=t-d.dropAt,progress=sat(elapsed/d.duration);
    const flow=curve(progress),arc=sin(PI*progress);
    const drift=arc*(.048*sin(7*progress+d.seed)+.048*a.wind);
    o.x=d.origin.x+(o.toX-d.origin.x)*flow+drift;
    o.z=d.origin.z+(o.toZ-d.origin.z)*flow+.039*arc*sin(8*progress+d.seed);
    o.y=.005+(d.origin.y-.005)*(1-progress**1.39)+.021*arc*sin(10*progress);
    o.roll=.94*arc*sin(12*progress+d.seed);
    o.spin=d.seed+flow*(3.98+1.55*a.wind);
    // Wind can catch the same leaf again as it crosses the threshold.
    // Keep the final point on the accessible stone used by the route.
    const chase=d.skitter;
    if(chase){
      o.x-=.34*flow;o.z+=.64*flow;
    }
    if(elapsed>=0&&!d.flightStarted){
      d.flightStarted=true;
      e.emit('rustle',o.x,o.y+GROUND,o.z,.37,1.37);
    }
    if(progress>=1){
      d.fall=false;d.due=t+.24+random()*.47;if(d.engaged&&d.phase!=='chase')d.phase='stalk';
      if(o.kind!=='Peach')e.emit('petal',o.x,GROUND,o.z,.32,o.kind==='Russet'?.82:1.14);
    }
  }else if(d.skitter&&!d.held){
    const age=t-d.dropAt-d.duration;
    const u=sat((age-.36)/1.72),w=sat((age-2.54)/1.35),k=.68*curve(u)+.32*curve(w);
    const lift=sin(PI*u)+.54*sin(PI*w),flutter=lift*sin(11*u+8*w+d.seed);
    o.x=o.toX-.34*(1-k)+.088*flutter;
    o.z=o.toZ+.64*(1-k)+.05*lift;
    o.y=.005+(.084+.036*a.wind)*lift+.025*flutter;
    o.roll=flutter*1.29;
    o.spin+=dt*lift*5;
    if(w>=1||v.outing!=='follow'||v.mode==='rest')d.skitter=false;
  }else if(!d.held&&(o.y>.005||o.vy>0||abs(o.vx)+abs(o.vz)>.001)){
    const count=Math.ceil(dt*90),edge=paving[e.city?'city':'lake'].court;
    for(let i=0;i<count;i++){
      const h=dt/count,air=o.y>.005||o.vy>0;
      const friction=exp(-(air?1.6:e.wet||cold(o)?15:5.8)*h);
      o.vy-=h*(o.kind==='Peach'?3.61:6.8);
      o.y+=o.vy*h;
      if(o.y<=.005){o.y=.005;o.vy=0}
      const oldX=o.x,oldZ=o.z;
      o.x+=o.vx*h;o.z+=o.vz*h;
      if(abs(o.x)<(e.foot?.x||1.03)+.06&&abs(o.z)<(e.foot?.y||2.61)+.06||dist(o,e.garden.bed)<.263){
        o.x=oldX;o.z=oldZ;o.vx*=-.29;o.vz*=-.29;
      }o.vx*=friction;o.vz*=friction;
      // Loose grit and planting catch light objects at the stone border.
      // Keep the settled position on the plaza even after a long swipe.
      const rim=min(edge[2]-abs(o.x),edge[3]-abs(o.z));
      if(rim<.19){
        const drag=exp(-h*sat((.19-rim)/.15)*49);
        o.vx*=drag;o.vz*=drag;o.spinRate=(o.spinRate||0)*drag;
        if(abs(o.x)>edge[2]-.038){o.x=Math.sign(o.x)*(edge[2]-.038);o.vx=0}
        if(abs(o.z)>edge[3]-.038){o.z=Math.sign(o.z)*(edge[3]-.038);o.vz=0}
      }
      o.spin+=(o.spinRate||0)*h;o.spinRate=(o.spinRate||0)*friction;
    }
    o.roll=sin(o.spin)*sat((o.y-.005)*14);
  }
  if(d.fly){
    const q=d.fly,f=max(0,t-d.dropAt+.17),k=sat(f/3.45);
    q.size=curve((1-k)*5);
    q.x=d.origin.x+.02*sin(t*3)+.22*f+.17*sin(f*6)*k;
    q.y=d.origin.y+.023+.25*f+.088*sin(f*9)*sin(PI*k);
    q.z=d.origin.z+d.side*(.36*f+.092*sin(f*7));
    // A butterfly over the walkway veers from an approaching nose.
    const head=v.micro?.muzzle||v;
    const dx=q.x-head.x,dz=q.z-head.z,range=hypot(dx,dz);
    if(range<.5){
      if(!q.escape)q.escape=Math.atan2(dz,dx);
      const offset=.335*curve((.5-range)/.27);
      q.x+=offset*cos(q.escape);q.z+=offset*sin(q.escape);
      q.y+=offset;
    }else q.escape=null;
    if(f>0&&!d.wingAway){d.wingAway=t;e.emit('flutter',q.x,q.y+GROUND,q.z,.48)}
    if(k>=1)d.fly=null;
  }
}

// Touch begins on the projected specimen. Resolve only on release, so a
// second pointer can still take the whole gesture for pinch zoom.
export function tease(v,e,dx,dz){
  const d=v.discovery,o=d?.object,p=v.company,t=v.time;
  if(p?.leaving||p?.annoy||!o?.visible||e.quiet||d.held||d.weight>.45||
      e.alarm>.04||t-d.lastTease<.26)return;
  if(wet(o)&&o.wet<.24)return;
  if(d.engaged)end(v,e,d,'invited');
  d.lastTease=t;d.seen=true;d.byHand=true;d.close=!!p;d.due=t+.41+.46*random();
  d.at=t;d.finished=false;d.engaged=true;d.held=false;d.attempt=0;d.invitedCast=false;d.chaseAt=0;
  d.skitter=false;d.reason='finger';d.phase='listen';d.next=t+45;d.gust=t+25;d.heading=v.yaw;
  const swipe=hypot(dx,dz);
  d.action=v.life.album.pick(e,options(v,e,d,{}).filter(r=>!['wings','share'].includes(r[0])&&(r[0]!=='follow'||swipe>.041)));
  if(p){p.last=t;p.wish='';p.offer=false;p.askAt=t+4}
  const available=v.act!=='nap'&&v.mode==='rest'&&!v.invitation&&unblocked(e,o,v)&&dist(o,v)<4.8;
  if(available){v.eventAt=t;v.act='notice';v.next=t+5;v.flickStart=t}
  else end(v,e,d,'distracted');
  if(wet(o)){ripple(v,e,d,'plink');return}
  if(d.fall&&t<d.dropAt){d.dropAt=t;d.due=t+d.duration;return}
  if(d.fall)d.dropAt=t-.2;
  d.fall=false;
  const goal=world(v,.26,d.side*.148);
  if(dist(o,v)>.59&&swipe<.015){dx=.064;dz=-.04}
  if(hypot(dx,dz)<.015){
    dx=goal.x-o.x;dz=goal.z-o.z;
    if(hypot(dx,dz)<.047){dx=.013;dz=d.side*(o.z*d.side>goal.z*d.side?-.06:.06)}
  }
  const distance=hypot(dx,dz);
  // Resist swipes into the chest. A fast, outward swipe can escape the paw.
  const u=world(v,.19,0);
  if(hypot(o.x+dx-u.x,o.z+dz-u.z)<.105){dx+=.068;dz+=d.side*.068}
  if(!cold(o)&&swipe>.103&&!e.wet&&!e.snow){
    // A deliberate long cast requests a short pursuit. Send it outward
    // along a safe fan, away from the body, before deciding to follow.
    if(dist(o,v)<.35&&dx<0&&abs(dz)<.04)dz=v.side*.13;
    d.action='follow';d.invitedCast=available;d.chaseAt=available?t+.74:0;d.due=t+1;
    launch(o,v,dx,dz,1.67);
  }else launch(o,v,dx,dz,min(.84,.21+2.31*distance)*(e.wet?.58:1));
  e.emit('petal',o.x,o.y+GROUND,o.z,.6,cold(o)?.54:1.1);
}
function aim(v,d,q,y,s,dt){
  d.fixation??={};d.fixation.x=q.x;d.fixation.z=q.z;d.fixation.y=y+GROUND;
  const da=Math.atan2(v.z-q.z,q.x-v.x)-v.yaw;
  const yaw=Math.atan2(sin(da),cos(da));
  d.look=ease(d.look,max(-.84,min(.84,yaw)),12,dt);
  d.up=ease(d.up,max(-.65,min(.43,Math.atan2(y-.263,max(.19,dist(v,q)-.112)))),10,dt);
  d.focus=ease(d.focus,s,9,dt);
}
function respond(v,e,d,o,t){
  const action=d.action;
  if(d.phase==='reach'||d.phase==='pin'||d.phase==='rebound'){
    const age=t-d.strikeAt;
    if(d.phase==='reach'&&age>.62){
      if(action==='retry'&&d.attempt===1){
        d.phase='stalk';d.due=t+.43;v.earSide=1-v.earSide;v.flickStart=t;
      }else end(v,e,d,'missed');
    }else if(d.phase==='pin'&&t>d.release){
      d.held=false;d.phase='rebound';d.back=t;
      if(action==='peek'||action==='share')launch(o,v,.11,v.side*.203,.29);
    }else if(d.phase==='rebound'&&t-d.back>(wet(o)?.98:.61)){
      end(v,e,d,wet(o)?'splashed':cold(o)?'dusted':action==='share'?'returned':o.hit);
      if(action==='lick'||cold(o)&&random()<.38){
        v.act='wash';v.washSide=d.side;v.eventAt=t;v.next=t+3.6;
        if(v.company)v.company.next=v.next;
      }
    }
    return;
  }
  if(d.fall||t<d.due||wet(o)&&d.drops<2)return;
  if(['listen','wings','scent'].includes(action)){
    if(t>d.due+(action==='listen'?.55:1.25))end(v,e,d,'watched');
    return;
  }
  relative(v,o,d);
  const r=hypot(d.x-.16,abs(d.z)-.074);
  if(r>.192||d.x<.092||d.x>.339||abs(d.z)<.038){
    const follow=!v.company?.touch&&!v.company?.palm;
    if((follow||d.reason==='finger')&&r>.16&&dist(v,o)<5&&!v.shelter&&!e.rain&&!e.snow&&
       d.reason!=='pursue'&&unblocked(e,o,v)&&v.life.energy>.13){
      const side=o.z>=0?1:-1;
      const goal={x:o.x-.266,z:o.z-.112*side};
      if(clear(e,goal,.045)&&depart(e,v,goal,'pursue')){
        d.heading=.16*side;d.side=side;
        d.phase='chase';d.reason='pursue';d.due=t+1;d.chaseAt=0;return;
      }
    }
    if(t>d.due+.77)end(v,e,d,'out-of-reach');
    return;
  }
  d.side=Math.sign(d.z)||v.side;
  d.strikeAt=t;d.attempt++;d.phase='reach';v.tailStart=t;
  d.strike=.32+.12*random()+(wet(o)?.079:0);
}
// Called *after* wrist IK, before the mirrored pass. The actual pad is
// authoritative. A failed reach must never make a sound or push an object.
export function land(v,e,side,pad){
  const d=v.discovery,t=v.time;
  if(!d||d.side!==side||d.phase!=='reach'||d.weight<.91||d.lift>.0018||t-d.strikeAt<d.strike*.86)return;
  const o=d.object;
  const gap=dist(pad,o),height=pad.y-GROUND-o.y;
  if(gap>.024||abs(height)>.013)return;
  d.contacts++;d.back=t;d.phase='rebound';
  d.lastContact={t,gap,height,x:pad.x,z:pad.z,side,kind:o.kind,action:d.action,at:e.time};
  e.leaves?.kick(v,d,pad.x,pad.z,pad.y);
  const water=wet(o);
  if(water||cold(o)){
    d[side===1?'wetR':'wetL']=water?1:.46;
    if(water)ripple(v,e,d,'splash');
    else{
      o.scale=.6;launch(o,v,.08,.19*side,.26);d.splash=t;
      e.emit('petal',pad.x,pad.y,pad.z,.92,.48);
    }
    e.track(pad.x,pad.z,v.yaw,side===1?1:0);v.flickStart=t;
    return;
  }
  const pin=['pin','peek','retry','share'].includes(d.action);
  if(pin){
    d.phase='pin';d.held=true;d.release=t+(d.action==='peek'?1.04:.36+random()*.44);
    o.vx=o.vy=o.vz=0;o.hit='pinned';
  }else{
    launch(o,v,.25,.092*side,d.action==='follow'?1.81:.63+random()*.31);o.hit='tossed';
    if(d.action==='follow')d.chaseAt=t+.91;
  }
  e.emit('petal',pad.x,pad.y,pad.z,(pin?.79:1.02)*(o.kind==='Peach'?.16:1),o.kind==='Russet'?.79:1.07);
}
export function discover(v,e,c,a,dt){
  if(!v.life?.album)return;
  const t=v.time,p=v.company;
  const g=terrace(e),d=garden(v,e,c);
  if(v.afterMiss&&t>v.afterMiss){
     v.afterMiss=0;
     if(!p&&!v.leaving&&!e.rain&&e.alarm<.04&&v.mode==='rest'){
       v.act='wash';v.washSide=v.missed.side;v.eventAt=t;v.next=t+2.48;
       v.missed.wash=t;
     }
  }
  if(d.wetPad&&d.lastContact&&t-d.lastContact.t>.34&&!d.lastContact.shaken&&t-d.wetPad.at<.13){
     const hand=d.wetPad;
     d.lastContact.shaken=t;
     d.shed={x:hand.x,y:hand.y-GROUND,z:hand.z,at:t,side:d.lastContact.side};
     e.track(hand.x,hand.z,v.yaw,d.lastContact.side>0?1:0);
  }
  if(d.shed&&t-d.shed.at>.22&&!d.shed.settled){
     d.shed.settled=true;
     const j=d.shed;
     e.emit('plink',j.x+.048,GROUND,j.z+j.side*.072,.132,1.12);
  }
  if(!e.rain)g.moisture*=exp(-dt*.091);
  if(g.residual){
    const r=g.residual,h=t-r.next;
    r.drop=max(.005,.473-4.905*max(0,h)**2);r.bead=curve(1+6*h);
    if(r.drop<=.005){
      r.bead=0;g.moisture=min(1,g.moisture+.061);g.lastDrop=t;
      e.emit('drip',g.lip.x,GROUND,g.lip.z,.26+.34*g.rainTail,.93+.15*random());
      if(--r.remaining)r.next=t+1.41+random();else g.residual=null;
    }
  }
  if(p&&!p.encounter){p.encounter=t;p.discovered=true}
  const alarm=e.alarm>.045||c.weather==='storm';
  const busy=p&&!p.leaving&&(p.annoy||p.touch||p.palm||p.wave>.04||p.toy||p.offer||
    p.wish==='gift'||p.recline>.04||t<p.respondTo||p.bunt>.13||t-p.last<.78&&p.handled&&p.last!==d.lastTease);
  const home=v.mode==='rest'&&!v.pivoting&&v.speed<.04;
  const free=!v.ribbon&&home&&v.act!=='roll'&&!(v.rollAmount>.032)&&!alarm&&!busy&&v.act!=='nap'&&!v.paused&&(!e.rain||v.shelter&&e.shelter);
  d.wetL*=exp(-dt*.073);d.wetR*=exp(-dt*.073);
  if(d.engaged&&(!free&&d.phase!=='chase'||alarm)){
    end(v,e,d,alarm?'alarm':busy?'touch':'left');
  }
  if(!free&&d.phase==='chase'&&v.intent!=='pursue')end(v,e,d,'left');
  if(d.phase==='chase'&&home){d.phase='stalk';d.due=t+(v.lastJump?.at>t-1?.46:.91);
    d.action=v.outing==='follow'||!d.byHand?'pin':(d.seed>PI?'peek':'share');v.next=t+3.1}
  if(d.object){
    settle(v,e,d,a,dt);
    if(wet(d.object)){g.moisture=d.object.wet;g.lastDrop=d.ring}
    if(!d.engaged&&!d.fall&&t>d.gust&&!wet(d.object)&&!cold(d.object)&&!e.wet){
      d.gust=t+19+random()*31;
      if(e.wind||random()<.65){
        const dx=g.watch.x+.253-d.object.x,dz=g.watch.z+.112-d.object.z;
        launch(d.object,v,dx+.11*sin(t),dz+.16*cos(t),.22+random()*.42);
        e.emit('rustle',d.object.x,GROUND,d.object.z,.16);
      }
    }
  }
  if((e.moment==='rain'||e.leaves&&!e.moment&&v.life?.interest>.53&&v.life.energy>.43&&
     t>4.7&&c.weather==='rain'&&v.trips%3===0)&&free&&!v.rainStudy&&wet(d.object)&&d.drops>=2&&!d.engaged&&
     v.shelter&&v.act!=='wash'&&t>2.31&&!p?.touch){
     start(v,e,d,c,'weather');d.action='lick';d.due=t+.77;v.rainStudy=t;
  }
  if(d.chaseAt&&(alarm||busy||t>d.chaseAt+6))d.chaseAt=0;
  if(!v.outing&&d.chaseAt&&t>=d.chaseAt&&free&&d.object){
    d.chaseAt=0;
    if(dist(v,d.object)>.47){
      d.engaged=true;d.finished=false;d.reason=d.invitedCast?'finger':'follow';d.at=t;d.due=t;
    }
  }
  if(free&&!v.outing&&!d.engaged&&!d.chaseAt&&t>d.next&&!v.invitation&&v.act!=='wash'&&v.act!=='loaf'){
    const r=dist(v,d.object);
    d.next=t+5+random()*12;
    if(r<.65||d.fall&&r<1.8||r<3.6&&unblocked(e,v,d.object)&&v.life.interest>.36&&random()<.47){
      start(v,e,d,c,'weather');
    }
  }
  const o=d.object;
  if(o&&!d.seen&&v.rig&&inSight(e,v)&&unblocked(e,o))d.seen=true;
  if(p&&o&&p.show>.83)d.close=true;
  let focus=false,weight=0,load=0,lift=0,gather=0,shake=0,scent=0;
  if(d.engaged&&free){
    d.time=t-d.at;
    if(d.time>.136){
      const fly=d.fly&&(d.action==='wings'||!d.wingAway||t-d.wingAway<.33);
      const target=fly?d.fly:o;
      aim(v,d,target,wet(o)&&t-d.impact>.72?min(.44,o.drop||0):target.y,1,dt);focus=true;
    }
    if(d.phase==='reach'&&d.action!=='retry'&&!v.missed&&!d.evade&&o.kind==='Russet'&&
        !e.wet&&!e.snow&&!d.byHand&&t-d.strikeAt>.27*d.strike&&
        (e.moment==='miss'||e.leaves&&a.gust>.73&&e.wind&&v.trips%4===1)){
       // Keep the attempted wrist trajectory. The wind can carry the leaf
       // outside it. Only the solved, moving target can produce a real hit.
       relative(v,o,d);
       d.evade={x:o.x,z:o.z,at:t};
       launch(o,v,.87,.46*d.side,1.55);
       e.emit('rustle',o.x,GROUND,o.z,.19,.84);
    }
    if(d.time>12)end(v,e,d,'settled');
    else if(t>d.at+.33)respond(v,e,d,o,t);
    if(d.engaged){
      v.act='notice';v.next=t+1.4;
      if(p)p.next=max(p.next,t+1.73);
      if(d.action==='scent')scent=.52+.44*sin(11*d.time);
      if(d.action==='listen')v.earFlick=max(v.earFlick,.5*curve(sin(7*d.time)));
      if(d.action==='peek'&&d.phase==='pin')scent=.63;
      if(d.action==='wings'&&d.wingAway&&t-d.wingAway<1.5)
        v.tailBeat=max(v.tailBeat,.77*curve((t-d.wingAway)*5));
      if(!['wings','listen'].includes(d.action)&&!d.fall&&d.phase!=='rebound')load=curve((t-d.due+.53)*1.94)*.73;
      if(d.phase==='reach'||d.phase==='pin'){
        const f=sat((t-d.strikeAt)/d.strike);
        weight=curve(f*1.12);lift=.071*sin(PI*f)**1.3;
        gather=curve((f-.55)*2.5);load=.91;
        if(d.phase==='pin'&&d.action==='peek')d.look+=.014*sin(t*11);
      }else if(d.phase==='rebound'){
        const age=t-d.back,wetPaw=wet(o)||cold(o);
        weight=curve(1-age/(wetPaw?.98:.52));
        const kick=d.action==='dip'?.22:d.action==='lick'?.47:d.action==='snow-test'?.33:1;
        shake=wetPaw?sin((29+8*kick)*age)*curve(age*6)*curve((.81-age)*3)*.037*kick:0;
        lift=(wetPaw?.071+.047*kick:.052)*curve(age*7)*weight;
        gather=weight*.72;
        if(wetPaw)v.closure=max(v.closure,.55*curve(age*9)*curve((.39-age)*6));
      }
      v.life.attention=d.action;
    }
  }else if(free&&v.act!=='wash'&&v.act!=='loaf'&&!v.watching){
    if(t<g.attendUntil&&g.event!=='none')
      observe(e,'cord',g.cord.x,g.cord.y+GROUND,g.cord.z);
    if(dist(v,g.tip)<1.22&&e.wind)observe(e,'canopy',g.tip.x-.497*(g.stem||0)+.028*sin(t*2.3),GROUND+.497,g.tip.z);
    if(d.probe&&t<d.scanUntil&&d.probe.kind==='canopy'){
      v.scent=max(v.scent,.39+.28*sin(8.43*t));v.earSide=d.probe.z>v.z?1:0;
    }
    sense(v,e,d);
    if(d.probe&&t<d.scanUntil){
      aim(v,d,d.probe,d.probe.y-GROUND,.75,dt);focus=true;
      v.life.attention=d.probe.kind;
    }
  }
  const leaves=e.leaves;
  const track=leaves?.hero&&v.outing==='wake'?leaves.hero:leaves?.time<leaves?.fixUntil?leaves.fix:null;
  if(track&&!track.leased&&free&&!d.engaged&&!p&&!v.afterMiss&&v.act!=='wash'&&v.act!=='loaf'&&sight(v,track,e,5.3)){
     aim(v,d,track,track.y,.8,dt);focus=true;
  }
  if(v.ribbon&&g.fringe){aim(v,d,g.fringe,g.fringe.y,.97,dt);focus=true}
  if(!focus&&d.phase==='chase'&&o){
    aim(v,d,o,o.y,.82,dt);focus=true;
  }
  if(!focus&&v.outing==='look'&&v.turnBack&&g.event!=='none'){
    aim(v,d,g.cord,.35,.88,dt);focus=true;
  }
  if(!focus&&v.outing==='wake'&&t>1.37&&o){
    aim(v,d,d.fly||o,(d.fly||o).y,.83,dt);focus=true;
  }
  if(!focus&&v.ackAt&&t-v.ackAt<1.27&&e.eye&&v.act!=='nap'){
    aim(v,d,e.eye,e.eye.y-GROUND,.81,dt);focus=true;
  }
  if(!focus){d.focus=ease(d.focus,0,6,dt);if(d.focus<.02)d.fixation=null}
  if(weight&&o&&d.phase!=='rebound'&&!d.evade)relative(v,o,d);
  d.weight=weight||ease(d.weight,0,alarm||busy?24:12,dt);
  d.load=ease(d.load,load,9,dt);d.gather=ease(d.gather,gather,18,dt);
  d.scent=ease(d.scent,scent,11,dt);d.flick=shake;
  d.lift=lift;d.twist=d.action==='retry'&&d.attempt===1?.065:0;
}

