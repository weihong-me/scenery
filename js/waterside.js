import {leafSurface} from './leaf-surface.js';
import * as T from 'three';
import {rawSurvey} from './valley.js';
import {unpack} from './habitat.js';
import {airShader} from './daylight.js';
import {hash} from './almanac.js';
import {GROUND} from './site.js';

// A common opaque program for the sculpted, metre-scale shore library.
// Red is a motion group, green a phase, blue a per-plant colour coordinate.
const vertexShader=`
attribute vec4 pigment;
attribute vec2 bladeUV;
varying vec2 bladeCoord;
uniform float uTime;
uniform vec4 flow,snowBed;
varying vec3 P,N,base,attr;
varying vec2 lamp;
void main(){
  float role=instanceColor.r,phase=instanceColor.g;
  vec3 p=position,n=normal;
  float t=uTime+phase;
  float signal=sin(1.91*t-dot(instanceMatrix[3].xz,flow.xy)*.91);
  if(role<1.5){
    float reach=role<.5?max(.0,p.y):length(p)*.79;
    float lean=flow.z*(.106+.094*signal+.032*sin(t*4.29+p.x*3.));
    vec2 breeze=(flow.xy*mat2(instanceMatrix[0].xz,instanceMatrix[2].xz))/length(instanceMatrix[0].xz);
      p.xz+=breeze*reach*reach*lean;
    p.y-=reach*reach*(.028*flow.w+.053*snowBed.y);
    n.y-=dot(n.xz,breeze)*2.*lean*reach*(role<.5?1.:-.79);
  }else if(role>6.5&&role<7.5&&abs(p.z)>.146){
    float arm=abs(p.z)-.146;
    float beat=.25+.75*smoothstep(-.26,.87,sin(t*.92));
    float a=.13+.58*beat*sin(t*11.7-arm*1.18);
    mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
    float s=sign(p.z);
    vec2 q=rot*vec2(arm,p.y-.034);
    p.zy=vec2(s*(.146+q.x),.034+q.y);
    n.zy=rot*vec2(s*n.z,n.y)*vec2(s,1.);
  }else if(role>7.5&&role<8.5){
    p.z+=sin(9.3*t+13.*p.x)*.107*smoothstep(.0,.32,-p.x);
  }else if(role>8.5){
    float doze=smoothstep(.34,.86,sin(t*.193));
    float head=smoothstep(.033,.092,p.x)*smoothstep(.151,.264,p.y);
    p.y-=head*(.053*doze+.017*sin(1.29*t));
    p.z+=head*(.022*sin(.871*t))+.029*sin(2.21*t-4.*p.x)*smoothstep(.118,.16,p.z);
    p.y+=.003*sin(3.91*t)*smoothstep(.05,.25,p.y);
  }else if(role>4.5&&role<5.5){
    p.z+=.094*signal*p.y*flow.z;
  }
  mat3 basis=mat3(instanceMatrix);
  vec3 inv=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
  N=mat3(modelMatrix)*basis*(n/inv);
  P=(modelMatrix*instanceMatrix*vec4(p,1.)).xyz;
  base=pow(pigment.xyz,vec3(2.2))*mix(vec3(.81,.95,1.08),vec3(1.15,1.01,.79),instanceColor.b);
  lamp=1.-step(vec2(.002),vec2(distance(pigment.xyz,vec3(255.,189.,88.)/255.),distance(pigment.xyz,vec3(103.,239.,254.)/255.)));
  attr=vec3(pigment.w,role,phase);
  bladeCoord=bladeUV;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
const fragmentShader=`
varying vec3 P,N,base,attr;
varying vec2 lamp;
uniform float daylightGain,wet,flash,uTime,uNight,uCity;
uniform sampler2D bankStone,bankVeins,grain;
uniform vec3 sunDir,burstColor,holidayLight;
${airShader}
${leafSurface}
void main(){
  vec3 v=normalize(cameraPosition-P);
  vec3 n=normalize(N+vec3(.00001));if(dot(n,v)<0.)n=-n;
  float leaf=1.-step(1.5,attr.y);
  float stone=1.-step(.4,abs(attr.y-3.));
  float load=attr.y>6.5?0.:snowCatch(P,n.y,snowBed.y,attr.x);
  vec3 pigment=tissue(base,v,n,dot(n,sunDir),wet);
  if(stone>.5){
    vec2 plane=vec2(P.x*.79+P.z*.63,P.y+.086*P.z);
    float farSide=step(26.,length(P.xz));
    vec2 uv=plane*mix(.85,.139,farSide)+P.xz*.067;
    vec2 seam=texture2D(bankVeins,uv).rg-.5;
    vec3 karst=texture2D(bankStone,uv+.039*seam).rgb;
    vec2 drift=texture2D(grain,.24*uv).rg;
    n=normalize(n+vec3(seam.x,-seam.y,.73*seam.x)*.78);
    float moss=smoothstep(.47,.84,.41*n.y+.77*drift.x+.36*seam.x);
    float evergreen=smoothstep(.005,.035,base.g-base.r);
    vec3 stoneHue=mix(base*.36+.46*karst*karst,vec3(.047,.083,.042),moss*.79);
    pigment=mix(stoneHue,base*.71,evergreen)*(.46+.79*drift.y);
  }
  float direct=daylightGain*cloudGap(P)*mountainSun(P,n);
  vec3 albedo=mix(pigment*(1.-wet*.22),vec3(.73,.82,.98),load);
  float lobe=dot(n,sunDir);
  vec3 irradiance=diffuseSky(n)*attr.x+beam*direct*(max(lobe,0.)+(.08+.48*leaf)*max(-lobe,0.));
  irradiance+=uNight*(vec3(.115,.118,.148)+.28*holidayLight)+burstColor*.81*flash;
  float grazing=pow(1.-clamp(dot(n,v),0.,1.),4.);
  float spec=pow(max(.0,dot(n,normalize(sunDir+v))),26.+45.*wet);
  vec3 color=irradiance*albedo+beam*spec*direct*(.013+.095*wet)*(1.-.65*leaf);
  color+=skyFill*(.014+.044*wet)*grazing*(.61+stone*.39);
  float pulse=.86+.14*sin(2.*uTime+attr.z-P.y*2.);
  color+=(.11+uNight*mix(1.53,.71,uCity))*pulse*(lamp.x*mix(vec3(1.5,.55,.14),vec3(1.,.37,.22),uCity)+lamp.y*vec3(.21,.78,1.44))*(1.-load);
  gl_FragColor=vec4(airPath(color,P,0.),1.);
}`;

const {sin,cos,PI}=Math;
const blooms={spring:'camellia',summer:'lotusbed',autumn:'sedges',winter:'plum'};
const fixed=new Set(['concourse','belvedere','spur']);
let library;
export function waterside(root,near,wild,city,u,dispose){
  const mat=new T.ShaderMaterial({uniforms:{...u},side:T.DoubleSide,vertexShader,fragmentShader});
  const obj=new T.Object3D(),ink=new T.Color(),meshes={},actors=[],props=[],permanent=[],feet=[];
  mat.defaultAttributeValues.bladeUV=[0,0];
  let alive=true,ready=false,loading=false,cfg,rev='',seed=0,lastTips,chosen='';
  dispose.push(mat,{dispose(){alive=false}});
  function install(dict){
    if(!alive)return;
    for(const [id,{pos,norm,pigment,index,joint,veins}] of Object.entries(dict)){
      if(id==='heron'||id==='tabby')continue;
      if(city?['spur','belvedere','basalt','willow','koi','heron'].includes(id):id==='concourse')continue;
      const g=new T.BufferGeometry();
      if(veins)g.setAttribute('bladeUV',new T.BufferAttribute(veins,2,true));
      for(const [name,arr,width] of [['position',pos,3],['normal',norm,3],['pigment',pigment,4]])
        g.setAttribute(name,new T.BufferAttribute(arr,width,arr!==pos));
      g.setIndex(new T.BufferAttribute(index,1));g.computeBoundingSphere();
      g.boundingSphere.radius+=.29;
      const far=fixed.has(id),m=meshes[id]=new T.InstancedMesh(g,mat,id.startsWith('fest_')?5:joint?8:16);
      m.name='Waterside / '+id;m.count=0;m.visible=false;m.setColorAt(0,ink);
      if(joint){m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false}
      if(far)m.userData.bankShell=!city;
      (joint?wild:far?root:near).add(m);
      (joint?actors:far?permanent:props).push(m);
      dispose.push(m,g);
    }
    // Foundations pierce the water plane. Fixed geography never changes on a new visit.
    if(!city){
      for(const [a,r,s,h] of [[26,98,4.1,2.2],[42,89,3.56,1.64],[73,102,5.17,1.47],[94,99,3.7,1.68],[114,88,3,1.72],[139,109,5,2.23]])
        radial('spur',a,r,-1,s,3,a*1.62,h);
      for(const [a,r,s] of [[56,53,1.05],[84,62,.79],[119,54,1.17]])radial('belvedere',a,r,-.08,s,2,.21);
    }else{
      for(const [a,r,s] of [[39,46,1.11],[102,47,.97],[143,51,1.24]])radial('concourse',a,r,-.08,s,2,-.15);
    }
    publish(permanent);u.propVersion.value++;ready=true;
  }
  function configure(c){
    cfg=c;rev='';chosen='';
    for(const m of [...props,...actors]){m.visible=false;m.count=0}
    if(ready||loading)return;
    loading=true;
    library??=rawSurvey('garden/waterside-137.dat').then(r=>unpack(r,4096)).catch(e=>{library=null;throw e});
    library.then(install).catch(e=>{loading=false;console.warn('Shore detail unavailable',e)});
  }
  function put(id,x,y,z,size,yaw,role,phase=0,tint=.5,h=size,bank=0){
    const m=meshes[id];if(!m||m.count>=m.instanceMatrix.count)return;
    obj.scale.set(size,h,size);obj.position.set(x,y,z);
    obj.rotation.set(bank,yaw,0,'YXZ');obj.updateMatrix();m.setMatrixAt(m.count,obj.matrix);
    ink.setRGB(role,phase,tint);m.setColorAt(m.count++,ink);
  }
  function radial(id,degrees,r,y,s,role,yaw=0,h=s,ground=false){
    const a=degrees*PI/180,x=-r*sin(a),z=-r*cos(a);
    put(id,x,y,z,s,a+yaw,role,a*7,.5+.33*sin(a*7),h);
    if(ground)feet.push([x,z,1.99*s,1.16*s]);
  }
  function publish(list){
    for(const m of list){
      m.visible=!!m.count;
      if(!m.visible)continue;
      m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
      if(m.frustumCulled)m.computeBoundingSphere();
    }
  }
  function garden(plan,tips){
    const event=cfg.decor||cfg.event;
    const frost=cfg.weather==='snow'||cfg.season==='winter';
    const flower=blooms[frost?'winter':cfg.season];
    const rand=i=>hash(seed+4099*i);
    feet.length=0;
    for(const m of props)m.count=0;
    for(const [j,p] of plan.plots.entries()){
      // No raised blooms in the low camera lanes on the viewer side.
      if((cfg.eco&&j%2)||p.x>3.35)continue;
      const y=city?(.34+.11*p.scale)*.893:.038;
      const yaw=rand(j)*6.28;
      put(flower,p.x+.16*sin(yaw),GROUND+y,p.z+.16*cos(yaw),p.scale*(.62+.29*rand(j+19)),yaw,0,yaw,rand(j+27));
    }
    if(!city){
      for(const [i,a] of [27,62,74,107,139,149].entries()){
        const r=11.24+.16*cos(a);
        radial('basalt',a,r,-.023,.96+.26*sin(a),3,a,1.42,true);
        if(!cfg.eco)radial(flower,a+1.66,r-.56,GROUND,.86+.24*rand(i+41),0,a,.89,true);
      }
    }
    // Actual branch junctions supplied by grove.js, including the city scale.
    if(!frost)for(const [side,ends] of tips.entries()){
      if(!ends||side===1&&cfg.season!=='autumn'||city&&cfg.season!=='autumn')continue;
      for(let j=side;j<ends.length;j+=cfg.eco?6:4){
        const p=ends[j],id=cfg.season==='autumn'?'maple':'willow';
        put(id,p.x,p.y,p.z,.61+.14*sin(j*8),j*2.19,1,j+side,.58+.21*cos(j));
      }
    }
    chosen=meshes['fest_'+event]?event:'';
    if(chosen){
      const lakesideWreath=chosen==='xmas'&&!city;
      // A drum belongs with the crew. The festival's city version uses
      // illuminated paving and a light formation instead of a replica boat.
      const positions=chosen==='boat'?(city?[]:[23]):lakesideWreath?[32,59,122,146]:
        chosen==='moon'?[29,133]:chosen==='qing'?[58,146]:[28,64,111,144];
      for(const [i,a] of positions.entries()){
        const size=chosen==='boat'?.52:lakesideWreath?.54+.058*sin(i*11):.79+.13*sin(i*11);
        radial('fest_'+chosen,a,8.16+.33*sin(i),GROUND,size,chosen==='qing'?5:4,.17*sin(a),lakesideWreath?size*1.08:.89,true);
      }
    }
    publish(props);u.propVersion.value++;
  }
  function update(t,air,shadow,layout){
    if(!ready||!cfg)return;
    const tips=u.twigTips.value;
    const key=[layout?.seed||air.plan.seed,cfg.season,cfg.weather,cfg.eco,cfg.decor,cfg.event,tips.length].join('/');
    if(key!==rev||lastTips!==tips[0]){
      rev=key;seed=layout?.seed||air.plan.seed;lastTips=tips[0];
      garden(air.plan,tips);
    }
    for(const f of feet)shadow(...f);
    for(const m of actors)m.count=0;
    for(const fish of u.shoal.value)fish.w=0;
    if(u.wishTime.value<0){
      const dry=air.rain<.18,phase=hash(seed)*6.28;
      if(dry&&!city&&cfg.weather!=='storm'&&!cfg.night&&cfg.season!=='winter'&&cfg.weather!=='snow'){
        for(let i=0;i<4;i++){
          const a=.047*t+phase+i*.107+.033*sin(.28*t+2.26*i)+.091*sin(.084*t+i*.38);
          const r=13.03+.42*cos(3*a)+.19*cos(i+1.2*t);
          const proximity=air.splash?Math.hypot(-r*sin(a)-air.splash.x,-r*cos(a)-air.splash.z):Infinity;
          const disturbed=Math.max(air.ecology?.alarm||0,(air.splash?.strength||0)*Math.max(0,1-proximity/5));
          const surfaced=(.5+.5*sin(13*a+1.74*i))*(1-.71*disturbed);
          u.shoal.value[i].set(-r*sin(a),-r*cos(a),a,.16+.84*surfaced);
          put('koi',-r*sin(a),GROUND-.115+.067*surfaced-.14*disturbed,-r*cos(a),.83,a+PI,8,i,.5);
        }
      }
    }
    publish(actors);
  }
  return {configure,update,get ready(){return ready},get event(){return chosen},get items(){return meshes}};
}
