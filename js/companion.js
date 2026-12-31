import * as T from 'three';
import {greet,beckon as callTo,jiggle} from './ginger-resident.js';
import {tease} from './ginger-discovery.js';
import {animal,resume} from './ginger-life.js';
import {inSight,clear,unblocked} from './ginger-court.js';
import {GROUND} from './site.js';
import {meet,stroke,friendship} from './feline.js';

const {min,max,abs,hypot}=Math;
const clamp=(x,a,b)=>max(a,min(x,b));
const smooth=t=>t*t*t*(10+t*(-15+6*t));
const priority=['nose','ear','paw','chin','cheek','head','chest','belly','back','tail'];
// Small anatomical volumes follow the same joints as the GPU mesh. The
// local coordinates double as brush centres, independent of camera scale.
const areas=[
  ['nose',2,.344,.341,0,.017],['chin',2,.328,.299,0,.029],
  ['head',2,.271,.406,0,.052],['head',2,.244,.362,0,.082],
  ['chest',1,.223,.232,0,.066],['belly',0,.04,.143,0,.082],
  ['back',0,-.078,.325,0,.098],['back',0,-.179,.269,0,.103]
];
for(const s of [-1,1]){
  areas.push(['ear',s<0?3:4,.213,.429,.084*s,.036],
    ['cheek',2,.279,.322,.091*s,.043],['cheek',2,.305,.345,.056*s,.033],
    ['back',0,-.085,.27,.111*s,.107],['belly',0,.01,.174,.107*s,.081],
    ['chest',1,.189,.218,.083*s,.065]);
  for(const f of [1,-1])areas.push(['paw',15+(f<0?6:0)+(s>0?3:0),.153*f+.028,.025,.074*s,.041]);
}
for(let j=0;j<8;j++){
  const f=j/8;
  areas.push(['tail',5+j,-.2-.297*f,.281+.097*Math.sin(3*f)-.14*f,.058*Math.sin(3.8*f),.037]);
}
const q=new T.Vector3(),hand=new T.Vector3(),local=new T.Matrix4(),ray=new T.Vector3(),axis=new T.Vector3(0,1,0);
export function spots(v,cam,w,h){
  if(!v?.rig)return [];
  const out=[];
  for(const [name,id,x,y,z,r] of areas){
    // After the wrist turns the pads face the viewer.
    const paw=v.company;
    const lift=name==='paw'&&id<=18&&paw?.handSide===Math.sign(z)?smooth(clamp(paw.wave*1.5,0,1)):0;
    const px=x+(.171-x)*lift,py=y+(.003-y)*lift;
    q.set(px,py,z).applyMatrix4(v.rig[id]).applyAxisAngle(axis,v.yaw);
    q.x+=v.x;q.y+=GROUND;q.z+=v.z;
    const dist=q.distanceTo(cam.position);
    q.project(cam);
    if(q.z>=1||q.z< -1)continue;
    const entry={name,id,point:[px,py,z],x:(1+q.x)*w/2,y:(1-q.y)*h/2,
      radius:r*cam.projectionMatrix.elements[5]*h/(2*dist),dist};
    // A touch can arrive several frames after the driver saw the raised
    // paw. Reproject recent samples in the current lens, even after zoom.
    if(lift&&paw.palm&&paw.wave>.58&&paw.wantedSide===paw.handSide){
      const path=entry.offered=[],samples=paw.padTrail;
      for(let i=1;i<=min(12,paw.padCount);i++){
        const k=(paw.padCount-i)%12*4;
        if(v.time-samples[k]>.112)break;
        q.fromArray(samples,k+1).applyAxisAngle(axis,v.yaw);
        q.x+=v.x;q.y+=GROUND;q.z+=v.z;q.project(cam);
        path.push((1+q.x)*w/2,(1-q.y)*h/2);
      }
    }
    out.push(entry);
  }
  return out;
}
export function nearest(hits,x,y,close){
  let score=Infinity,result;
  const z=Math.min(...hits.map(o=>o.dist));
  for(const a of hits){
    let dx=x-a.x,dy=y-a.y;
    const limit=max(close?16:24,a.radius)+(close?4:6);
    if(close&&a.offered){
      const path=a.offered;
      for(let j=0;j<path.length;j+=2){
        const u=x-path[j],v=y-path[j+1];
        if(u*u+v*v<dx*dx+dy*dy){dx=u;dy=v}
      }
      // The visible pad occludes the overlapping chest and belly.
      if(dx*dx+dy*dy<limit*limit)return {...a,point:a.point.slice(),du:dx,dv:dy};
    }
    const norm=hypot(dx,dy)/limit;
    const rank=.48*norm+.55*norm*norm+.91*(a.dist-z)+.026*priority.indexOf(a.name);
    if(norm<=1.15&&rank<score){
      score=rank;result={...a,point:a.point.slice()};
      // A continuous brush inside each region instead of snapping to one
      // hard-coded centre. Camera right and up are transformed to coat space.
      result.du=dx;result.dv=dy;
    }
  }
  return result;
}

