import {observe} from './ginger-discovery.js';
import {smooth} from './ecology.js';
import {leafSurface,nectarPoint} from './leaf-surface.js';
import * as T from 'three';
import {habitatPlan} from './habitat-plan.js';
import {rawSurvey} from './valley.js';
import {airShader} from './daylight.js';
import {GROUND} from './site.js';

let library;
export function unpack(buffer,scale=18000){
  const data=new DataView(buffer);
  if(data.getUint32(0,true)!==0x48414231)throw Error('Invalid habitat');
  const bytes=data.getUint32(4,true);
  const table=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,bytes)));
  const result={};
  for(const [id,{offset,n,elements,joint,blade,landing}] of Object.entries(table)){
    const pos=new Float32Array(n*3),norm=new Int8Array(n*3),pigment=new Uint8Array(n*4);
    const veins=blade?new Uint8Array(2*n):null;
    let p=8+bytes+offset;
    for(let i=0;i<n;i++,p+=(blade?15:13)){
      if(veins){veins[2*i]=data.getUint8(p+13);veins[2*i+1]=data.getUint8(p+14)}
      for(let k=0;k<3;k++){
        pos[3*i+k]=data.getInt16(p+2*k,true)/scale;
        norm[3*i+k]=data.getInt8(p+6+k);
      }
      for(let k=0;k<4;k++)pigment[4*i+k]=data.getUint8(p+9+k);
    }
    result[id]={pos,norm,pigment,index:new Uint16Array(buffer.slice(p,p+elements*2)),joint,veins,landing};
  }
  return result;
}
const vertexShader=`
  attribute vec4 pigment;
attribute vec2 bladeUV;
varying vec2 bladeCoord;
  uniform vec4 flow,thermals,snowBed;
  uniform float uTime;
  varying vec3 P,N,dye;
  varying vec3 info;
  varying vec2 featherUV;
  mat2 turn(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
  void main(){
    vec3 p=position,n=normal;
    float role=instanceColor.r;
    float phase=instanceColor.g;
    float hue=instanceColor.b;
    if(role<.5){
      float reach=max(0.,p.y);
      vec2 anchor=instanceMatrix[3].xz;
      float lean=flow.z*(.13+.24*thermals.y+.071*sin(2.12*uTime-dot(anchor,flow.xy)+reach+phase));
      vec2 breeze=(flow.xy*mat2(instanceMatrix[0].xz,instanceMatrix[2].xz))/length(instanceMatrix[0].xz);
      p.xz+=breeze*reach*reach*lean;
      n.y-=dot(n.xz,breeze)*lean*reach*2.;
      p.y-=reach*reach*(.08*flow.w+.16*snowBed.y);
    }else if(role>1.5&&role<2.5){
      // The shoulder and wrist flex at different phases of the downstroke.
      float side=sign(p.z),span=max(0.,abs(p.z)-.027);
      float beat=.5+.5*sin(uTime*1.43+phase);
      float a=side*(.165+.91*smoothstep(.26,.93,beat)*sin(33.*uTime+phase-1.9*span));
      p.yz=turn(-a)*(p.yz-vec2(.031,side*.027))+vec2(.031,side*.027);
      n.yz=turn(-a)*n.yz;
    }else if(role>2.5&&role<3.5){
      // Pivot only the head and mandibles. Claws stay attached to the perch.
      float head=smoothstep(.063,.112,p.x);
      float peck=hue*head;
      p.xy=turn(-peck)*(p.xy-vec2(.071,.021))+vec2(.071,.021);
      n.xy=turn(-peck)*n.xy;
      float glance=.36*head*tanh(3.*sin(2.61*uTime+phase*46.)+.84*sin(4.97*uTime))*(1.-peck);
      float tail=smoothstep(.096,.221,-p.x);
      p.y+=tail*(.016*sin(4.7*uTime+phase)+.023*peck);
      p.xz=turn(glance)*(p.xz-vec2(.074,0.))+vec2(.074,0.);
      n.xz=turn(glance)*n.xz;
    }else if(role>3.5&&role<5.5&&abs(p.z)>.011){
      float a=role<4.5?.49+.67*sin(41.*uTime+phase):.09+.18*sin(49.*uTime+phase+12.*p.x);
      a=mix(a,role<4.5?1.21:.034,hue);
      a*=-sign(p.z);
      p.yz=turn(a)*p.yz;n.yz=turn(a)*n.yz;
    }
    P=(modelMatrix*instanceMatrix*vec4(p,1.)).xyz;
    N=mat3(modelMatrix)*mat3(instanceMatrix)*n;
    if(role>2.5)hue=.48+.14*sin(phase*16.);
    dye=pow(pigment.rgb,vec3(2.2))*mix(vec3(.86,.94,1.06),vec3(1.21,1.03,.77),hue);
    if(role<.5){
      // Restrict the variations to blooms. Keep the stem and berry hues.
      float violet=smoothstep(.18,.4,pigment.b-pigment.g);
      float gold=smoothstep(.31,.51,pigment.g)*smoothstep(.18,.42,pigment.r-pigment.b);
      dye=mix(dye,vec3(.56,.41,.71),.47*violet*smoothstep(.27,.83,hue));
      dye=mix(dye,vec3(.81,.14,.055),.31*gold*smoothstep(.35,.97,hue));
    }
    info=vec3(role,pigment.w,phase);
    bladeCoord=bladeUV;
    featherUV=vec2(97.*position.x+73.*abs(position.z),234.*position.y-43.*position.x);
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`;
const fragmentShader=`
  varying vec3 P,N,dye,info;
  varying vec2 featherUV;
  uniform vec3 sunDir,burstColor,holidayLight;
  uniform float daylightGain,wet,flash,uTime,uNight;
  ${airShader}
${leafSurface}
  void main(){
    float role=info.x;
    vec3 normal=normalize(N+vec3(.00001)),V=normalize(cameraPosition-P);
    if(dot(normal,V)<0.)normal=-normal;
    if(role>5.5){
      float pulse=.21+.79*pow(.5+.5*sin(uTime*2.14+info.z),2.);
      gl_FragColor=vec4(vec3(4.4,4.13,1.32)*pulse,1.);return;
    }
    bool leaf=role<.5;
    float load=leaf?snowCatch(P,normal.y+.08,snowBed.y,info.y):0.;
    float nd=dot(normal,sunDir);
    float direct=daylightGain*cloudGap(P)*mountainSun(P,normal);
    vec3 surface=tissue(dye,V,normal,nd,wet);
    vec2 down=featherUV;
    float detail=1.-smoothstep(.24,1.4,length(fwidth(down)));
    if(role>2.5&&role<3.5)surface*=1.+.13*detail*sin(down.y+2.7*sin(down.x));
    vec3 wash=mix(surface*(1.-.21*wet),vec3(.71,.8,.93),load);
    vec3 light=diffuseSky(normal)*info.y+beam*direct*(max(.0,nd)+max(0.,-nd)*(leaf?.6:.17));
    light+=uNight*(vec3(.097,.087,.104)+.24*holidayLight)+.75*burstColor*flash;
    float spec=max(.0,dot(normal,normalize(V+sunDir)));
    vec3 col=wash*light+beam*direct*pow(spec,25.+wet*24.)*(.018+.063*wet);
    gl_FragColor=vec4(airPath(col,P,0.),1.);
  }`;

