import {airShader} from './daylight.js';
import * as THREE from 'three';
import {MeshoptDecoder} from '../vendor/meshopt/meshopt_decoder.module.js';

// A single application-lifetime cache serves both outdoor worlds. No requests in the showroom.
let pending,backoff=0;
export function shoreSource(){
  return pending??=load().catch(e=>{pending=null;backoff=performance.now()+60000;throw e});
}
function texture(bytes){
  const url=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
  return new THREE.TextureLoader().loadAsync(url).then(t=>{
    t.flipY=false;
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    return t;
  }).finally(()=>URL.revokeObjectURL(url));
}
function geometry([header,verts,faces]){
  const [n,m]=new Uint32Array(header.slice().buffer);
  if(n>4096||m>9000||!n||!m||m%3)throw Error('Invalid shore mesh');
  const raw=new Uint8Array(n*16),index=new Uint16Array(m);
  MeshoptDecoder.decodeVertexBuffer(raw,n,16,verts);
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer),m,2,faces);
  const v=new DataView(raw.buffer),pos=[],normal=[],uv=[];
  for(let i=0;i<raw.length;i+=16){
    for(let k=0;k<3;k++){
      pos.push(v.getInt16(i+2*k,true)/16384);
      normal.push(v.getInt8(i+6+k)/127);
    }
    uv.push(v.getInt16(i+10,true)/16384,v.getInt16(i+12,true)/16384);
  }
  const g=new THREE.BufferGeometry();
  for(const [name,data,k] of [['position',pos,3],['normal',normal,3],['uv',uv,2]])
    g.setAttribute(name,new THREE.Float32BufferAttribute(data,k));
  g.setIndex(new THREE.BufferAttribute(index,1));
  return g;
}
function wood([header,verts,faces],limit=12000){
  if(header.length!==8)throw Error('Invalid mesh header');
  const [n,m]=new Uint32Array(header.slice().buffer);
  if(!n||n>4096||!m||m>limit||m%3)throw Error('Invalid tree mesh');
  const points=new Int16Array(n*4),indices=new Uint16Array(m);
  MeshoptDecoder.decodeVertexBuffer(new Uint8Array(points.buffer),n,8,verts);
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),m,2,faces);
  if(indices.some(i=>i>=n))throw Error('Invalid tree index');
  return {points,indices};
}
// Small same-origin packs. A failed fetch or decode leaves the original
// material in place, and cannot block a scene change or a screenshot.
const extra=new Map();
async function scan(name){
  const cliff=name==='escarpment';
  const res=await fetch('./assets/'+name+(cliff?'-v2.dat':'-v1.dat'),{priority:'low'});
  if(!res.ok)throw Error('Missing surface data');
  const buffer=await res.arrayBuffer(),count=cliff?7:2;
  if(buffer.byteLength>131072)throw Error('Unexpected surface size');
  let start=count*4;
  const slices=Array.from(new Uint32Array(buffer,0,count),size=>{
    const part=new Uint8Array(buffer,start,size);start+=size;return part;
  });
  if(start!==buffer.byteLength||slices.some(p=>!p.length))throw Error('Invalid surface data');
  if(cliff){
    await MeshoptDecoder.ready;
    const rock=[wood(slices.slice(1,4),24000),wood(slices.slice(4),24000)];
    return {rock,cliff:await texture(slices[0])};
  }
  const [bark,wall]=await Promise.all(slices.map(texture));
  return {bark,wall};
}
function layer(name,u,assign){
  let waiting=false,ready=false,since=0;
  return (now,enabled)=>{
    if(!enabled)return 0;
    if(ready)return Math.min(1,(now-since)/550);
    if(waiting||now<since)return 0;
    waiting=true;
    if(!extra.has(name))extra.set(name,scan(name).catch(e=>{extra.delete(name);throw e}));
    extra.get(name).then(async result=>{
      if(u.snapshot)await u.snapshot;
      assign(result);
      ready=true;since=performance.now();
    }).catch(e=>{
      waiting=false;since=performance.now()+60000;
      console.warn('Using base material',name,e);
    });
    return 0;
  };
}
async function load(){
  const res=await fetch('./assets/shore-v2.dat',{priority:'low'});
  if(!res.ok)throw Error('Unavailable shore detail');
  const buf=await res.arrayBuffer();
  let offset=76;
  const parts=Array.from(new Uint32Array(buf,0,19),size=>{
    const part=new Uint8Array(buf,offset,size);offset+=size;return part;
  });
  if(offset!==buf.byteLength||!parts[18].length||parts[18].length%4||parts[18].length>8192)throw Error('Invalid shore data');
  await MeshoptDecoder.ready;
  const meshes=[geometry(parts.slice(2)),geometry(parts.slice(7))];
  const maps=await Promise.all([0,1,5,6,10,11].map(i=>texture(parts[i])));
  return {maps,meshes,canopy:{wood:[wood(parts.slice(12)),wood(parts.slice(15))],leaves:parts[18].slice()}};
}

