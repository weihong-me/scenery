import * as THREE from 'three';
import {airShader} from './daylight.js';

// The glTF files stay in the asset workspace. Shipping data preserves normals,
// UV seams and the individual forks. One fern or shrub group is instanced.
export function decodeGarden(bytes,trees=false,levels=false){
  let view=new DataView(bytes);
  if(view.getUint32(0)!==(levels?0x464c3235:trees?0x50483033:0x50483032))throw Error('Garden version');
  let cursor=4;
  function array(Type,n){
    const a=new Type(bytes,cursor,n);
    cursor+=a.byteLength;
    return a;
  }
  const shapes=[];
  if(levels){
    shapes.access=[];
    for(let i=0;i<5;i++){
      const n=view.getUint32(cursor,true);cursor+=4;
      shapes.access.push(array(Uint8Array,n));
    }
    // The byte-sized occlusion fields need not end on a two-byte boundary.
    if(cursor%2){
      const aligned=bytes.slice(cursor);
      bytes=aligned;cursor=0;
      view=new DataView(bytes);
    }
  }
  for(let i=0;i<(levels?8:trees?3:6);i++){
    const n=view.getUint32(cursor,true),k=view.getUint32(cursor+4,true);
    cursor+=8;
    if(!n||n>65535||!k||k%3)throw Error('Garden layout');
    const p=Float32Array.from(array(Int16Array,n*3),v=>v/4096);
    const uv=array(Uint16Array,n*2),normal=array(Int8Array,n*4),index=array(Uint16Array,k);
    for(const id of index)if(id>=n)throw Error('Garden face');
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(p,3));
    g.setAttribute('uv',new THREE.BufferAttribute(uv,2,true));
    g.setAttribute('orientation',new THREE.BufferAttribute(normal,4,true));
    g.setIndex(new THREE.BufferAttribute(index,1));
    g.computeBoundingSphere();shapes.push(g);
  }
  if(cursor!==bytes.byteLength)throw Error('Garden trailing data');
  return shapes;
}

const packs=new Map();
function gardenPayload(file='garden-v1.dat'){
  if(!packs.has(file))packs.set(file,(async()=>{
    const response=await fetch('./assets/field/'+file);
    if(!response.ok)throw Error('Garden HTTP '+response.status);
    return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  })().catch(e=>{packs.delete(file);throw e}));
  return packs.get(file);
}
const vertexShader=`
  attribute vec4 orientation;
  uniform float uTime,wet,snow;
  uniform vec4 flow;
  varying vec2 tex;
  varying vec3 p,n;
  varying vec4 growth;
  void main(){
    vec3 root=instanceMatrix[3].xyz;
    vec3 q=(instanceMatrix*vec4(position,1.)).xyz;
    float seed=fract(dot(root.xz,vec2(.157,1.37)));
    float tall=max(q.y-root.y,0.);
    #ifdef DISTANT
      // Stable, tree-specific crown asymmetry in the rest pose. A smooth
      // warp keeps branch joints closed and preserves the original root.
      vec2 limb=q.xz-root.xz;
      float bud=smoothstep(.22,1.87,tall);
      float phase=seed*39.47;
      float mass=sin(limb.x*1.93+.69*limb.y+phase)*sin(1.87*limb.y+.98*tall+phase);
      q.xz+=bud*(limb*.122*mass+vec2(.117*cos(phase+tall),.131*sin(phase-tall)))*min(1.,tall*.58);
      // Let one side of the specimen dominate in open light.
      // Deform the entire branch, including both sides of the leaf cards.
      float branch=dot(limb,vec2(cos(phase),sin(phase)));
      float shelter=smoothstep(-1.05,.73,branch+.31*mass);
      q.xz+=bud*limb*(.37*shelter-.184);
      q.y+=bud*(.205*mass+.24*shelter-.131)+.154*bud*branch;
      
      // Wrap different sectors of each specimen into the light. The
      // displacement field is continuous from the trunk to a shoot's base.
      vec2 v=q.xz-root.xz;
      float lift=smoothstep(.61,3.1,tall);
      q.y+=lift*(.22*v.x*sin(seed*16.)-.19*v.y*cos(seed*28.));
      q.xz+=lift*vec2(.4*seed-.2,.24*cos(seed*39.))*tall*.62;
      // Keep the root, bark and attached leaves in one continuous field.
      // A fork leans away from its crowded side and lifts towards light.
      float aspect=seed*37.21;
      vec2 leanAxis=vec2(cos(aspect),sin(aspect));
      float side=dot(v,leanAxis),reach=dot(v,vec2(-leanAxis.y,leanAxis.x));
      float lobe=sin(1.86*side+.78*tall+aspect)*cos(reach*.83+aspect);
      q.y+=lift*(.188*lobe+.134*sin(1.68*reach+.51*side+aspect))*min(length(v),1.52);
      q.xz+=leanAxis*(.13*side+.15*lobe)*lift;
    #endif
    float wave=uTime*1.41+dot(q.xz,vec2(.56,.38))-.74*q.y;
    float gust=(.68+.26*sin(uTime*.63+q.x*.61)+.09*cos(wave))*(1.-snow*.63);
    float bend=min(tall,3.)*gust*(.015+.058*flow.z);
    q.xz+=flow.xy*flow.z*.047*min(2.,tall);
    q.x+=bend*(sin(wave)+.18*sin(2.4*wave+.83*q.z));
    q.z+=bend*.41*sin(.91*wave-.42*q.y);
    p=q;tex=uv;
    mat3 basis=mat3(instanceMatrix);
    vec3 axis=basis*(orientation.xyz/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));
    n=axis*inversesqrt(max(1.e-9,dot(axis,axis)));
    growth=vec4(orientation.w,seed,tall,dot(normalize(cameraPosition.xz+vec2(.00001)),root.xz));
    gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
  }`;
