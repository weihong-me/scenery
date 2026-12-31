import * as T from 'three';
import {extra,sockets} from './sockets154.js';
import {sculptures} from './sky-catalog.js';
import {concert,seenProgram,midnightAt} from './sky-program.js';
import {seedValue} from './firework-score.js';

const smooth=T.MathUtils.smoothstep,up=new T.Vector3(0,1,0);
let atlas,loading,extensions;
const supplemental=()=>extensions??=fetch('./assets/sky154/cues.dat').then(async r=>{
 const v=new Int8Array(await r.arrayBuffer());if(!r.ok||v.length!==extra.length*6144)throw Error('supplement');
 return v;
}).catch(()=>{extensions=null;return null});
let added;
const load=()=>loading??=fetch('./assets/sky153/lantern.dat').then(async r=>{
  if(!r.ok)throw Error('formation');
  const b=new Int8Array(await r.arrayBuffer());
  if(b.length!==sculptures.length*6144)throw Error('formation size');
  atlas=b;
}).catch(()=>{loading=null});
const vtx=`
attribute vec3 goal;
attribute vec2 tag;
uniform float chapter,echo,impact,focus,seconds,progress,entry,exitFade,lightLevel,style,action,resolution,sparse,response,pan;
uniform vec3 warm,cool;
varying vec3 glow;
void main(){
 float lane=tag.x,hash=tag.y,u=tag.x*6.283;
 bool thread=goal.z < -3.;
 bool pearl=goal.z > 3.;
 float k=smoothstep(.19*hash,.81+.19*hash,progress);
 vec3 p=mix(position,goal,k);
 float passing=k*(1.-k)*4.;
 if(thread||pearl)p.z=sin(lane*14.-.52*seconds)*.24;
 p.z+=passing*(.32+hash*.24)*sign(hash-.5);
 p.y+=passing*.19*sin(6.283*lane+style);
 float spin=.32*sin(.63*seconds+.27*style);
 float s=sin(spin),c=cos(spin);
 p.xz=mat2(c,s,-s,c)*p.xz;
 // Fins follow a wave from the head. Paired wings fold around their own axis.
 float w=(1.-passing)*(1.-exitFade);
 if(thread){
   float phi=lane*6.283+.54*seconds+hash*.25;
   float side=hash>.5?1.:-1.;
   float wave=sin(lane*4.6+.81*seconds+side);
   float y0=-.31-.44*sin(3.14*lane)+.16*wave;
   p=vec3(side*(1.17+1.17*lane),y0+.14*cos(phi+side)+hash*.065,p.z);
   if(mod(style,3.)<1.)p.y+=.55*lane-.36*cos(3.14*lane+seconds*.38);
   if(mod(style,3.)>1.5)p.y=.66*cos(lane*3.14+seconds*.39+side*.75)-.07;
 }else if(pearl){
    p=vec3(1.7*cos(u)*(.87+.27*hash),sin(u)*(.84+.32*hash),p.z);
    p.y+=.072*sin(6.*u+seconds*.75);
 }else if(action==1.0){
    p.y+=w*(.052-.042*p.x)*sin(p.x*4.-seconds*2.9);
    p.z+=w*.24*sin(p.x*3.-seconds*2.4);
    p.x+=w*.17*sin(seconds*.92);
 }else if(action==2.0){
    float wing=.76*sin(seconds*3.3)*w;
    p.z+=abs(p.x)*sin(wing);p.x*=cos(wing);
    p.y+=.066*w*sin(seconds*2.);
 }else if(action==3.0){
    p.y+=.075*w*sin(seconds*1.46);p.x+=.018*sin(p.y*7.+seconds*3.);
 }else if(action==4.0){
    float a=seconds*.53*w;float b=sin(a),d=cos(a);p.xy=mat2(d,b,-b,d)*p.xy;
 }
 // Fireworks lead the display twice. A pulse travels back through the wing,
 // then the silhouette opens into a halo, exposing the central canopy.
 float front=exp(-20.*pow(abs(p.x-impact),2.))*echo;
 if(!thread&&!pearl){
   float theta=u+seconds*.12;
   vec3 halo=vec3(cos(theta)*1.67,sin(theta)*.94,.4*sin(theta*2.));
   if(chapter==2.){halo=vec3(1.72*cos(theta),sin(2.*theta)*.82,.47*sin(theta));}
   if(chapter==3.){halo.xy*=.68+.32*pow(abs(cos(2.5*theta)),1.32);}
   if(chapter==1.){halo.y+=.118*sin(4.*theta+seconds);}
   p=mix(p,halo,focus*.95);
   p.y+=.105*front;
 }
 float arrive=smoothstep(.23*hash,.74+.26*hash,entry);
 float side=hash<.5?-1.:1.;
 float kind=mod(style,4.);
 vec3 home=vec3((lane-.5)*4.2,-1.13-.32*hash,0.);
 if(kind<1.)home=vec3(1.6*side,.63*cos(u),sin(u));
 else if(kind<2.)home=vec3(cos(u)*1.74,sin(u)*1.26,.7*hash);
 else if(kind<3.)home=vec3((lane-.5)*3.,1.3+hash,.41*side);
 home.x+=.29*sin(.62*style+hash*12.);
 p=mix(home,p,arrive);
 p+=vec3(hash-.5,sin(lane*143.),cos(14.*u))*.48*exitFade;
 float breath=.5+.5*sin(2.25*seconds+4.*p.x-3.4*p.y);
 float colour=smoothstep(-.46,.48,p.y+.44*sin(2.8*p.x-seconds*.57)+.2*hash);
 if(thread)colour=.9-.7*hash;
 vec3 emit=mix(warm,cool,colour);
 emit=mix(emit,vec3(1.,.86,.57),pow(breath,9.)*.51);
 emit=mix(emit,vec3(1.,.77,.4),front*.74);
 float fade=(1.+front*.9)*lightLevel*smoothstep(0.,.39,arrive)*(1.-smoothstep(.02+hash*.42,1.,exitFade));
 if(action==5.){
   float band=mod(seconds,3.54)/3.54;
   float glowFront=1.-smoothstep(.01,.32,abs(.5+p.y*.5-band));
   fade*=.68+.68*glowFront;
   emit=mix(emit,vec3(1.,.74,.29),glowFront*.87);
 }
 if(thread)fade+=response*.62*exp(-11.*pow(abs(p.x*.23+.5-pan),2.));
 if(thread)fade*=.11+.88*pow(.5+.5*cos(6.283*lane-seconds*1.75),3.);
 if(pearl)fade*=.054+.51*pow(.5+.5*sin(2.1*seconds+hash*35.),5.);
 glow=emit*fade*(1.54+.74*breath+.78*hash)*(.99-.38*passing);
 vec4 v=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*v;
 gl_PointSize=clamp((7.1+2.0*hash)*resolution*sparse*135./max(-v.z,1.),2.,25.);
}`;
const frag=`varying vec3 glow;
void main(){
 vec2 uv=gl_PointCoord*2.-1.;float d=dot(uv,uv);if(d>1.)discard;
 float z=(1.85*exp(-d*45.)+.074*exp(-4.1*d))*(1.-smoothstep(.57,1.,d));
 gl_FragColor=vec4(glow*z,1.);
}`;
const cache=new Map();
// Morton ordering approximately pairs neighbours between silhouettes. Sort only
// at the boundary between two movements; the shader owns the flight in between.
function digits(label,count){
 const grid=[[0,1],[1,1],[1,0],[1,-1],[0,-1],[0,0]];
 const legs=[[0,1],[1,2],[2,3],[3,4],[4,5],[5,0],[5,2]];
 const bits=[63,6,91,79,102,109,125,7,127,111],lines=[];
 const size=Math.min(1,2.83/(label.length*1.29));
 for(let i=0;i<label.length;i++){
   const id=+label[i],x=i*1.29-(label.length-1)*.645-(label==='1'?1:.5);
   legs.forEach(([a,b],j)=>{
     if(bits[id]&(1<<j))lines.push([x+grid[a][0],grid[a][1],x+grid[b][0],grid[b][1]]);
   });
 }
 const p=new Float32Array(count*3);
 for(let i=0;i<count;i++){
   if(i>count*.56){p[i*3+2]=i>count*.85?6:-6;continue}
   const [x,y,r,h]=lines[i%lines.length],f=i/(count*.56);
   p[3*i]=size*(x+(r-x)*f);p[3*i+1]=size*(y+(h-y)*f);
 }
 return p;
}
function points(key,count){
 const id=key+':'+count;
 if(key[0]==='#'){
   if(!cache.has(id)){
     if(cache.size>=18)cache.delete(cache.keys().next().value);
     cache.set(id,digits(key.slice(1),count));
   }
   return cache.get(id);
 }
 if(cache.has(id))return cache.get(id);
 const ext=extra.indexOf(key),bank=ext<0?atlas:added;
 if(!bank)return points('star',count);
 const offset=(ext<0?sculptures.indexOf(key):ext)*6144;
 if(offset<0)throw Error('Missing formation '+key);
 const scatter=n=>{n=(n|(n<<4))&3855;n=(n|(n<<2))&13107;return (n|(n<<1))&21845};
 const main=Math.floor(count*.72),lineCount=Math.round(main*.67);
 const a=new Uint32Array(lineCount);
 for(let i=0;i<lineCount;i++){
   const j=offset+i*3;
   a[i]=((scatter(bank[j]+128)+2*scatter(bank[j+1]+128))<<11)|i;
 }
 a.sort();
 const buffer=new Float32Array(count*3);
 for(let i=0;i<count;i++){
   if(i>=main){buffer[3*i+2]=i<count*.9?-6:6;continue}
   const j=offset+(a[i<lineCount?i:Math.floor((i-lineCount)*lineCount/(main-lineCount))]&2047)*3;
   for(let k=0;k<3;k++)buffer[3*i+k]=bank[j+k]/63;
   if(i>=lineCount){
     const layer=.65+.301*((i*.754877)%1);
     buffer[3*i]*=layer;buffer[3*i+1]*=layer;buffer[3*i+2]=Math.sqrt(1-layer*layer)*((i%2)*2-1)*.61;
   }
 }
 if(cache.size>=18)cache.delete(cache.keys().next().value);
 cache.set(id,buffer);
 return buffer;
}
function swarm(group,sky,dispose){
 const geo=new T.BufferGeometry();
 for(const key of ['position','goal'])geo.setAttribute(key,new T.BufferAttribute(new Float32Array(6144),3).setUsage(T.DynamicDrawUsage));
 const tags=new Float32Array(4096);
 for(let i=0;i<2048;i++){tags[i*2]=(i*.754877666)%1;tags[i*2+1]=(i*.6180339887+.3)%1}
 geo.setAttribute('tag',new T.BufferAttribute(tags,2));
 const u={warm:{value:new T.Color()},cool:{value:new T.Color()}};
 for(const id of ['seconds','progress','entry','exitFade','lightLevel','action','style','resolution','sparse','response','pan','echo','impact','focus','chapter'])u[id]={value:0};
 const mat=new T.ShaderMaterial({uniforms:u,vertexShader:vtx,fragmentShader:frag,
  transparent:true,depthTest:true,depthWrite:false,blending:T.AdditiveBlending});
 const mesh=new T.Points(geo,mat);mesh.name='Night flight';mesh.renderOrder=-3;
 mesh.frustumCulled=false;mesh.visible=false;
 const mirror=mesh.clone();
 group.add(mesh);sky.add(mirror);dispose.push(mat,geo);
 let previous;
 return {mesh,mirror,u,show(visible){mesh.visible=mirror.visible=visible},
  move(from,to,count){
    const change=from+':'+to+count+':'+!!added;
    if(change===previous)return;
    previous=change;
    for(const [name,key] of [['position',from],['goal',to]]){
      const attr=geo.attributes[name];
      attr.array.set(points(key,count));attr.needsUpdate=true;
    }
    geo.setDrawRange(0,count);
  }};
}
const flag=key=>['koi','dragon','boat','rail','waves','river','silk'].includes(key)?1:
  ['wings','birds','magpie','crane','goose'].includes(key)?2:
  ['lantern','bell','chimePair'].includes(key)?3:['tree','ribbonTree','spruce'].includes(key)?5:/^(ice|spiral|bloom|nova)/.test(key)?4:0;
