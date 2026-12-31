import {nightFlight} from './night-flight.js';
import * as THREE from 'three';
import {motifs,seedValue,arrange,dedication,dice,shuffle,splitAt,bouquet,scoreTheme,pigments,G,H,W} from './firework-score.js';

const tau=Math.PI*2;
const sat=v=>Math.max(0,Math.min(1,v));
const smooth=(a,b,x)=>{const u=sat((x-a)/(b-a));return u*u*(3-2*u)};
const transparent={depthTest:true,depthWrite:false,transparent:true,blending:THREE.AdditiveBlending};
const dynamic=(n,k)=>new THREE.BufferAttribute(new Float32Array(n*k),k).setUsage(THREE.DynamicDrawUsage);
function updateBuffer(attribute,n){
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0,n*attribute.itemSize);
  attribute.needsUpdate=true;
}

// Hot incandescent cores and the wider halo scattered in the moist night air.
function grains(scale){
  const geometry=new THREE.BufferGeometry(),limit=49152;
  const pos=dynamic(limit,3),tone=dynamic(limit,4),size=dynamic(limit,1);
  geometry.setAttribute('position',pos);
  geometry.setAttribute('spark',tone);geometry.setAttribute('diameter',size);
  const material=new THREE.ShaderMaterial({...transparent,uniforms:{scale},
    vertexShader:`
      attribute float diameter;
      attribute vec4 spark;
      uniform float scale;
      varying vec4 light;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(diameter*scale*projectionMatrix[1][1]/max(.1,-view.z),1.2,620.);
        light=spark;
      }`,
    fragmentShader:`
      varying vec4 light;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=dot(p,p);
        if(r>1.)discard;
        float a=(3.16*exp(-21.*r)+.19*exp(-4.3*r))*(1.-smoothstep(.6,1.,r));
        gl_FragColor=vec4(light.rgb*a,1.);
      }`});
  const mesh=new THREE.Points(geometry,material);
  mesh.frustumCulled=false;mesh.renderOrder=-2;mesh.name='Fireworks';
  let n=0;
  return {mesh,reset(){n=0},
    add(x,y,z,width,c,v){
      if(n===limit||v<.0004||y<.3)return;
      pos.setXYZ(n,x,y,z);size.setX(n,width);
      tone.setXYZW(n++,v*c[0],v*c[1],v*c[2],1);
    },
    commit(){
      geometry.setDrawRange(0,n);
      if(n){updateBuffer(pos,n);updateBuffer(size,n);updateBuffer(tone,n)}
      return n
    }};
}

// A single instanced ribbon batch. Endpoints stay in metres, with the
// cross section computed again for each mirror and cube face.
function streamers(scale){
  const limit=57344;
  const geometry=new THREE.InstancedBufferGeometry();
  const corners=[0,-1,0,0,1,0,1,-1,0,1,1,0];
  geometry.setIndex([0,2,1,1,2,3]);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(corners,3));
  const instance=name=>{
    const attr=new THREE.InstancedBufferAttribute(new Float32Array(4*limit),4);
    geometry.setAttribute(name,attr.setUsage(THREE.DynamicDrawUsage));return attr
  };
  const start=instance('fromP'),end=instance('toP'),tint=instance('emission');
  const material=new THREE.ShaderMaterial({...transparent,uniforms:{scale},side:THREE.DoubleSide,
    vertexShader:`
      attribute vec4 fromP,toP,emission;
      uniform float scale;
      varying vec3 glow;
      varying float crossSection;
      void main(){
        vec4 a=modelViewMatrix*vec4(fromP.xyz,1.);
        vec4 b=modelViewMatrix*vec4(toP.xyz,1.);
        vec2 along=b.xy/max(.1,-b.z)-a.xy/max(.1,-a.z);
        along/=max(.00001,length(along));
        vec4 v=mix(a,b,position.x);
        float w=emission.w;
        float floorWidth=-v.z/(max(.1,projectionMatrix[1][1])*scale)*3.6;
        float thickness=max(w,floorWidth);
        v.xy+=vec2(-along.y,along.x)*position.y*thickness*.001316
          +along*(position.x-.5)*thickness*.00023;
        gl_Position=projectionMatrix*v;
        vec3 spectral=emission.rgb;
        spectral.gb*=mix(vec2(.77,.54),vec2(1.),smoothstep(0.,2.8,w));
        glow=spectral*mix(fromP.w,toP.w,position.x)*min(1.,w/thickness);
        crossSection=position.y;
      }`,
    fragmentShader:`
      varying vec3 glow;
      varying float crossSection;
      void main(){
        float d=crossSection*crossSection;
        gl_FragColor=vec4(glow*(2.14*exp(-29.*d)+.166*exp(-4.6*d)),1.);
      }`});
  material.forceSinglePass=true;
  const mesh=new THREE.Mesh(geometry,material);
  mesh.frustumCulled=false;mesh.renderOrder=-3;mesh.name='Firework trails';
  let n=0;
  return {mesh,reset(){n=0},
    add(x,y,z,v,px,py,pz,pv,width,color){
      if(n===limit||Math.max(pv,v)<.002||Math.min(y,py)<.35)return;
      start.setXYZW(n,px,py,pz,pv);end.setXYZW(n,x,y,z,v);
      tint.setXYZW(n++,color[0],color[1],color[2],width);
    },
    commit(){
      geometry.instanceCount=n;
      if(n){updateBuffer(start,n);updateBuffer(end,n);updateBuffer(tint,n)}
      return n
    }};
}

