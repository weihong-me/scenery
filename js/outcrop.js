import * as THREE from 'three';
import {ledgeGrowth} from './ledge-growth.js';
import {airShader} from './daylight.js';
import {photo,rawSurvey} from './valley.js';

// The two captures share index and UV storage across all exposures. Each
// georeferenced shell has its own fitted vertices, normals and four light
// samples. Frustum culling is per exposure, also for probes and mirrors.
const vertexShader=`
  attribute vec4 radiance;
  varying vec4 horizon;
  varying vec2 st;
  varying vec3 ground,facet;
  void main(){
    st=uv;horizon=radiance;
    ground=position;facet=-normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const fragmentShader=`
  uniform sampler2D stone,arm,grain;
  uniform float daylightGain,dawn,sunset,snow,wet;
  uniform vec3 sunDir;
  varying vec4 horizon;
  varying vec2 st;
  varying vec3 ground,facet;
  ${airShader}
  void main(){
    vec3 eye=normalize(cameraPosition-ground);
    vec3 flatN=normalize(cross(dFdx(ground),dFdy(ground)));
    vec3 n=normalize(facet+.001*flatN);
    n=normalize(mix(n*sign(dot(n,flatN)),flatN,.17));
    vec3 sampleColor=texture2D(stone,st).rgb;
    vec2 r=texture2D(arm,st).rg;
    float exposed=mix(mix(horizon.g,horizon.b,sunset),horizon.a,dawn)*cloudGap(ground);
    float ambient=.26+.74*horizon.r;
    float ao=ambient*(.27+.73*r.r);
    float luma=dot(sampleColor,vec3(.31,.55,.14));
    vec2 bank=vec2(ground.x*.096-ground.z*.139,ground.y*.071);
    float leak=texture2D(grain,bank*vec2(.61,.38)).g;
    float wetline=smoothstep(.38,.78,leak+.21*(1.-r.r));
    vec3 limestone=mix(vec3(.94,1.,1.05),vec3(.64,.79,.837),wetline);
    vec3 pigment=mix(luma*limestone,sampleColor,.26)*(.77+.47*leak);
    float growth=.47+.27*cos(ground.x*1.67+ground.y*.87)+.29*sin(ground.z*1.43-ground.y*.36)
      +.1*sin(ground.y*3.7-ground.x*.91);
    float shelf=smoothstep(.46,.97,growth)*smoothstep(-.2,.76,n.y);
    float moss=max(shelf,smoothstep(.34,.87,n.y+.28*(leak-.4))*smoothstep(.15,.61,wetline));
    ao*=1.-.33*shelf;
    pigment=mix(pigment,vec3(.044,.078,.032)*(.43+1.91*luma),moss*.87);
    float frost=snowCatch(ground,n.y+.17*(leak-.34),snowBed.z,leak);
    pigment=mix(pigment*(1.-.31*wet),vec3(.72,.79,.88),frost);
    float ndl=max(.0,dot(n,sunDir));
    vec3 fill=diffuseSky(n)*(.27+.86*ao)+skyFill*(.082+.23*max(.0,n.y))*ao;
    float gloss=pow(max(.0,dot(n,normalize(sunDir+eye))),mix(72.,9.,r.g));
    vec3 lit=(pigment*(fill+beam*exposed*ndl*(.13+.91*ao))+
      beam*gloss*(1.-r.g)*(.043+.14*wet)*ndl*exposed)*daylightGain;
    lit+=vec3(.004,.01,.024)*optics.w*ao;
    // A pocket of damp air belongs at the foot, not at every scan seam.
    float foot=.019*(1.-r.r)*exp(-.16*max(.0,ground.y));
    gl_FragColor=vec4(airPath(lit,ground,foot),1.);
  }`;

export async function rockFaces(u,resources,forestMaterial){
  const names=['mountainside','rock_face_02'];
  const result=await Promise.allSettled([rawSurvey('film/outcrops-v1.dat'),
    ...names.flatMap(name=>['diff','arm'].map(kind=>photo('film/'+name+'_'+kind+'_1k.jpg')))]);
  for(const t of result.slice(1))if(t.status==='fulfilled')resources.push(t.value);
  for(const entry of result)if(entry.status==='rejected')throw entry.reason;
  const [buf,...images]=result.map(t=>t.value);
  let offset=4;
  function read(Type,count){
    const view=new Type(buf,offset,count);
    offset+=view.byteLength;
    return view;
  }
  if(new DataView(buf).getUint32(0)!==0x4b535431)throw Error('Karst version');
  const meshes=[];
  for(const [k,name] of names.entries()){
    const [count,size,repeats]=read(Uint32Array,3);
    const index=new THREE.BufferAttribute(read(Uint32Array,size),1);
    const uv=new THREE.BufferAttribute(read(Uint16Array,count*2),2,true);
    const stone=images[2*k],arm=images[2*k+1];
    stone.flipY=arm.flipY=false;
    stone.colorSpace=THREE.SRGBColorSpace;
    const m=new THREE.ShaderMaterial({uniforms:{...u,stone:{value:stone},arm:{value:arm}},
      side:THREE.DoubleSide,vertexShader,fragmentShader});
    resources.push(m);
    for(let j=0;j<repeats;j++){
      const xyz=read(Int16Array,3*count);
      const g=new THREE.BufferGeometry();
      g.setIndex(index);
      g.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(xyz,v=>v/180),3));
      g.setAttribute('uv',uv);
      g.setAttribute('normal',new THREE.BufferAttribute(read(Int8Array,3*count),3,true));
      g.setAttribute('radiance',new THREE.BufferAttribute(read(Uint8Array,4*count),4,true));
      g.computeBoundingSphere();
      resources.push(g);
      const mesh=new THREE.Mesh(g,m);
      mesh.name='Karst · '+name+' '+j;
      meshes.push(mesh,ledgeGrowth(mesh,forestMaterial,resources));
    }
  }
  if(offset!==buf.byteLength)throw Error('Karst bounds');
  return meshes;
}