const anchored=new T.Vector3(),axis=new T.Vector3();
const mark=new T.Vector3(),tip=new T.Vector3(),control=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
const cream=[1,.66,.29];
export function nightFlight(group,sky,dispose,streak,dust,ignite){
 let rig,p,cfg,signature='',lap=0,angle,skyTime=0,last,arrival=0,started=false;
 let centreX,top,radius,right=new T.Vector3(),origin=new T.Vector3();
 const closed=new T.PerspectiveCamera();
 function stageCamera(view){
   const shift=view.userData.skyShift;
   if(!shift||!view.view?.enabled)return view;
   closed.copy(view,false);
   closed.zoom=view.userData.skyZoom;
   closed.view.offsetX+=shift;
   closed.updateProjectionMatrix();
   return closed;
 }
 const flight={configure,step,reflect,program:null,time:0,count:0,visible:false,key:null,active:false,
    gain:0,paint:new T.Color(),target:origin,mask:0,loading:false};
 function hide(){
   rig?.show(false);flight.visible=false;flight.count=flight.gain=0;
 }
 function configure(c,city){
   const ok=c.night&&c.canFire!==false&&!c.greeting&&c.event!=='qing'&&c.fire!=='off'&&['clear','cloud'].includes(c.weather);
   const key=ok?[city,c.event,c.season,c.fire,c.fireworkSeed,c.time].join(':'):'';
   cfg={city,eco:c.eco,event:c.event,season:c.season,late:c.time==='late',soft:c.fire==='soft',fixed:c.fireworkSeed};
   if(key===signature)return;
   signature=key;hide();flight.time=0;flight.key=null;flight.active=ok;lap=0;last=null;flight.program=p=null;
   if(ok){load();begin()}
 }
 function begin(){
   const seed=cfg.fixed==null?seedValue():cfg.fixed+lap*1729;
   flight.program=p=concert({...cfg,seed,epoch:lap,preview:cfg.fixed!=null});
   if(!added&&p.keys.some(k=>extra.includes(k)))supplemental().then(bank=>{if(bank)added=bank});
   skyTime=0;flight.time=0;flight.key=null;flight.mask=0;arrival=0;angle=null;started=false;
 }
 function place(view,pad){
   const {city}=cfg;
   const rear=pad>1.95,side=!rear&&pad>1.26;
   const shot=city?(rear?[.592,.159,.114]:side?[.488,.172,.123]:[.56,.18,.13]):
    (rear?[.61,.154,.111]:side?[.338,.149,.106]:[.553,.164,.119]);
   centreX=shot[0];top=shot[1]+(city?.027:.048);
   const eye=view.position;
   anchored.set(centreX*2-1,1-2*top,.5).unproject(view).sub(eye).normalize();
   const d=eye.dot(anchored);
   const range=Math.sqrt(Math.max(1,d*d+18225-eye.lengthSq()))-d;
   origin.copy(eye).addScaledVector(anchored,range);
   axis.copy(origin).sub(eye).normalize();right.crossVectors(axis,up).normalize();
   radius=range*2*shot[2]/view.projectionMatrix.elements[5]*Math.min(1,view.aspect/1.38);
   for(const m of [rig.mesh,rig.mirror]){
     m.position.copy(origin);m.scale.setScalar(radius);m.quaternion.copy(view.quaternion);
   }
   angle=pad;arrival=0;
 }
 function reflect(on){
   if(rig)rig.u.resolution.value=on?.87:flight.resolution;
 }
 function drawRelay(row,t,power){
   const end=row.end;
   const start=row.reverse?1-(t-row.time)/1.18:1+(t-row.time)/1.23;
   if(!row.relay||!end||start<0||start>1.21)return;
   const side=row.x>0?1:0;
   const socket=sockets[flight.key]?.[side]||[side?.73:-.73,0,0];
   const x=socket[0],y=socket[1],z=socket[2],action=flag(flight.key);
   mark.set(x,y,z);
   if(action===1){
     mark.x+=.17*Math.sin(t*.92);mark.y+=(.052-.042*x)*Math.sin(x*4-t*2.9);mark.z+=.24*Math.sin(x*3-t*2.4);
   }else if(action===2){const v=.76*Math.sin(t*3.3);mark.x*=Math.cos(v);mark.z+=Math.abs(x)*Math.sin(v)}
   else if(action===3)mark.y+=.075*Math.sin(t*1.46);
   mark.multiplyScalar(radius).applyQuaternion(rig.mesh.quaternion).add(origin);
   control.lerpVectors(mark,end,.56);control.y+=radius*(row.reverse?-.61:.66);
   const value=Math.min(1,start);
   const point=(at,target)=>target.copy(mark).multiplyScalar((1-at)**2).addScaledVector(control,2*(1-at)*at).addScaledVector(end,at*at);
   point(value,a);const gain=(1-smooth(start,1,1.21))*power;
   dust.add(a.x,a.y,a.z,192,cream,1.12*gain);
   dust.add(a.x,a.y,a.z,870,cream,.071*gain);
   for(let i=1;i<=31;i++){
     point(Math.max(0,Math.min(1,value+(row.reverse?.009:-.009)*i)),b);
     const v=gain*(1-i/32);
     streak.add(a.x,a.y,a.z,v,b.x,b.y,b.z,v*.83,111*v,cream);
     if(i%2===0)dust.add(b.x,b.y-i*.009*radius,b.z,77,cream,.32*v);
     a.copy(b);
   }
 }
 // Two stars meet over the arch, a pearl traces the dragon or a golden
 // spark ascends a spiral tree. Trails are sampled in formation coordinates
 // with depth, so a change of shot never leaves a detached screen overlay.
 function drawComets(t,gain){
   const love=p.id==='qixi',fish=p.id==='lunar',winter=p.id==='xmas';
   if(!(love||fish||winter))return;
   const start=p.beats[love?25:winter?8:17],end=p.beats[love?30:winter?12:22];
   const phase=(t-start)/(end-start);
   if(phase<0||phase>1.14)return;
   const n=cfg.eco?20:40;
   for(let side=-1;side<=1;side+=2){
     const col=love?(side<0?[.31,.73,1]:[1,.23,.56]):winter?cream:side<0?[1,.32,.075]:[1,.72,.29];
     let prev=0;
     for(let j=0;j<=n;j++){
       const frac=j/n,u=Math.max(0,Math.min(1,phase-frac*.142)),theta=u*6.283;
       if(love)a.set(side*2.53*(1-u),-.56+.93*Math.sin(3.14*u)+.4*u,.46*Math.sin(theta)*side);
       if(fish)a.set(-1.58+3.17*u,.43*Math.sin(u*7.43)+side*.18*Math.cos(theta*2),side*.31*Math.sin(theta*2));
       if(winter)a.set(side*Math.cos(theta*2.5)*(1-u),-.72+1.57*u,side*Math.sin(theta*2.5)*(1-u));
       a.multiplyScalar(radius).applyQuaternion(rig.mesh.quaternion).add(origin);
       const v=gain*(1-frac)*smooth(phase,0,.04)*(1-smooth(phase,1,1.14));
       if(!j){dust.add(a.x,a.y,a.z,268,col,v*2);dust.add(a.x,a.y,a.z,1220,col,.112*v)}
       else streak.add(a.x,a.y,a.z,v,b.x,b.y,b.z,prev,118*v,col);
       if(j%2===0)dust.add(a.x,a.y-radius*.14*frac*frac,a.z,64,col,v*.44);
       b.copy(a);prev=v;
     }
   }
 }
 function step(dt,e,view){
   if(!p||!flight.active||!view)return false;
   if(!atlas){
     flight.loading=!!loading;
     if(!loading)flight.active=false;
     return flight.loading;
   }
   flight.loading=false;
   rig??=swarm(group,sky,dispose);
   // Visual time uses the wall clock. A suspended tab never catches up a
   // whole lost volley. The sound player resynchronizes at this same offset.
   const now=performance.now()/1000;
   const delta=last==null?0:now-last;last=now;
   const elapsed=delta>1?0:Math.max(0,delta);
   if(!started&&e.inTransit)return true;
   if(!started){started=true;skyTime=0}
   else {
     skyTime+=elapsed;
     if(e.playClock!=null&&Math.abs(e.playClock-skyTime)<.24)
       skyTime+=T.MathUtils.clamp(e.playClock-skyTime,-.14*elapsed,.14*elapsed);
   }
   // Bind only an actual New Year's Eve to the civil clock. Resuming,
   // switching gates or entering after midnight never replays old cues.
   const clock=cfg.event==='newyear'?midnightAt(new Date()):null;
   if(clock){
     if(!p.midnight){
       p.midnight=true;
       p.rows=[-1,1,-1,1,-1,1].map((sign,i)=>({
         time:45+Math.floor(i/2)*1.25,x:sign*(1.54+(i%3)*.21),y:0,p:.82,
         type:['brocade','brocade','wheat','wheat','senrin','senrin'][i],hue:i,
         done:clock.sec>Math.floor(i/2)*1.25+.08
       }));
     }
     skyTime=45+clock.sec;
   }
   if(skyTime>=p.duration+p.rest){lap++;begin();return true}
   const t=flight.time=skyTime;
   if(t>=54){hide();return true}
   if(e.inTransit||e.portrait){
     hide();angle=null;
     for(const row of p.rows)if(row.time<t+.6)row.done=true;
     return true;
   }
   const lens=view.userData.skyZoom??view.zoom;
   // A tall vehicle is framed with a wider lens. On the reverse cut the
   // old position would put half the constellation above the top edge.
   if(angle!==e.pad||flight.aspect!==view.aspect||flight.lens!==lens){
     place(stageCamera(view),e.pad);flight.aspect=view.aspect;flight.lens=lens;
     for(const row of p.rows)row.end=null;
   }
   arrival+=elapsed;
   const sunlight=smooth(arrival,0,.47);
   const fade=smooth(t,.04,2)*(1-smooth(t,50,53.9))*sunlight;
   if(t>2)seenProgram(p);
   let index=0;
   for(let i=1;i<p.keys.length;i++)if(t>=p.transition[i])index=i;
   const start=p.transition[index],current=p.keys[index];
   const count=cfg.eco?384:e.quality===2?512:e.quality?768:cfg.soft?1024:index>=3?1536:1280;
   // Never re-index an illuminated formation. Apply LOD at a hand-off.
   if(!flight.count||flight.movement!==index||cfg.eco||count<flight.count*.6)flight.count=count;
   flight.movement=index;
   const u=rig.u;
   const prev=p.keys[Math.max(0,index-1)],morph=index?smooth(t-start,0,index===4?2.14:2.87):1;
   if(clock){
     flight.key='#'+clock.digit;rig.move(flight.key,flight.key,flight.count);
   }else{
     rig.move(prev,current,flight.count);flight.key=morph>.5?current:prev;
   }
   u.warm.value.set('#'+p.inks[0]);u.cool.value.set('#'+p.inks[1]);
   u.style.value=p.signature.intro;u.progress.value=morph;u.entry.value=Math.min(1,t/4.7);
   u.exitFade.value=smooth(t,49.7,54);u.action.value=flag(flight.key);
   let solo=0,echo=0,impact=0;
   if(!clock){
     for(const [from,to] of p.solo)solo=Math.max(solo,smooth(t,from,from+1.14)*(1-smooth(t,to-1.18,to)));
     for(const row of p.rows){
       if(!row.done||!row.end)continue;
       const lag=t-row.time-(row.reverse?1.02:0);
       if(lag<0||lag>1.34)continue;
       const energy=(1-lag/1.34)*row.p;
       if(energy>echo){echo=energy;impact=Math.sign(row.x)*(1.44-lag*2.16)}
     }
   }
   u.chapter.value=p.id==='lunar'?1:p.id==='qixi'?2:p.id==='xmas'?3:0;
   u.echo.value=Math.min(1,echo);u.impact.value=impact;u.focus.value=solo;
   flight.solo=solo;flight.echo=echo;
   u.lightLevel.value=sunlight*(cfg.late?.59:.97)*(.89+.11*Math.cos(t*.92))*(1-.82*solo);
   u.seconds.value=clock?0:t;
   if(clock)u.progress.value=1;
   u.sparse.value=flight.count<650?1.24:1;
   flight.resolution=u.resolution.value=Math.min(1.51,Math.max(.81,e.scale.value*.83));
   rig.show(true);flight.visible=true;
   const passing=e.traffic&&now-e.traffic.at<.6?e.traffic.gain:0;
   flight.gain=fade*(.6+.16*Math.sin(t*1.4)+.15*morph+.13*passing);
   // The train and the visible skiff send a travelling crest through the
   // light curtain. Their timetable and navigation remain independent.
   u.response.value=passing+echo*.45;u.pan.value=e.traffic?.x??.5;
   flight.paint.copy(u.warm.value).lerp(u.cool.value,.5+.31*Math.sin(t*.56));
   if(!clock&&!cfg.late)drawComets(t,fade);
   for(const row of p.rows){
     if(t<row.time-1.52||t>row.time+(row.reverse?1.19:.42))continue;
     if(row.done&&!row.end)continue;
     const skyView=stageCamera(view);
     if(!row.end){
       // Protect the whole flower, not only its centre. Interpolate each wing
       // separately so the off-axis side shot keeps the left-hand succession.
       const tight=cfg.city&&angle>1.95;
       const scale=Math.min(1,view.aspect/1.49);
       const center=row.role?row.x:row.x*.42;
       const half=(row.role==='veil'?.217:.165)*row.p*scale/view.aspect;
       const border=Math.max(.086,half+.035);
       const L=Math.max(border,!cfg.city&&angle<1.26?.212:tight?.19:.105);
       const R=Math.min(1-border,!cfg.city&&angle<1.26?.851:tight?.865:.903);
       const x=centreX+(center<0?centreX-L:R-centreX)*T.MathUtils.clamp(center,-1,1);
       const ymax=cfg.city?(angle>1.95?.262:.31):angle>1.26?.29:.332;
       let y=1-T.MathUtils.clamp(row.role?row.y:.205-row.y*.18,.04+.132*row.p*scale,ymax);
       if(e.moon&&Math.abs(x-centreX)>.09){
         const m=tip.copy(e.moon).multiplyScalar(120).add(skyView.position).project(skyView);
         if(m.z<1&&Math.abs(.5+.5*m.x-x)*view.aspect<.14&&Math.abs(.5+.5*m.y-y)<.116)
           y=T.MathUtils.clamp(.5+.5*m.y+(y>.5+.5*m.y?.131:-.131),.687,.88);
       }
       row.screen=[x,y];
       tip.set(2*x-1,2*y-1,.5).unproject(skyView).sub(skyView.position).normalize();
       row.end=view.position.clone().addScaledVector(tip,135);
     }
     if(!row.done&&t>=row.time-.84){
       row.done=true;
       const [x,y]=row.screen;
       const fire=ignite(x,y,row.p*(cfg.late?.78:1),row.type,row.time-.84-t+dt,skyView,row.hue,row);
       row.end.copy(fire.center);
     }
     drawRelay(row,t,fade);
   }
   return true;
 }
 return flight;
}
