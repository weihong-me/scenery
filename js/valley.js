import {expandSurvey} from './valley-prep.js';
import * as THREE from 'three';
import {airShader} from './daylight.js';
import {sectorMesh} from './district.js';

// A continuous surveyed surface, shared by the ground pass, the car probe,
// the depth map and the mirrored camera. No rendered view is embedded.
export async function rawSurvey(file){
  const response=await fetch('./assets/'+file);
  if(!response.ok)throw Error(file+' '+response.status);
  const data=await response.arrayBuffer();
  if(new Uint8Array(data)[0]!==31)return data;
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export function photo(file){
  return new THREE.TextureLoader().loadAsync('./assets/'+file).then(t=>{
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.anisotropy=4;
    return t;
  });
}
const vertexShader=`
  attribute vec2 zone;
  attribute vec3 direct;
  varying vec3 p,n,v;
  varying vec2 cover;
  #ifdef GROVES
    attribute vec3 crown;
    varying vec3 tile;
  #endif
  void main(){
    p=position;n=normal;v=direct;cover=zone;
    #ifdef GROVES
      tile=crown;
    #endif
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const fragmentShader=`
  uniform sampler2D grain,bedrock,fissures,forestMap,cliffMap;
  uniform float cragGain,coveragePhase,scanDetail;
  uniform sampler2D cliffAlbedo,cliffNormal,cliffRough;
  uniform float sunset,dawn,wet,snow,autumn,spring,daylightGain,forestGain;
  uniform vec3 sunDir;
  varying vec3 p,n,v;
  varying vec2 cover;
  #ifdef GROVES
    varying vec3 tile;
  #endif
  ${airShader}
  void main(){
    float exposed=mix(mix(v.r,v.g,clamp(sunset,0.,1.)),v.b,dawn)*cloudGap(p);
    float ao=cover.x,trees=cover.y;
    bool scan=trees<0.;
    if(scan)trees=.03;
    vec3 N=normalize(n);
    if(scan&&dot(N,cameraPosition-p)<0.)N=-N;
    vec2 land=p.xz+p.y*vec2(.44,.82);
    vec3 weather=texture2D(grain,land*.011).rgb;
    vec3 thicket=texture2D(grain,p.xz*.078+p.y*.091).rgb;
    weather=mix(weather,thicket,.39);
    // The same stand palette is evaluated for the soil under each crown.
    // Use terrain-scale clusters rather than a new shade on every sprite.
    float stand=smoothstep(.27,.74,.65*weather.g+.23*weather.r+.12*thicket.g);
    float deciduous=smoothstep(.25,.73,.58*weather.b+.32*weather.g+.16*trees);
    float season=deciduous*autumn;
    vec3 leaf=mix(vec3(.019,.055,.029),vec3(.103,.158,.052),stand);
    leaf=mix(leaf,vec3(.297,.105,.024),season);
    leaf+=vec3(.021,.038,.004)*spring*(.34+.66*deciduous);
    leaf=mix(leaf,mix(vec3(.058,.047,.031),vec3(.194,.137,.069),stand),
             deciduous*valleyAir.z*.82);
    vec3 rgb;
    float alpha=1.;
    #ifdef GROVES
      if(tile.z>31.5){
        if(forestGain<.18)discard;
        vec3 bark=mix(vec3(.034,.027,.024),vec3(.098,.069,.043),thicket.g);
        float key=max(.0,dot(N,sunDir));
        bark*=mix(.74,1.16,clamp(tile.y,.0,1.))*(1.-wet*.31);
        bark=mix(bark,vec3(.62,.69,.74),snowBed.z*max(.0,N.y)*.29);
        vec3 wood=bark*(skyFill*ao+beam*key*exposed);
        gl_FragColor=vec4(airPath(wood*daylightGain,p,0.),1.);
        return;
      }
      float grid=textureSize(forestMap,0).x>1024?4.:2.;
      float species=mod(floor(tile.z+.5),grid*grid);
      vec2 cell=vec2(mod(species,grid),floor(species/grid));
      vec2 tuft=texture2D(grain,p.xz*.052+p.y*vec2(.041,-.074)).rg;
      // Continuous crown shear leaves shared edges and roots fixed.
      float family=fract(species*.618);
      float curl=sin(5.7*tile.y+species*2.81);
      vec2 shape=tile.xy+((tuft-.5)*(.23+.24*tile.y)+vec2(.126*curl*tile.y,
        .23*(family-.5)*(tile.x-.5)+.16*(tuft.r-.5)))*tile.xy*(1.-tile.xy);
      float mature=step(15.5,tile.z);
      float bend=sin(6.2831853*(tile.y+family))*(.086+.13*family);
      shape.x+=mature*bend*tile.x*(1.-tile.x);
      // Only move the interior silhouette. The fork endpoints stay seated.
      shape.x=mix(shape.x,1.-shape.x,step(.48,family));
      vec2 dx=dFdx(tile.xy)*(.81/grid),dy=dFdy(tile.xy)*(.81/grid);
      vec4 T=textureGrad(forestMap,(cell+.007+shape*.986)/grid,dx,dy);
      float footprint=max(length(dx),length(dy))*grid;
      float feather=clamp(.58*fwidth(T.a),.092,.29);
      float thick=.318+.083*(weather.g-.5)+.157*(tuft.y-.5);
      thick-=.066*smoothstep(.04,.18,max(length(dx),length(dy)));
      // Suppress the straight rim where a tightly cropped crown meets sky.
      vec2 inside=min(tile.xy,1.-tile.xy);
      // Taper the exposed corners by species. Follow the tuft texture in
      // world space so the margin cannot crawl along the ridge on zoom.
      float tip=abs(tile.y-.54);
      float inset=tip*tip*(.23+.23*tuft.x)+.045*(tuft.y-.5);
      float rimMask=smoothstep(.002,.079,min(inside.x-inset,inside.y+.021-.046*abs(tile.x-.5)));
      // Winter reduces the mass of deciduous crowns. Conifers retain
      // deep green undersides rather than turning into white discs.
      float holes=deciduous*valleyAir.z*(.108+.109*tuft.x);
      holes+=.052*(.5-thicket.g)*smoothstep(.14,.42,abs(tile.x-.5));
      alpha=smoothstep(thick-feather,thick+feather,T.a*forestGain*rimMask-holes);
      if(alpha<(coveragePhase>.0?coveragePhase:.285))discard;
      vec3 flux=T.rgb*T.rgb;
      float tuftLight=.45*tuft.x+.33*flux.g+.22*weather.r;
      leaf*=mix(vec3(.75,.84,.93),vec3(1.15,1.07,.89),clamp(.28*family+.58*stand+.24*tuft.y,0.,1.));
      leaf*=mix(vec3(.53,.67,.78),vec3(1.46,1.37,1.08),smoothstep(.19,.65,tuftLight));
      float rimLight=pow(max(.0,dot(normalize(p-cameraPosition),sunDir)),6.);
      leaf+=vec3(.046,.071,.016)*rimLight*tile.y*exposed;
      float side=dot(normalize(vec2(-p.z,p.x)),sunDir.xz);
      float crownEdge=smoothstep(.19,.94,tile.y)*smoothstep(.09,.77,tuft.x);
      float local=mix(flux.r,flux.b,.5+.5*side);
      float snowLight=clamp(.21+.36*T.g+.38*tile.y+.29*(N.y-.53),.035,.99);
      float cap=snowCatch(p,snowLight,snowBed.z,.32*tuft.y+.46*T.g+.22*thicket.b);
      leaf=mix(leaf,vec3(.68,.79,.85),cap*(.48+.52*smoothstep(.24,.91,snowLight)));
      rgb=leaf*(skyFill*(.22+1.36*flux.g)*ao+beam*exposed*(.11+local*1.98)*(.33+.76*max(0.,dot(N,sunDir))));
      float inner=1.-smoothstep(.04,.54,abs(tile.x-.5));
      float back=1.-max(.0,dot(N,sunDir));
      rgb*=.36+.61*tile.y+.22*inner+.11*crownEdge;
      rgb*=mix(1.,.84+.30*tile.y+.23*tuft.g,mature);
      rgb*=.78+.41*smoothstep(.09,.85,tuftLight+.21*(thicket.g-.5));
      rgb*=mix(vec3(.76,.84,.86),vec3(1.24,1.17,.93),weather.b);
      rgb+=leaf*skyFill*tile.y*back*(.31+.4*rimLight)*ao;
      rgb+=leaf*landFill*.24*(1.-tile.y);
      // Directional crown lighting follows the same shafts as the terrain.
      float needles=smoothstep(.12,.84,T.g);
      float skySide=.5+.5*dot(N,sunDir);
      float tint=clamp(.37*weather.b+.79*thicket.r,.0,1.);
      rgb*=mix(vec3(.66,.79,.86),vec3(1.43,1.24,.76),tint);
      rgb*=.59+.57*needles+.31*tile.y;
      // Derive small-scale occlusion from adjacent canopy samples, only
      // on resolved clusters. Use the same sun direction as the cliff.
      float resolved=1.-smoothstep(.011,.031,footprint);
      if(resolved>.01){
        vec2 ray=normalize(vec2(side,sunDir.y+.13));
        vec2 gap=ray*max(.008,footprint*1.25);
        vec2 edgeUV=clamp(shape+gap,vec2(.01),vec2(.99));
        vec4 front=textureGrad(forestMap,(cell+.007+edgeUV*.986)/grid,dx,dy);
        float crease=clamp((front.g-T.g)*2.7,-.61,.67);
        float lace=(1.-smoothstep(.27,.77,front.a))*smoothstep(.22,.74,T.a);
        vec3 scatter=mix(vec3(.91,1.08,.73),vec3(1.22,.86,.43),season);
        rgb*=1.-.38*crease*resolved*exposed;
        rgb+=resolved*lace*scatter*leaf*beam*exposed*.52;
      }
      // Transmitted sky-side light is strongest at the outer branches.
      // Avoid unresolved pinpricks and retain a soft shadow at the roots.
      float spray=smoothstep(.27,.87,tile.y)*smoothstep(.12,.73,T.g);
      float catchLight=valleyAir.y*spray*(.32+.68*exposed)*ao;
      rgb+=leaf*vec3(1.04,.95,.68)*catchLight*(.34+.73*local);
      rgb+=leaf*beam*(.16+.57*exposed)*(.31+.69*needles)*crownEdge*ao;
      rgb+=leaf*vec3(.146,.167,.127)*valleyAir.y*(.28+.72*ao)*(.31+.69*tile.y);
      rgb*=mix(1.,.88+.27*tile.y,smoothstep(.012,.084,footprint));
      rgb+=leaf*(skyFill*.69+beam*exposed*.86)*skySide*needles*tile.y;
      rgb+=leaf*vec3(1.4,.97,.36)*rimLight*exposed*smoothstep(.43,.85,tile.y)*.89;
    #else
      // Project down steep faces instead of draping a planar map over cliffs.
      vec3 w=pow(abs(N),vec3(4.));
      w/=max(.0001,w.x+w.y+w.z);
      vec3 q=p*.193;
      q.y+=.037*sin(.61*p.z+.21*p.x)+.029*p.x;
      vec2 x=q.zy,y=q.xz*.82,z=q.xy;
      vec3 stone=w.x*texture2D(bedrock,x).rgb+w.y*texture2D(bedrock,y).rgb+w.z*texture2D(bedrock,z).rgb;
      vec2 a=texture2D(fissures,x).rg-.5,b=texture2D(fissures,y).rg-.5,c=texture2D(fissures,z).rg-.5;
      vec3 delta=w.x*vec3(0.,a.y,a.x)+w.y*vec3(b.x,0.,b.y)+w.z*vec3(c,0.);
      float ledge=sin(p.y*3.48+2.64*weather.g+p.x*.36+p.z*.26+1.31*a.y+2.81*thicket.b);
      float soil=smoothstep(.24,.68,trees+1.27*(weather.b-.5)+.59*delta.y+.24*ledge);
      float veins=0.;
      if(cragGain>.001){
        vec2 uv=vec2(.23*p.x-.17*p.z,.284*p.y+.017*p.z);
        vec3 flakes=texture2D(cliffMap,uv).rgb;
        vec3 ridges=texture2D(cliffMap,uv*mat2(.39,.17,-.14,.57)).rgb;
        veins=clamp(1.72*(flakes.g-.5)+1.15*(ridges.g-.5),-.44,.46)*cragGain;
        delta+=vec3(flakes.r-.5,ridges.b-.5,flakes.b-.5)*cragGain*.91;
      }
      vec3 surveyColor=vec3(1.);
      float rough=.85;
      // Three projections of the same scanned face. Orient the large
      // fracture field along the slope and sample a closer, rotated patch
      // across its bedding. Keep the colour, roughness and normals paired.
      float cleavage=0.,fault=.5,runoff=.5;
      if(scanDetail>.0){
        vec3 slab=p*.094;
        slab.y+=.011*p.z+.008*p.x+.057*(weather.r-.5);
        vec2 A=slab.zy,B=slab.xz,C=slab.xy;
        vec3 large=w.x*texture2D(cliffAlbedo,A).rgb+w.y*texture2D(cliffAlbedo,B).rgb+w.z*texture2D(cliffAlbedo,C).rgb;
        vec2 U=texture2D(cliffNormal,A).rg-.5,W=texture2D(cliffNormal,B).rg-.5,V=texture2D(cliffNormal,C).rg-.5;
        vec3 tilt=w.x*vec3(.0,U.y,U.x)+w.y*vec3(W.x,.0,W.y)+w.z*vec3(V,.0);
        rough=w.x*texture2D(cliffRough,A).r+w.y*texture2D(cliffRough,B).r+w.z*texture2D(cliffRough,C).r;
        // A curved local coordinate follows the escarpment around the
        // river. Limit this blend to the surveyed side of the catchment.
        float bearing=atan(-p.x,-p.z);
        float station=96.*bearing;
        vec2 joint=vec2(station*.157+.023*p.y,p.y*.046+station*.007);
        vec3 depth=texture2D(grain,joint*vec2(.21,.074)).rgb;
        joint+=.168*(depth.bg-.5);
        vec2 fragment=mat2(.97,.28,-.21,1.49)*joint+vec2(.279,.693);
        vec3 broken=texture2D(cliffAlbedo,fragment).rgb;
        vec2 chips=texture2D(cliffNormal,fragment).rg-.5;
        float reach=smoothstep(.3,.9,1.-abs(N.y))*(1.-smoothstep(2.73,3.08,abs(bearing)));
        float jointMix=reach*(.27+.56*smoothstep(.21,.78,depth.r));
        vec3 outward=normalize(vec3(-p.z,0.,p.x));
        vec3 worn=outward*chips.x+vec3(0.,chips.y,0.);
        tilt=mix(tilt,worn,jointMix);
        surveyColor=mix(large,broken,jointMix);
        delta=.45*delta+1.61*(tilt-N*dot(N,tilt));
        fault=texture2D(grain,joint*vec2(.87,.59)).g;
        runoff=texture2D(grain,vec2(joint.x*.23+.046*depth.r,joint.y*.078)).r;
        float rack=.45*dot(large,vec3(.25,.53,.22))+.33*broken.g+.22*fault;
        cleavage=reach*smoothstep(.12,.49,.66-rack+.24*chips.x);
        soil*=1.-reach*(.24+.69*cleavage);
      }
      // Joints weather across the strike. Work in world metres and use
      // the measured surface normal map again at the smaller rock scale,
      // keeping lichen and cavity darkening locked to each other.
      vec2 dipUV=vec2(.74*p.x-.59*p.z+.28*p.y, p.y+.19*p.z-.131*p.x);
      vec2 scarp=dipUV*.39+.15*(thicket.rg-.5);
      vec3 breccia=texture2D(bedrock,scarp).rgb;
      vec2 plates=texture2D(fissures,scarp).rg-.5;
      vec3 splinter=texture2D(bedrock,mat2(.46,-.93,.76,.39)*scarp*2.46).rgb;
      float bedding=dot(breccia,vec3(.31,.54,.15));
      float fracture=dot(splinter,vec3(.32,.52,.16));
      float crack=smoothstep(.23,.62,.63*bedding+.37*fracture+.46*plates.x);
      float ledges=smoothstep(.09,.75,1.-abs(N.y));
      vec3 right=normalize(vec3(.74,.0,-.59));
      vec3 bevel=right*plates.x+vec3(0.,plates.y,0.);
      float contact=clamp(1.27-ao*.76-.59*crack,.0,1.);
      float moss=smoothstep(.17,.85,trees+.46*plates.y+.62*(thicket.b-.48)+contact*.19);
      float bare=ledges*(1.-.64*moss);
      delta+=.74*bare*(bevel-N*dot(N,bevel));
      vec3 face=normalize(N+(1.57-1.16*soil)*delta);
      float day=max(0.,dot(face,sunDir));
      float mineral=dot(stone,vec3(.31,.52,.17));
      // Cooler runoff in cracks and warm broken strata on exposed faces.
      vec2 fissure=vec2(.164*p.x-.113*p.z,.033*p.y+.012*p.x);
      float seep=texture2D(grain,fissure).g;
      float deposit=smoothstep(.24,.76,seep+.27*veins);
      vec3 limestone=mix(vec3(.637,.716,.72),vec3(.94,.921,.847),deposit)*mineral;
      stone=mix(limestone,stone,.16);
      stone=mix(stone,surveyColor*vec3(.82,.83,.85),scanDetail*.54);
      stone=stone*stone*(.49+.84*weather.g)*max(.12,1.+1.48*veins+.11*ledge);
      // Cool seepage under ledges and sun-bleached lips above them.
      stone*=mix(vec3(.83,.91,.94),vec3(1.27,1.18,1.04),runoff);
      stone*=.84+.41*fault-.47*cleavage;
      if(scan)stone*=clamp(-cover.y*1.63,.64,1.49);
      float grove=smoothstep(.22,.76,trees+.57*(thicket.r-.5)-.33*cleavage);
      soil=max(soil,.67*grove*smoothstep(.21,.78,weather.g+.26*delta.x));
      soil*=1.-.46*cleavage;
      leaf*=mix(vec3(.63,.72,.86),vec3(1.33,1.24,.89),grove);
      vec3 pigment=mix(stone,leaf*(.41+weather.g+.64*(thicket.r-.5)),soil);
      float cavity=smoothstep(-.42,.21,veins+.13*ledge);
      pigment*=.71+.34*cavity;
      pigment+=vec3(.032,.023,.011)*(1.-soil)*deposit*max(.0,ledge);
      float ice=snowCatch(p,face.y+.29*weather.r-.095,snowBed.z,weather.r);
      pigment=mix(pigment*(1.-.33*wet),vec3(.71,.79,.85),ice);
      float darkening=.24+.78*crack;
      vec3 flint=mix(vec3(.64,.71,.77),vec3(1.,.92,.78),deposit);
      vec3 strataColor=flint*breccia*(.32+.98*fracture);
      pigment=mix(pigment,strataColor,.53*bare*(1.-soil));
      pigment*=mix(1.,darkening*(.77+.6*fracture),.74*bare);
      // Avoid a single moss tint on wide, upright slabs. Keep mineral
      // strata visible through gaps between the low trees.
      pigment=mix(pigment,leaf*(.37+.81*fracture),moss*(.37+.38*contact)*(1.-.76*bare));
      pigment*=mix(vec3(1.),vec3(1.19,1.08,.935),bare*valleyAir.y*(1.-ice));
      float sunLeak=.19+.81*clamp(1.-contact*1.25,0.,1.);
      vec3 incident=diffuseSky(face)*(.068+.92*ao*ao)*(.76+.24*crack)
        +beam*(day*exposed)*mix(1.,sunLeak,bare)+landFill*(.19-.11*ao);

      float glint=max(.0,dot(face,normalize(sunDir+normalize(cameraPosition-p))));
      vec3 shine=beam*day*exposed*(1.-soil)*(1.-ice)*(.027+.19*wet)*(1.-rough)*pow(glint,47.-32.*rough);
      float recess=clamp(.54*cleavage+.33*(1.-cavity),0.,.8);
      vec3 overcast=skyFill*(.043+.078*max(0.,face.y));
      vec3 mineralFill=(1.-soil)*(.083+.17*max(.0,face.y))*skyFill;
      // Cool sky in a cleft, earth bounce on the exposed ledge. Keep
      // daylight and snow on the same horizon visibility as the cliff.
      vec3 returnLight=landFill*(.12+.27*max(.0,-face.y))*(1.-.75*recess);
      float stain=(1.-soil)*(1.-ice)*(.12+.21*wet)*recess;
      pigment*=mix(vec3(1.),vec3(.56,.73,.81),stain);
      rgb=pigment*(incident*(1.-.69*recess)+overcast+mineralFill*(1.-.72*recess)+returnLight)+shine;
      rgb+=beam*(1.-soil)*max(.0,day)*exposed*.039*(1.-cleavage);
      float skyGap=clamp(.53+.46*face.y+.21*ao-.32*recess,.05,1.);
      rgb+=pigment*vec3(.25,.21,.13)*valleyAir.y*skyGap*ao;
      // One broad band of bounced skylight near the basin. Preserve
      // shadow pockets below rock lips, not noisy individual texels.
      rgb+=vec3(.046,.049,.045)*valleyAir.y*bare*skyGap*ao*(.36+.64*fault);
    #endif
    float moist=.073*exp(-max(.0,p.y)*.16)*(1.-ao);
    // Preserve a low, cool return on the moonlit ridges when the
    // twilight exposure falls. Occluded ravines retain their depth.
    rgb+=optics.w*vec3(.0041,.009,.022)*(.22+.78*ao)*(.33+.67*max(0.,N.y));
    gl_FragColor=vec4(airPath(rgb*daylightGain,p,moist),alpha);
  }`;

async function prepare(raw){
  if(typeof Worker==='undefined')return expandSurvey(raw);
  let worker,timer;
  try{
    worker=new Worker(new URL('./valley-prep.js',import.meta.url),{type:'module'});
    return await new Promise((resolve,reject)=>{
      worker.onmessage=e=>resolve(e.data);
      worker.onerror=worker.onmessageerror=reject;
      timer=setTimeout(()=>reject(Error('Terrain preparation timed out')),18000);
      // Retain the compressed survey's decoded bytes for the fallback.
      const copy=raw.slice(0);
      worker.postMessage(copy,[copy]);
    });
  }catch{
    return expandSurvey(raw);
  }finally{
    clearTimeout(timer);worker?.terminate();
  }
}

// A telephoto lens often sees less than a tenth of the valley. Measure
// each rock/foliage sector in its own radial basis, and test the actual six
// frustum planes in that basis. The reflection, depth probe and foreground
// can use different off-axis cameras without sharing a visibility decision.
function surveyedMesh(g,mat,arcs){
  const mesh=sectorMesh(g,mat,arcs);
  const p=g.attributes.position.array,seen=new Uint8Array(p.length/3);
  const begin=[0],n=arcs.length;
  const boxes=arcs.map((ids,k)=>{
    begin.push(begin[k]+ids.length);
    if(!ids.length)return null;
    const first=3*ids[0];
    const r=Math.max(.001,Math.hypot(p[first],p[first+2]));
    const sn=p[first]/r,cs=p[first+2]/r;
    const box=new THREE.Box3(),v=new THREE.Vector3();
    for(let i=0;i<ids.length;i++){
      const index=ids[i];
      if(seen[index]===k+1)continue;
      seen[index]=k+1;
      const off=3*index,x=p[off],z=p[off+2];
      box.expandByPoint(v.set(x*cs-z*sn,p[off+1],x*sn+z*cs));
    }
    box.expandByScalar(.24);
    return {sn,cs,lo:box.min,hi:box.max};
  });
  const planes=new THREE.Frustum(),clip=new THREE.Matrix4();
  function touches(box){
    if(!box)return false;
    const {sn,cs,lo,hi}=box;
    for(const plane of planes.planes){
      const normal=plane.normal;
      const x=normal.x*cs-normal.z*sn,z=normal.x*sn+normal.z*cs,y=normal.y;
      if(x*(x>0?hi.x:lo.x)+y*(y>0?hi.y:lo.y)+z*(z>0?hi.z:lo.z)+plane.constant<0)return false;
    }
    return true;
  }
  mesh.onBeforeRender=function(_,scene,camera){
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(this.matrixWorld);
    planes.setFromProjectionMatrix(clip);
    let first=-1,last=-1,gap=0,start=0;
    for(let k=0;k<n;k++)if(touches(boxes[k])){
      if(first<0)first=k;
      else if(k-last-1>gap){gap=k-last-1;start=k}
      last=k;
    }
    if(first<0){g.setDrawRange(0,0);return}
    if(first+n-last-1>gap){gap=first+n-last-1;start=first}
    // Drop just the largest invisible arc. The doubled index buffer keeps
    // every remaining triangle in a single draw, including the north seam.
    const end=start+n-gap;
    g.setDrawRange(begin[start],begin[end%n]+(end>=n?begin[n]:0)-begin[start]);
  };
  return mesh;
}

export async function valley(u,dispose){
  const [raw,stone,norm]=await Promise.all([rawSurvey('valley-v4.dat'),photo('karst-color.jpg'),photo('karst-normal.jpg')]);
  const data=await prepare(raw);
  if(u.bankStone){u.bankStone.value=stone;u.bankVeins.value=norm}
  const {N,M,pos,zone,illum,normal,arcs,st,P,Z,V,T,A}=data;
  let seed=data.seed;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const sectors=()=>Array.from({length:48},()=>[]);
  function surface(arcs,p,ab,L,tuft){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(p,3));
    g.setAttribute('zone',new THREE.BufferAttribute(ab,2));
    g.setAttribute('direct',new THREE.BufferAttribute(L,3,true));
    const mat=new THREE.ShaderMaterial({uniforms:{...u,bedrock:{value:stone},fissures:{value:norm}},
      defines:tuft?{GROVES:1}:{},alphaToCoverage:tuft,side:THREE.DoubleSide,vertexShader,fragmentShader});
    dispose.push(g,mat);
    const obj=surveyedMesh(g,mat,arcs);
    obj.name=tuft?'Hillside copses':'Karst catchment';
    if(!tuft)g.setAttribute('normal',new THREE.BufferAttribute(normal,3));
    return obj;
  }
  const ground=surface(arcs,pos,zone,illum,false);
  dispose.push(stone,norm);
  const forest=surface(st,P,Z,V,true);
  forest.geometry.setAttribute('crown',new THREE.BufferAttribute(T,3));
  forest.geometry.setAttribute('normal',new THREE.BufferAttribute(A,3));
  // Attach outcrop scans to the steepest visible face below the skyline.
  // Inset every boundary into the exact supporting triangle. The cliff and
  // the catchment share a shadow pass even when the survey arrives last.
  ground.dress=scan=>{
    const V=[],Z=[],L=[],buckets=sectors();
    const ease=x=>THREE.MathUtils.smoothstep(x,0,.18);
    const height=k=>pos[k*3+1];
    const pitch=101/(M-1);
    for(let h=0;h<58;h++){
      const angle=h>=42?.975+.081*(h-42)+.023*Math.cos(h*3.18):
        h<12?.376+.091*h:.13+(h-12)*.206;
      const i=Math.floor(angle*N/(2*Math.PI));
      const r=i%N;
      let peak=0,j=0,best=-1;
      // Prefer a nearby crest if a higher, more distant slope sits behind it.
      for(let k=12;k<M-1;k++){
        const y=height(k*N+r),rise=y/(70+pitch*k);
        if(rise>peak){peak=rise;j=k}
      }
      if(peak<.066)continue;
      const depth=h>=42?4+Math.floor(6*rand()):8+Math.floor(7*rand());
      let root=Math.max(4,j-depth);
      for(let k=Math.max(4,j-24);k<=j-6;k++){
        const dy=height(Math.min(j,k+depth)*N+r)-height(k*N+r);
        const score=dy+.32*(k-j);
        if(score>best){best=score;root=k}
      }
      const upper=Math.min(j+1,root+depth+1);
      const {points,indices}=scan[h%2],base=V.length/3;
      const bytes=new Uint8Array(points.buffer,points.byteOffset,points.byteLength);
      const width=h>=42?13+rand()*23:27+rand()*44,slope=rand()*.46-.236;
      const phase=angle*181.41;
      const hand=h%3===0?-1:1;
      for(let k=0;k<points.length;k+=4){
        const x=points[k]/30000,y=points[k+1]/31000,z=points[k+2]/30000;
        const cut=.034*Math.cos(5.24*y+3.78*x+phase)+.057*Math.sin(5.9*x+2.6*y+phase);
        const col=i+width*(x*hand+slope*(y-.5)+cut);
        const row=Math.min(M-1.001,Math.max(0,root+(upper-root)*(y+cut*.44+.163*x*Math.cos(phase))));
        const left=Math.floor(col),bottom=Math.floor(row),dx=col-left,dz=row-bottom;
        const a=bottom*N+(left+N)%N,b=bottom*N+(left+N+1)%N;
        const weight=Math.max(0,dx+dz-1);
        const at=(list,stride,key)=>(1-dx-dz+weight)*list[a*stride+key]+(dx-weight)*list[b*stride+key]+
          (dz-weight)*list[(a+N)*stride+key]+weight*list[(b+N)*stride+key];
        const border=ease(Math.min(.49-Math.abs(x),y,1-y));
        const mask=h%2?border*ease(Math.min(.86-y-.49*x,.66+x+y)):border;
        const lip=(.59+3.57*z+.13*y)*(.82+.25*Math.cos(phase))*(h>=42?.69:1);
        const extent=lip*mask-.38*(1-mask);
        const u=2*Math.PI*col/N;
        V.push(at(pos,3,0)+extent*Math.sin(u),at(pos,3,1)+extent*.44,at(pos,3,2)+extent*Math.cos(u));
        Z.push(at(zone,2,0),-.12-.68*bytes[k*2+6]/255);
        L.push(at(illum,3,0),at(illum,3,1),at(illum,3,2));
      }
      const strip=buckets[Math.floor(r*48/N)];
      for(let k=0;k<indices.length;k+=3){
        const p=indices[k]+base,q=indices[k+1]+base,s=indices[k+2]+base;
        strip.push(p,hand===1?s:q,hand===1?q:s);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));
    g.setAttribute('zone',new THREE.Float32BufferAttribute(Z,2));
    g.setAttribute('direct',new THREE.Uint8BufferAttribute(L,3,true));
    const obj=sectorMesh(g,ground.material,buckets);
    obj.name='Exposed limestone';
    g.computeVertexNormals();
    return obj;
  };
  return [ground,forest];
}