function detail(fern,city,assets,u,dispose){
  const {maps,meshes}=assets;
  const material=new THREE.ShaderMaterial({
    side:fern?THREE.DoubleSide:THREE.FrontSide,
    uniforms:{...u,albedo:{value:maps[fern?2:4]},packedMap:{value:maps[fern?3:5]}},
    defines:fern?{FERN:1}:{},
    vertexShader:`
      uniform float uTime,wet,snow;uniform vec4 snowBed;
      varying vec2 tex;
      varying vec3 world,N;
      varying float root;
      void main(){
        tex=uv;
        vec3 p=position;
        root=smoothstep(-.01,.24,p.y);
        #ifdef FERN
          float wind=sin(uTime*1.61+instanceMatrix[3].z+p.x*3.);
          p.x+=root*(.012+.024*wet)*wind;
          p.y*=1.-.31*snowBed.y;
        #endif
        world=(instanceMatrix*vec4(p,1.)).xyz;
        N=normalize(mat3(instanceMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec2 tex;
      varying vec3 world,N;
      varying float root;
      uniform sampler2D albedo,packedMap;
      uniform vec3 sunDir,burstColor;
      ${airShader}
      uniform float wet,snow,autumn,flash,shoreGain,daylightGain;
      void main(){
        vec4 color=texture2D(albedo,tex,-.42);
        vec3 data=texture2D(packedMap,tex).rgb;
        vec3 n=normalize(N);
        vec3 dx=dFdx(world),dy=dFdy(world);
        vec2 tx=dFdx(tex),ty=dFdy(tex);
        vec3 a=cross(dy,n),b=cross(n,dx);
        vec3 T=a*tx.x+b*ty.x,B=a*tx.y+b*ty.y;
        float scale=inversesqrt(max(1.e-16,max(dot(T,T),dot(B,B))));
        vec2 bump=data.rg*2.-1.;
        n=normalize(n+scale*(T*bump.x-B*bump.y));
        vec3 base=pow(color.rgb,vec3(2.2));
        float trans=0.;
        #ifdef FERN
          if(color.a<.36)discard;
          if(!gl_FrontFacing)n=-n;
          base*=1.32;
          base=mix(base,base.g*vec3(1.59,.73,.14),autumn*.81);
          trans=max(0.,-dot(n,sunDir))*.49;
        #endif
        float frost=snowCatch(world,n.y,snowBed.x,.24+.55*root)*root;
        base=mix(base,vec3(.73,.82,.94),frost);
        float rough=clamp(data.b*(1.-.56*wet),.23,.96);
        vec3 view=normalize(cameraPosition-world);
        float nl=max(0.,dot(n,sunDir)),nv=max(.0,dot(n,view));
        float nh=max(0.,dot(n,normalize(view+sunDir)));
        float r4=rough*rough*rough*rough;
        float d=1.+nh*nh*(r4-1.);
        float spec=min(1.2,.04*r4/(3.14159*d*d))*nl;
        vec3 key=beam*cloudGap(world)*daylightGain;
        float shore=max(0.,dot(n.xz,normalize(world.xz)));
        float skyGap=smoothstep(.02,.42,world.y);
        vec3 ambient=diffuseSky(n)+skyFill*vec3(.085,.19,.21)*shore*skyGap;
        ambient+=bankLightAt(n)*(.11+.53*shore)*(.27+.73*skyGap)*(1.-.64*abs(n.y));
        ambient*=leafBounce(crownCover(world,n),autumn,snow);
        vec3 c=base*(ambient+burstColor*flash*.39)*(1.-.23*wet);
        c+=key*(base*(nl+trans*(1.-frost))+spec);
        c+=skyFill*.18*wet*pow(1.-nv,4.);
        c*=.31+.69*root;
        if(shoreGain<.999&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>shoreGain)discard;
        gl_FragColor=vec4(airPath(c,world,0.),1.);
      }`});
  const spots=[];
  if(city){
    for(const tree of [u.treeA.value,u.treeB.value])for(let i=0;i<4;i++)
      spots.push([tree.x+.27*Math.sin(i*1.57),.338,tree.y+.27*Math.cos(i*1.57),.68+i*.08]);
  }else{
    for(let i=0;i<5;i++){
      // Break the ring into drifts, with two broad groups beneath the trees.
      const a=i===0?-1.64:i===1?2.926:(1.04+i*6.283)/5;
      for(let j=0;j<(fern?3:2);j++){
        const t=a+(j-1)*(i<2?.08:.071)+.018*Math.cos(i*4+j)+(fern?.018:0);
        const r=6.57+.13*Math.cos(i+j*3)+(fern?.017:-.065);
        spots.push([Math.cos(t)*r,fern?.017:.005,Math.sin(t)*r,
          (fern?1.42:.317)*(i<2?(fern?1.25:.97):.83)*(1+.38*Math.sin(i*8.4+j*4.8))]);
      }
    }
  }
  if(!city&&fern){
    for(const angle of [-1.64,2.926]){
      for(const sign of [-1,1]){
        const t=angle+.046*sign;
        spots.push([Math.cos(t)*6.33,.018,Math.sin(t)*6.33,sign<0?.94:.66]);
      }
    }
  }
  const mesh=new THREE.InstancedMesh(meshes[fern?0:1],material,spots.length);
  const m=new THREE.Matrix4();
  spots.forEach(([x,y,z,s],i)=>mesh.setMatrixAt(i,m.makeRotationY(i*2.39).scale(new THREE.Vector3(s,s,s)).setPosition(x,y,z)));
  mesh.name=fern?'Fern 02':'Moss rock';
  dispose.push(mesh,material);
  return mesh;
}

