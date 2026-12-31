import * as THREE from 'three';
import {seasonalBeds} from './season-beds.js';
import {waterside} from './waterside.js';
import {habitat} from './habitat.js';
import {GROUND} from './site.js';

// Geometry uses the same metre scale and right-handed Y-up basis as the car.
// Each loaded library belongs to one world; its meshes share a material.
const names=['silk','stone','fir','parcel','pumpkin','flowers','lotus','paper','finial'];
export function decodeFestival(raw){
  const data=new DataView(raw);
  if(data.getUint32(0)!==0x59463031)throw Error('Festival mesh version');
  let i=4;
  const out={};
  for(const name of names){
    const n=data.getUint32(i,true);i+=4;
    if(!n||n%3||i+n*10>data.byteLength)throw Error('Festival mesh length');
    const pos=new Float32Array(n*3),ink=new Uint8Array(n*4);
    for(let j=0;j<n;j++){
      for(let l=0;l<3;l++,i+=2)pos[3*j+l]=data.getInt16(i,true)/5000;
      for(let l=0;l<4;l++)ink[j*4+l]=data.getUint8(i++);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));
    g.setAttribute('pigment',new THREE.BufferAttribute(ink,4,true));
    g.computeBoundingSphere();out[name]=g;
  }
  if(i!==data.byteLength)throw Error('Festival mesh trailing data');
  return out;
}
const {sin,cos,PI}=Math;
const turn=PI*2;
function finishMaterial(u){
  return new THREE.ShaderMaterial({uniforms:u,side:THREE.DoubleSide,
    vertexShader:`
      attribute vec4 pigment;
      varying vec3 world,local,tone;
      varying float part;
      uniform float uTime;
      void main(){
        part=floor(pigment.w*255.+.5);
        local=position;
        tone=pow(max(vec3(.001),pigment.rgb),vec3(2.2));
        vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
        if(part==5.)p.x+=.023*local.y*sin(2.1*p.z+uTime*1.1+p.y);
        world=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 world,local,tone;
      varying float part;
      uniform float wishTime;
      uniform vec3 skyFill,landFill,sunDir,beam,burstColor,lanternHue;
      uniform vec4 lanternLight[4];
      uniform float uNight,snow,wet,haze,uTime,flash,uCity,cloud,deep,festivePink;uniform vec4 snowBed;
      uniform sampler2D grain;
      void main(){
        vec3 V=normalize(cameraPosition-world);
        float distance=length(world-cameraPosition);
        vec3 N=normalize(cross(dFdx(world),dFdy(world)));
        float pores=texture2D(grain,world.xz*.28+world.y*.226).g;
        float fleck=texture2D(grain,world.xy*.058+world.z*.071).r;
        vec3 base=tone;
        float glow=0.,metal=.0,trans=.0;
        if(part==1.){
          vec3 radial=normalize(vec3(local.x,local.y*1.26,local.z));
          float theta=atan(local.z,local.x);
          float pleat=pow(.5+.5*cos(theta*24.),3.);
          N=normalize(mix(N,radial,.73));
          base=mix(vec3(.84,.021,.006),vec3(.92,.032,.26),festivePink);
          float brocade=.5+.5*cos(8.*theta+2.6*sin(53.*local.y+2.1*cos(8.*theta)));
          float border=smoothstep(.89,.98,brocade)*(1.-smoothstep(.086,.123,abs(local.y)));
          base=mix(base,vec3(.98,.42,.037),.61*border);
          base*=(.72+.25*pores+.15*pleat)*(.75+.25*fleck);
          glow=1.46+1.76*exp(-37.*local.y*local.y);
          glow*=.51+.49*max(dot(V,N),0.);
        }
        if(part==2.)metal=.88;
        if(part==3.){
          base*=.38+.74*fleck+.32*pores;
          float moss=smoothstep(.21,.72,.44*N.y+.38*pores+.28*fleck-.14);
          base=mix(base,vec3(.039,.064,.012)*(.54+pores),moss*(1.-snow));
        }
        if(part==4.)glow=2.92;
        if(part==5.)trans=.51;
        if(part==6.)base=mix(base,vec3(.881,.886,.817),1.-festivePink);
        if(part==7.)glow=.71;
        if(part==8.)glow=.86+3.35*pow(clamp(.43-local.y*1.5,.0,1.),3.);
        if(part==9.)glow=4.7;
        if(part==2.&&length(world.xz)>41.){
          base+=vec3(.12,.146,.19)*(.31+smoothstep(-.38,.98,N.y));
          glow=.137;
        }
        if(part==10.){glow=3.8;base=lanternHue;}
        if(part==11.)trans=.26;
        if(part==14.){
          float distanceAlong=abs(atan(-world.x,-world.z)-1.53);
          float phase=distanceAlong*2.6+uTime*.77;
          float travel=pow(.5+.5*cos(phase),7.);
          float response=exp(-1.95*pow(abs(wishTime-16.7-distanceAlong*.75),2.));
          base=mix(lanternHue,vec3(1.,.73,.46),.26*travel);
          glow=.71+travel*2.1+response*3.2;
          metal=.27;
        }
        if(part==12.||part==13.){
          float across=dot(world.xz,vec2(.601,-.799));
          float cue=wishTime-abs(across)*.054;
          float wave=exp(-1.8*(cue-2.57)*(cue-2.57))+exp(-2.1*(cue-16.67)*(cue-16.67));
          if(part==12.){
            base=mix(vec3(1.,.48,.09),lanternHue,.47);
            glow=4.8+wave*5.5;
          }else{
            float rib=.5+.5*cos(atan(local.x,local.z)*18.);
            float trim=smoothstep(.59,.68,abs(local.y));
            base=mix(vec3(.79,.008,.001),lanternHue,.075);
            base=mix(base,vec3(1.,.57,.12),.6*trim);
            float belly=exp(-4.9*local.y*local.y);
            base+=vec3(.16,.047,.003)*belly;
            glow=(1.09+.63*rib+belly*.36+wave*2.4)*(1.-.67*trim);
          }
        }
        float ice=smoothstep(.06,.66,snowBed.w+.36*(fleck-.5))*smoothstep(.19,.71,N.y+.21*(pores-.5))*(1.-smoothstep(.03,.4,glow));
        base=mix(base,vec3(.81,.91,.99),ice);
        float front=max(.0,dot(N,sunDir));
        vec3 env=mix(landFill,skyFill,.52+.42*N.y);
        vec3 light=.83*env+beam*(front+trans*.41*(1.-front))*(1.-.52*cloud);
        light+=.43*burstColor*flash;
        for(int i=0;i<4;i++){
          vec3 L=lanternLight[i].xyz-world;
          float weight=lanternLight[i].w/(.48+dot(L,L));
          light+=lanternHue*weight*(.45+.76*max(dot(N,normalize(L)),0.));
        }
        float occlusion=mix(.39,1.,smoothstep(.015,.18,world.y));
        float spec=pow(max(0.,dot(normalize(V+sunDir),N)),mix(29.,86.,metal));
        vec3 c=base*light*occlusion+mix(vec3(1.),base,metal)*spec*(.04+.47*metal+.12*wet)*beam;
        c+=base*glow*(.10+.9*uNight)*(.96+.04*sin(3.1*uTime+world.x*2.))*(1.-.19*deep);
        c+=base*trans*pow(max(.0,dot(V,-sunDir)),4.)*beam*.55;
        float air=exp(-distance*(.0013+.008*haze));
        c=mix(skyFill*.55,c,air);
        gl_FragColor=vec4(c,1.);
      }`});
}
function colorMesh(g,tint,part=0){
  const n=g.attributes.position.count, ink=new Uint8Array(4*n);
  for(let i=0;i<n;i++)ink.set([tint>>16,(tint>>8)&255,tint&255,part],4*i);
  g.setAttribute('pigment',new THREE.BufferAttribute(ink,4,true));
  return g;
}
function shuttle(){
  // Six unequal elliptical sections form the nose, canopy and rear diffuser.
  const geometry=new THREE.BufferGeometry(),v=[],indices=[];
  for(const [x,y,w,h] of [[-.5,-.09,.13,.18],[-.43,-.06,.46,.35],[-.18,.01,.5,.46],[.09,.02,.48,.48],[.34,-.07,.44,.31],[.5,-.122,.28,.19]]){
    for(let i=0;i<10;i++){
      const k=v.length/3,n=i===9?k-9:k+1,a=turn*i/10;
      v.push(x,y+cos(a)*h,sin(a)*w);
      if(k>=10)indices.push(k-10,k,n,n,n-10,k-10);
    }
  }
  for(let i=1;i<9;i++)indices.push(0,i,i+1,50,51+i,50+i);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(v,3));geometry.setIndex(indices);
  return geometry;
}
function blade(){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-.5,-.17,.026,-.12,0,.079,-.1,.2,-.014,-.09,-.124,.008,.17,0,.059,.19,.124,-.03,.19,0,.12,.5],3));
  g.setIndex([0,1,2,0,2,3,1,4,2,2,4,5,2,5,3,3,5,6,4,7,5,5,7,6]);
  return g;
}
export function waterfrontLife(root,u,city,dispose,wild){
  const stage=new THREE.Group(),near=new THREE.Group();
  stage.name='Seasonal world';near.name='Foreground ornaments';
  root.add(stage);stage.add(near);
  root.userData.localSet=near;
  const beds=seasonalBeds(near,u,city,dispose);
  u.lanternLight={value:Array.from({length:4},()=>new THREE.Vector4(0,0,0,0))};
  u.lanternHue={value:new THREE.Color()};
  u.festivePink={value:0};
  u.propVersion={value:0};
  const material=finishMaterial(u),entries=new Map();
  dispose.push(material);
  const ecology=habitat(near,wild,city,u,dispose);
  const detail=waterside(root,near,wild,city,u,dispose);
  let cfg,retired=false,ready=false;
  dispose.push({dispose:()=>retired=true});
  const moving=new Set(['flight','port','running','floating','amber','jade','droplet','paper','lotus']);
  const lanes=new Int8Array(49).fill(-1);
  const make=(id,geo,n,local=true)=>{
    const m=new THREE.InstancedMesh(geo,material,n);
    m.count=0;m.name=id;m.frustumCulled=false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    entries.set(id,m);(local?near:wild&&moving.has(id)?wild:stage).add(m);dispose.push(m,geo);
  };
  make('inlay',colorMesh(new THREE.CylinderGeometry(1,1,1,8),0xffffff,14),152);
  make('wood',colorMesh(new THREE.CylinderGeometry(.88,1,1,12),city?0x435876:0x623527),112);
  make('collar',colorMesh(new THREE.CylinderGeometry(1,1,1,16),city?0x8fbdd1:0xce8635,2),96);
  make('line',colorMesh(new THREE.CylinderGeometry(1,1,1,7),0x742827),72);
  make('bulb',colorMesh(new THREE.IcosahedronGeometry(1,1),0xffffdf,10),128);
  make('jade',colorMesh(new THREE.IcosahedronGeometry(1,1),0x7fd2b9,10),88,false);
  make('fallen',colorMesh(blade(),0xbb5a17,11),360);
  make('ochre',colorMesh(blade(),0xf2b03c,11),360);
  make('slate',colorMesh(new THREE.DodecahedronGeometry(1,1),0x767268,3),150);
  make('floating',colorMesh(new THREE.IcosahedronGeometry(1,0),0xfbe983,9),184,false);
  make('flight',colorMesh(shuttle(),0x526176,2),120,false);
  make('port',colorMesh(new THREE.SphereGeometry(1,8,5),0xff4023,9),64,false);
  make('running',colorMesh(new THREE.SphereGeometry(1,8,5),0xbcecff,9),72,false);
  make('amber',colorMesh(new THREE.SphereGeometry(1,9,6),0xffad54,12),110,false);
  make('silken',colorMesh(new THREE.SphereGeometry(1,20,13),0xb03115,13),48,false);
  make('brass',colorMesh(new THREE.CylinderGeometry(1,1,1,12),0xdb9134,2),220,false);
  make('droplet',colorMesh(new THREE.SphereGeometry(1,7,5),0xb3d9f6,2),18,false);
  make('plume',colorMesh(blade(),0xffe0a4,9),40,false);
  // The river and magpies share the moving reflection pass.
  const contact=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-PI/2),
    new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:u,
    vertexShader:`varying vec2 q;void main(){q=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 q;void main(){float r=dot(q,q);gl_FragColor=vec4(.009,.007,.005,.67*(1.-smoothstep(0.,.25,r)));}`}),184);
  contact.name='Ground contact';contact.count=0;contact.frustumCulled=false;contact.renderOrder=1;
  near.add(contact);dispose.push(contact,contact.geometry,contact.material);entries.set('contact',contact);
  const limits=[18,9,5,5,12,16,32,36,12];
  async function prepare(){
    try{
      const res=await fetch('./assets/festival-v1.dat');
      if(!res.ok)throw Error('Festival objects '+res.status);
      const bytes=await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      if(u.snapshot)await u.snapshot;
      if(retired)return;
      const library=decodeFestival(bytes);
      names.forEach((id,i)=>make(id,library[id],limits[i],i!==6&&i!==7));
      ready=true;u.propVersion.value++;
    }catch(error){console.warn('Seasonal details unavailable',error)}
  }
  const scratch=new THREE.Object3D(),a=new THREE.Vector3(),b=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  function put(id,x,y,z,s=1,H=s,D=s,yaw=0,roll=0,pitch=0){
    const mesh=entries.get(id);if(!mesh||mesh.count>=mesh.instanceMatrix.count)return;
    scratch.position.set(x,y,z);scratch.scale.set(s,H,D);
    scratch.rotation.set(pitch,yaw,roll,'YXZ');scratch.updateMatrix();
    mesh.setMatrixAt(mesh.count++,scratch.matrix);
  }
  function rod(id,x,y,z,X,Y,Z,w){
    const mesh=entries.get(id);
    a.set(x,y,z);b.set(X,Y,Z).sub(a);
    scratch.scale.set(w,b.length(),w);
    scratch.position.copy(a).addScaledVector(b,.5);
    scratch.quaternion.setFromUnitVectors(up,b.normalize());scratch.updateMatrix();
    mesh.setMatrixAt(mesh.count++,scratch.matrix);
  }
  function shadow(x,z,w,h=w){put('contact',x,GROUND+.004,z,w,1,h);}
  function configure(config){
    if(!cfg)prepare();
    cfg=config;u.propVersion.value++;
    ecology.configure(config);detail.configure(config);
    // Invalidate the old instance counts before either the mirror or
    // the six-sided paint probe can see a different season.
    for(const m of entries.values()){m.visible=false;m.count=0}
    for(const light of u.lanternLight.value)light.set(0,0,0,0);
    const pink=['love','qixi'].includes(cfg.event);
    u.festivePink.value=pink?1:city?.36:0;
    const colors={national:0xff5032,newyear:0xffc16a,lunar:0xff642a,lantern:0xff992a,love:0xff6e91,qixi:0xd37de7,
      moon:0xffda98,boat:0x8ee3aa,hill:0xffb944,pumpkin:0xff7226,xmas:0xffd291,qing:0xadc9c8};
    u.lanternHue.value.setHex(colors[cfg.decor||cfg.event]??(city?0xff6977:0xff8e35));
  }
  // Hang each ornament from its own hook. Its local rotation, tether and
  // light move together about that hook and never use a camera transform.
  function update(t,night,effects){
    if(!cfg)return;
    const air=u.airState.value,plan=air.plan;
    beds(plan,cfg.season);
    let seed=plan.seed^143;
    const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
    for(const mesh of entries.values())mesh.count=0;
    ecology.update(t,air,shadow);detail.update(t,air,shadow,ecology.layout);
    const event=cfg.decor||cfg.event,winter=cfg.season==='winter'||cfg.weather==='snow';
    const party=!city&&['newyear','lunar','lantern','qixi','love','moon','national'].includes(event);
    const show=u.wishTime?.value>=0;
    const festival=event!=='none'&&event!=='qing';
    const lit=u.lanternLight.value;
    const wind=.48+air.wind*2.34;
    const active=cfg.event!=='none',gain=cfg.festivalGain??1;
    for(const foot of near.userData.feet||[])shadow(...foot);
    for(const p of plan.plots)shadow(p.x,p.z,p.scale*(city?1.38:1.47));
    const hit=air.splash;
    if(hit.strength&&hit.age<.54){
      for(let i=0;i<16;i++){
        const v=1.28+1.24*plan.draw(748+i);
        const h=hit.age*(v-4.905*hit.age);
        if(h<=0)continue;
        const r=hit.age*(.39+plan.draw(780+i));
        put('droplet',hit.x+r*sin(i*2.4),GROUND+h,hit.z+r*cos(i*2.4),.012,.023,.013,i);
      }
    }
    if(city&&festival){
      // Flush, segmented quay lights follow the real platform edge. Keep
      // the parked car roof and the tower silhouettes clear of lamp posts.
      for(const band of [0,1]){
        const span=.043,r=10.37+.18*band;
        for(let j=0;j<70;j++){
          if(band&&j%3!==0&&!['love','qixi','lantern'].includes(event))continue;
          const a=.066+span*j,b=a+span*(band?.71:.93),h=GROUND+.018;
          rod('inlay',-r*sin(a),h,-r*cos(a),-r*sin(b),h,-r*cos(b),band?.008:.017);
        }
      }
    }
    for(let i=0;i<4;i++){
      const axis=(party?[2.947,.234,3.97,5.31]:festival?[2.91,.225,3.97,5.31]:[1.73,.12,3.97,5.31])[i],R=party?10.96:10.64;
      const x=-R*sin(axis),z=-R*cos(axis);
      const height=party?4.79+.16*cos(i*5):.0;
      if(party){
        const dir=axis+(i%2?1:-1)*1.57,dx=-sin(dir),dz=-cos(dir);
        for(const h of [.04,.18,height-.34,height+.012])rod('collar',x,h,z,x,h+.081,z,h<.3?.136:.10);
        rod('wood',x,0,z,x,height+.26,z,.079);
        rod('wood',x-dx*.26,height,z-dz*.26,x+dx*2.14,height,z+dz*2.14,.061);
        rod('wood',x,height-.61,z,x+dx*.59,height,z+dz*.59,.038);
        put('finial',x,height+.19,z,.25,.25,.25,axis);
        for(const side of [-1,1]){
          const bx=side*dz*.059,bz=-side*dx*.059;
          for(let k=0;k<5;k++){
            const pos=t=>[x+bx+dx*.81*t,height-.72*(1.-t)**2,z+bz+dz*.81*t];
            rod('collar',...pos(k*.2),...pos(k*.2+.2),.017);
          }
        }
        for(const t of [-.235,.89,1.89,2.082]){
          rod('collar',x+dx*t,height,z+dz*t,x+dx*(t+.046),height,z+dz*(t+.046),.074);
        }
        for(const k of [0,.1,.2])rod('collar',x,k,z,x,k+.093,z,.181-.24*k);
        shadow(x,z,1.33);
        const lamps=!active?1:event==='lantern'?3:['newyear','moon'].includes(event)?1:2;
        for(let j=0;j<lamps;j++){
          const side=lamps===1?1.52:.84+j*(lamps===3?.594:.978);
          const s=(lamps===3?.84:1.235-.19*j)*(.927+.09*sin(axis));
          const px=x+side*dx,pz=z+side*dz,h=height-.58-j*.49;
          const yaw=.061*wind*sin(t*1.64+i*2+j*.84);
          const X=px+yaw*(height-h),Z=pz+.032*cos(t*1.82+j*.7+i);
          rod('line',px,height,pz,X,h,Z,.009);
          put('silk',X,h,Z,s,s*(event==='moon'?.79:1),s,axis+.113*sin(t+j)+(event==='lantern'?.48*t:0),yaw);
          if(event==='lunar')for(const dir of [-1,1]){
            const offset=dir*.077*s;
            rod('line',X+offset,h-.32*s,Z,X+offset+.048*wind*sin(t*2.1+i),h-.69*s,Z+.035*cos(t+j),.012);
          }
          put('bulb',X,h-.29*s,Z,.035);
          if(!j)lit[i].set(X,h,Z,night*1.37*(.45+.55*gain));
        }
      }else{
        const decoration=event!=='none'&&i<2;
        if(!city)put('stone',x,GROUND,z,.96,.96,.96,axis);
        else{
          // Recess a cylindrical diffuser under a dark metal cap. The
          // housing and guard rods occlude the lamp at grazing angles.
          rod('wood',x,GROUND,z,x,.986,z,.049);
          rod('collar',x,GROUND,z,x,.076,z,.083);
          rod('wood',x,.921,z,x,.992,z,.073);
          rod('collar',x,.98,z,x,.999,z,.082);
          put('bulb',x,1.052,z,.062,.083,.062);
          for(let k=0;k<3;k++){
            const angle=axis+.72+k*turn/3;
            const px=x+.064*sin(angle),pz=z+.064*cos(angle);
            rod('wood',px,.991,pz,px,1.106,pz,.009);
          }
          rod('collar',x,1.09,z,x,1.109,z,.085);
          rod('wood',x,1.108,z,x,1.15,z,.093);
        }
        shadow(x,z,.91);
        lit[i].set(x,city?1.07:.56,z,(city?.37:.56)*night);
        if(decoration&&event==='xmas'){
          put('fir',x-.48,GROUND,z+.73,.91,.91,.91,axis);
          put('parcel',x-.48,GROUND,z+.73,.985);
          shadow(x-.48,z+.73,2.94);
        }
      }
    }
    // Low displays fit below the roof line from adjacent shots. Planted in
    // the plaza (not parented to the lens), they leave the water stage clear.
    if(!show&&event!=='none'){
      for(const [i,base] of [.889,1.555,2.205].entries()){
        const axis=base+(plan.draw(i+912)-.5)*.215;
        if(i!==plan.variant%3&&plan.draw(i+902)<.43)continue;
        if(!active&&i!==plan.variant%3)continue;
        const R=9.21+.34*plan.draw(i+327),x=-R*sin(axis),z=-R*cos(axis);
        if(event==='xmas'){
          const size=.392+.022*sin(i);
          put('fir',x,GROUND,z,size,size,size,axis);
          put('parcel',x,GROUND,z,.61,.56,.61,axis+.6);
          shadow(x,z,1.51);
          for(let k=0;k<24;k++){
            const a=k*1.32+axis,v=k/24;
            const r=.344*(1-v)+.036;
            put('bulb',x+cos(a)*r,.281+v*1.09,z+sin(a)*r,.018);
          }
        }
        if(!city&&party&&event!=='moon'){
          for(const j of [-1,1]){
            const X=x+j*.294*cos(axis),Z=z-j*.294*sin(axis);
            const H=j<0?1.36:1.11;
            const Y=H-.294,dx=.025*wind*sin(1.43*t+axis+2*j);
            rod('wood',X,GROUND,Z,X,H,Z,.026);
            rod('wood',X,H,Z,X+.31*sin(axis),H,Z+.31*cos(axis),.023);
            const A=X+.26*sin(axis),B=Z+.26*cos(axis);
            rod('line',A,H,B,A+dx,Y,B,.007);
            put('silk',A+dx,Y,B,.68,.68,.68,axis+.19*sin(t+i+j),dx*2.);
            shadow(X,Z,.73);
          }
        }
        if(event==='pumpkin')for(let j=-1;j<=1;j++){
          const S=.75+.46*random(),X=x+j*.53*cos(axis),Z=z-j*.53*sin(axis);
          put('pumpkin',X,GROUND,Z,S,S,S,axis);shadow(X,Z,.57);
        }
        if(['hill','qing'].includes(event))for(let j=0;j<5;j++){
          const X=x+(j-2)*.41*cos(axis),Z=z-(j-2)*.41*sin(axis)+.11*sin(j*2);
          put('flowers',X,GROUND,Z,.692+.16*sin(j));shadow(X,Z,.64);
        }
      }
    }
    seed=plan.seed^4391;
    for(let j=0;j<4;j++)if(!city){
      const angle=[1.37,.36,3.78,5.53][j];
      for(let i=0;i<20;i++){
        const r=9.55+1.49*random(),q=angle+(random()-.5)*.216;
        const x=-r*sin(q),z=-r*cos(q);
        const h=.062+random()**2*.24;
        if(plan.plots.some(p=>(p.x-x)**2+(p.z-z)**2<.57))continue;
        put('slate',x,.018,z,h*1.21,h*.59,h*.953,q,.23*sin(i),.46);
        shadow(x,z,h*3.6);
      }
    }
    if(cfg.season==='autumn'&&!winter)for(let i=0;i<plan.litter;i++){
      const r=2.62+8.77*random()**.68,q=random()*turn;
      const x=-r*sin(q),z=-r*cos(q),size=.062+.103*random();
      put(i%2?'ochre':'fallen',x,GROUND+.009,z,size,size*.49,size,q*24);
    }
    // Silk shades, caps, tassels and bulbs share the same breeze. Keep the
    // raised lanterns over the outer banks, leaving the writing area clear.
    if(!city&&['lunar','lantern','newyear'].includes(event)){
      const n=!active?4:event==='lunar'?8+plan.variant%4:event==='lantern'?13:5;
      for(const sign of [-1,1])for(let j=0;j<n;j++){
        const along=j/(n-1),span=1.89+sign*(5.88+10.6*along);
        const range=30.6+2.9*along+.39*sin(j*1.48);
        const x=.601*span-.799*range,z=-.799*span-.601*range;
        const top=3.95+1.69*along;
        const radius=event==='lantern'?.164:j%3?.191:.232;
        const height=radius*(event==='lantern'?1.39:.93);
        const y=top-.36-.46*sin(PI*along)-.054*cos(2.32*j);
        const dx=.034*sin(t*1.52+j*.66)*wind;
        if(!j||j===n-1){
          put('brass',x,top*.5,z,.039,top,.039);
          put('amber',x,top+.034,z,.064);
        }
        if(j){
          const prev=(j-1)/(n-1),A=1.89+sign*(5.88+10.6*prev),R=30.6+2.9*prev+.39*sin((j-1)*1.48);
          rod('brass',x,top-.46*sin(PI*along),z,.601*A-.799*R,3.95+1.69*prev-.46*sin(PI*prev),-.799*A-.601*R,.012);
        }
        rod('brass',x,top-.46*sin(PI*along),z,x+dx,y-height-.18,z,.008);
        put('silken',x+dx,y,z,radius,height,radius,t*.16+j,dx*1.7);
        for(const d of [-1,1])put('brass',x+dx,y+d*height*.93,z,radius*.47,.045,radius*.47);
        put('amber',x+dx,y-height,z,.034,.053,.034);
        for(const thread of [-1,1])rod('brass',x+dx,y-height-.08,z,
          x+dx+.048*thread+.056*sin(t*1.86+j),y-height-.27,z+.018*thread,.011);
      }
    }
    if(!city&&night>.04&&!winter&&air.wind<.62&&air.rain<.04&&event!=='qing'&&(active||show)){
      for(let i=0;i<14+plan.variant%12;i++){
        const tick=(i*.61803+plan.route+t*.015)%1,angle=.44+(i*.317%1)*1.26+.035*sin(t*.39+i);
        const r=32+i*13%27,H=1.45+17*tick;
        if(show&&i%3)continue;
        const s=.53*Math.min(1,tick*7,(1-tick)*8);
        put('paper',-r*sin(angle),H,-r*cos(angle),s,s,s,i+t*.23,.093*sin(t+i));
      }
    }
    if(!city&&night>.04&&cfg.weather!=='storm'&&event!=='qing'&&(active||show||plan.variant%4===0)&&
       (!winter||event==='lantern'||event==='lunar'||show)){
      const count=event==='lantern'?30:event==='moon'?5:event==='love'?14:17;
      for(let i=0;i<count;i++){
        const ang=event==='lantern'?.46+.93*(i%15)/14+.012*sin(i+t*.32):.153+1.54*((i*.61803+t*.005)%1);
        const R=event==='lantern'?16.4+Math.floor(i/15)*1.2+.24*sin(i+t*.42):14.9+9*(i*.419%1),x=-R*sin(ang),z=-R*cos(ang);
        const y=GROUND+.025+.019*sin(.38*x+.74*z+1.25*t)+.011*sin(-.81*x+.34*z-1.8*t);
        put('lotus',x,y,z,1.04,1.04,1.04,ang+.123*t,.061*cos(i+t),.072*sin(t*1.5+i));
      }
    }
    if(!city&&cfg.season==='summer'&&cfg.night&&['clear','cloud'].includes(cfg.weather))for(let i=0;i<31+plan.variant;i++){
      const r=8+.69*sin(i*32+t*.46),q=i*2.4+.09*sin(i+t*.23);
      put('floating',-r*sin(q),.41+.264*sin(i+t*1.09),-r*cos(q),.004+.016*Math.pow(.5+.5*sin(t*2.22+i*2.31),3));
    }
    if(active&&!city&&event==='qixi'&&cfg.weather==='clear'&&cfg.night&&!winter){
      for(let i=0;i<58;i++){
        const a=i*2.39996,sign=i%2?1:-1;
        const progress=show?Math.min(1,Math.max(0,(u.wishTime.value-2.4)/5)):0;
        const x=sign*(.6+(6.7+2.86*sin(a*.27+t*.42))*(1.-.82*progress))+.32*cos(a+t);
        const z=18+3*sin(a+.47*t),y=.57+.33*sin(a*2+.93*t)+.67*progress;
        const size=.005+.021*(.5+.5*sin(a+.96*t))**4;
        put('amber',.601*x-.799*z,y,-.799*x-.601*z,size);
      }
    }
    if(city){
      air.audibleLane=null;
      for(let j=0;j<(cfg.weather==='storm'||air.wind>.53||show?0:cfg.time==='late'?0:1+plan.variant%2);j++){
        const q=(t*(.024+j*.0031)+j*1.26+plan.route*turn)*(j%2?1:-1);
        const x=-48*sin(q),z=-48*cos(q),h=8.54+1.49*j+.36*sin(j+t*.29);
        const yaw=q+(j%2?PI:0);
        put('flight',x,h,z,1.73,.391,.61,yaw,.058*cos(t*.21));
        put('running',x+.1*cos(yaw),h-.018,z-.1*sin(yaw),.492,.023,.312,yaw);
        put('port',x-.737*cos(yaw),h-.046,z+.737*sin(yaw),.128,.048,.177,yaw);
        for(const side of [-1,1]){
          const dx=-.137*cos(yaw)+side*.442*sin(yaw),dz=.137*sin(yaw)+side*.442*cos(yaw);
          put('flight',x+dx,h-.033,z+dz,.83,.137,.67,yaw-side*.48);
          put('running',x+dx-.3*cos(yaw),h-.083,z+dz+.3*sin(yaw),.124,.039,.125,yaw);
          put('flight',x+dx-.21*cos(yaw),h+.098,z+dz+.21*sin(yaw),.354,.27,.051,yaw,.59);
        }
      }
      for(let i=0;i<49;i++){
        const q=i*2.4+plan.lightAngle+t*(i%2?-.081:.105),yaw=q+(i%2?0:PI);
        // Admit traffic behind the viewing terrace, outside all three gates.
        if(lanes[i]<0||sin(q)<-.74)lanes[i]=+(plan.draw(601+i)<air.traffic);
        if(!lanes[i])continue;
        const r=i%2?52.55:53.45,x=-r*sin(q),z=-r*cos(q),h=1.157;
        // One representative vehicle crossing the front of the wet causeway.
        if(!air.audibleLane&&air.wet>.14&&x<-51.8&&Math.abs(z)<2.5)
          air.audibleLane={i,x,z,h,sign:i%2?-1:1};
        put('flight',x,h,z,1.37,.36,.54,yaw);
        put('running',x+.649*cos(yaw),h-.03,z-.649*sin(yaw),.042,.031,.208,yaw);
        put('port',x-.628*cos(yaw),h-.024,z+.628*sin(yaw),.046,.033,.241,yaw);
      }
      // Night flight owns the airspace. Keep the quay and traffic lit
      // during rests and wishes without a second, competing symbol.
    }
    for(const m of entries.values()){m.visible=!!m.count;m.instanceMatrix.needsUpdate=true}
  }
  return {update,configure,stage,near,ecology,detail,newVisit:ecology.newVisit,get ready(){return ready},get event(){return cfg?.event}};
}