const {sin,cos,PI}=Math;
const budgets={iris:17,lily:17,reed:17,holly:17,fern:17,swallow:12,primaries:12,sparrow:6,tortoiseshell:16,dragonfly:16,glow:54};
export function habitat(near,animals,city,u,dispose){
  // Static foliage shares the local probe with the car. Wildlife goes in
  // the live reflection pass so its shadow cannot freeze on the water.
  const material=new T.ShaderMaterial({uniforms:{...u},vertexShader,fragmentShader,side:T.DoubleSide});
  const obj=new T.Object3D(),ink=new T.Color(),meshes={};
  let alive=true,loading=false,ready=false,layout=null,epoch=0,revision='',cfg,lastPlan;
  let plants=[],fauna=[],start=0;
  material.defaultAttributeValues.bladeUV=[0,0];
  const stops=[],anchor={};
  const audioPoint={x:0,y:0,z:0,enabled:false};
  u.habitatVoice={value:audioPoint};
  dispose.push(material,{dispose:()=>alive=false});
  function install(dict){
    if(!alive)return;
    for(const [id,{pos,norm,pigment,index,joint,veins,landing}] of Object.entries(dict)){
      const g=new T.BufferGeometry();
      if(veins)g.setAttribute('bladeUV',new T.BufferAttribute(veins,2,true));
      g.setIndex(new T.BufferAttribute(index,1));
      g.setAttribute('position',new T.BufferAttribute(pos,3));
      g.setAttribute('normal',new T.BufferAttribute(norm,3,true));
      g.setAttribute('pigment',new T.BufferAttribute(pigment,4,true));
      const m=new T.InstancedMesh(g,material,budgets[id]);
      m.setColorAt(0,ink);m.count=0;m.visible=false;
      m.frustumCulled=false;m.name='Habitat / '+id;m.userData.joint=joint;m.userData.landing=landing;
      if(joint)m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      (joint?animals:near).add(m);
      (joint?fauna:plants).push(m);
      meshes[id]=m;dispose.push(m,g);
    }
    ready=true;revision='';
  }
  function configure(c){
    cfg=c;
    if(ready||loading)return;
    loading=true;
    library??=rawSurvey('garden/habitat-137.dat').then(unpack).catch(e=>{library=null;throw e});
    library.then(install).catch(e=>{loading=false;console.warn('Habitat unavailable',e)});
  }
  function place(name,x,y,z,size,angle,bank,tilt,phase,hue){
    const m=meshes[name],i=m.count++;
    obj.position.set(x,y,z);obj.scale.setScalar(size);
    obj.rotation.set(bank,angle,tilt,'YXZ');obj.updateMatrix();m.setMatrixAt(i,obj.matrix);
    ink.setRGB(m.userData.joint,phase,hue);m.setColorAt(i,ink);
  }
  function upload(list){
    for(const m of list){
      m.visible=!!m.count;
      if(!m.visible)continue;
      m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;
    }
  }
  function update(t,air,shadow){
    if(!ready||!cfg)return;
    const key=cfg.season+'/'+cfg.weather+'/'+cfg.night+'/'+cfg.eco+'/'+epoch;
    if(lastPlan!==air.plan||revision!==key){
      const was=layout;
      layout=habitatPlan(cfg,air.plan,city,epoch);
      lastPlan=air.plan;revision=key;
      start=was?t:t-1;
      u.propVersion.value++;
      for(const m of plants)m.count=0;
      stops.length=0;
      for(const p of layout.clusters){
        place(p.species,p.x,p.y+GROUND,p.z,p.size,p.angle,0,0,p.angle,p.tint??p.size*.53);
        const sites=meshes[p.species].userData.landing;
        if(sites)for(const tip of sites)stops.push({p,tip,used:false});
      }
      // Assign distinct flowers on a layout change, not on every frame.
      for(const w of layout.wings){
        let best=Infinity;
        for(const s of stops){
          const d=Math.hypot(s.p.x-w.x,s.p.z-w.z)+(s.used?7:0);
          if(d<best){w.site=s;best=d}
        }
        if(w.site)w.site.used=true;
      }
      upload(plants);
      audioPoint.index=layout.seed;
    }
    const {glow}=layout;
    audioPoint.enabled=false;
    animals.visible=u.wishTime.value<0;
    if(!animals.visible)return;
    for(const m of fauna)m.count=0;
    const enter=Math.min(1,Math.max(.02,(t-start)*1.8));
    const e=air.ecology;
    if(!e)return;
    const flock=e.swifts,swift=flock&&(flock.route??=layout.swift);
    if(flock)for(const b of swift){
      const f=flock.phase;
      const a=-1.48+6.28*f+b.phase*.36;
      const r=b.r+1.53*sin(.47*t+b.beat);
      const y=b.lift+.57*sin(2*a+b.beat)+.25*sin(1.78*t+b.phase)+.45*air.gust;
      const x=-r*sin(a),z=-r*cos(a),yaw=PI+a-.07*cos(.47*t+b.beat);
      const bank=-.19+.103*sin(a*2.5)+.053*air.gust;
      const slope=(.36*cos(2*a+b.beat)+.445*cos(1.78*t+b.phase))/(.318*b.r);
      if(b===swift[0])observe(e,'swallow',x,y,z);
      place('swallow',x,y,z,b.scale,yaw,bank,slope,b.beat,.44);
      place('primaries',x,y,z,b.scale,yaw,bank,slope,b.beat,.44);
    }
    const visit=e.perch;
    if(visit){
      const perches=visit.patches??=layout.perches.filter(p=>!e.cat||Math.hypot(p.x-e.cat.x,p.z-e.cat.z)>2.23);
      const count=Math.min(perches.length,cfg.eco?1:1+Math.floor(visit.variant*3));
      // Select a single flock leader on arrival. Some flocks choose a
      // patch in front of the cat. Others remain out of sight. Never move
      // an existing bird to accommodate a new cat, even during a camera cut.
      if(visit.firstPatch==null&&count){
        const idx=e.cat?.mode==='rest'&&visit.hue<.43?
          perches.findIndex(p=>p.apron&&p.z*e.cat.z>0):-1;
        visit.firstPatch=idx>=0?idx:Math.floor(visit.bias*perches.length);
      }
      for(let j=0;j<count;j++){
        const p=perches[(j+visit.firstPatch)%perches.length];
        const phase=p.tempo*(visit.age*.55+1.2*(cos(p.phase)-cos(visit.age*.15+p.phase)))+p.phase;
        const step=Math.floor(phase),beat=phase-step;
        const hop=smooth(beat/(.053+.023*p.phase)),rise=4*hop*(1-hop);
        const path=step+hop-1;
        const dx=.157*cos(2.26*path+p.phase),dz=.105*sin(path*1.76+.6*p.phase);
        const baseX=p.x+dx*cos(p.yaw)+dz*sin(p.yaw),baseZ=p.z-dx*sin(p.yaw)+dz*cos(p.yaw);
        // A bird reacts sooner to a rapidly approaching head than to a sleeping cat.
        const cat=e.cat,nose=cat?.micro?.muzzle||cat;
        const approach=cat?(baseX-nose.x)*cos(cat.yaw)-(baseZ-nose.z)*sin(cat.yaw):0;
        const alert=cat?.act==='nap'?1.31:1.84+Math.min(.87,Math.max(0,approach)*(cat?.speed||0)*.56);
        if(cat&&Math.hypot(nose.x-baseX,nose.z-baseZ)<alert&&visit.left>2.6){
          visit.end=e.time+2.6;visit.left=2.6;
          e.cat.attend=2.3;
        }
        const coming=Math.max(0,1-visit.age/2.6),going=Math.max(0,1-visit.left/2.6);
        const flight=coming+going,edge=Math.sign(baseZ);
        const x=baseX-3.3*flight*flight,z=baseZ+edge*flight*8.6;
        const y=GROUND+.109*p.size+.055*rise+.018*u.snowBed.value.x+flight*(2.27+3.87*flight);
        const peck=Math.pow(Math.max(0,sin(visit.age*4.11+p.phase*12)),5)*smooth(sin(phase*5.1))*1.43*smooth((beat-.093)*13)*smooth((1-beat)*12);
        if(peck>1.21&&!flight&&visit.age>(visit.tapAt??0)){
          visit.tapAt=visit.age+1.89+.65*p.phase;
          e.emit('seed',x,y,z,p.size);
        }
        const face=p.yaw+.73*sin(path*1.83+p.phase)+.037*sin(t*.71+p.phase);
        const f=smooth(flight*12),target=coming?edge*1.14:edge*(-PI+1.14);
        const facing=face+f*Math.atan2(sin(target-face),cos(target-face));
        place('sparrow',x,y,z,p.size,facing,0,(going-coming)*.41-.049*peck,p.phase,peck*(1-f));
        if(flight>.022){
          if(meshes.primaries.count<budgets.primaries)place('primaries',x,y,z,p.size*.71,facing,.08*sin(t*3.),.13,p.phase,.23);
          if(going&&!visit.called){visit.called=true;e.emit('wing',x,y,z);if(e.cat)e.cat.attend=1.8}
        }else shadow(x,z,.37*p.size,.26*p.size);
        if(!j){
          visit.x=x;visit.y=y;visit.z=z;
          Object.assign(audioPoint,{x,y,z,enabled:flight<.02&&layout.callable&&e.alarm<.04,quiet:layout.quiet});
        }
      }
    }
    const flight=e.insects;
    if(flight)for(const w of layout.wings){
      const age=flight.age*w.speed+w.phase*3;
      const edge=Math.max(0,1-Math.min(flight.left,flight.age)/2.4);
      const r=w.dart?.75:.32;
      const still=w.site?smooth((sin(.54*age)-.41)*2.41)*(1-smooth(edge*6)):0;
      const wing=1-still;
      if(w.site)nectarPoint(w.site.p,w.site.tip,t,u.flow.value,u.thermals.value.y,u.snowBed.value.y,anchor);
      else Object.assign(anchor,w);
      const x=anchor.x+(r*sin(age*2.1)+.19*air.dx*air.wind)*wing;
      const z=anchor.z+r*cos(age*1.64)*wing;
      const top=GROUND+anchor.y+.012*w.size;
      const y=top+wing*(Math.max(.29,w.y-top)+.16*sin(age*3.3)+.052*cos(age*5.6)+.056*air.wind)+edge*edge*3.8;
      const heading=Math.atan2(1.64*sin(age*1.64),2.1*cos(age*2.1));
      const yaw=heading+still*Math.atan2(sin(w.phase-heading),cos(w.phase-heading));
      if(edge<.4)observe(e,w.dart?'dragonfly':'butterfly',x,y,z);
      place(w.dart?'dragonfly':'tortoiseshell',x,y,z,w.size*(1-smooth((edge-.42)*1.74)),yaw,.11*cos(age)*wing,.16*sin(age*2.)*wing,w.phase,still);
    }
    if(!e.rain&&!e.wind&&e.alarm<.12)
    for(const g of glow){
      const a=g.phase+t*.61;
      place('glow',g.x+.34*cos(a),g.y+.18*cos(a*1.4),g.z+.5*sin(a*.73),enter,0,0,0,g.phase,.5);
    }
    upload(fauna);
  }
  return {configure,update,newVisit(){epoch++},get layout(){return layout},get ready(){return ready}};
}