// Soft smoke billboards. Their footprint is in world units, even in tiled
// stills and the HDR cube. Premultiplied extinction and forward scattering
// share the same density; wisps pick up light from later, nearby bursts.
function plumes(pools,centers){
  const geometry=new THREE.InstancedBufferGeometry(),capacity=288;
  geometry.setIndex([0,2,1,1,2,3]);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,-1,1,0,1,-1,0,1,1,0],3));
  function attr(name){
    const a=new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4);
    geometry.setAttribute(name,a.setUsage(THREE.DynamicDrawUsage));return a;
  }
  const place=attr('locationSize'),cloud=attr('fogTime'),light=attr('heat');
  const material=new THREE.ShaderMaterial({...transparent,side:THREE.DoubleSide,
    blending:THREE.NormalBlending,premultipliedAlpha:true,
    uniforms:{pools:{value:pools},lightsAt:{value:centers}},
    vertexShader:`
      attribute vec4 locationSize,fogTime,heat;
      uniform vec4 pools[4];
      uniform vec3 lightsAt[4];
      varying vec2 uvFog;
      varying vec4 glowFog;
      varying vec3 drift;
      void main(){
        uvFog=position.xy;
        float c=cos(fogTime.y),s=sin(fogTime.y);
        vec4 eye=modelViewMatrix*vec4(locationSize.xyz,1.);
        eye.xy+=mat2(c,s,-s,c)*position.xy*vec2(1.16,.79)*locationSize.w;
        gl_Position=projectionMatrix*eye;
        vec3 shine=vec3(0.);
        for(int i=0;i<4;i++){
          vec3 d=lightsAt[i]-locationSize.xyz;
          shine+=pools[i].rgb/(1.+.006*dot(d,d));
        }
        glowFog=vec4(vec3(.039,.052,.084)+heat.rgb+.47*shine,fogTime.z);
        drift=vec3(fogTime.x,fogTime.w,heat.w);
      }`,
    fragmentShader:`
      varying vec2 uvFog;
      varying vec4 glowFog;
      varying vec3 drift;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 a=floor(p),b=fract(p);
        b=b*b*(3.-2.*b);
        return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),
          mix(hash(a+vec2(0,1)),hash(a+vec2(1,1)),b.x),b.y);
      }
      void main(){
        float radius=dot(uvFog,uvFog);
        if(radius>=1.)discard;
        vec2 p=uvFog*vec2(2.5,1.84)+drift.y;
        float age=drift.x;
        vec2 f=vec2(noise(p+.132*age),noise(p.yx-1.3-.151*age))-.5;
        p+=f*(.8+.43*age)+vec2(-.097,.16)*age;
        float billow=noise(p)*.52+noise(p*2.41-.098*age)*.285+noise(p*5.67)*.135+noise(p*13.1)*.06;
        float opacity=glowFog.w*smoothstep(.18,.76,billow)*pow(1.-radius,1.68);
        float rim=1.-smoothstep(.015,.21,abs(billow-.54));
        gl_FragColor=vec4(glowFog.rgb*(.64+.57*rim+drift.z*billow)*opacity,opacity);
      }`});
  material.forceSinglePass=true;
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Drifting smoke';mesh.renderOrder=-4;mesh.frustumCulled=false;
  let count=0;
  return {mesh,reset(){count=0},
    add(x,y,z,radius,age,seed,opacity,color,energy){
      if(count>=capacity||opacity<.001||y<0)return;
      place.setXYZW(count,x,y,z,radius);
      cloud.setXYZW(count,age,.47*Math.sin(seed)+.074*age,opacity,seed*3.86);
      light.setXYZW(count++,color[0]*energy,color[1]*energy,color[2]*energy,Math.min(1,energy));
    },
    commit(){
      geometry.instanceCount=count;
      if(count){updateBuffer(place,count);updateBuffer(cloud,count);updateBuffer(light,count)}
      return count;
    }};
}


