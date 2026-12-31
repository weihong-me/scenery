import * as T from 'three';
import {unpack} from './habitat.js';
import {rawSurvey} from './valley.js';
import {airShader} from './daylight.js';
import {GROUND} from './site.js';
import {bridgePlan,quayPlan,crossingPose,passagePose,setQuayTransform} from './quay-plan.js';
import {voyage,bladePose,berth,crossings} from './voyage.js';

const {PI,cos,sin}=Math,TAU=2*PI;
const vertexShader=`
attribute vec4 pigment;
attribute float faceLayer;
attribute vec4 hinge;
vec3 twist(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
uniform float uTime;
varying vec3 P,N,albedo;
varying float ao,emitter,tissue;
void main(){
  vec3 pose=position;
  tissue=step(.18,faceLayer)*(1.-step(.64,faceLayer));
  if(faceLayer>.65){
    float seed=dot(instanceColor,vec3(.49,.81,.31))+float(gl_InstanceID)*.47;
    float wink=abs(fract(uTime*(.226+.034*sin(seed*4.))+seed)-.5);
    pose.y=mix(.099,pose.y,smoothstep(.001,.023,wink));
  }
  if(instanceColor.g>4.){
    float pace=instanceColor.r,turn=instanceColor.b;
    float gait=pace+step(position.x,0.)*3.14159+step(position.z,0.)*2.71;
    float flex=(1.-smoothstep(.035,.264,position.y))*turn;
    pose.x+=.096*sin(gait)*flex;
    pose.y+=.055*max(0.,cos(gait))*flex;
  }
  mat3 b=mat3(instanceMatrix);
  vec3 d=max(vec3(.000001),vec3(dot(b[0],b[0]),dot(b[1],b[1]),dot(b[2],b[2])));
  vec3 localNormal=normal/sqrt(d);
  if(abs(hinge.w)>.01){
    // Both rings use the same halfway frame and bend radius in metres.
    // Centreline is a quadratic fillet. Twist the section without collapsing
    // the elbow volume, even when the two bones have different lengths.
    vec3 scale=sqrt(d);
    float edge=step(0.,hinge.w);
    float gap=abs(edge-pose.y)*scale.y;
    float weight=1.-smoothstep(.0,.100,gap);
    vec4 q=vec4(hinge.xyz,abs(hinge.w));
    vec4 spin=normalize(mix(vec4(0.,0.,0.,1.),q,weight));
    float tapered=step(.01,faceLayer)*(1.-step(.16,faceLayer));
    float taper=1.+tapered*(1.-weight)*mix(-.205,.145,edge);
    vec3 radial=vec3(pose.x*scale.x,0.,pose.z*scale.z)*taper;
    vec3 up=vec3(0.,1.,0.);
    vec3 flex=twist(q,twist(q,up))-up;
    pose=up*pose.y+(twist(spin,radial)+(.025*pow(max(0.,1.-gap*10.),2.)*sign(hinge.w))*flex)/scale;
    localNormal=twist(spin,localNormal);
  }
  vec4 p=modelMatrix*instanceMatrix*vec4(pose,1.);
  N=normalize(mat3(modelMatrix)*b*(localNormal/sqrt(d)));
  P=p.xyz;
  emitter=1.-step(.002,distance(pigment.rgb,vec3(255.,189.,88.)/255.));
  // The three neutral swatches on the garment take the dye. Skin,
  // hardware and the hairline must not inherit the tunic colour.
  bool dyed=abs((pigment.r-pigment.g)*255.-1.)<.15&&abs((pigment.g-pigment.b)*255.-1.)<.15;
  bool canopy=distance(pigment.rgb,vec3(145.,65.,43.)/255.)<.002||distance(pigment.rgb,vec3(181.,89.,59.)/255.)<.002;
  albedo=pow(pigment.rgb,vec3(2.2));
  if(dyed)albedo*=instanceColor;
  if(canopy)albedo=instanceColor*(pigment.r+.21);
  ao=pigment.a;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
const fragmentShader=`
varying vec3 P,N,albedo;
varying float ao,emitter,tissue;
uniform vec3 sunDir,burstColor,holidayLight;
uniform vec4 movingLight;
uniform float uNight,daylightGain,wet,flash;
${airShader}
void main(){
  vec3 v=normalize(cameraPosition-P),n=normalize(N);
  if(dot(v,n)<0.)n=-n;
  float wetLine=1.-smoothstep(.075,.29,P.y);
  float moisture=max(wetLine,wet*.81);
  float brass=smoothstep(.58,.76,albedo.r)*smoothstep(.25,.4,albedo.g)*(1.-smoothstep(.13,.29,albedo.b));
  float direct=daylightGain*cloudGap(P)*mountainSun(P,n);
  vec3 sky=diffuseSky(n)*ao+vec3(.097,.126,.157)*uNight;
  float caustic=max(0.,.55-.44*n.y)*(1.-smoothstep(.16,1.92,P.y));
  sky+=caustic*(vec3(.061,.102,.13)+skyFill*.09);
  vec3 lamp=movingLight.xyz-P;
  sky+=vec3(.83,.31,.061)*movingLight.w*(.42+.58*max(0.,dot(n,normalize(lamp))))/(.32+dot(lamp,lamp));
  vec3 diffuse=sky+beam*direct*max(.0,dot(n,sunDir))+.77*flash*burstColor+holidayLight*.23;
  // Softer, warmer grazing response on living skin. Preserve contrast
  // in hair, brows and textiles even when a face turns into shade.
  float wrap=max(0.,(dot(n,sunDir)+.39)/1.39);
  diffuse+=tissue*(vec3(.084,.047,.028)*skyFill+vec3(1.,.49,.28)*beam*direct*(wrap-max(0.,dot(n,sunDir)))*.83);
  float occluded=(1.-smoothstep(.02,.22,P.y))*.48;
  float rimLight=pow(1.-max(0.,dot(n,v)),3.);
  diffuse+=skyFill*(.078+.17*rimLight);
  vec3 radiance=albedo*diffuse*(1.-.31*moisture)*(1.-occluded)*mix(ao,sqrt(ao),tissue*.62);
  float glint=pow(max(0.,dot(n,normalize(sunDir+v))),24.+moisture*62.+brass*32.);
  radiance+=beam*glint*direct*(.018+moisture*.16+brass*.31);
  radiance+=skyFill*(.013+moisture*.062)*pow(1.-abs(dot(n,v)),4.);
  radiance+=emitter*vec3(2.3,.89,.18)*uNight;
  gl_FragColor=vec4(airPath(radiance,P,0.),1.);
}`;

let archive;
const headParts=['crest','braid','crewCut','elder','hairpin','wool','hood','straw','fisher'];
const armParts=['sleeve','wrist','wrap','gauntlet','quilt','capSleeve'];
const limits={...Object.fromEntries(headParts.map(n=>[n,6])),...Object.fromEntries(armParts.map(n=>[n,28])),
  trouser:16,boot:8,mitten:8,oilskin:3,mantle:3,winter:3,jacket:3,parasol:2,mallard:5,racer:12,pilot:1,walker:6,leg:60,shoe:32,sleeve:32,wrist:32,blade:10,stick:2,scull:1,spray:48,primary:30,magpie:15};
const white=new T.Color(1,1,1),up=new T.Vector3(0,1,0);
function parts(root,dict,material,dispose,list){
  const all={},dummy=new T.Object3D(),dir=new T.Vector3(),ink=new T.Color();
  for(const id of list){
    const {pos,norm,pigment,index}=dict[id],g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(pos,3));
    g.setAttribute('normal',new T.BufferAttribute(norm,3,true));
    g.setAttribute('pigment',new T.BufferAttribute(pigment,4,true));
    const mask=new Uint8Array(pos.length/3);
    if(headParts.includes(id)||armParts.includes(id))for(let k=0;k<mask.length;k++){
      const r=pigment[4*k],a=pigment[4*k+1],b=pigment[4*k+2];
      const ink=(r<<16)|(a<<8)|b;
      if(headParts.includes(id)&&[0xbda691,0x34241e,0x211b19].includes(ink))mask[k]=255;
      else if(r>=139&&r<221&&r-a>34&&r-a<83&&a-b>19&&a-b<52)mask[k]=127;
    }
    if(id==='leg'||id==='trouser')mask.fill(19);
    if(armParts.includes(id)||id==='mitten'||id==='leg'||id==='trouser'){
      g.setAttribute('hinge',new T.InstancedBufferAttribute(new Float32Array(limits[id]*4),4).setUsage(T.DynamicDrawUsage));
    }
    g.setAttribute('faceLayer',new T.BufferAttribute(mask,1,true));
    g.setIndex(new T.BufferAttribute(index,1));
    const m=all[id]=new T.InstancedMesh(g,material,limits[id]||1);
    m.name='River / '+id;m.visible=false;m.count=0;m.frustumCulled=false;
    m.setColorAt(0,white);m.instanceColor.setUsage(T.DynamicDrawUsage);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(m);dispose.push(m,g);
  }
  function write(id,c){
    const m=all[id];
    if(m.count>=m.instanceMatrix.count)return;
    dummy.updateMatrix();m.setMatrixAt(m.count,dummy.matrix);
    m.setColorAt(m.count++,c?ink.setRGB(c[0],c[1],c[2]):white);
  }
  const d1=new T.Vector3(),d2=new T.Vector3(),mid=new T.Vector3(),X=new T.Vector3(),Z=new T.Vector3();
  const frame=new T.Matrix4(),rest=new T.Quaternion(),delta=new T.Quaternion();
  function segment(id,start,dir,length,scale,tint,sign){
    dummy.position.copy(start);dummy.scale.set(scale,length,scale);
    dummy.quaternion.setFromUnitVectors(mid,dir).multiply(rest);
    delta.copy(dummy.quaternion).invert().multiply(rest);
    const m=all[id];
    if(m.count<m.instanceMatrix.count)
      m.geometry.attributes.hinge.setXYZW(m.count,delta.x,delta.y,delta.z,sign*delta.w);
    write(id,tint);
  }
  const meshes=Object.values(all);
  return {
    reset(){for(const m of meshes)m.count=0},
    commit(){for(const m of meshes){
      m.visible=m.count>0;
      if(m.visible){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;
        if(m.geometry.attributes.hinge)m.geometry.attributes.hinge.needsUpdate=true}
    }},
    put(id,x,y,z,yaw=0,tilt=0,k=1,tint=null,bank=0){
      dummy.position.set(x,y,z);dummy.scale.setScalar(k);
      dummy.rotation.set(bank,yaw,tilt,'YXZ');write(id,tint);
    },
    chain(first,second,a,j,b,k,tint,yaw){
      const L=Math.max(.0001,d1.subVectors(j,a).length()),R=Math.max(.0001,d2.subVectors(b,j).length());
      d1.multiplyScalar(1/L);d2.multiplyScalar(1/R);
      mid.addVectors(d1,d2);
      if(mid.lengthSq()<1e-8)mid.set(cos(yaw),0,-sin(yaw));
      mid.normalize();
      Z.set(sin(yaw),0,cos(yaw));X.crossVectors(mid,Z);
      if(X.lengthSq()<1e-8)X.set(cos(yaw),0,-sin(yaw));
      X.normalize();Z.crossVectors(X,mid);
      rest.setFromRotationMatrix(frame.makeBasis(X,mid,Z));
      segment(first,a,d1,L,k,tint,1);
      segment(second,j,d2,R,k,tint,-1);
    },
    link(id,a,b,k=1,tint=null){
      dummy.position.copy(a);dir.subVectors(b,a);
      dummy.scale.set(k,Math.max(.0001,dir.length()),k);
      dummy.quaternion.setFromUnitVectors(up,dir.normalize());write(id,tint);
    }
  };
}

// Dyes are linear reflectance multipliers on neutral cloth panels only.
// A shared sash and drum cadence bind the team. Cuts, bodies and grips differ.
const dyes=[
  [1.42,.069,.027],[.057,.36,.369],[1.57,.648,.078],[.713,.041,.026],
  [1.28,.136,.045],[.065,.192,.37],[1.28,.504,.069],[1.22,.079,.035],
  [.047,.341,.284],[1.11,.058,.031],[1.43,.42,.054],[.12,.18,.31]
];
const trim=[[1.5,.19,.04],[1.37,.88,.27],[1.56,.08,.037],[.068,.22,.32]];
const build=[1.062,.96,.937,1.058,.999,.981,1.071,.948,.978,1.037,.91,1.014];
const hair=['crest','crewCut','braid','crest','crewCut','braid','crest','crewCut','braid','crewCut','crest','crewCut'];
const armCuts=['capSleeve','sleeve','capSleeve','sleeve','sleeve','capSleeve','capSleeve','sleeve','sleeve','capSleeve','sleeve','capSleeve'];
const muted=[.139,.278,.392],flax=[.763,.412,.134];
const {U,W,X,Z,heading}=bridgePlan;
function rig(batch){
  const shoulder=new T.Vector3(),pole=new T.Vector3(),elbow=new T.Vector3(),axis=new T.Vector3();
  const grip=new T.Vector3(),tip=new T.Vector3(),top=new T.Vector3();
  const hip=new T.Vector3(),knee=new T.Vector3(),foot=new T.Vector3();
  // Reuse one torso transform to locate the shoulder, collar and head.
  const pose=new T.Matrix4(),origin=new T.Vector3(),size=new T.Vector3();
  const q=new T.Quaternion(),e=new T.Euler(),neck=new T.Vector3();
  let upper,lower,tint,buildScale,dir;
  function torso(id,x,y,z,k,lean,roll,turn,nod,cap,colour,warm){
    tint=colour;buildScale=build[k];dir=k===10?-1:1;
    const yaw=dir<0?PI:0;
    upper=warm?'quilt':armCuts[k];
    lower=warm?'gauntlet':(k===2||k===4||k===7||k===10)?'wrap':'wrist';
    batch.put(id,x,y,z,yaw,lean,buildScale,tint,roll);
    pose.compose(origin.set(x,y,z),q.setFromEuler(e.set(roll,yaw,lean,'YXZ')),size.setScalar(buildScale));
    neck.set(.007,.524,0).applyMatrix4(pose);
    batch.put(cap,neck.x,neck.y,neck.z,yaw+turn,.53*lean+nod,.93+.065*buildScale,
      trim[(k*3+1)%4],.37*roll);
  }
  function arm(s,hand,bend){
    shoulder.set(.005,.416,.17*s*dir).applyMatrix4(pose);
    axis.subVectors(hand,shoulder);const span=axis.length();axis.normalize();
    pole.set(-bend*dir,-.84,.67*s);pole.addScaledVector(axis,-axis.dot(pole)).normalize();
    const link=.35*buildScale,reach=Math.min(link,.5*span);
    elbow.lerpVectors(shoulder,hand,.5).addScaledVector(pole,Math.sqrt(link*link-reach*reach));
    batch.chain(upper,lower,shoulder,elbow,hand,buildScale,tint,dir>0?0:PI);
  }
  function legs(x,y,z,seated=false,dir=1){
    for(let s=-1;s<=1;s+=2){
      hip.set(x,y,z+s*.091);
      knee.set(x+(seated?.296:.043)*dir,y-(seated?.022:.387),z+s*.104);
      foot.set(x+(seated?.235:-.038)*dir,seated?.21:y-.789,z+s*.119);
      batch.chain('leg','leg',hip,knee,foot,1,null,dir>0?0:PI);
      batch.put('shoe',foot.x,seated?.223:y-.827,foot.z,dir>0?0:PI);
    }
  }
  function row(i,s,r,k,warm,events,vessel,t){
    const x=i*.934,z=s*.329;
    const beat=rowBeat(r.beat,k),p=bladePose(beat),y=.429;
    const breathe=sin(.77*beat+1.71*k);
    const lean=-.102-(.328+.042*cos(k*1.08))*p.swing+.034*breathe;
    const turn=.079*s+.114*sin(.944*beat+.87*k),side=.036*s*(1+.68*p.swing);
    torso('racer',x,y,z,k,lean,side,turn,.055*breathe+.043*p.lift,hair[k],dyes[k],warm);
    legs(x,y,z,true);
    const reach=.484+.038*sin(k*4.11);
    // The upper hand crosses forward of the chin. Conserve a 1.54 m
    // paddle as the blade travels outwards in recovery. At full drive,
    // limit the inward cant so the shaft clears the raised gunwale.
    top.set(x+.332+.145*p.swing,1.004+.162*p.lift+.193*(buildScale-1),0);
    tip.set(x+.181+reach*p.swing,p.y,0);
    const dx=top.x-tip.x,dy=top.y-tip.y;
    const out=Math.sqrt(1.54*1.54-dx*dx-dy*dy);
    top.z=s*Math.max(.485+.014*cos(k*2.7),.894-out*(top.y-.593)/dy);
    tip.z=top.z+s*out;
    batch.link('blade',tip,top);
    arm(-s,top,-.74+.084*sin(k));
    grip.lerpVectors(tip,top,.656+.049*cos(k));
    arm(s,grip,.304+.061*cos(k));
    // Place each ring once, at that individual blade's true crossing.
    if(crossings(last[k],beat)&1){
      world.copy(tip).applyQuaternion(vessel.quaternion).add(vessel.position);
      events[k].set(world.x,world.z,t,.88+.11*cos(k*2.14));
    }
    last[k]=beat;
    if(p.spray>0){
      for(let j=0;j<3;j++){
        const age=p.spray*(1+.08*j);
        if(age>1)continue;
        batch.put('spray',tip.x-.281*age-.077*j,.037+age*(1-age)*(.6+.14*j),
          tip.z+s*age*(.127+.07*j),0,age*1.5,(1-age)*(.77+.08*j));
      }
    }
  }
  function drummer(beat,warm){
    const y=.571,x=3.246,lean=-.13+.096*cos(beat*TAU);
    torso('racer',x,y,0,10,lean,.052*sin(beat*PI),.19*sin(beat*1.11),-.036,'crest',dyes[10],warm);
    legs(x,y,0,true,-1);
    for(let s=-1;s<=1;s+=2){
      const hit=.5+.5*cos(PI*(beat+.083+(s<0?1:0)));
      grip.set(2.817+.14*(1-hit),1.265+.245*(1-hit),s*.21);
      tip.set(2.621+.097*(1-hit),1.146+.72*(1-hit),s*.116);
      batch.link('stick',grip,tip);
      arm(s,grip,.45);
    }
  }
  function steer(beat,dragon,motion,warm,rain,t){
    const phi=beat*TAU,load=sin(phi)*motion;
    const x=dragon?-3.082:-1.724,y=dragon?1.269:1.099,lean=-.148+.082*load;
    torso(dragon?'racer':rain?'oilskin':'pilot',x,y,0,11,lean,.052*load,.32*sin(beat*.68)+.26*(1-motion)*sin(.72*t),.055*load,
      dragon?'crewCut':'fisher',dragon?dyes[11]:rain?flax:muted,warm||!dragon);
    legs(x,y,0);
    const px=dragon?-3.45:-2.046,py=dragon?1.014:.914,pz=dragon?.34:.378;
    const dx=.759+.043*load,dy=dragon?.519:.477,dz=-.22+(dragon?.043:.24)*load;
    const length=(py+.163+.086*motion*cos(phi*2))/dy;
    top.set(px+dx,py+dy,pz+dz);
    tip.set(px-dx*length,py-dy*length,pz-dz*length);
    batch.link('scull',tip,top);arm(-1,top,.45);
    grip.set(px+.66*dx,py+.66*dy,pz+.66*dz);arm(1,grip,.37);
  }
  const last=Array(10).fill(null),world=new T.Vector3();
  return function draw(r,c,air,vessel,events,t,reset){
    batch.reset();
    const rain=c.weather==='rain',warm=rain||air.temp<16;
    batch.put(r.dragon?'regatta':'sampan',0,0,0);
    if(reset)last.fill(null);
    if(r.dragon){
      for(let k=0;k<10;k++)row((k>>1)-2,k%2?1:-1,r,k,warm,events,vessel,t);
      drummer(r.beat,warm);
    }
    // Keep both hands and the pilot visible during the tying interval.
    // Power eases to zero before attachment. Only his head keeps moving.
    steer(r.beat,r.dragon,r.power,warm,rain,t);
    batch.commit();
  };
}
export function rowBeat(beat,k){
  // Bow pair sets the catch, each following seat picks it up a little
  // later. Keep the tempo fixed under variable rendering rates.
  return beat+.0125*((k>>1)-2)+.010*sin(2.6*k)+.008*sin(.618*beat+1.85*k);
}

const coats=[[.087,.241,.387],[.8,.161,.073],[.064,.223,.207],[.599,.377,.237],[.438,.166,.19]];
const caps=[[.617,.237,.054],[.739,.096,.034],[.069,.241,.323],[.924,.643,.327]];
const stand=()=>({left:{},right:{},x:0,y:0,z:0,phase:0,slope:0,yaw:0});
const pWorld=(p,x,y,z)=>p.set(X+x*U+z*W,y,Z-x*W+z*U);
export function attire(c,air,j){
  const cold=c.season==='winter'||c.weather==='snow'||air.temp<9;
  const wet=c.weather==='rain',sheltered=j===2;
  const summer=c.season==='summer'&&!cold&&(air.temp==null||air.temp>19);
  const palette=cold?1:wet?3:c.season==='autumn'?4:c.season==='summer'?2:0;
  const variant=(Math.floor(air.plan.route*31)+j*2+palette)%5;
  const upper=cold?j===0?'winter':'mantle':sheltered?'vendor':wet?'oilskin':summer?'walker':'jacket';
  const hat=cold?j===0?'wool':'hood':sheltered?'elder':wet?(j?'hairpin':'elder'):
    summer?(j?'hairpin':'straw'):(j?'elder':'hairpin');
  return {cold,wet,upper,hat,colour:coats[variant],hatColour:caps[(variant+j)%4],
    long:cold||wet||!summer,umbrella:!sheltered&&wet};
}
function waterfrontPeople(b,u,state){
  const hip=new T.Vector3(),joint=new T.Vector3(),end=new T.Vector3();
  const line=new T.Vector3(),pin=new T.Vector3(),root=new T.Vector3(),collar=new T.Vector3();
  const feet=[new T.Vector3(),new T.Vector3()],axis=new T.Vector3(),bend=new T.Vector3();
  const walk=[stand(),stand(),stand()],costumes=[];
  const shadows=u.solePrint?.value,contacts=Array(4).fill(null);
  let previous='',lastServe;
  const porcelain=state.tea={pending:false,at:new T.Vector3()};
  function human(j,o,outfit,t){
    const vendor=j===2,yaw=heading+o.yaw,f=cos(yaw),g=sin(yaw);
    const {upper,hat,long,cold,umbrella,colour,hatColour}=outfit;
    const tall=j===1?.962:j===2?1.028:1.04;
    const lean=vendor?-.081-.068*cos(1.78*t):-.053-.11*o.slope-(umbrella?.061:0);
    const phase=o.phase,neckTurn=vendor?.36*sin(.77*t):.19*sin(.724*t+2*j)+.038*cos(phase);
    const hipHeight=.811*tall+(vendor?.0:.014*cos(2*phase-1));
    pWorld(root,o.x,o.y+hipHeight,o.z);
    const offset=(v,a,h,w)=>v.set(root.x+f*a+g*w,root.y+h,root.z-g*a+f*w);
    // Solve the pelvis against both planted feet before placing the torso.
    // Each foot stays at a fixed station through the entire support phase.
    for(let k=0;k<2;k++){
      const sign=k*2-1,step=k===0?o.left:o.right;
      const x=step.x,z=step.z,localYaw=heading+step.yaw;
      const foot=feet[k];
      pWorld(foot,x,step.y,z);
      b.put(cold?'boot':'shoe',foot.x,foot.y,foot.z,localYaw,step.pitch,1);
      if(!vendor){
        const idx=j*2+k;
        if(shadows)shadows[idx].set(foot.x,foot.y,foot.z,1-step.lift*9);
        if(contacts[idx]===false&&step.down)state.steps|=1<<idx;
        contacts[idx]=step.down;
      }
      foot.y+=.081;
      const gap=(root.x+g*.09*sign-foot.x)**2+(root.z+f*.09*sign-foot.z)**2;
      root.y=Math.min(root.y,foot.y+Math.sqrt(Math.max(.11,(.803*tall)**2-gap)));
    }
    const roll=vendor?0:.034*sin(phase);
    b.put(upper,root.x,root.y,root.z,yaw,lean,tall,colour,roll);
    offset(collar,-.52*sin(lean)*tall,.522*tall*cos(lean),.52*roll);
    b.put(hat,collar.x,collar.y,collar.z,yaw+neckTurn,lean*.45+.057*sin(t*1.61+j),1,hatColour);
    for(let k=0;k<2;k++){
      const sign=k*2-1,foot=feet[k];
      offset(hip,0,0,sign*.096);
      axis.subVectors(foot,hip);const span=axis.length();axis.normalize();
      bend.set(f,0,-g).addScaledVector(axis,-axis.dot(bend)).normalize();
      joint.lerpVectors(hip,foot,.5).addScaledVector(bend,Math.sqrt(Math.max(.0001,(.404*tall)**2-.25*span*span)));
      const pant=cold?'trouser':'leg';
      b.chain(pant,pant,hip,joint,foot,tall,null,yaw);
      const holding=umbrella&&k===0;
      const swing=vendor?0:-(cos(yaw)*(foot.x-root.x)-sin(yaw)*(foot.z-root.z))*(cold?.442:.75);
      offset(hip,-.415*sin(lean)*tall,.419*tall,.187*sign);
      offset(joint,holding?.036:vendor?.143:.44*swing-.051,.15,.217*sign);
      if(vendor){
        // Slide a bowl towards the guest, lift, then bring it back. The
        // fingers and glazed rim use the same target throughout the cycle.
        const action=outfit.action;
        const cycle=action==null?t*.747+.357*sin(.291*t):TAU*Math.max(0,Math.min(1,action*.211));
        const serve=.5-.5*cos(cycle);
        const lift=sin(cycle)**2;
        const height=1.279-root.y+.132*lift;
        offset(end,k?.338+.052*serve:.424+.217*serve,k?.043+.057*serve:height,sign*(.142-.039*lift));
        if(!k){
          pin.copy(end);pin.x+=f*.056;pin.z-=g*.056;
          b.put('tea',pin.x,pin.y,pin.z,yaw);
          // Bottom of the vessel sits 32 mm below the grip. One cue when
          // it settles on the wooden board. Repeated reflection draws are silent.
          const lap=Math.floor(cycle/PI);
          if(lastServe===lap-1&&(action==null||lap===2)&&lift<.06&&!porcelain.pending){
            porcelain.pending=true;
            porcelain.at.copy(pin);
          }
          lastServe=lap;
        }
      }else offset(end,holding?.196:swing+.072,holding?.23:-.081+Math.abs(swing)*.23,sign*(holding?.147:.207));
      b.chain(long?'quilt':'sleeve',cold?'mitten':long?'gauntlet':'wrist',hip,joint,end,tall,colour,yaw);
      if(holding)b.put('parasol',end.x,end.y,end.z,yaw,.116+.053*sin(t*.83),1,caps[(j*2+1)%4]);
    }
  }
  return (t,c,air,r,vessel,wish,dt)=>{
    b.reset();
    const a=berth-1.7/23.3,X=-24.37*sin(a),Z=-24.37*cos(a);
    b.put('post',X,0,Z);
    if(r?.tied&&vessel.visible){
      line.set(1.793,.483,-.48).applyQuaternion(vessel.quaternion).add(vessel.position);
      pin.set(X,.35,Z);b.link('line',line,pin);
    }
    // The shopkeeper remains under the awning, never on the bridge.
    if(shadows)for(const v of shadows)v.w=0;
    const nature=air.ecology;
    const trip=nature?.walk;
    // An isolated rig study supplies no world clock. Live worlds always
    // have a scheduler, including during their first reflection update.
    const count=nature?+!!trip:air.poseStudy&&c.time!=='late'&&c.weather!=='storm'?(c.night||c.eco?1:2):0;
    const serve=nature?nature.tea||nature.closing:count>0;
    if(state.walkers!==count||dt>.21||dt<0){contacts.fill(null);state.steps=0}
    state.walkers=count;
    if(!serve||dt>.21||dt<0){lastServe=undefined;porcelain.pending=false}
    state.tea.open=!!serve;
    if(serve||count){
      const key=c.season+c.weather+(air.temp<9?'c':air.temp>19?'s':'m')+air.plan.route;
      if(key!==previous){
        for(let j=0;j<3;j++)costumes[j]=attire(c,air,j);
        previous=key;
      }
      if(serve){
        const o=walk[2];
        o.x=quayPlan.x-1.172;o.y=quayPlan.height+.001;o.z=quayPlan.z-.226;
        o.yaw=-PI*.5;
        for(let side=-1;side<=1;side+=2){
          const shoe=side===-1?o.left:o.right;
          shoe.x=o.x-side*.124;shoe.y=o.y;shoe.z=o.z+.043*side;shoe.yaw=o.yaw;shoe.pitch=0;
        }
        costumes[2].action=nature?nature.time-serve.sortAt:null;
        human(2,o,costumes[2],t);
      }
      if(trip){
        if(!trip.outfit){
          trip.outfit=attire(trip.climate,{temp:trip.temp,plan:air.plan},trip.id%2);
          trip.outfit.colour=coats[trip.id%5];
          trip.outfit.hatColour=caps[(trip.id>>1)%4];
        }
        passagePose(walk[0],trip);
        if(trip.cover)trip.outfit.umbrella=true;
        human(0,walk[0],trip.outfit,t);
      }else for(let i=0;i<count;i++){
        crossingPose(walk[i],i,air.walkTime??t,air.plan.route);
        human(i,walk[i],costumes[i],t);
      }
    }
    if(c.event==='qixi'&&(!nature||nature.festivalTime<29||wish>=0)&&c.season!=='winter'&&!['rain','storm','snow'].includes(c.weather)){
      // A transient bridge. The flock crosses the scene, converges briefly
      // and clears the lettering as the first strokes of a wish arrive.
      for(let j=0;j<15;j++){
        const p=((wish>=0?wish:nature?.festivalTime??t)+.19*j)%54;
        const flight=p<11?p-11:p>16?p-16:0;
        if(flight>12)continue;
        const x=(j-7)*.72+flight*(2.17+.22*cos(j))+(wish>0?Math.min(15,wish)*2.61:0);
        const h=6.38-.057*(j-7)**2+.31*sin(.88*t+j)+.12*flight*flight;
        const d=25+1.03*sin(.52*t+j)+.25*Math.abs(flight);
        const X=.601*x-.799*d,Z=-.799*x-.601*d;
        const yaw=.926+.12*sin(j+.74*t);
        b.put('magpie',X,h,Z,yaw);
        for(const s of [-1,1]){
          const flap=.256+.765*sin(13.24*t+1.54*j)*(.68+.32*cos(2.65*t+j));
          b.put('primary',X,h,Z,yaw,0,1,null,s===1?-flap:PI+flap);
        }
      }
    }
    b.commit();
  };
}

// The service hatch is normally shuttered. A weighted bamboo blind rolls
// up for a single transaction and closes before the keeper is released.
function teaBlind(wild,u,dispose){
  const geo=new T.PlaneGeometry(3.555,1.13,12,8);
  const drop={value:1};
  const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...u,drop},
    vertexShader:`varying vec3 Q;varying vec2 fabric;
      uniform float drop,uTime;
      uniform vec4 flow;
      void main(){
        vec3 p=position;
        fabric=vec2(.5+position.x/3.555,1.-uv.y);
        float h=fabric.y*(.07+.93*drop);
        p.y=2.369-1.13*h;
        p.x-=1.35;
        p.z=.812+.022*sin(3.14*h)+.039*flow.z*h*sin(1.41*uTime+p.x);
        Q=(modelMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(Q,1.);
      }`,
    fragmentShader:`varying vec3 Q;varying vec2 fabric;
      uniform float uNight,wet;
      uniform vec3 sunDir;
      ${airShader}
      void main(){
        vec2 uv=fabric;
        float slat=sin(158.*Q.y)*(1.-smoothstep(.011,.049,fwidth(Q.y)));
        float cord=1.-smoothstep(.009,.035,abs(fract(uv.x*5.+.5)-.5));
        float hem=smoothstep(.933,.95,uv.y);
        float wear=.77+.13*sin(Q.x*2.)+.06*cos(Q.y*23.+Q.z);
        vec3 willow=mix(vec3(.31,.163,.065),vec3(.06,.025,.014),.74*cord+.72*hem);
        vec3 c=willow*(wear+.094*slat)*(skyFill*.53+vec3(.84,.41,.15)*uNight*.64);
        gl_FragColor=vec4(airPath(c*(1.-wet*.22),Q,0.),1.);
      }`});
  const shutter=setQuayTransform(new T.Mesh(geo,mat),true);
  shutter.name='Tea counter / reed screen';
  shutter.frustumCulled=false;wild.add(shutter);dispose.push(mat,geo);
  return e=>{drop.value=e.blind??1};
}

export function river(vessel,wild,u,dispose){
  const blinds=u.airState.value?.ecology?teaBlind(wild,u,dispose):null;
  const bank=new T.Group();bank.name='Waterfront residents';wild.add(bank);
  let ready=false,retired=false,crew,residents,lastBeat,lastKind,lastTime=-Infinity;
  const state={trip:null,contact:0,pulses:0,kind:'',ready:false,steps:0,walkers:0};
  const events=u.paddleHits.value;
  const pass=new T.Vector3(),direction=new T.Vector3();
  const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,vertexShader,fragmentShader});
  mat.defaultAttributeValues.hinge=[0,0,0,0];
  dispose.push(mat,{dispose(){retired=true}});
  let pending;
  const prepare=()=>{
    if(!pending){
      archive??=rawSurvey('garden/river-135.dat').then(buffer=>unpack(buffer,4096)).catch(err=>{archive=null;throw err});
      pending=archive.then(dict=>{
        if(retired)return;
        const limbs=['leg','shoe',...armParts];
        crew=rig(parts(vessel,dict,mat,dispose,['regatta','sampan','racer','pilot','oilskin','blade','scull','stick','spray',
          'crest','crewCut','braid','fisher',...limbs]));
        residents=waterfrontPeople(parts(bank,dict,mat,dispose,['walker','vendor','jacket','winter','mantle','oilskin','tea',
          'trouser','boot','elder','hairpin','straw','hood','wool','parasol','magpie','primary','line','post',
          'leg','shoe','sleeve','wrist','quilt','gauntlet','mitten']),u,state);
        ready=state.ready=true;
      }).catch(err=>{console.warn('River assets unavailable',err);pending=null});
    }
    return pending;
  };
  vessel.visible=false;
  function place(c,t,camera){
    const air=u.airState.value;
    blinds?.(air.ecology);
    const dragon=c.event==='boat',wish=u.wishTime.value;
    const visible=ready&&(air.ecology?.sail??!!air.poseStudy)&&u.banks.value.x<.92&&c.season!=='winter'&&!['storm','snow'].includes(c.weather);
    vessel.visible=visible;
    const kind=visible?(dragon?'regatta':'sampan'):'';
    const dt=t-lastTime;
    const continuous=kind===lastKind&&dt>=0&&dt<.25;
    if(!continuous){
      lastBeat=null;state.contact=0;
      for(const hit of events)hit.set(0,0,-100,0);
    }
    lastKind=state.kind=kind;lastTime=t;
    if(!ready)return;
    const trip=state.trip=visible?voyage(air.boatTime,air.boatRate,air.plan.boatPhase,dragon):null;
    if(trip){
      const {x,z,yaw,beat,speed}=trip;
      const a=.38*x+.74*z+1.25*t,b=-.81*x+.34*z-1.8*t;
      const swell=(.019*sin(a)+.011*sin(b)+.0068*sin(.91*x-1.42*z+2.28*t))*(.79+.91*air.wind+.29*air.rain);
      vessel.position.set(x,GROUND+swell-(dragon?.014:0),z);
      vessel.rotation.set((dragon?.008:.021)*cos(a),yaw,.008*cos(b)+.003*sin(beat*TAU),'YXZ');
      // Pose the whole group when its silhouette can enter the lens.
      camera.getWorldDirection(direction);
      const gaze=pass.subVectors(vessel.position,camera.position).normalize().dot(direction);
      const detail=gaze>.36;
      // Frustum gate surrounds the complete hull in all three outdoor lenses.
      if(detail)crew(trip,c,air,vessel,events,t,!continuous||!state.inFrame);
      else for(const mesh of vessel.children)mesh.visible=false;
      state.inFrame=detail;vessel.userData.kind=kind;
      u.course.value.set(cos(yaw),-sin(yaw));
      u.boatForm.value.set(dragon?4.215:2.62,dragon?.817:.71,trip.curvature,dragon?1:0);
      u.skiff.value.set(x,z,Math.min(1.27,speed/(dragon?1.88:1.12)));
      const flags=trip.tied?0:crossings(lastBeat,beat);
      if(flags&1){
        state.pulses++;
        if(!dragon){
          pass.set(-3.762,0,.873).applyQuaternion(vessel.quaternion).add(vessel.position);
          events[0].set(pass.x,pass.z,t,trip.power*.56);
        }
      }
      if(dt>0)state.contact=flags&(dragon?3:1);
      lastBeat=beat;
    }
    residents(t,c,air,trip,vessel,wish,dt);
  }
  return {state,place,prepare};
}

