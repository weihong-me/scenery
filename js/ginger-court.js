import {advanceGait,mattress,track} from './ginger-stride.js';
import {chooseSide,wheelStep,startBound,boundStep} from './ginger-performance.js';
import {paving} from './ginger-ground.js';

// The court is flat. Coordinates are metres in the plaza, independent of the
// off-axis camera. Only destination selection needs a projection.
const {abs,min,max,atan2,sin,cos,hypot,exp}=Math;
const world=e=>e.city?'city':'lake';
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const delta=(a,b)=>atan2(sin(a-b),cos(a-b));
function bounds(e){
  const g=paving[world(e)];
  return {x:max(g.vehicle[2],e.foot?.x||0)+.54,z:max(g.vehicle[3],e.foot?.y||0)+.54,
    edge:g.court[2]-.29,end:g.court[3]-.29};
}
export function clear(e,p,r=0){
  const b=bounds(e);
  return !e.shelter?.posts.some(q=>distance(q,p)<(q.radius||.195)+min(r,.06))&&abs(p.x)+r<=b.edge&&abs(p.z)+r<=b.end&&
    (abs(p.x)>=b.x+r||abs(p.z)>=b.z+r);
}
// Test the entire segment against the tyre/body envelope, including tangency.
function crosses(a,b,rx,rz){
  let lo=0,hi=1;
  for(const k of ['x','z']){
    const d=b[k]-a[k],r=k==='x'?rx:rz;
    if(abs(d)<1e-7){if(abs(a[k])>=r)return false;continue}
    const u=(-r-a[k])/d,v=(r-a[k])/d;
    lo=max(lo,min(u,v));hi=min(hi,max(u,v));
  }
  return lo<hi;
}
function blocked(e,a,b){
  const box=bounds(e);
  if(crosses(a,b,box.x,box.z))return true;
  if(e.shelter){
    for(const post of e.shelter.posts){
      const dx=b.x-a.x,dz=b.z-a.z;
      const t=max(0,min(1,((post.x-a.x)*dx+(post.z-a.z)*dz)/(dx*dx+dz*dz||1)));
      if(hypot(post.x-a.x-dx*t,post.z-a.z-dz*t)<(post.radius||.195))return true;
    }
  }
  return false;
}
// Small visibility graph. Search only on changes of intent, footprint or rain.
// The den has a single threshold. Once the approach starts, a shortcut
// to the current target cannot cut a corner through a low sill.
export function route(e,from,to){
  const r=e.shelter;
  if(!r)return search(e,from,to);
  const entry=r.gate;
  if(!entry)return search(e,from,to);
  const inside=p=>p.x<r.x+.47&&p.x>r.x-.32&&abs(p.z-r.z)<.24;
  const out=inside(from),into=inside(to);
  if(out===into)return search(e,from,to);
  const path=search(e,out?entry:from,into?entry:to);
  if(!path.length)return [];
  if(out)path.unshift(entry);else path.push(to);
  return path;
}
function search(e,from,to){
  if(!clear(e,to))return [];
  if(!blocked(e,from,to))return [to];
  const b=bounds(e),nodes=[from,to];
  for(const s of [-1,1])for(const t of [-1,1])nodes.push({x:s*(b.x+.18),z:t*(b.z+.19)});
  if(e.shelter){
    const {x,z}=e.shelter,tree=e.garden?.bed;
    nodes.push({x,z},{x:x+.79,z},{x:x-.79,z});
    if(tree)for(let k=0;k<8;k++)nodes.push({x:tree.x+.59*cos(k*Math.PI/4),z:tree.z+.59*sin(k*Math.PI/4)});
    for(const sign of [-1,1]){
      nodes.push({x:x+sign*.91,z},{x,z:z+sign*.85});
      for(const side of [-1,1])nodes.push({x:x+sign*.87,z:z+side*.79});
    }
  }
  const costs=nodes.map(()=>Infinity),prev=[],done=[];costs[0]=0;
  for(;;){
    let i=-1,best=Infinity;
    for(let j=0;j<nodes.length;j++)if(!done[j]&&costs[j]<best){best=costs[j];i=j}
    if(i<0)return [];
    if(i===1)break;
    done[i]=true;
    for(let j=1;j<nodes.length;j++){
      if(done[j]||!clear(e,nodes[j]))continue;
      const d=best+distance(nodes[i],nodes[j]);
      if(d<costs[j]&&!blocked(e,nodes[i],nodes[j])){costs[j]=d;prev[j]=i}
    }
  }
  const path=[];for(let j=1;j;j=prev[j])path.unshift(nodes[j]);
  return path;
}
export function unblocked(e,p,eye=e.eye){
  return !eye||!crosses(p,eye,e.foot?.x||1,e.foot?.y||2.52);
}
function visible(e,p){
  if(!e.project)return .5;
  const s=e.project(p);
  if(s.hidden||s.left<.025||s.right>.975||s.bottom>.971||
    (s.bottom>.875&&s.right>.32&&s.left<.68))return -1;
  if(!unblocked(e,p))return -1;
  return s.x;
}
export function inSight(e,p){
  return visible(e,p)>=0;
}
function destination(e,v,c,a,draw,j,arrival=false){
  const map=paving[world(e)],b=bounds(e);
  const saved=e.life?.places?.[world(e)];
  const hour=c.time==='dusk'?'dusk':c.night?'night':'day';
  const familiarPlace=saved?.nooks?.[hour]||saved?.favourite;
  if(arrival&&e.life?.recent?.(saved)&&clear(e,saved,.04)&&visible(e,saved)>=0)
    return {x:saved.x,z:saved.z,resting:true};
  if(arrival){
    // A familiar meeting stone persists across days. A new cat usually
    // starts within sight of the planter, never inside its roots.
    const stone=saved?.meeting;
    if(c.time==='dusk'&&stone&&clear(e,stone,.07)&&visible(e,stone)>=0)return {...stone,resting:true};
    const patch=e.garden?.watch;
    if(patch&&clear(e,patch,.07)&&visible(e,patch)>=0&&(!saved||e.welcome||draw(j+4)<.53))return {...patch,resting:true};
  }
  const old=v?visible(e,v):-1;
  const target=old<0?.14+.72*draw(j+7):old<.37?.52+.34*draw(j+8):
    old>.66?.12+.35*draw(j+9):draw(j+10)>.5?.78:.21;
  const shade=(a.temp>24||e.wind)&&!c.night;
  const patch=shade?map.shade:map.sun;
  const bird=v?.watching>0&&v.target?.left>.7?v.target:null;
  let winner=null,top=-Infinity;
  for(let i=0;i<72;i++){
    const k=j+13*i;
    const x=i%3===0?(.04+draw(k+105)*1.64):b.x+.22+draw(k+105)*(b.edge-b.x-.47);
    const z=i%3===0?(draw(k+103)<.5?-1:1)*(b.z+.34+draw(k+107)*.76):(draw(k+107)*2-1)*(b.end-.34);
    const p={x,z},screen=visible(e,p);
    if(screen<0||!clear(e,p,.14))continue;
    const dist=v?distance(p,v):0;
    if(v&&dist<1.06)continue;
    const recent=v?.recent?.some(q=>distance(p,q)<1);
    const familiar=familiarPlace&&distance(p,familiarPlace)<1.22;
    const comfort=abs(x-patch[0])<patch[2]&&abs(z-patch[1])<patch[3];
    const score=.43*draw(k+110)-1.6*abs(screen-target)-.037*dist-(recent?.62:0)+
      (comfort&&!c.night?(a.temp>30||a.temp<8?.53:.24):0)+(familiar?.28:0)+
      (bird?.83/(.25+distance(p,bird)):0);
    if(score>top){top=score;winner=p}
  }
  return winner||{x:b.x+.4,z:0};
}
// Permanent site fixtures are independent of visits, cameras and weather.
// The flower tip and gutter coordinates are exported in metres by home147.py.
export function terrace(e){
  if(e.garden?.city===e.city&&e.shelter)return e.garden;
  const bed={x:e.city?2.54:1.12,z:e.city?2.78:3.10,radius:.408};
  const roof=e.shelter={x:e.city?.78:.18,z:e.city?3.30:3.72,posts:[bed]};
  roof.gate={x:roof.x+.74,z:roof.z,gatePoint:true};
  for(const side of [-1,1]){
    for(let i=0;i<4;i++)roof.posts.push({x:roof.x-.45+.21*i,z:roof.z+side*.33,radius:.183});
  }
  for(let i=-1;i<=1;i++)roof.posts.push({x:roof.x-.476,z:roof.z+.167*i,radius:.19});
  const old=e.life?.places?.[e.city?'city':'lake'];
  if(old?.meeting&&!clear(e,old.meeting,.055))old.meeting=e.city?{x:1.9,z:2.57}:{x:1.07,z:3.77};
  return e.garden={city:e.city,bed,watch:{x:e.city?2.05:1.92,z:1.62},
    lip:{x:roof.x+.255,z:roof.z+.164},tip:{x:bed.x+.036,z:bed.z-.328,y:.497},
    cord:{x:roof.x+.231,z:roof.z+.306,y:.33},seat:new Float32Array(3),swing:0,velocity:0,clock:0,
    rainTail:0,moisture:0,lastDrop:-100,active:null,season:null,visits:0};
}
export function underRoof(e,o){
  const r=e.shelter;
  return !!r&&abs(o.x-r.x)<.295&&abs(o.z-r.z)<.257;
}
export function arrive(e,c,a,draw,tag,wet){
  terrace(e);
  const saved=e.life?.places?.[world(e)];
  const den=!wet&&(e.fromNest===true||e.fromNest==='auto'&&!e.life?.recent?.(saved)&&
    !(c.time==='dusk'&&saved?.meeting)&&(!saved||draw(tag+5)<.33+min(.32,(saved.returns||0)*.046)));
  const p=wet||den?e.shelter:destination(e,null,c,a,draw,tag,true);
  const side=p.z<0?-1:1;
  return {x:p.x,z:p.z,side,yaw:den||wet?.16:side*.44,home:abs(p.z),dist:abs(p.z),
    shelter:wet,outing:den?'wake':'',route:[],rest:p.resting?19:8+draw(tag+1)*7,mode:'rest',pose:.9,
    recent:[],trips:0,rollSpace:!underRoof(e,p)&&clear(e,p,.135),intent:wet?'shelter':'welcome'};
}
export function depart(e,v,p,reason){
  if(v.hop)return false;
  const path=route(e,v,p);
  if(!path.length)return false;
  v.recent.unshift({x:v.x,z:v.z});v.recent.length=min(3,v.recent.length);
  v.wheel=null;v.finalYaw=null;v.seatedAt=null;
  v.route=path;v.mode='enter';v.age=0;v.act='rise';v.watching=0;v.intent=reason;
  v.shelter=false;v.trips++;v.eventAt=v.time;v.dest=p;
  return true;
}
export function chooseWalk(e,v,c,a,draw,wet){
  if(v.hop)return;
  const inside=underRoof(e,v);
  if(wet||e.alarm>.12||v.intent==='beckon'||v.invitation||e.callCat)v.outing='';
  if(!wet&&v.shelter){v.shelter=false;v.rest=min(v.rest,v.age+4);if(v.intent==='shelter')v.intent='explore'}
  if(wet){
    if(v.mode==='rest'&&inside)v.shelter=true;
    if(v.discovery?.held||v.discovery?.weight>.32)return;
    if(!v.shelter&&(v.intent!=='shelter'||v.mode==='rest'))depart(e,v,e.shelter,'shelter');
    return;
  }
  if(v.mode==='rest'&&v.time<v.restUntil&&e.alarm<.1)return;
  if(v.company&&(v.company.touch||v.company.palm||v.company.recline>.05||v.company.offer||v.company.flop>.05))return;
  if(v.outing==='wake'&&v.company&&!v.company.leaving)return;
  if(v.outing==='wake'&&e.fromNest==='auto'&&!v.wakeChoice&&v.time>1.35){
    v.wakeChoice=true;
    if((v.life?.energy??.6)<.37||draw(v.tag+91)<.31){
      v.outing='';v.act='stretch';v.eventAt=v.time;v.next=v.time+2.65;v.rest+=8;
    }
  }
  if(v.outing&&e.alarm<.05){
    const d=v.discovery;
    const t=v.time;
    if(v.outing==='wake'){
      if(d&&e.leaves?.offer(v,d)){
        v.act='notice';v.next=t+1.2;return;
      }
      if(e.luckyView&&e.garden?.event==='lunar'&&!e.garden.visitDone&&t<11){v.act='notice';v.next=t+1.4;return}
      if(t<1.43){v.act='loaf';v.next=t+1.2}
      else if(t<2.2){v.act='sniff';v.flickStart??=t;v.next=t+.82}
      else if(d?.object&&(!d.fall||t>d.dropAt+.35)&&!v.company?.touch&&!d.held){
        const o=d.object,goal={x:(d.fall?o.toX:o.x)-.266,z:(d.fall?o.toZ:o.z)-.112};
        if(clear(e,goal,.045)&&depart(e,v,goal,'pursue')){
          v.outing='follow';v.next=t+9;v.launchAt=t;
          d.skitter=!!d.fall;
          Object.assign(d,{phase:'chase',engaged:true,finished:false,reason:'pursue',at:t,
            action:'pin',side:1,heading:.16,seen:true,time:0,chaseAt:0});
          v.flickStart=t;v.tailStart=t;
        }else v.outing='';
      }
      return;
    }
    if(v.outing==='follow'){
      if(v.mode==='enter'||d?.engaged||d?.weight>.1)return;
      v.peekSide=Math.sign(delta(atan2(v.z-e.shelter.z,e.shelter.x-v.x),v.yaw))||-1;
      v.outing='look';v.turnBack=t;v.next=t+3.1;v.act='scan';v.flickStart=t;v.tailStart=t+.21;
    }
    if(v.outing==='look'){
      if(d?.engaged||t<v.turnBack+2.25)return;
      if(depart(e,v,e.shelter,'nest'))v.outing='return';
      else v.outing='';
      return;
    }
    if(v.outing==='return'){
      if(v.mode==='enter'||v.pivoting||v.wheel||abs(delta(v.finalYaw??v.yaw,v.yaw))>.22)return;
      const p=e.life?.places?.[world(e)];
      if(p)p.returns=min(200,(p.returns||0)+1);else if(e.life?.places)e.life.places[world(e)]={x:v.x,z:v.z,returns:1};
      v.outing='';v.atHome=t;v.drifted=false;v.act='knead';v.eventAt=t;v.next=t+3.15;v.rest=max(v.rest,v.age+14);
      if(v.discovery)v.discovery.next=max(v.discovery.next,t+11);
      e.emit('rustle',v.x,.052,v.z,.33,.71);
    }
  }
  if(!v.company&&v.mode==='rest'&&inside&&v.atHome&&v.time-v.atHome>3.23&&
      !v.drifted&&c.time==='dusk'&&!v.invitation&&!v.discovery?.engaged){
    v.drifted=true;v.act='nap';v.eventAt=v.time;v.next=v.time+25+draw(v.tag+216)*14;
    v.rest=v.age+45;v.startBlink=v.time;v.slowBlink=true;v.blinkLength=1.25;
    return;
  }
  const code=v.tag+v.trips*251+Math.floor(v.time)*17;
  if(e.alarm>.24&&v.intent!=='cover'){
    const side=v.z>=0?1:-1;
    const near={x:1.83,z:side*1.04};
    if(depart(e,v,near,'cover'))return;
  }
  if(e.callCat&&(v.mode==='enter'||!inSight(e,v))&&v.intent!=='call'){
    const ahead={x:v.x+.27*cos(v.yaw),z:v.z-.27*sin(v.yaw)};
    const point=clear(e,ahead,.14)&&visible(e,ahead)>=0?ahead:destination(e,v,c,a,draw,code);
    depart(e,v,point,'call');return;
  }
  if(v.mode!=='rest'||v.paused||e.callCat||v.discovery?.engaged||v.discovery?.chaseAt)return;
  if(v.act==='nap'||v.act==='wash'||v.act==='knead'||v.act==='roll'||v.rollAmount>.04)return;
  const bird=v.watching>0&&v.target?.left>1.1&&v.age>5&&v.tracked!==v.target;
  if(bird)v.tracked=v.target;
  const play=bird&&draw(code)<.32+(v.life?.interest||.4)*.36;
  if(v.age<v.rest&&!play)return;
  const stone=e.life?.places?.[world(e)]?.meeting;
  const returnHome=c.time==='dusk'&&stone&&distance(v,stone)>1.4&&clear(e,stone,.07)&&
    visible(e,stone)>=0&&v.time>(v.visitedAt||-120)+86&&!play;
  if(!inside&&!play&&!returnHome&&v.age>=v.rest&&v.time>(v.atHome||0)+65&&draw(code+21)<.34){
    if(depart(e,v,e.shelter,'nest')){v.outing='return';return}
  }
  const point=returnHome?stone:destination(e,v,c,a,draw,code);
  if(returnHome)v.visitedAt=v.time;
  if(!depart(e,v,point,returnHome?'home':play?'bird':a.temp>24?'shade':'explore')){v.rest=v.age+6;return}
  // An occasional exploration of the far edge. Never stop behind the car.
  // A call, thunder or a weather change can interrupt the detour.
  if(!play&&!returnHome&&v.trips>1&&draw(code+247)<.17&&(v.life?.energy??.6)>.32){
    const box=bounds(e),s=v.z>0?1:-1;
    const corner={x:-box.x-.28-draw(code+232)*.68,z:s*(box.z+.29)};
    const end={x:corner.x,z:-corner.z};
    const a=route(e,v,corner),b=route(e,end,point);
    if(a.length&&b.length&&clear(e,end)&&!blocked(e,corner,end)){v.route=[...a,end,...b];v.intent='circuit'}
  }
}
export function travel(e,v,draw,dt){
  if(v.wheel){
    wheelStep(v,dt);advanceGait(v,dt);v.accel=0;
    v.cushion=mattress(e,v.x,v.z);v.dist=abs(v.z);
    return;
  }
  let p=v.route[0],d=p?distance(p,v):0;
  if(!p?.gatePoint&&v.route.length>1&&d<.52&&!blocked(e,v,v.route[1])){
    v.route.shift();p=v.route[0];d=distance(v,p);
  }
  if(!v.hop&&p)startBound(e,v,p,clear,blocked);
  if(v.hop){
    boundStep(v,dt);v.dist=abs(v.z);v.cushion=0;
    return;
  }
  const hurry=v.intent==='pursue'||v.intent==='shelter'||v.intent==='bird'||v.intent==='circuit'||v.intent==='cover';
  const engaged=v.discovery?.engaged;
  // The observer cannot turn the body away from an approaching leaf.
  const glanceTurn=v.outing==='look'?v.peekSide*.69*min(1,max(0,(v.time-v.turnBack-.45)/.91)):0;
  const goal=p?atan2(v.z-p.z,p.x-v.x):engaged?(v.discovery.heading??v.yaw):(v.finalYaw??v.side*.16)+glanceTurn;
  const diff=delta(goal,v.yaw);
  const limit=dt*(hurry?3.22:2.44)*(p?min(1,max(0,(.84-v.pose)*2.4)):1);
  const angle=min(limit,max(-limit,diff));
  v.remainingTurn=diff-angle;v.turnRate=dt?angle/dt:0;v.turn+=abs(angle)*.34;
  v.yaw=delta(v.yaw+angle,0);
  const old=v.speed;
  const liftOff=v.launchAt&&v.tracks?track(v.tracks.riseNook,(v.time-v.launchAt)/.88):1;
  const doorway=e.shelter&&distance(e.shelter,v)<.72;
  const speed=p&&liftOff>.63&&v.pose<.17&&abs(diff)<.55?
    min((doorway?.395:hurry?.89:.46+.22*(v.life?.energy??.5))*(1+.073*sin(v.time*2.4)),
    Math.sqrt(2.8*d),max(.095,2.63*d))*cos(diff):0;
  v.speed+=min(dt*1.55,max(-dt*2.18,speed-old));
  const advance=min(d,dt*v.speed)*max(0,min(1,1.42-abs(diff)));
  v.runout=v.route.length===1?max(0,d-advance):Infinity;
  if(p){
    const ratio=d>0?advance/d:0;
    v.x+=(p.x-v.x)*ratio;v.z+=(p.z-v.z)*ratio;v.path+=advance;
    if(d-advance<.0004){
      v.route.shift();
      if(!v.route.length){
        v.side=v.z<0?-1:1;v.mode='rest';v.age=0;v.speed=0;v.home=abs(v.z);
        v.finalYaw=v.intent==='pursue'?v.discovery?.heading:v.intent==='nest'||v.intent==='shelter'?v.yaw:
          v.yaw+.17*delta(v.side*.16,v.yaw);
        chooseSide(v,e);
        v.shelter=v.intent==='shelter'&&underRoof(e,v);
        if(v.intent==='beckon'||v.intent==='home'){
          v.flickStart=v.time;v.slowBlink=true;v.startBlink=v.time+.24;v.blinkLength=.47;
          v.answered=v.time;
        }
        v.act=v.shelter?'wash':v.intent==='bird'?'scan':'sniff';
        v.eventAt=v.time;v.next=v.time+3.8;
        const energy=v.life?.energy??.6;
        v.rest=10+draw(v.tag+v.trips*19)*25+max(0,.49-energy)*92;
      }
    }
  }
  v.pivoting=!!v.wheel||!p&&abs(diff)>.18&&!v.company&&(!engaged||v.discovery?.phase==='chase');
  v.dist=abs(v.z);v.rollSpace=!underRoof(e,v)&&clear(e,v,.135);
  v.accel=dt?(v.speed-old)/dt:0;
  advanceGait(v,dt);
  v.cushion=mattress(e,v.x,v.z);
  v.dampness=(v.dampness||0)+((e.rain&&!v.shelter?1:e.snow&&!v.shelter?.48:0)-(v.dampness||0))*(1-exp(-dt*(v.shelter?.085:.55)));
}