// Sample radiant power in 125 ms bins, then interpolate per frame. The
// energy and colour drive the same four lights used by glass, stone and lake.
function emission(stars){
  const bins=new Float32Array(40*4);
  let peak=0;
  for(const s of stars){
    for(let i=Math.ceil(s.delay*8);i<40;i++){
      const t=i*.125-s.delay;
      if(t>s.life+.38)break;
      const k=smooth(.64*s.shift,s.shift+.34,t/s.life);
      const flux=s.width*s.heat*(1-smooth(.56*s.life,s.life+.38,t))*smooth(-.092,.162,t);
      const off=i*4;
      for(let j=0;j<3;j++)bins[off+j]+=flux*(s.color[j]+k*(s.tip[j]-s.color[j]));
      bins[off+3]+=flux;
      peak=Math.max(peak,bins[off+3]);
    }
  }
  for(let i=0;i<160;i+=4){
    const sample=i===0?8:i;
    const norm=1/Math.max(.001,bins[sample],bins[sample+1],bins[sample+2]);
    for(let j=0;j<3;j++)bins[i+j]=bins[sample+j]*norm;
    bins[i+3]=Math.sqrt(bins[sample+3]/Math.max(.001,peak));
  }
  return bins;
}
const falling=new Set(['willow','blizzard','rainSilk','horsetail','silk','brocade','redFalls','blueFalls','cascade','phoenix','goldRain','silverRain','stardust']);
const offsets={comet:.84,rainbow:.76,tree:.82,blossom:.82,palm:.48,spiral:1.09,helix:.96,peacock:.61,phoenix:.22,cascade:-.4};
const recentKey='yu7:gala:openings';
let previous=[];
try{
  const saved=JSON.parse(globalThis.localStorage?.getItem(recentKey)||'[]');
  if(Array.isArray(saved))previous=saved.filter(k=>motifs.includes(k)).slice(-3);
}catch{}
function remember(name){
  previous=[...previous.slice(-2),name];
  try{globalThis.localStorage?.setItem(recentKey,JSON.stringify(previous))}catch{}
}