const fragmentShader=`
  uniform sampler2D foliage,maskTex,relief;
  uniform vec4 seasonMix;
  uniform float uNight,wet,snow,spring,autumn,daylightGain,coveragePhase,bankPass,uCity,flash;
  uniform vec3 sunDir,burstColor,lanternHue;
  uniform vec4 lanternLight[4];
  varying vec2 tex;
  varying vec3 p,n;
  varying vec4 growth;
  ${airShader}
  void main(){
    float key=growth.y,access=clamp(growth.x,.0,1.);
    bool bark=growth.x<-.1;
    float alpha=texture2D(maskTex,tex).r;
    vec3 albedo=texture2D(foliage,tex).rgb;
    float du=max(length(dFdx(tex)),length(dFdy(tex)));
    float band=clamp(fwidth(alpha)*.96,.084,.39);
    float edge=mix(.443,.197,smoothstep(.009,.139,du));
    #ifdef FINE_LEAF
      edge=mix(.394,.236,smoothstep(.016,.22,du));
    #endif
    float cover=bark?1.:smoothstep(edge-band,edge+band,alpha);
    // Keep the far-bank trees coherent in the colour and reflection passes.
    // Use baked branch exposure and filtered leaf coverage, never a screen-space hash.
    #ifdef DISTANT
      if(uCity<.5){
        float retention=smoothstep(.67,.94,key)+1.-smoothstep(.24,.52,key);
        float branch=.57*access+.43*alpha;
        if(!bark)cover*=mix(1.,smoothstep(.57,.91,branch),seasonMix.w*(1.-retention));
      }else if(!bark&&seasonMix.w>.5&&key>.41)discard;
    #else
      if(!bark&&seasonMix.w>.5&&key>.41)discard;
    #endif
    if(cover<(coveragePhase>0.?coveragePhase:.23+.19*bankPass))discard;
    vec3 N=normalize(n+vec3(.00001));
    vec3 eye=normalize(cameraPosition-p);
    if(dot(eye,N)<0.)N=-N;
    #ifndef DISTANT
      if(growth.w>4.1&&length(p-cameraPosition)<2.15)discard;
      vec2 a=dFdx(tex),b=dFdy(tex);
      vec3 t=dFdx(p)*b.y-dFdy(p)*a.y;
      t*=sign(a.x*b.y-a.y*b.x)*inversesqrt(max(1.e-16,dot(t,t)));
      vec2 reliefXY=texture2D(relief,tex).rg*2.-1.;
      N=normalize(N+.65*(t*reliefXY.x+cross(N,t)*reliefXY.y));
    #endif
    // Keep dark texture borders out of the filtered colour on distant tips.
    #ifdef DISTANT
      albedo/=max(.38,alpha);
      albedo=clamp(albedo,vec3(.186,.24,.095),vec3(.63,.69,.41));
    #endif
    float clusterTone=.5+.5*sin(p.x*4.3+p.z*3.73-p.y*2.6+key*11.);
    #ifdef DISTANT
      // Reduce the diagonal colour bands of uniform material across lobes.
      float thicket=.5+.24*sin(p.x*2.1+p.z*.64+key*19.)+.24*cos(1.9*p.z+p.y*2.82-p.x*.37);
      clusterTone=mix(clusterTone,thicket,.73);
      access=clamp(access*(.76+.26*smoothstep(.65,3.48,growth.z)+.12*(thicket-.5)),.08,1.);
    #endif
    float turn=smoothstep(.18,.81,autumn+.24*(clusterTone-.5)+.34*(key-.5));
    float leaf=bark?0.:smoothstep(-.05,.048,albedo.g-albedo.r);
    vec3 c=bark?vec3(.090,.062,.04):pow(albedo,vec3(2.2))*vec3(.94,1.055,.87);
    c*=mix(vec3(.71,.91,1.07),vec3(1.29,1.12,.76),key);
    #ifdef DISTANT
      // The outermost sunlit shoots have fresher growth. Avoid a single
      // flat tint, and keep the bark and lower interior shaded.
      c*=vec3(.68,.73,.81);
      c*=mix(vec3(.67,.79,.98),vec3(1.23,1.11,.81),.69*access+.31*clusterTone);
      #ifdef FINE_LEAF
        c*=vec3(.82,.93,1.07);
      #endif
    #endif
    c=mix(c,c.g*mix(vec3(1.82,.32,.061),vec3(1.84,1.21,.29),key),turn*leaf);
    c*=mix(vec3(1.),vec3(1.7,1.38,.77),spring*clusterTone*leaf);
    c*=mix(vec3(1.),vec3(.56,.96,.86),seasonMix.y*leaf);
    c=mix(c,c.g*vec3(2.29,.73,.11),autumn*leaf*.42*clusterTone);
    vec3 dormant=vec3(.49,.62,.54);
    #ifdef DISTANT
      if(uCity<.5)dormant=mix(vec3(1.08,.78,.44),vec3(.54,.69,.47),smoothstep(.05,.37,abs(key-.59)));
    #endif
    c=mix(c,c.g*dormant,seasonMix.w*leaf*.79);
    // Filter through the thinner leaf rim at grazing angles. Access from
    // Blender keeps the sheltered base cooler than the exposed tips.
    c*=mix(vec3(.87,.93,1.02),vec3(1.045,1.038,.985),access);
    float cold=snowCatch(p,N.y+.23*leaf+.13*clusterTone,snowBed.y*(.48+.52*access),clusterTone);
    c=mix(c*(1.-.26*wet),vec3(.79,.844,.91),cold);
    float ln=dot(N,sunDir);
    vec3 sun=beam*daylightGain*cloudGap(p)*(.17+.83*access);
    vec3 fill=diffuseSky(N)*(.33+.77*access);
    float forward=pow(max(.0,dot(-eye,sunDir)),5.);
    #ifdef DISTANT
      sun*=mountainSun(p,N);
      float inner=smoothstep(.08,.84,access);
      c*=mix(vec3(.63,.73,.86),vec3(1.16,1.14,.83),.78*inner+.22*clusterTone);
      fill+=skyFill*leaf*(.046+.125*clusterTone)*inner;
      fill+=optics.w*mix(vec3(.134,.062,.02),vec3(.018,.053,.088),uCity)*(.37+.61*clusterTone);
    #else
      fill+=bankLightAt(N)*.34;
      for(int i=0;i<4;i++){
        vec3 delta=lanternLight[i].xyz-p;
        fill+=lanternHue*lanternLight[i].w*.52/(1.4+dot(delta,delta));
      }
      fill+=optics.w*vec3(.43,.179,.052)*exp(-p.y);
    #endif
    vec3 lit=c*(fill+sun*(.098+.87*max(0.,ln))+burstColor*.52*flash);
    lit+=sun*c*vec3(1.1,1.33,.74)*(.53*max(0.,-ln)+.84*forward)*leaf*(1.-cold);
    lit+=sun*(.043+.16*wet)*pow(max(.0,dot(N,normalize(sunDir+eye))),29.)*max(.0,ln);
    float veil=leaf*(1.-cold)*smoothstep(.16,.9,access)*max(-ln,.0);
    lit+=sun*veil*vec3(.027,.041,.008)*(.41+.59*forward);
    lit*=.58+.42*smoothstep(.0,.42,growth.z);
    gl_FragColor=vec4(airPath(lit,p,.0),max(cover,bankPass));
  }`;

