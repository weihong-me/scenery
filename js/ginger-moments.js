// Site coordinates in metres. Only the animal's attention and pose depend
// on this controller. A visible tap and the swaying mesh share one pivot.
import {voices} from './voice-bank.js';
import {GROUND} from './site.js';
const {min,max,hypot,abs,sin,cos,exp}=Math;
const clamp=x=>min(1,max(0,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x));
const ease=(a=0,b,k,dt)=>a+(b-a)*(-Math.expm1(-k*dt));
const pulse=(t,c,r)=>exp(-(((t-c)/r)**2));
// Measured from the lower edge of the Blender ornament, in its local axes.
// Length, pendulum stiffness, damping, impulse, contact sound, loose end.
const cords={
 lunar:[.215,42,1.54,6.25,'rustle',1],lantern:[.214,44,1.58,6.18,'rustle',1],
 boat:[.168,52,1.86,4.3,'rustle',1],xmas:[.156,60,2.24,3.72,'pat',0],
 moon:[.157,56,2.1,3.1,'bean',0],newyear:[.147,60,2,3.61,'flutter',0],
 hill:[.141,49,2.05,3.25,'rustle',0],pumpkin:[.148,49,2.6,2.47,'pat',0],
 qixi:[.129,63,2.32,3.78,'flutter',0],love:[.129,63,2.32,3.78,'flutter',0],
 qing:[.194,42,2.9,0,'rustle',0]
};
// Longer suspension on the small tokens puts the underside at wrist
// height. Extend only the straight thread, preserving carved proportions.
export function fitToken(id,positions){
 const s=cords[id];
 if(!s||s[0]>=.2||!s[3])return positions;
 const p=positions.slice();
 let len=0;
 for(let i=1;i<p.length;i+=3)len=max(len,-p[i]);
 const extra=.205-len;
 for(let i=1;i<p.length;i+=3)if(p[i]<-.018)p[i]-=extra;
 return p;
}
function point(o,g,l){
  const a=g.swing,b=g.splay;
  o.x=g.hook.x+l*sin(b);o.y=.441-l*cos(b)*cos(a);o.z=g.hook.z-l*cos(b)*sin(a);
}
// A short damped pendulum. Substep with the ecology clock, not the framerate.
export function hang(e,v,c,dt){
 const g=e.garden,id=c.event||'none',r=e.shelter,s=cords[id],t=v.time;
 if(g.event!==id||!g.hook){
    g.event=id;g.swing=g.velocity=0;g.splay=0;g.touchAt=-100;
    g.hook={x:r.x+(s?.[3] ? .267:.238),z:r.z+(s?.[5] ? .163:s?.[3] ? .174:.276)};
    g.length=s?.[3]&&s[0]<.2 ? .205 : s?.[0];
    g.center=s?.[3]&&s[0]<.2 ? .112+.205-s[0] : .56*(s?.[0]||0);
    g.fringe={};g.restSince=t;g.visitDone=false;g.attendUntil=-1;
    if(v.ribbon){v.ribbon.end='removed';v.ribbon=null}
    if(v.discovery?.probe?.kind==='cord')v.discovery.probe=null;
    if(e.motions)delete e.motions.cord;
 }
 if(!s)return;
 const steps=max(1,Math.ceil(dt*110)),h=dt/steps;
 for(let j=0;j<steps;j++){
    g.velocity+=h*((e.wind?4.7:1.4)*sin(t*2.3)-s[1]*sin(g.swing)-g.velocity*s[2]);
    g.swing=min(.94,max(-.94,g.swing+h*g.velocity));
 }
 g.splay=.39*g.swing;
 point(g.cord,g,g.center);point(g.fringe,g,g.length);
 const can=v.mode==='rest'&&!v.pivoting&&v.act!=='nap'&&v.act!=='roll'&&v.act!=='wash'&&
   e.alarm<.045&&!e.quiet&&!v.company?.touch&&!v.company?.palm&&
   !v.discovery?.engaged&&!v.invitation&&!v.leaving&&v.time>1.15&&!e.rain&&!e.snow&&
   hypot(v.x-r.x,v.z-r.z)<.055&&abs(v.yaw)<.4;
 const prompted=t-g.touchAt<2.1;
 const automatic=e.luckyView&&id==='lunar'&&!g.visitDone&&t>5.1||(!g.visitDone&&!v.outing&&t>g.restSince+4.3&&
    v.life?.interest>.38&&v.life?.energy>.32&&(v.trips+v.tag)%4!==1);
 if(can&&!v.ribbon&&s[3]&&(prompted||automatic)&&t>(v.nextRibbon||0)){
    if(!prompted&&!(e.luckyView&&t<6.2)&&v.life?.charms?.[id]&&v.life.visitNo-v.life.charms[id]<3)return;
    g.visitDone=true;g.touchAt=-100;
    g.attendUntil=t+2.9;
    v.nextRibbon=t+7;v.restUntil=t+4.9;v.rest=max(v.rest,v.age+5);
    v.act='notice';v.next=t+4.9;v.eventAt=t;
    v.earSide=1;v.flickStart=t;v.tailStart=t+.5;
    v.ribbon={at:t,event:id,phase:'watch',prompted,swats:0,nudges:0,near:2,far:0};
 }
 const u=v.ribbon;
 if(!u)return;
 const age=t-u.at;
 if(!can||age>4.7){
    v.lastRibbon={...u,end:can?'settled':'interrupted'};
    if(!can)v.restUntil=t;
    v.ribbon=null;return
 }
 u.phase=age<.75?'watch':!u.swats&&age<1.68?'raise':u.nudges?'recover':age<2.74?'follow':'release';
 if(age>3.18&&u.nudges&&!u.wipe){
    u.wipe=true;
    v.act='wash';v.washSide=1;v.next=t+3.4;v.eventAt=t;v.restUntil=t+3.35;
    if(v.company)v.company.voiceAt=Infinity;
    v.lastRibbon={...u,end:'wash'};v.ribbon=null;
 }
}
export function reaction(v,e,dt){
 const t=v.time,g=e.garden,u=v.ribbon;
 const m=v.micro??={reach:0,watch:0,duck:0,chip:0,blep:0,lap:0,brush:0,listen:0,puff:0};
 const elapsed=u?t-u.at:10,after=u?.swats?t-u.hit:0;
 const lift=u?smooth((elapsed-.61)/.56)*(u.swats?1-smooth(after/.47):1-smooth((elapsed-1.4)/.34)):0;
 const bounce=u?.nudges?t-u.noseAt:-1;
 m.reach=ease(m.reach,lift,lift>m.reach?23:14,dt);
 m.watch=ease(m.watch,u?smooth(elapsed/.46)*(1-smooth((elapsed-2.39)/.8)):0,9,dt);
 m.duck=ease(m.duck,bounce>=0?pulse(bounce,.116,.166):0,24,dt);
 // Lean into the return path before the fringe approaches. No hit is forced.
 m.sniff=ease(m.sniff,u?.swats&&cords[u.event][5]?smooth(after/.36)*(1-smooth((after-.97)/.41))*(1-smooth(bounce/.18)):0,19,dt);
 m.puff=bounce>=0?pulse(bounce,.78,.18):0;
 if(u){
    v.focus=-.28;v.cock=-.175;v.watching=0;
    if(bounce>=0)v.closure=max(v.closure,.97*pulse(bounce,.122,.119),.64*pulse(bounce,.74,.177));
 }
 m.chip=m.blep=m.lap=m.brush=m.listen=0;
 ambient(v,e,m,t,dt);
}
function record(e,v,u,action){
 const life=v.life;
 if(!life)return;
 if(life.charms)life.charms[u.event]=life.visitNo;
 life.album?.log(e,v,action,u.prompted?'finger':'breeze',u.event,'touched',u.at,!!v.company);
}
// Evaluate once, after IK. The model is also traversed for reflections.
export function pawCatch(e,v,pad){
 const u=v.ribbon,m=v.micro,t=v.time;
 if(!u||u.swats||m.reach<.84||u.lastPad===t)return;
 u.lastPad=t;
 const g=e.garden,o=g.fringe,s=cords[u.event];
 const gap=hypot(pad.x-o.x,pad.y-o.y-GROUND,pad.z-o.z);
 u.padMin=min(u.padMin??2,gap);
 if(gap>.015)return;
 u.swats++;u.hit=t;u.padGap=gap;g.velocity=-s[3];v.tailStart=t;v.earSide=1;v.flickStart=t;
 e.emit('ornament',o.x,o.y+GROUND,o.z,.57,.93);
 record(e,v,u,'bat');
}
export function noseCatch(e,v,nose){
 const u=v.ribbon,t=v.time;
 if(!u||!u.swats||u.nudges||u.lastNose===t||t-u.hit<.39||t-u.hit>1.28)return;
 u.lastNose=t;
 const g=e.garden,o=g.fringe;
 if(g.velocity<=0||!cords[u.event][5])return;
 const gap=hypot(nose.x-o.x,nose.y-o.y-GROUND,nose.z-o.z);
 u.near=min(u.near,gap);
 if(u.near===gap)u.xyz=[nose.x,nose.y,nose.z,o.x,o.y+GROUND,o.z];
 // Only the loose silk fringe can brush the pad of the nose.
 if(gap>.028)return;
 u.nudges++;u.noseAt=t;v.micro.bounceAt=t;g.velocity*=-.27;
 v.flickStart=t;v.earSide=1;v.tailStart=t+.23;
 e.emit('fur',nose.x,nose.y,nose.z,.42,1.1);
 record(e,v,u,'sniff');
}
// A surprise needs a real stimulus. Rate limiting is shared by both
// districts and survives a page reload, unlike the transient rig state.
function surprise(life,key){
 if(!life?.charms||life.surprise||life.visitNo-(life.charms[key]??-9)<3)return false;
 life.charms[key]=life.visitNo;life.surprise=key;return true;
}
function ambient(v,e,m,t,dt){
 const d=v.discovery,p=v.company,g=e.garden,life=v.life,q=d?.probe;
 const calm=e.alarm<.04&&!e.quiet&&!p?.touch&&!p?.palm&&!v.ribbon&&
    !v.leaving&&v.mode==='rest'&&!(v.rollAmount>.05);
 const awake=calm&&v.act!=='nap'&&!v.hop;
 const probe=q&&t<d.scanUntil&&e.time-q.at<.31&&q.speed>.019?q.kind:'';
 const interest=awake&&!d?.engaged&&v.act!=='wash';
 const bird=interest&&(v.watching>0&&v.target?.left>0?v.target:
   probe==='swallow'||probe==='duck'||probe==='heron'?q:null);
 // Use the solved pad contact from the previous frame, never the planned hit.
 const hit=d?.lastContact;
 if(hit&&m.last!==hit&&t-hit.t<.18){
    m.last=hit;m.pinAt=hit.t;m.pinSide=hit.side||1;
    if(hit.kind==='Pearl'||hit.kind==='Powder')m.flickAt=hit.t;
    m.wet=hit.kind==='Pearl'||hit.kind==='Powder';
 }
 m.accents=ease(m.accents,e.alarm>.05||v.leaving||e.quiet||p?.touch?0:1,17,dt);
 const surpriseAge=t-(m.sneezeAt??-9);
 if(surpriseAge<.8&&v.act!=='nap'&&!p?.touch){
    v.closure=max(v.closure,.95*pulse(surpriseAge,.117,.126));
    m.puff=max(m.puff,.82*pulse(surpriseAge,.33,.16));
    m.duck=max(m.duck,.66*pulse(surpriseAge,.165,.15));
 }
 const pin=t-(m.pinAt??-2);
 if(awake&&pin<1.45&&pin>=0){
    m.brush=(m.wet?.8:.27)*pulse(pin,.49,.19);
    m.lap=m.last.action==='lick'?.74*pulse(pin,.56,.13):0;
    v.closure=max(v.closure,m.brush*.37);
 }
 if(interest&&bird&&t>(m.nextBird||0)&&life?.interest>.4){
    m.song=t;m.nextBird=t+19+13*(life?.calm||0);
    m.quick=surprise(life,'birds');v.flickStart=t;v.earSide=bird.z>v.z?1:0;
 }
 const s=t-(m.song??-3);
 if(bird&&s<1.32){
    m.listen=smooth(s*6)*smooth((1.32-s)*4);
    if(m.quick)m.chip=.24*pulse(s,.27,.052)+.19*pulse(s,.41,.068)+
       .22*pulse(s,.64,.062)+.17*pulse(s,.78,.052);
 }else if(!bird)m.song=null;
 if(interest&&(probe==='dragonfly'||probe==='butterfly'||probe==='canopy'||probe==='train')){
    m.listen=.54+.26*cos(t*4.21);
    if(m.source!==probe){v.earSide=q.z>v.z?1:0;v.flickStart=t;m.source=probe}
 }else m.source=null;
 if(awake&&v.paused&&t-v.paused.at<.14&&v.tongue>.37&&surprise(life,'tongue'))m.pause=t;
 if(awake&&v.paused)m.blep=.62*smooth((.86-t+(m.pause??-1))/.46);
 if(calm&&v.act==='nap'&&v.dream>.35&&surprise(life,'dream')){
    v.tailStart=t+.15;v.flickStart=t;m.sleep=t;
 }
 m.twitch=calm&&v.act==='nap'?.45*pulse(t-(m.sleep??-1),.55,.16):0;
 // Motion opens the jaw just ahead of peak amplitude, including a
 // greeting heard in the wide shot without a close-up session.
 const record=v.callRecord,clip=record&&voices[record.variant];
 let call=0;
 if(clip){
    const age=(t-record.at+.024)*record.rate;
    if(age>=0&&age<clip[1]){
       const h=15*age/clip[1],i=Math.floor(h),a=clip[2];
       call=.0082*(a[i]+(a[i+1]-a[i])*(h-i));
    }else v.callRecord=null;
 }
 m.voice=ease(m.voice,call,call>m.voice?31:18,dt);
 // Stem response is integrated once per ecology tick, including on a
 // mirrored render. Contacts come from the previous posed head.
 if(g?.bed){
    const n=m.muzzle,r=g.bed;
    const dx=n?n.x-r.x:2,dz=n?n.z-r.z:2;
    const bend=n&&t-n.at<.2&&v.act!=='nap'&&n.y>.153?
      smooth((.245-hypot(dx,dz))/.142)*Math.sign(dx||1):0;
    if(abs(bend)>.48&&t>(g.nextBrush||0)&&!e.quiet){
       g.nextBrush=t+2.7;v.flickStart=t;v.earSide=dz<0?1:0;
       e.emit('rustle',n.x,n.y,n.z,.28,.97);
    }
    let x=g.stem||0,w=g.stemSpeed||0;
    for(let i=0,l=max(1,Math.ceil(dt*65));i<l;i++){
       w+=(.16*bend-x)*118*dt/l-7.9*w*dt/l;x+=w*dt/l;
    }
    g.stem=x;g.stemSpeed=w;
 }
}