export function companion(app){
  const canvas=app.canvas,base=app.camera,body=document.body;
  const life=animal();
  window.addEventListener('pagehide',life.save);
  const mem=friendship(),lens=base.clone(),aim=new T.Vector3(),eye=new T.Vector3();
  const home=new T.Vector3(),startView=new T.Vector3();
  const ui=document.getElementById('catBar'),title=document.getElementById('catName');
  const exit=document.getElementById('catExit'),hint=document.getElementById('catHint');
  const summon=document.getElementById('catCall'),editor=document.getElementById('catEditor');
  const input=document.getElementById('catInput'),audio=document.getElementById('catAudio');
  const points=new Map(),other=new Set();
  let active=null,cat=null,e=null,fade=0,focus=0,requested=0,zoom=1,zoomGoal=1,pinch,tipTimer,teased=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const history=()=>app.worldManager.activeWorld?.air?.ecology;
  // Project a full standing silhouette using the actual off-axis gate. Keep
  // this on the car camera even while the second lens is approaching.
  const point=new T.Vector3();
  function project(p){
    const x=point.set(p.x,.21,p.z).project(base).x*.5+.5;
    const bottom=.5-.5*point.set(p.x,GROUND,p.z).project(base).y;
    const hidden=point.z>=1||point.z< -1;
    const half=.245*base.projectionMatrix.elements[0]/Math.max(.1,point.set(p.x,.21,p.z).distanceTo(base.position));
    return {x,bottom,hidden,left:x-half,right:x+half};
  }
  const hitList=()=>{
    const env=history(),v=env?.cat;
    if(!v||(!active&&!unblocked(env,v)))return [];
    return spots(v,active?lens:base,canvas.clientWidth,canvas.clientHeight);
  };
  const allowed=()=>!app.still&&app.currentSceneId!=='orrery'&&!app.camTransition&&!app.wishes?.active&&
    !app.passage?.covered&&!document.querySelector('.tray:not([hidden]),dialog[open]');
  function rename(){
    title.textContent=mem.name;
    summon.querySelector('span').textContent=Array.from(mem.name).length>3?'找猫':'找'+mem.name;
    summon.setAttribute('aria-label','找'+mem.name);
    title.setAttribute('aria-label',mem.name+'，轻点改名');
  }
  rename();
  function tip(msg,ms=2900){
    if(msg)app.exhibit.message('');
    clearTimeout(tipTimer);hint.textContent=msg;hint.hidden=!msg;
    tipTimer=setTimeout(()=>{hint.hidden=true},ms);
  }
  title.onclick=()=>{input.value=mem.name;editor.returnValue='cancel';editor.showModal();input.select()};
  editor.onclose=()=>{
    if(editor.returnValue==='save'&&input.value.trim()){
      mem.name=Array.from(input.value.trim()).slice(0,8).join('');
      rename();if(!mem.save())tip('这次就叫'+mem.name);
    }
    if(active)active.last=cat.time;
  };
  audio.onclick=async()=>{
    if(!active)return;
    const p=active;
    p.last=cat.time;
    if(app.audio.levels.every(n=>n===0)){
      tip('请返回车景，在设置中调高环境与互动音量');return;
    }
    await app.toggleAudio();
    audio.setAttribute('aria-pressed',String(app.audio.enabled&&app.audio.levels.some(n=>n>0)));
    if(active!==p||p.leaving||!app.audio.enabled)return;
    app.audio.catSounds();
    if(p.meows<3&&cat.time-(p.called??-99)>2.6)p.voiceAt=cat.time+.46;
  };
  function request(){
    const env=history();
    if(!env||app.wishes.active||active)return;
    app.closePanels();
    if(app.climate?.weather==='storm'||env.alarm>.06){
      tip('等周围安静些，再来找它');return;
    }
    if(env.cat?.mode==='leave'){env.welcome=true;tip(mem.name+'正在绕回来，稍等片刻',4200);return}
    env.welcome=true;
    const v=env.cat;
    if(!v){tip('已经轻声唤过它了，等一会儿吧');return}
    const home=env.life?.places[env.city?'city':'lake']?.meeting;
    const choices=[home,env.garden?.watch,{x:2,z:-1.32},{x:1.84,z:.63},{x:1.14,z:-3.63}];
    const target=env.rain||env.snow?env.shelter:choices.find(q=>q&&clear(env,q,.05)&&inSight(env,q));
    if(target)callTo(env,target,true);
    else v.flickStart=v.time;
    tip('按住'+mem.name+'看近景，轻点打招呼',3200);
  }
  summon.onclick=()=>{app.exhibit.message('');request()};
  exit.onclick=()=>leave(false);
  function leave(now){
    if(requested&&history()){history().callCat=false;history().welcome=false}
    requested=0;
    if(!active)return;
    if(editor.open)editor.close('cancel');
    if(!active.leaving){
      stroke(cat,null,'cancel',0,0);
      active.leaving=true;active.voiceAt=Infinity;active.last=cat.time;
      ui.hidden=true;tip('');
    }
    if(now){
      resume(cat,active);delete cat.company;
      body.classList.remove('with-cat');
      active=cat=e=null;fade=0;points.clear();pinch=null;
      app.settings.wake();
    }
  }
  function enter(env){
    if(active||!env?.cat?.rig||env.cat.mode==='leave'||env.quiet||env.alarm>.06)return false;
    if(env.cat.mode==='enter'||env.cat.pivoting){
      requested=performance.now()+15500;
      tip('等'+mem.name+'停稳就靠近',1800);return true
    }
    app.cinema.cancel();app.closePanels();app.settings.wake();
    e=env;cat=e.cat;cat.rest=max(cat.rest,cat.age+7);active=meet(cat,mem,app.climate);
    e.callCat=false;requested=0;
    fade=0;zoomGoal=zoom=1;lens.copy(base);focus=base.position.distanceTo(app.controls.target);
    body.classList.add('with-cat');ui.hidden=false;
    audio.setAttribute('aria-pressed',String(app.audio.enabled&&app.audio.levels.some(n=>n>0)));
    if(app.audio.enabled)app.audio.catSounds();
    const hints=['手停在脸颊旁，等它蹭过来','点前爪，再碰举起的肉垫','轻抚它的背，看看尾巴'];
    if(env.rain)tip('等檐滴落下，轻点水纹',3450);
    else if(app.climate?.time==='dusk')tip('把手停在鼻尖旁，等它靠近',3450);
    else if(app.climate?.season==='spring'&&cat.discovery?.object&&hypot(cat.x-cat.discovery.object.x,cat.z-cat.discovery.object.z)<.55)tip('试试轻拨它爪边的花叶',3350);
    else tip(cat.rollSpace&&!env.wet&&!env.snow&&!env.rain&&app.climate?.season!=='winter'&&mem.visits%2?'慢慢按住小肚子，等它翻身':hints[mem.visits%3],3600);
    return true;
  }
  function frame(dt){
    const env=history();
    if(env){env.project=project;env.eye=base.position}
    life.bind(env);
    if(points.size===1&&!active){
      const pt=points.values().next().value;
      if(pt.inspection&&!pt.consumed&&!pt.multi&&pt.moved<11&&performance.now()-pt.time>=600&&
         allowed()&&pt.env===env&&env.cat===pt.subject){
        pt.consumed=true;enter(env);
      }
    }
    if(!active&&requested){
      if(env?.cat?.mode==='leave')env.welcome=true;
      if(!env||performance.now()>requested||app.wishes.active||env.alarm>.06){leave(true);return}
      if(env.cat?.mode==='rest'&&env.cat.rig&&allowed()&&(env.cat.shelter||env.cat.intent==='call'||inSight(env,env.cat)))enter(env);
    }
    if(!active){
      if(!teased&&mem.visits===0&&!document.getElementById('notice').textContent&&env?.cat?.rig&&env.cat.mode==='rest'&&env.cat.time>2.4&&allowed()&&
         !body.classList.contains('hud-hidden')&&!body.classList.contains('idle')){
        const box=hitList().find(a=>a.name==='head');
        if(box&&box.x>12&&box.x<innerWidth-12&&box.y<innerHeight-20){
          teased=true;tip('轻点打招呼，按住猫看近景，按住空地邀它过来',5400);
        }
      }
      return;
    }
    const p=active;
    if(!p.anchor)p.anchor={x:cat.x,z:cat.z};
    // Stop tracking on a walk. Let the cat leave the frame, then restore
    // the original car view. No camera state is written back to the animal.
    if(cat.mode==='enter'&&hypot(cat.x-p.anchor.x,cat.z-p.anchor.z)>.27)leave(false);
    if(e!==env||e.quiet||app.wishes.active||app.camTransition||env.cat!==cat)return leave(true);
    if(cat.mode==='leave'||e.alarm>.06||(!editor.open&&!p.touch&&cat.time-p.last>29))leave(false);
    if(p.touch&&cat.time-p.last>12)stroke(cat,null,'cancel',0,0);
    const delta=dt/(reduced.matches?.26:p.leaving?1.47:1.94);
    if(p.leaving||cat.time-p.start>.17)fade=clamp(fade+(p.leaving?-delta:delta),0,1);
    if(fade===0&&p.leaving)return leave(true);
    const f=smooth(fade),side=cat.side;
    p.show=f;p.ready=fade>.925&&!p.leaving;
    zoom+=(zoomGoal-zoom)*-Math.expm1(-12*dt);
    if(abs(zoomGoal-zoom)<.0001)zoom=zoomGoal;
    // Move a second camera so a return restores the exact pinch and
    // principal point. Route the approach round the corner of the car.
    lens.copy(base);lens.clearViewOffset();
    const aspect=base.aspect,shift=base.view;
    const key=app.activeCamKey,city=app.currentSceneId==='cyberpunk';
    const widen=max(1,1.34/aspect);
    const radius=(key==='side'?1.30:key==='rear'?1.16:1.21)*widen/zoom;
    const angle=key==='side'?.735:key==='rear'?.274:city?.452:.55;
    const theta=side*(cat.shelter||cat.cushion>.4?.276:angle+(.95-angle)*p.recline*f);
    const x=p.anchor.x+.045,z=p.anchor.z;
    const laying=p.recline*f;
    const find=cat.discovery;
    // Hold the paw and the object in the frame at the closest zoom.
    // Smooth the small focus adjustment without moving the car camera.
    // A matrix that changes by even an invisible fraction of a pixel
    // invalidates both reflection caches. Finish this move exactly.
    const framing=find?.engaged&&find.object?.y<.11?.017:0;
    p.nearGround=(p.nearGround||0)+(framing-(p.nearGround||0))*(-Math.expm1(-dt*5.1));
    if(abs(p.nearGround-framing)<.000035)p.nearGround=framing;
    aim.set(x-.017*laying,.201+.028*(zoom-1)-.052*laying-p.nearGround*f,z+.006*laying*side);
    eye.set(x+radius*Math.cos(theta),(key==='rear'?.261:key==='side'?.39:.318)+.036*(widen-1)+.316*laying,z+radius*Math.sin(theta));
    startView.copy(base.position);
    const travel=Math.log(max(1,base.position.distanceTo(aim)/radius));
    const along=(1-Math.exp(-travel*f))/max(.00001,1-Math.exp(-travel));
    lens.position.lerpVectors(startView,eye,along);
    // At the rear view the cat may be on the opposite end of the car.
    const gap=smooth(clamp(((env.foot?.y||2.54)+.82-abs(lens.position.z))/.96,0,1));
    if(gap>0)lens.position.x+=gap*max(0,(env.foot?.x||1)+1.27-lens.position.x);
    home.lerpVectors(app.controls.target,aim,1-(1-f)**3);
    lens.lookAt(home);lens.near=min(.08,base.near)+(base.near-min(.08,base.near))*(1-f)**8;lens.zoom=base.zoom+(1-base.zoom)*f;
    lens.fov=base.fov+(31.2-base.fov)*f;
    if(shift?.enabled&&f<1){
      const w=shift.width,h=shift.height;
      lens.setViewOffset(w,h,shift.offsetX*(1-f)**3,shift.offsetY*(1-f)**3,w,h);
    }
    lens.updateProjectionMatrix();lens.updateMatrixWorld();
    focus=lens.position.distanceTo(home)-.165*f;
    lens.userData.catFocus=f;
  }
  function pinchDistance(){const [a,b]=points.values();return b?hypot(b.x-a.x,b.y-a.y):0}
  const stop=ev=>{ev.preventDefault();ev.stopImmediatePropagation()};
  function specimen(cord=false){
    const env=history(),v=env?.cat,cam=active?lens:base;
    const nest=cord==='nest';
    const o=nest?env?.shelter:cord?env?.garden?.cord:v?.discovery?.object;
    if(!o||!v||active?.leaving||env.quiet||!unblocked(env,o,cam.position))return;
    if(nest){
      if(active)return;
    }else if(cord){
      if(['none','auto'].includes(env.garden.event))return;
    }else if(!o.visible||o.kind==='Pearl'&&o.wet<.24)return;
    q.set(o.x+(nest?.107:0),GROUND+(nest?.548:o.y),o.z);
    const distance=q.distanceTo(cam.position);
    q.project(cam);
    if(abs(q.z)>=1||abs(q.y)>1||abs(q.x)>1)return;
    const pixels=canvas.clientHeight*cam.projectionMatrix.elements[5]/(2*distance);
    return {x:(1+q.x)*canvas.clientWidth/2,y:(1-q.y)*canvas.clientHeight/2,
      kind:nest?'Den':cord?'Tassel':o.kind,radius:max(active?18:16,pixels*(nest?.175:o.kind==='Pearl'?.067:cord?.082:.05))};
  }
  const point3=new T.Vector3();
  function specimenAt(point,hit){
    for(const cord of [false,true,'nest']){
      const q=specimen(cord);
      if(!q||hypot(point.x-q.x,point.y-q.y)>q.radius)continue;
      if(hit&&hypot(point.x-q.x,point.y-q.y)>max(6,.43*q.radius)&&hypot(point.x-hit.x,point.y-hit.y)<max(6,hit.radius*.76))continue;
      if(cord==='nest')return hit?undefined:'nest';
      return cord?'cord':history().cat.discovery.object;
    }
    const env=history(),v=env?.cat;
    if(hit||!env?.leaves||!v||v.outing||env.quiet||env.rain||env.snow)return;
    const cam=active?lens:base;
    let pick,score=Infinity;
    for(const o of env.leaves.list){
      if(o.leased||o.state!=='stone'||hypot(o.x-v.x,o.z-v.z)>3.4||!unblocked(env,o,cam.position))continue;
      point3.set(o.x,GROUND+o.y,o.z).project(cam);
      if(Math.abs(point3.z)>1)continue;
      const r=hypot(point.x-(1+point3.x)*canvas.clientWidth*.5,point.y-(1-point3.y)*canvas.clientHeight*.5);
      if(r<score&&r<(active?21:12)){pick=o;score=r}
    }
    return pick;
  }
  function playField(pt,dx,dy){
    const env=history(),v=env?.cat,cam=active?lens:base;
    if(!env||pt.env!==env||!v||!allowed())return;
    if(pt.specimen==='nest'){callTo(env,env.shelter,true);return}
    if(pt.specimen==='cord'){jiggle(env);return}
    if(pt.specimen!==v.discovery?.object&&!env.leaves?.call(v,v.discovery,pt.specimen))return;
    const project=(x,y)=>{
      const dir=new T.Vector3(2*x/canvas.clientWidth-1,1-2*y/canvas.clientHeight,.5).unproject(cam).sub(cam.position);
      if(dir.y>=-.001)return null;
      return dir.multiplyScalar((GROUND-cam.position.y)/dir.y).add(cam.position);
    };
    const a=project(pt.x0,pt.y0),b=project(pt.x0+dx,pt.y0+dy);
    let x=0,z=0;
    if(a&&b&&hypot(dx,dy)>7){x=b.x-a.x;z=b.z-a.z;const l=max(1,hypot(x,z)/.33);x/=l;z/=l}
    tease(v,env,x,z);
  }
  function sample(point,phase){
    const list=hitList();
    let hit=nearest(list,point.x,point.y,true);
    const x=clamp((point.x/canvas.clientWidth-.5)*2,-1,1),y=clamp((point.y/canvas.clientHeight-.5)*2,-1,1);
    if(point.specimen)return;
    if(phase==='down'){
      point.specimen=specimenAt(point,hit);
      if(point.specimen){active.last=cat.time;return}
    }
    if(phase==='down'&&!hit){
      const cheek=list.find(h=>h.name==='cheek'&&hypot(h.x-point.x,h.y-point.y)<h.radius*2.26);
      if(cheek){point.waiting=true;active.offer=true;active.x=x;active.y=y;active.followAt=0;active.focusSide=Math.sign(cheek.point[2]);active.last=cat.time;return}
    }
    if(point.waiting){
      if(point.moved<27)return;
      point.waiting=false;active.offer=false;
    }
    if(point.belly&&phase==='move'&&active.recline>.13){
      // Keep a stable skin anchor as the body rotates underneath the finger.
      // Never add screen offsets to an already displaced brush coordinate.
      const a=point.belly,r=a.radius*.96;
      hit={...a,point:a.point.slice(),du:clamp(point.x-a.x,-r,r),dv:clamp(point.y-a.y,-r,r)};
    }
    if(point.pad&&phase==='move'&&active.palm){
      hit=point.pad;
    }else if(hit){
      if(hit.name==='belly'&&(!point.belly||active.recline<=.13))point.belly={...hit,point:hit.point.slice()};
      const k=hit.dist*2/(canvas.clientHeight*lens.projectionMatrix.elements[5]);
      hand.set(hit.du*k,-hit.dv*k,0).applyQuaternion(lens.quaternion).applyAxisAngle(axis,-cat.yaw);
      // Rotate the screen-space brush into the moving bone's rest frame.
      // A palm held through a lift must stay associated with that paw.
      local.copy(cat.rig[hit.id]).invert().setPosition(0,0,0);
      hand.applyMatrix4(local);
      for(let i=0;i<3;i++)hit.point[i]+=hand.getComponent(i);
      if(hit.name==='paw')point.pad=hit;
      point.pet=true;
    }
    if(hit)hit.force=point.force;
    stroke(cat,hit,phase,x,y);
  }
  function force(ev){
    if(ev.pointerType==='mouse'||!ev.pressure||ev.pressure===.5)return .76;
    return clamp(.41+.54*ev.pressure,.45,.95);
  }
  // A single deliberate hold on vacant paving. Don't capture or suppress
  // orbit controls. Discard it as soon as a pinch, swipe or panel begins.
  let beckon=null;
  function down(ev){
    beckon=null;
    const env=history(),hit=!active&&env?.cat?.rig?nearest(hitList(),ev.clientX,ev.clientY,false):null;
    const token=!active&&env?.cat?.rig?specimenAt({x:ev.clientX,y:ev.clientY},hit):null;
    if(!points.size&&!active){
      if(!ev.isPrimary||ev.button!==0||!allowed()||!history()?.cat?.rig||other.size||
         (!hit&&!token)){
        if(ev.isPrimary&&ev.button===0&&!other.size&&allowed()&&!body.classList.contains('hud-hidden'))
          beckon={id:ev.pointerId,x:ev.clientX,y:ev.clientY,t:ev.timeStamp,env:history()};
        other.add(ev.pointerId);return;
      }
    }
    if(ev.button!==0)return;
    if(active?.leaving){stop(ev);return}
    stop(ev);
    canvas.setPointerCapture(ev.pointerId);
    if(active&&!hint.hidden)tip('');
    const pt={x:ev.clientX,y:ev.clientY,x0:ev.clientX,y0:ev.clientY,moved:0,force:force(ev),close:!!active};
    pt.env=env;pt.time=performance.now();pt.subject=env?.cat;
    if(!active&&hit&&app.audio.enabled)app.audio.catSounds();
    if(!active){pt.specimen=token;pt.inspection=!!hit&&!token}
    points.set(ev.pointerId,pt);
    if(points.size>1){
      for(const p of points.values())p.multi=true;
      if(active)stroke(cat,null,'cancel',0,0);
      pinch={dist:max(1,pinchDistance()),zoom,range:base.position.distanceTo(app.controls.target)};
    }else if(active?.ready)sample(pt,'down');
  }
  function move(ev){
    const pt=points.get(ev.pointerId);
    if(!pt)return;
    stop(ev);
    pt.x=ev.clientX;pt.y=ev.clientY;pt.force=force(ev);pt.moved=max(pt.moved,hypot(pt.x-pt.x0,pt.y-pt.y0));
    if(pt.multi&&points.size===2&&pinch){
      const scale=pinchDistance()/pinch.dist;
      if(active){zoomGoal=clamp(pinch.zoom*scale,.82,1.36);active.last=cat.time}
      else{
        const c=app.controls,d=clamp(pinch.range/max(.1,scale),c.minDistance,c.maxDistance);
        base.position.sub(c.target).setLength(d).add(c.target);c.update();
      }
    }else if(!pt.multi&&active?.ready)sample(pt,'move');
  }
  function up(ev){
    other.delete(ev.pointerId);
    const pt=points.get(ev.pointerId);
    if(!pt)return;
    stop(ev);points.delete(ev.pointerId);
    if(pt.multi||pt.consumed){pinch=null;return}
    if(ev.type!=='pointerup'){if(active)stroke(cat,null,'cancel',0,0);return}
    const dx=ev.clientX-pt.x0,dy=ev.clientY-pt.y0;
    if(pt.specimen){playField(pt,dx,dy);return}
    if(!pt.close){
      const env=history();
      if(!allowed()||env!==pt.env||pt.subject!==env?.cat)return;
      if(max(pt.moved,hypot(dx,dy))<13){
        if(performance.now()-pt.time>=580)enter(env);
        else greet(env,env.cat);
      }else if(pt.inspection){
        const near=nearest(hitList(),ev.clientX,ev.clientY,false);
        if(near||pt.moved<72)greet(env,env.cat,true);
      }
    }else if(active?.ready){
      if(pt.waiting){active.offer=false;active.last=cat.time;return}
      if(pt.play)return;
      stroke(cat,null,'up',active.x,active.y);
      if(!pt.pet&&!pt.play&&pt.moved<12){
        leave(false);
      }
    }
  }
  function cancel(){beckon=null;points.clear();other.clear();pinch=null;if(active)stroke(cat,null,'cancel',0,0)}
  for(const [name,fn] of Object.entries({pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,lostpointercapture:up})){
    canvas.addEventListener(name,fn,{capture:true,passive:false});
  }
  // A pointer begun on the canvas can finish over the HUD.
  window.addEventListener('pointermove',ev=>{
    if(beckon&&hypot(ev.clientX-beckon.x,ev.clientY-beckon.y)>9)beckon=null;
  },true);
  const outside=ev=>{
    other.delete(ev.pointerId);
    const hold=beckon;beckon=null;
    if(!hold||hold.id!==ev.pointerId||ev.type!=='pointerup'||ev.timeStamp-hold.t<340||
       active||requested||!allowed()||history()!==hold.env||hypot(ev.clientX-hold.x,ev.clientY-hold.y)>9)return;
    const env=hold.env,v=env?.cat;
    if(!v||env.alarm>.06)return;
    const rect=canvas.getBoundingClientRect();
    const dir=ray.set(2*(hold.x-rect.left)/rect.width-1,1-2*(hold.y-rect.top)/rect.height,.5)
      .unproject(base).sub(base.position).normalize();
    if(dir.y>=-.001)return;
    const hit=hand.copy(base.position).addScaledVector(dir,(GROUND-base.position.y)/dir.y);
    const point={x:hit.x,z:hit.z};
    callTo(env,point);
  };
  window.addEventListener('pointerup',outside,true);
  window.addEventListener('pointercancel',outside,true);
  window.addEventListener('blur',cancel);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){life.save();cancel()}
  });
  return {frame,request,life,close:()=>leave(true),spots:hitList,specimen,get current(){return active},
    get camera(){return active?lens:null},get focus(){return focus},get moving(){return !!active&&(fade<1||zoom!==zoomGoal)},
    get playing(){return active?.touch||points.size>0}};
}