export function makeCelebration(group,disposables){
  const scale={value:1},dust=grains(scale),lines=streamers(scale);
  const sky=new THREE.Scene();
  const pools=Array.from({length:4},()=>new THREE.Vector4());
  const centers=pools.map(()=>new THREE.Vector3());
  const smoke=plumes(pools,centers);
  dust.commit();lines.commit();smoke.commit();
  for(const {mesh} of [dust,lines,smoke]){
    mesh.visible=false;
    group.add(mesh);
    const mirror=mesh.clone();mirror.visible=true;sky.add(mirror);
    disposables.push(mesh.material,mesh.geometry);
  }
  const origin3D=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  const bursts=[],owners=Array(4).fill(null);
  let poolIndex=0,night=false,fire='off',allowed=false,metro=false,festival='none',eco=false,greeting=false;
  let clock=0,sequence=0,manual=0,cycle=0,target,lens;
  let seed=seedValue(),random=dice(seed),cues=[],bag=[],lastTap;
  let theme=scoreTheme(),season,seeded=false;
  function nextScore(soft){
    return arrange(seed+cycle*7919,soft,theme,seeded?[]:previous);
  }
  const illumination=new THREE.Color(),direction=new THREE.Vector3();
  function clear(){
    owners.fill(null);
    bursts.length=clock=sequence=cycle=poolIndex=0;
    effects.flash=effects.live=effects.clouds=0;
    for(const p of pools)p.set(0,0,0,0);
    dust.reset();lines.reset();smoke.reset();dust.commit();lines.commit();smoke.commit();
    dust.mesh.visible=lines.mesh.visible=smoke.mesh.visible=false;
  }
  const flight=nightFlight(group,sky,disposables,lines,dust,shell);
  let lastMirror=-1,reflected=false;
  function capture(renderer){
    if(!night||!(effects.live||effects.clouds||flight.visible)){reflected=false;return null}
    const now=performance.now();
    // Full resolution on the main view. Refresh six reflected faces on
    // major attacks and amortise smoke/tail-only frames across the interval.
    const interval=effects.live?eco?98:effects.quality===2?80:effects.flash>.34?28:57:effects.clouds?108:eco?140:72;
    if(target&&reflected&&now>=lastMirror&&now-lastMirror<interval)return target.texture;
    reflected=true;lastMirror=now;
    if(!target){
      target=new THREE.WebGLCubeRenderTarget(eco?192:320,{type:THREE.HalfFloatType,depthBuffer:false,
        generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
      lens=new THREE.CubeCamera(.1,224,target);lens.position.y=.98;
      disposables.push(target);
    }
    const prior=renderer.getRenderTarget(),value=scale.value;
    try{flight.reflect(true);scale.value=.76;lens.update(renderer,sky)}
    finally{flight.reflect(false);renderer.setRenderTarget(prior);scale.value=value}
    return target.texture;
  }

  function shell(x,y,power,type,delay=0,view=null,index=0,cue=null){
    const heading=greeting?.926:effects.pad;
    const radius=cue?.depth??(132+17*(1-power)+random()*8-4);
    const center=new THREE.Vector3();
    let span=85;
    if(view){
      const pick=new THREE.Vector3(x*2-1,y*2-1,.5).unproject(view).sub(view.position).normalize();
      const d=view.position.dot(pick);
      const length=Math.sqrt(Math.max(1,d*d+radius*radius-view.position.lengthSq()))-d;
      center.copy(view.position).addScaledVector(pick,length);
      center.y=Math.max(6,center.y);
      span=-2*center.clone().applyMatrix4(view.matrixWorldInverse).z/view.projectionMatrix.elements[5];
    }else{
      const bearing=heading-Math.atan((x-.5)*1.09);
      center.set(-radius*Math.sin(bearing),radius*((y-.5)*.62+(greeting?(metro?.135:.097):metro?.034:.021)),-radius*Math.cos(bearing));
    }
    const north=center.clone().setY(0).normalize();
    const east=north.clone().cross(up);
    const [tone,accent,third]=pigments(type,theme,index);
    // The lighting follows the actual stars, including the delayed cores.
    // Integrate once at launch; never scan the particle buffer for light.
    const local=dice(cue?(flight.program.seed^Math.round(cue.time*1000)^Math.round(64357*x)):random()*4294967296>>>0);
    const layer=cue?.role==='low'||cue?.role==='sweep';
    const sparse=eco?.42:effects.quality===2?.56:effects.quality?.78:1;
    const base=cue?(layer?.59:cue.accent?.96:.81):Math.min(1,.56+.53*power);
    const stars=bouquet(type,local,sparse*base,tone,accent,third);
    const light=emission(stars);
    const color=[light[0],light[1],light[2]];
    const size=span*power*(greeting?.142:cue?(layer?.114:cue.role==='veil'?.144:.154)*Math.min(1,view.aspect/1.46):.161);
    const range=center.length();
    const end=stars.reduce((v,s)=>Math.max(v,s.delay+s.life+.48),eco?3.69:5.45);
    const air=effects.air,wind=(metro?1.37:1)*(.71+random()*.42)*(air?1.23+air.wind*2.16:1.33);
    const b={cueData:cue,layer,type,x,y,end,center,east,north,stars,power,range,color,light,size,span,age:-.84-delay,
      fired:false,launch:false,spin:random()*tau,wind:wind*(air?.dx??1),crosswind:wind*(air?.dz??.18)};
    bursts.push(b);
    return b;
  }
  function launch(x,y,view){
    if(!allowed||!night||greeting||bursts.filter(b=>b.manual&&b.age<2.67).length>=(eco?2:4))return;
    if(!bag.length){
      const lead=theme.specific?theme.lead:[];
      bag=[...shuffle(motifs.filter(n=>!lead.includes(n)),random),...shuffle(lead,random)];
      if(bag.at(-1)===lastTap)bag.unshift(bag.pop());
    }
    const type=lastTap=bag.pop();
    const b=shell(Math.max(.05,Math.min(.95,x)),Math.max(.67,Math.min(.92,y)),.81+.18*random(),type,0,view,manual++);
    b.manual=true;
  }
  function wish(sites,view,key,program){
    if(!allowed||fire==='off')return;
    const timed=greeting&&!!sites;
    sites??=greeting?[[.165,.735,.54],[.84,.73,.54]]:
      [[.47,.79,.93],[.27,.76,.72],[.656,.781,.72],[.37,.86,.48]];
    if(!program){clear();clock=-3.5;random=dice(key??seedValue())}
    for(const [j,[x,y,power]] of sites.entries()){
      const type=program?.name||motifs[Math.floor(random()*motifs.length)];
      const b=shell(x,y,power,type,j*.19,view,program?.tone??(j+(metro?1:0)));
      if(timed)b.cue=program?.at??(17+j*.19);
      if(program?.at<3&&program===saluteStart&&!seeded)remember(type);
    }
  }

  function conduct(dt,view){
    const soft=fire==='soft',period=soft?21.6:33.4;
    clock+=dt;
    if(clock>=period){clock%=period;sequence=0;cycle++;cues=nextScore(soft)}
    while(sequence<cues.length&&clock>=cues[sequence][0]){
      const i=sequence++,[at,type,u,v,p,hue]=cues[i];
      if(clock-at>.46)continue;
      if(i===0&&!seeded)remember(type);
      const rear=effects.pad>1.95,side=!rear&&effects.pad>1.26;
      // Aim only on ignition. The envelope is composed in the open sky
      // above each skyline, never parented to the moving view.
      const center=metro?(rear?.59:side?.49:.572):(rear?.609:side?.329:.573);
      const room=metro?(rear?.57:side?.89:1):(rear?.6:side?.562:.864);
      let x=center+(u-.523)*room*(cycle%2?-1:1);
      const height=metro?(rear?1.01:side?.94:1.04):side?.96:rear?.99:1.105;
      if(!metro&&!side&&!rear&&x>.75)x-=.024;
      const aspect=view?.aspect??1.78;
      const size=p*height*Math.min(1,aspect/(type==='rainbow'?1.32:1.04));
      const tall=type==='comet'||type==='iris'||type==='jelly'||type==='tree'||type==='helix'||type==='peacock'||type==='phoenix'||type==='senrin'||type==='fireflies'||type==='swarm';
      const top=Math.max((tall?.202:.158)*size+.027,v*height+.021-(side&&!metro?.028:0));
      if(view&&effects.moon&&type!=='rainbow'){
        const moon=effects.moon.clone().multiplyScalar(120).add(view.position).project(view);
        const mx=moon.x*.5+.5,my=.5-moon.y*.5;
        const margin=Math.min(.237,.052+.171*size);
        if(moon.z<1&&Math.abs(top-my)<margin&&Math.abs(x-mx)*aspect<margin){
          x=mx+(mx<.49?1:-1)*Math.sqrt(margin*margin-(top-my)**2)/aspect;
        }
      }
      shell(x,1-top,size,type,dt-(clock-at),view,hue);
    }
  }
  function pulse(b,gain){
    const {center,color,x}=b;
    const slot=poolIndex++%4;
    b.slot=slot;owners[slot]=b;
    centers[slot].copy(center);origin3D.copy(center);
    effects.flash=Math.max(effects.flash,gain);
    pools[slot].set(color[0]*gain,color[1]*gain,color[2]*gain,x);
    effects.origin=x;effects.tint=illumination.setRGB(...color).getHex();
  }
  function event(b,phase){
    effects.onBurst?.({phase,cue:b.cueData,type:b.type,concert:!!(flight.visible&&!b.manual),position:b.center.clone(),temp:effects.air?.temp,soft:fire==='soft',power:b.power,x:b.x,range:b.range,manual:b.manual});
  }
  function ascent(b){
    const {center:c,east:e,span,age}=b;
    const a=1+age/.84;
    const yStop=c.y-(offsets[b.type]||0)*b.size;
    const jets=b.type==='rainbow'?7:b.type==='comet'||b.type==='cascade'?5:1;
    for(let k=0;k<jets;k++){
      let px,py,pz,pv;
      for(let i=0;i<25;i++){
        const f=i/24,u=Math.max(0,a-.4*f);
        if(u<=0)break;
        const dx=span*((.5-b.x)*.14*(1-u)+.004*Math.sin(b.spin+u*5)*Math.sin(u*3.14)
            +(k-(jets-1)/2)*.055*(1.-u*u));
        const x=c.x+e.x*dx,y=1.2+(yStop-1.2)*u*(1.67-.67*u),z=c.z+e.z*dx;
        const v=(1-f)**2*(jets===1?1:.56);
        if(i===0){
          dust.add(x,y,z,14*span,H,1.16);
          dust.add(x,y,z,54*span,G,.116);
        }else{
          lines.add(x,y,z,v,px,py,pz,pv,span*5.2,H);
          dust.add(x+.031*Math.cos(i),y,z,span*4.4,G,v*.81);
        }
        px=x;py=y;pz=z;pv=v;
      }
    }
  }

  const rgb=[0,0,0];
  function bloom(b){
    const {age,center:c,east:e,north:n,power:p,color,size:r,span}=b;
    const fade=Math.exp(-age*2.97)*p;
    const wind=b.wind,cross=b.crosswind,drift=age*wind;
    const expansion=1-Math.exp(-age*2.02);
    const haze=smooth(.01,.36,age)*(1-smooth(.95,b.end,age))*p;
    const heat=.44*Math.exp(-age*1.76)+.17*Math.exp(-age*.71)+.12*b.radiance;
    const travel=b.type==='comet'||b.type==='rainbow'||b.type==='tree'||b.type==='blossom';
    const plumeCount=b.layer?2:eco||effects.quality?4:7;
    for(let i=0;i<plumeCount;i++){
      const a=i*2.39996+b.spin,dx=expansion*r*(.27+.43*Math.cos(i*7.3))*Math.cos(a);
      const dy=expansion*r*(.56*Math.sin(a)-.047*age);
      const radius=r*(.17+.23*expansion+.089*age)*(.82+.24*Math.cos(i*9.4));
      smoke.add(c.x+drift*(1.18+.28*Math.sin(a))+e.x*dx,
        c.y+age*1.02+dy-(travel?.23*r:0),c.z+e.z*dx+cross*age*(.97+.22*Math.cos(a)),
        radius,age,a,haze*(eco?.157:.134),color,heat);
    }
    // Thin remnants of the ascending charge. Wind shear increases with height.
    if(!eco&&!b.layer&&p>.75&&b.type!=='fountain')for(let i=1;i<6;i++){
      const h=i/6;
      smoke.add(c.x+drift*(.52+.54*h)+e.x*span*(.5-b.x)*.14*(1-h),c.y*h,
        c.z+e.z*span*(.5-b.x)*.14*(1-h)+cross*age*h,r*(.076+.071*age),age+.42,b.spin+i,
        .057*haze,color,heat*.63);
    }
    if(b.type!=='springJet'&&b.cueData?.role!=='veil'){
    dust.add(c.x,c.y,c.z,span*386,color,fade*(b.layer?.026:.067));
    dust.add(c.x,c.y,c.z,span*83,H,1.96*Math.exp(-age*15)*p);
    dust.add(c.x,c.y,c.z,span*25,W,6*Math.exp(-age*21));
    }
    const silk=b.type==='silk',gold=b.type==='brocade'||b.type==='palm'||silk||b.type==='comet';
    const waterfall=b.type==='blueFalls'||b.type==='redFalls';
    const long=gold||waterfall||falling.has(b.type);
    const strength=(greeting?1.21:1)*(.72+.28*p)*(b.type==='palm'?.67:b.type==='cascade'?.69:b.type==='phoenix'?.71:silk?.72:1);
    if(age>4.12)return;
    for(const star of b.stars){
      const {delay,x,y,z,dx,dy,dz,life,tail,width,drag,g,seed,heat,wave}=star;
      const t=age-delay;
      if(t<0||t>life+.39)continue;
      let bright=strength*heat*(1-smooth(life*.62,life+.39,t));
      if(star.twinkle)bright*=.06+.94*smooth(-.44,.71,Math.sin(seed+star.twinkle*t));
      if(bright<.008)continue;
      const cooling=smooth(star.shift*.64,star.shift+.34,t/life);
      const blend=gold?.66*cooling:cooling;
      const white=(1-smooth(.015,.18,t))*.64;
      for(let k=0;k<3;k++){
        const chroma=star.color[k]+(star.tip[k]-star.color[k])*blend;
        rgb[k]=chroma+(W[k]-chroma)*white;
      }
      const seconds=Math.min(t,tail);
      const steps=Math.max(2,Math.ceil(Math.min(16,1.6+seconds*10.6)*(eco?.48:effects.quality===2?.58:b.layer?.68:effects.quality?.82:1)));
      const scintillation=.79+.15*Math.sin(seed+t*19)+.06*Math.sin(seed*5+t*43);
      const intensity=bright*scintillation*smooth(-.09,.13,t);
      let px,py,pz,pv;
      for(let i=0;i<=steps;i++){
        const u=i/steps,s=t-seconds*u,lag=t-s;
        const f=1-Math.exp(-s*drag);
        // Older sections are shed embers. They cool, sink and drift in the
        // crosswind. The core tapers independently of the broad warm halo.
        const fall=.5*g*s*s+.093*lag*lag;
        const curl=wave*Math.sin(s*5.8+seed)+.004*Math.sin(21*s+seed)+lag*.011*Math.sin(seed+6.2*s);
        const side=(x+dx*f+f*curl)*r;
        const depth=(z+dz*f)*r;
        const wx=c.x+e.x*side+n.x*depth+wind*(s*.36+lag*.91)*f;
        const wy=c.y+r*(y+dy*f-fall+.0024*f*Math.cos(28*s+seed));
        const wz=c.z+e.z*side+n.z*depth+cross*(s*.36+lag*.91)*f;
        const flicker=.77+.23*Math.sin(seed*7.1+s*34+t*2);
        const light=bright*(1-u)*(.6+.4*(1-u))*(silk?.39:long?.48:.31)*flicker*smooth(0,.16,s+.014);
        const w=width*span;
        if(i===0){
          dust.add(wx,wy,wz,5.14*w,rgb,1.08*intensity);
          dust.add(wx,wy,wz,16.87*w,rgb,.039*intensity);
          if(seed>4.62)dust.add(wx,wy,wz,3.77*w,W,intensity*.48);
          if(delay>.47&&t<.21&&seed>4.1)dust.add(wx,wy,wz,26*w,H,intensity*.18*(1-t/.21));
        }else{
          lines.add(wx,wy,wz,light,px,py,pz,pv,w*(4.52-2.72*u),rgb);
        }
        px=wx;py=wy;pz=wz;pv=light;
      }
      // Sample past emissions on a fixed local clock so motes stay behind
      // the head as it curves. Changing frame rate cannot reshuffle the trail.
      const step=(eco||effects.quality===2?.216:long?.101:.154)*(1+.13*Math.sin(seed*7));
      for(let birth=Math.floor((t-seed*.009)/step)*step+seed*.009;birth>Math.max(0,t-tail);birth-=step){
        const dt=t-birth,u=dt/tail,h=seed*63+birth*93;
        const v=bright*(1-u)*(.61+.39*Math.sin(h+dt*18))*smooth(0,.036,dt);
        if(v<.065)continue;
        const f=1-Math.exp(-birth*drag);
        const side=r*(x+dx*f+wave*f*Math.sin(birth*5.8+seed)+(.004+.027*u)*Math.cos(h));
        const depth=(z+dz*f)*r;
        const wx=c.x+e.x*side+n.x*depth+wind*(birth*.36+dt*.92)*f;
        const wy=c.y+r*(y+dy*f-.5*g*birth*birth-.082*dt*dt+.018*u*Math.sin(h));
        const wz=c.z+e.z*side+n.z*depth+cross*(birth*.36+dt*.92)*f;
        dust.add(wx,wy,wz,(3.68-.79*u)*span,long&&Math.cos(h)>.24?H:rgb,v*(long?.87:.59));
        if(!eco&&!effects.quality&&long&&Math.sin(h)>.63)dust.add(wx+.12,wy-.29*dt,wz,2.88*span,G,v*.73);
      }
    }
  }


  function update(t,dt,ratio=window.devicePixelRatio||1,view=effects.view){
    dt=Math.max(0,dt);
    dust.reset();lines.reset();smoke.reset();
    const previousFlash=effects.flash;
    effects.flash*=Math.exp(-dt*2.95);
    const decay=Math.exp(-dt*2.19);
    for(const p of pools){p.x*=decay;p.y*=decay;p.z*=decay}
    scale.value=Math.max(.46,window.innerHeight/760)*Math.min(2,ratio);
    if(!greeting&&fire!=='off'){
      const directed=flight.step(dt,effects,view);
      if(!directed&&!effects.inTransit)conduct(dt,view);
    }
    for(let j=bursts.length-1;j>=0;j--){
      const b=bursts[j];
      const age=b.cue!==undefined?(b.age=effects.showTime-b.cue):(b.age+=dt);
      if(age>b.end){bursts.splice(j,1);continue}
      if(age<-.84)continue;
      if(age<0){
        if(b.type==='fountain'||b.type==='springJet'||b.cueData?.role==='veil')continue;
        if(!b.launch&&age<-.41){b.launch=true;effects.onLift?.({x:b.x,power:b.power,type:b.type,range:view?b.center.distanceTo(view.position):b.range,temp:effects.air?.temp,manual:b.manual})}
        ascent(b);continue;
      }
      const sample=Math.min(38.99,age*8),index=Math.floor(sample)*4,fraction=sample%1;
      for(let k=0;k<4;k++){
        const value=b.light[index+k]*(1-fraction)+b.light[index+k+4]*fraction;
        if(k===3)b.radiance=value;
        else b.color[k]=value;
      }
      if(!b.fired){
        b.fired=true;
        pulse(b,b.cueData?Math.min(.78,b.power*(b.layer?.285:b.cueData.role==='veil'?.46:.72)):b.power*.91);
        if(age<.48)event(b,'burst');
      }
      const echo=splitAt[b.type];
      if(echo&&!b.after&&age>=echo){
        b.after=true;pulse(b,b.power*.45);
        if(age<echo+.28)event(b,'split');
      }
      if(owners[b.slot]===b){
        const light=pools[b.slot];
        const intensity=(falling.has(b.type)?.444:.358)*b.power*smooth(.02,.34,age)*b.radiance;
        // Drift the reflected source along with the plume, leaving the
        // original ignition point intact for propagation of sound.
        // During the initial flash the origin is exactly the picked point.
        const release=age*smooth(.19,.59,age);
        centers[b.slot].set(b.center.x+b.wind*.59*release,
          Math.max(1,b.center.y-b.size*(falling.has(b.type)?.199:.079)*release*release),b.center.z+b.crosswind*.59*release);
        light.x=Math.max(light.x,b.color[0]*intensity);
        light.y=Math.max(light.y,b.color[1]*intensity);
        light.z=Math.max(light.z,b.color[2]*intensity);
      }
      bloom(b);
    }
    direction.set(0,0,0);illumination.setRGB(0,0,0);
    let weight=0;
    for(let i=0;i<4;i++){
      const p=pools[i],a=Math.max(p.x,p.y,p.z);
      if(a<.0001)continue;
      weight+=a;
      illumination.r+=p.x;illumination.g+=p.y;illumination.b+=p.z;
      direction.addScaledVector(centers[i],a);
    }
    if(flight.visible&&flight.gain>0){
      const a=flight.gain*.132*(1-.75*(flight.solo||0));
      direction.addScaledVector(flight.target,a);
      illumination.r+=flight.paint.r*a;illumination.g+=flight.paint.g*a;illumination.b+=flight.paint.b*a;
      weight+=a;
    }
    if(weight>0){
      effects.tint=illumination.multiplyScalar(1/weight).getHex();
      origin3D.copy(direction).multiplyScalar(1/weight);
      effects.flash=Math.max(effects.flash,Math.min(.43,weight*.24));
    }
    // Keep individual sparks crisp. Smooth the large-area illumination
    // separately to avoid a one-frame white jump on snow or wet glass.
    const peak=effects.flash;
    if(peak>previousFlash)effects.flash=previousFlash+(peak-previousFlash)*(1-Math.exp(-dt*36));
    const grains=dust.commit(),streaks=lines.commit();
    effects.clouds=smoke.commit();smoke.mesh.visible=effects.clouds>0;
    dust.mesh.visible=grains>0;lines.mesh.visible=streaks>0;
    effects.live=grains+streaks;
    effects.grains=grains;effects.streaks=streaks;
  }
  let saluteStart;
  const effects={flight,pad:.926,update,wish,launch,capture,pools,centers,origin3D,scale,zoom:0,origin:.5,flash:0,tint:0xffbe82,
    planWish(motif,replay){
      theme=scoreTheme(festival,motif,season,metro);
      const waves=replay||dedication(seeded?seed:seedValue(),motif,fire==='soft',theme,seeded?[]:previous);
      saluteStart=replay?null:waves[0];
      return waves;
    },
    showTime:0,onBurst:null,onLift:null,live:0,view:null,inTransit:false,
    configure(c,city){
      flight.configure(c,city);
      allowed=c.canFire!==false&&c.event!=='qing'&&c.night&&['clear','cloud'].includes(c.weather);
      const mode=allowed?c.fire:'off';
      if(c.fireworkSeed!=null||!allowed||c.greeting||mode!==fire||greeting!==!!c.greeting||festival!==c.event||season!==c.season||metro!==city){
        clear();
        seeded=c.fireworkSeed!=null;
        seed=c.fireworkSeed??seedValue();
        random=dice(seed^0x85ebca6b);
        bag=[];manual=0;season=c.season;
        theme=scoreTheme(c.event,null,season,city);
        cues=mode==='off'||c.greeting?[]:nextScore(mode==='soft');
      }
      greeting=!!c.greeting;metro=city;festival=c.event;
      // Keep airborne shells and the score intact across quality changes.
      if(target&&eco!==!!c.eco){
        const size=c.eco?192:320;
        target.setSize(size,size);reflected=false;
      }
      fire=mode;eco=!!c.eco;night=c.night;
    }};
  return effects;
}

