import {hang} from './ginger-moments.js';
// Touch and memory at the scale of the whole forecourt. No DOM, lens
// or particle effects here. The same intents run at every camera distance.
import {clear,depart,inSight,underRoof,unblocked} from './ginger-court.js';
import {GROUND} from './site.js';
const {min,max,exp,hypot,abs,sin}=Math;
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z);
export function greet(e,v,brush=false){
  if(!v||e.quiet||e.alarm>.06||!unblocked(e,v))return false;
  const t=v.time;
  if(t<(v.ackAt??-2)+.26)return false;
  v.flickStart=t;v.earSide=v.side>0?0:1;v.tailStart=t+.09;
  const repeated=t-(v.ackAt??-10)<.96;
  v.ackCount=repeated?1+v.ackCount:1;v.ackAt=t;
  const nap=v.act==='nap';
  v.response=nap?'dream':v.ackCount>3?'space':brush?'brush':v.mode==='rest'?'blink':'turn';
  if(nap)return true;
  if(v.ackCount>3){
    v.restUntil=t;v.rest=v.age;v.next=t+1;
    v.avoidUntil=t+3;return true;
  }
  const familiar=e.life?.places[e.city?'city':'lake']?.bonds||0;
  if(brush){v.brushed=t;v.next=max(v.next,t+1.7)}
  v.restUntil=t+1.65;
  v.startBlink=t+.12;v.blinkLength=brush?.65:.31+min(.26,familiar*.03);v.slowBlink=true;
  if(v.mode==='rest'&&!v.discovery?.engaged){
    v.attend=.48;
    if(brush||t>(v.replied??-11)+9&&Math.random()<.29){
      v.replied=t;
      e.emit(brush?'rustle':'meow',v.x,GROUND+.28,v.z,brush?.29:.52,.97+Math.random()*.09,brush?-1:Math.floor(Math.random()*5));
    }
  }
  if(!repeated)e.life?.visit?.(e,v,brush);
  return true;
}
export function beckon(e,point,find=false){
  const v=e?.cat;
  if(!v||e.quiet||e.alarm>.06||!clear(e,point,.05)||(!find&&!inSight(e,point)))return false;
  const dry=underRoof(e,point),wet=e.rain||e.snow||e.stayDry>e.time;
  if(wet&&!dry||v.time<(v.calledAt??-2)+.76)return false;
  v.flickStart=v.time;v.tailStart=v.time;v.calledAt=v.time;v.earSide=point.z>v.z?0:1;
  if(v.act==='nap'&&!find||v.time<v.avoidUntil||v.discovery?.held||v.company?.palm)return false;
  const den=point===e.shelter;
  if(gap(point,v)<.26){
    greet(e,v);
    if(den&&v.mode==='rest'&&v.act!=='nap'&&!v.discovery?.engaged){
      v.eventAt=v.time;v.act='knead';v.next=v.time+3.54;
    }
    return true;
  }
  v.invitation={den,x:point.x,z:point.z,at:v.time+.24+.23*(1-(v.life?.interest||.4)),dry:!!wet};
  v.response='listen';return true;
}
export function attendPlace(e,v,c,dt){
  const t=v.time,g=e.garden;
  g.clock=t;g.season=c.season;g.dark=c.night||c.time==='dusk';
  if(e.rain)g.rainTail=1;
  else g.rainTail*=exp(-dt*.57);
  hang(e,v,c,dt);
  // Three slowly recovering depressions in the stitched bed.
  const r=e.shelter;
  for(let i=0;i<3;i++){
    // Match the three pressure lobes of the actual mattress shader.
    const x=r.x+.04-.17*i,dx=v.x-x,dz=v.z-r.z;
    let pad=0;
    if(v.paws)for(const o of v.paws){
      if(!o.support||!o.lock)continue;
      pad+=.27*max(0,1-35*(o.lock.x-x)**2-11*(o.lock.z-r.z)**2);
    }
    const press=min(1,pad+max(0,1-(dx*dx*5+dz*dz*12))*
      (.124+1.22*v.pose+.15*(v.mass?.p[1]||0)));
    const w=g.seat[i];
    g.seat[i]+=(press-w)*(1-exp(-dt*(press>w?10:1.7)));
  }
  if(v.hop)return;
  const p=v.invitation;
  if(!p||t<p.at)return;
  if(e.alarm>.05||t>p.at+3||p.dry!==!!(e.rain||e.snow||e.stayDry>e.time)){v.invitation=null;return}
  if(v.discovery?.held||v.discovery?.weight>.4||v.company?.touch||v.company?.palm)return;
  v.invitation=null;
  if(depart(e,v,p,p.dry?'shelter':p.den?'nest':'beckon')){
    v.outing=p.den&&!p.dry?'return':'';
    v.response='coming';v.paused=null;v.restUntil=0;
    if(v.discovery)v.discovery.chaseAt=0;
  }
}
export function jiggle(e){
  const g=e.garden,v=e.cat;if(!g||!v)return;
  if(g.event==='none'||!g.fringe||e.quiet||e.alarm>.04)return;
  g.touchAt=v.time;
  g.velocity+=(g.swing>0?-1:1)*2.3;
  e.emit('ornament',g.cord.x,g.cord.y+GROUND,g.cord.z,.37,1.1);
  if(gap(v,g.cord)<3.1&&v.act!=='nap'&&unblocked(e,v,g.cord)){
    v.flickStart=v.time;g.attendUntil=v.time+2.6;
  }
}