export function shoreAssets(group,u,city,dispose,plant,outcrop){
  let ready=false,loading=false,start=0,disposed=false;
  const objects=new THREE.Group();
  objects.name='Shore detail';
  group.add(objects);
  dispose.push({dispose(){disposed=true}});
  u.barkMap={value:null};u.wallMap={value:null};u.cliffMap={value:null};
  u.surfaceGain={value:0};u.cragGain={value:0};
  const surface=layer('surface',u,({bark,wall})=>{
    if(!disposed){u.barkMap.value=bark;u.wallMap.value=wall}
  });
  const cliff=city?null:layer('escarpment',u,({rock,cliff})=>{
    if(!disposed){outcrop(rock);u.cliffMap.value=cliff}
  });
  u.rockColor={value:null};u.rockNR={value:null};u.shoreGain={value:0};
  return (enabled,prime=false)=>{
    const now=performance.now(),net=navigator.connection;
    const allow=enabled&&!document.hidden&&!net?.saveData&&!/2g/.test(net?.effectiveType||'');
    const slow=u.slow??(net?.effectiveType==='3g'||net?.downlink<2.5);
    objects.visible=allow&&ready;
    const priority=!slow&&(prime||now-start>180);
    u.surfaceGain.value=surface(now,objects.visible&&(extra.has('surface')||priority));
    if(cliff)u.cragGain.value=cliff(now,objects.visible&&(extra.has('escarpment')||(priority&&(prime||now-start>330))));
    if(!allow){start=0;u.shoreGain.value=0;return}
    if(!start)start=now;
    if(ready){u.shoreGain.value=Math.min(1,(now-start)/420);return}
    if(loading||now<backoff||(!prime&&now-start<100)||navigator.deviceMemory<=2||(!pending&&slow))return;
    loading=true;
    shoreSource().then(async assets=>{
      if(u.snapshot)await u.snapshot;
      if(disposed)return;
      u.rockColor.value=assets.maps[0];u.rockNR.value=assets.maps[1];
      objects.add(detail(true,city,assets,u,dispose));
      if(!city)objects.add(detail(false,city,assets,u,dispose));
      plant(assets.canopy);
      ready=true;start=performance.now();
    }).catch(error=>{loading=false;console.warn('Shore detail unavailable',error)});
  };
}