function plantMaterial(u,textures,far,fine=false){
  const [color,alpha,normal]=textures;
  return new THREE.ShaderMaterial({
    side:THREE.DoubleSide,alphaToCoverage:true,defines:fine?{DISTANT:1,FINE_LEAF:1}:far?{DISTANT:1}:{},
    uniforms:{...u,foliage:{value:color},maskTex:{value:alpha},relief:{value:normal}},
    vertexShader,fragmentShader
  });
}
function shrubShadow(u,maskTex){
  return new THREE.ShaderMaterial({
    uniforms:{sunDir:u.sunDir,maskTex:{value:maskTex}},
    side:THREE.DoubleSide,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 tex;uniform vec3 sunDir;
      void main(){
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        vec2 q=p.xz-max(0.,p.y-.017)*sunDir.xz/max(.12,sunDir.y);
        gl_Position=vec4(q/12.,0.,1.);tex=uv;
      }`,
    fragmentShader:`varying vec2 tex;uniform sampler2D maskTex;
      void main(){if(texture2D(maskTex,tex).r<.39)discard;gl_FragColor=vec4(1.);}`
  });
}
// Reuse the same transformation in the view, the water and the car probe.
// A shrub behind the camera used to enlarge a batch's bounding sphere
// across the entire stage. Spatial cells allow each camera, including
// mirrors and cube faces, to cull independently without losing any plants.
function nearby(sites,size){
  const cells=new Map();
  for(const site of sites){
    const k=Math.round(site[0]/size)+','+Math.round(site[2]/size);
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push(site);
  }
  return cells.values();
}
function instances(shape,material,rows,dispose,name){
  const mesh=new THREE.InstancedMesh(shape,material,rows.length);
  const frame=new THREE.Object3D();
  rows.forEach(([x,y,z,yaw,sx,sy,sz],i)=>{
    frame.position.set(x,y,z);frame.rotation.y=yaw;frame.scale.set(sx,sy,sz);
    frame.updateMatrix();mesh.setMatrixAt(i,frame.matrix);
  });
  mesh.name=name;
  mesh.computeBoundingSphere();
  // Rooted understorey only moves by the length of a shoot. Keep the full
  // sway allowance for high crowns on the far bank.
  mesh.boundingSphere.radius+=name==='Bank shrub'?.41:1.6;
  dispose.push(mesh);
  return mesh;
}

// Index only solid faces within reach of the planted strip. This index is
// local to construction. It does not run during rendering or depend on view.
export function plantingSites(buildings){
  const {position,style}=buildings.geometry.attributes;
  const cells=new Map(),key=(x,z)=>x*256+z;
  const cell=v=>Math.floor(v/3);
  for(let i=0;i<position.count;i+=4){
    const kind=style.getX(i);
    if(kind>=12||kind===3||kind===6||kind===8||kind===9)continue;
    let left=Infinity,right=-Infinity,back=Infinity,front=-Infinity;
    let lo=Infinity,hi=-Infinity;
    for(let j=i;j<i+4;j++){
      const x=position.getX(j),y=position.getY(j),z=position.getZ(j);
      left=Math.min(left,x);right=Math.max(right,x);
      back=Math.min(back,z);front=Math.max(front,z);
      lo=Math.min(lo,y);hi=Math.max(hi,y);
    }
    if(hi<.69||lo>6.54||Math.hypot(Math.max(0,left,-right),Math.max(0,back,-front))>73)continue;
    // Oriented bounds avoid reserving the empty corners of long diagonal
    // shop fronts. A world-aligned box alone can block an entire wharf.
    const dx=position.getX(i+1)-position.getX(i),dz=position.getZ(i+1)-position.getZ(i);
    const length=Math.hypot(dx,dz);
    const ux=length>.001?dx/length:1,uz=length>.001?dz/length:0;
    let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
    for(let j=i;j<i+4;j++){
      const x=position.getX(j),z=position.getZ(j);
      const u=x*ux+z*uz,v=-x*uz+z*ux;
      l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v);
    }
    const box={left,right,back,front,lo,hi,ux,uz,l,r,t,b};
    for(let x=cell(left-3);x<=cell(right+3);x++)for(let z=cell(back-3);z<=cell(front+3);z++){
      const id=key(x,z);
      if(!cells.has(id))cells.set(id,[]);
      cells.get(id).push(box);
    }
  }
  const installed=[];
  function free(x,z,h){
    for(const b of cells.get(key(cell(x),cell(z)))||[]){
      if(b.lo>.48+1.17*h)continue;
      const radius=Math.min(2.99,.17+h*(b.hi>.35*h+.39?.56:.21));
      const dx=Math.max(0,b.left-x,x-b.right),dz=Math.max(0,b.back-z,z-b.front);
      if(dx*dx+dz*dz>=radius*radius)continue;
      const u=x*b.ux+z*b.uz,v=-x*b.uz+z*b.ux;
      const du=Math.max(0,b.l-u,u-b.r),dv=Math.max(0,b.t-v,v-b.b);
      if(du*du+dv*dv<radius*radius)return false;
    }
    for(const q of installed)if((q.x-x)**2+(q.z-z)**2<(.53+.23*(q.h+h))**2)return false;
    return true;
  }
  return (theta,distance,height,shrub=false)=>{
    if(shrub){
      const h=Math.min(1.32,height);
      return free(-distance*Math.sin(theta),-distance*Math.cos(theta),h)?[theta,distance,h]:null;
    }
    const shore=distance<61;
    const radial=shore?[0,.92,2.08,3.34]:[0,-1.26,1.53,-2.75,-4.13];
    for(const factor of [1,.77]){
      const h=factor*height;
      for(const side of [0,1.46,-1.46,2.98,-2.98])for(const dr of radial){
        const a=theta+side/distance,r=Math.min(67.6,distance+dr);
        const x=-Math.sin(a)*r,z=-Math.cos(a)*r;
        if(free(x,z,h)){
          installed.push({x,z,h});
          return [a,r,h];
        }
      }
    }
    return null;
  };
}

export function fieldPlanting(city,u,dispose){
  const {sin,cos,PI}=Math;
  u.plasterPhoto={value:null};u.plasterNormal={value:null};
  u.fieldReady={value:0};
  u.leafSurvey={value:null};u.leafRelief={value:null};
  const rows=Array.from({length:12},()=>[]);
  const palette=[0,1,2,3];
  const next=[];
  let busy,dead=false,retry=0;
  dispose.push({dispose(){dead=true}});
  function plot(a,r,h,tint){
    if(tint>.85||a>3.51&&a<5.89)return false;
    // Reserve a path beneath the pagoda and the bridge. Use neighbouring
    // crowns as understory rather than evenly spacing a row of street trees.
    const front=r<61;
    if(!front&&Math.abs(cos(a-.811))>.999)return false;
    const bin=Math.floor((a/(PI*2)+1)*rows.length)%rows.length;
    const section=rows[bin];
    if(r>57&&(section.length>=(city?9:14)||!front&&h<1.93))return false;
    const x=-r*sin(a),z=-r*cos(a);
    if(next.some(([X,Z])=>(X-x)**2+(Z-z)**2<2.45))return false;
    // Encourage different crowns among neighbours, including trees on
    // opposite sides of a sector seam. The choice is independent of view.
    const richness=cos(9.46*a+33.19*tint);
    let best=-Infinity,form=0;
    for(const k of palette){
      let score=.46*sin(57.2*a+37.7*tint+19.47*k)+.22*cos(k*1.83+richness*3);
      if(k===3&&h<2.16)score-=.46;
      if(k===2&&front)score-=.22;
      for(const [X,Z,model] of next)if(k===model){
        const range=(X-x)**2+(Z-z)**2;
        score-=2.1*Math.max(0,1-range/105);
      }
      if(score>best){best=score;form=k}
    }
    next.push([x,z,form]);
    const yaw=5.72*a+23.26*tint;
    const ratio=h/4.47;
    const wide=[.95,.88,.594,.798][form]*ratio;
    const sx=wide*(.81+.44*tint),sz=wide*(.97+.28*cos(a*92));
    section.push([x,.389,z,yaw,sx,ratio,sz,form]);
    return true;
  }
  async function load(trees,register,ready){
    const resources=[];
    try{
      const texture=async name=>{
        const t=await new THREE.TextureLoader().loadAsync('./assets/field/'+name);
        t.flipY=false;t.anisotropy=4;
        if(name.startsWith('worn_'))t.wrapS=t.wrapT=THREE.RepeatWrapping;
        resources.push(t);return t;
      };
      const sources=['shrub_02','shrub_04','tree_small_02_leaves'];
      // These assets are optional even on the full-quality path. A single
      // missing species must not remove the shrubs or the plaster material.
      const reduced=gardenPayload('crown-125.dat').then(b=>decodeGarden(b,false,true)).catch(()=>null);
      const extra=Promise.allSettled(['island_tree_01','jacaranda_tree'].flatMap(key=>
        ['diff_1k.jpg','alpha_1k.png'].map(suffix=>texture(key+'_leaves_'+suffix))).concat(gardenPayload('trees-v1.dat')));
      const maps=await Promise.allSettled(sources.flatMap((a,i)=>
        (i===2?['diff_1k.jpg','alpha_1k.png']:['diff_1k.jpg','alpha_1k.png','nor_gl_1k.jpg']).map(file=>texture(a+'_'+file))).concat(city?[]:['diff','nor_gl'].map(channel=>texture('worn_cracked_plaster_'+channel+'_1k.jpg')),gardenPayload()));
      const crown=await extra;
      const failed=maps.find(m=>m.status==='rejected');
      if(failed)throw failed.reason;
      const assets=maps.map(m=>m.value);
      const shapes=decodeGarden(assets.pop());
      resources.push(...shapes);
      while(u.snapshot)await u.snapshot;
      if(dead)return;
      const lod=await reduced;
      if(lod){
        resources.push(...lod);
        for(let j=0;j<5;j++){
          const a=shapes[j].attributes.orientation,access=lod.access[j];
          if(a.count===access.length)for(let k=0;k<a.count;k++){
            a.setW(k,.64*a.getW(k)+.36*(.14+.86*access[k]/255));
          }
        }
      }
      if(dead)return;
      const materials=[plantMaterial(u,assets.slice(6,8),true)];
      let variants=[shapes[5]];
      if(crown.every(e=>e.status==='fulfilled')){
        try{
          const [leaf,mask,fern,thin,bytes]=crown.map(e=>e.value);
          const models=decodeGarden(bytes,true);
          resources.push(...models);
          variants.push(...models);
          const oval=plantMaterial(u,[leaf,mask],true);
          materials.push(oval,oval,plantMaterial(u,[fern,thin],true,true));
        }catch(error){console.warn('Using base canopy',error)}
      }
      resources.push(...new Set(materials));
      // Beyond the street line the trunks grow from raised terrace beds,
      // offset from the masonry. The heights are relative to each garden.
      const reserve=[];
      if(!city)for(const [a,r,y,h,form,yaw,breadth] of [
        [.628,71.3,1.8,3.7,1,.25,.82],[.946,70.4,1.8,4.13,2,2.61,.93],
        [1.052,70.6,2.1,3.32,3,-.63,1.04],[1.206,70.1,.65,3.67,0,1.21,.83],
        [1.382,69.87,2.1,4.52,1,-.24,.85],[1.393,70.3,2.23,3.41,0,1.69,.81],
        [1.442,69.9,2.35,3.09,3,.31,.96],[1.52,70.61,2.51,3.65,2,2.91,1.13],
        [1.595,69.74,2.13,4.04,3,.91,.97],[1.616,71.1,1.93,3.57,0,4.37,.74],
        [2.198,70.4,1.1,4.79,1,-.69,.71],[2.407,70.2,1.9,3.82,2,4.76,1.1]
      ]){
        const scale=h/4.47;
        reserve.push([-sin(a)*r,y,-cos(a)*r,yaw,breadth*scale,scale,scale*.78,form]);
      }
      for(const row of [...rows,reserve])for(let k=0;k<variants.length;k++){
        const batch=row.filter(site=>site[7]%variants.length===k);
        if(!batch.length)continue;
        for(const sites of nearby(batch,11)){
          // All three fixed lenses are close to the plaza. Keep the near
          // specimen unchanged, with independent meshes for the bank passes.
          const radius=Math.min(...sites.map(v=>Math.hypot(v[0],v[2])));
          const shape=lod&&radius>40?lod[2*k]:variants[k];
          const tree=instances(shape,materials[k],sites,resources,'Field tree');
          if(lod)tree.bankGeometry=lod[k*2+1];
          tree.userData.specimen=k;
          resources.push(register(tree));
        }
      }
      if(!city){
        u.plasterPhoto.value=assets[8];u.plasterNormal.value=assets[9];
        const m=plantMaterial(u,assets.slice(0,3),false);
        const sprout=plantMaterial(u,assets.slice(3,6),false);
        const shade=shrubShadow(u,assets[1]),beds=shrubShadow(u,assets[4]);
        resources.push(m,sprout,shade,beds);
        const planting=[[],[],[],[],[]];
        const put=(i,a,r,scale,yaw)=>planting[i].push([-sin(a)*r,.019,-cos(a)*r,yaw,scale,scale,scale]);
        // Tallest growth is close to the side returns. Keep the middle low.
        for(const [i,a,r,s,yaw] of [
          [1,1.435,9.67,.58,.32],[2,1.374,9.91,.34,2.5],[0,1.496,9.72,.46,-.94],
          [3,.435,10.06,.52,.42],[2,.366,10.12,.43,2.91],[0,.299,10.33,.59,-1.73],
          [3,1.742,6.61,.71,1.12],[1,.128,6.54,.65,3.66],[2,.094,6.48,.67,.87],
          [3,.024,6.47,.38,1.28],[1,1.855,6.44,.47,3.31],
          [1,2.58,10.78,.56,3.22],[0,3.58,10.28,.42,4.7],[2,3.74,10.05,.64,-1.25],
          [3,4.56,10.51,.57,2.1],[1,5.71,10.17,.41,.89],[0,5.65,10.41,.51,3.91]
        ])put(i,a,r,s,yaw);
        for(const [a,r] of [[1.355,9.53],[.447,9.91],[.082,6.37],[1.768,6.45],[3.705,9.93],[5.645,10.18]])
          put(4,a,r,1.21+.52*sin(a*51),a+1.56);
        for(let i=0;i<5;i++){
          for(const sites of nearby(planting[i],4)){
            const plant=instances(shapes[i],i===4?sprout:m,sites,resources,'Bank shrub');
            plant.maskMaterial=i===4?beds:shade;
            trees.add(plant);
          }
        }
      }
      u.leafSurvey.value=assets[0];u.leafRelief.value=assets[2];u.fieldReady.value=1;
      dispose.push(...resources);resources.length=0;
      ready();
      performance.mark('yu7-field-planted');
    }catch(e){
      retry=performance.now()+30000;
      console.warn('Keeping the initial shoreline garden',e);
    }finally{resources.forEach(o=>o.dispose());busy=null}
  }
  function install(trees,register,ready){
    if(dead||u.fieldReady.value||performance.now()<retry||navigator.connection?.saveData)return;
    return busy??=load(trees,register,ready);
  }
  function prefetch(){
    for(const file of ['garden-v1.dat','trees-v1.dat','crown-125.dat'])gardenPayload(file).catch(()=>{});
  }
  return {plot,install,prefetch};
}
