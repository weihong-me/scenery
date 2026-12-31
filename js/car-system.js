import {windowRain,glassRain,filmUniforms} from './window-rain.js';
import {loadWorkshop,milledSpokes,installParts} from './workshop.js';
import {paneFor,panes,glassOptics,orderQuarters} from './glazing.js';
import {carriageLight} from './practicals.js';
import {GROUND,SHORE} from './site.js';
import { MeshoptDecoder } from '../vendor/meshopt/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {refineAccessories} from './vehicle-detail.js';
import {finishPanels} from './panel-curves.js';
import {prepare,fleetWheels,trimFleet} from './fleet-surfaces.js';
import {applyTransport,vehicleTransfer} from './car-light.js';
import {noon,dusk,quay} from './radiance.js';
import * as THREE from 'three';
import { wheelTypes, spokeSet } from './wheels.js';

// Colour estimates for the exterior view through tinted glass, in sRGB.
// Each finish has a seat centre, side bolster, dashboard and console tone.
const trims={
  blue:  [0x334966,0x25364d,0x182436,0x25364b],
  jade:  [0xc3c1b9,0x526d66,0x23342f,0x637b72],
  iris:  [0xccc6ce,0x897595,0x352d40,0x897895],
  coral: [0xd96841,0xad4829,0x231e22,0xae4c2e]
};

export const PAINT_PRESETS = {
  titanium: {
    name: '钛金属色',
    hex: '#a5a4a7',
    swatch: '#a5a4a7',
    metalness: 0.79,
    roughness: 0.215,
    clearcoat: 0.86,
    clearcoatRoughness: 0.13,
  },
  emerald: {
    name: '宝石绿',
    hex: '#078641',
    swatch: '#238e3e',
    metalness: 0.58,
    roughness: 0.23,
    clearcoat: 0.8,
    clearcoatRoughness: 0.13,
  },
  indigoGreen: {
    name: '靛石绿',
    hex: '#033d3c',
    swatch: '#044740',
    metalness: 0.68,
    roughness: 0.22,
    clearcoat: 0.82,
    clearcoatRoughness: 0.14,
  },
  cherryRed: {
    name: '车厘子红',
    hex: '#8c001c',
    swatch: '#a30113',
    metalness: 0.62,
    roughness: 0.2,
    clearcoat: 0.88,
    clearcoatRoughness: 0.12,
  },
  volcano: {
    name: '火山灰',
    hex: '#434349',
    swatch: '#505256',
    metalness: 0.78,
    roughness: 0.27,
    clearcoat: 0.74,
    clearcoatRoughness: 0.16,
  },
  champagnePink: {
    name: '流金粉',
    hex: '#e5c1c6',
    swatch: '#ecc8cb',
    metalness: 0.62,
    roughness: 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.13,
  },
  sunsetViolet: {
    name: '霞光紫',
    hex: '#967a96',
    swatch: '#967a96',
    metalness: 0.66,
    roughness: 0.23,
    clearcoat: 0.82,
    clearcoatRoughness: 0.14,
  },
  pearlWhite: {
    name: '珍珠白',
    hex: '#e4e7ee',
    swatch: '#e4e6eb',
    metalness: 0.26,
    roughness: 0.19,
    clearcoat: 0.92,
    clearcoatRoughness: 0.1,
  },
};

function classifyMesh(meshName, matName, worldCenterZ) {
  const mn = (matName || '').toLowerCase();
  const n = ((meshName || '') + ' ' + mn).toLowerCase();

  // Check exact body paint material FIRST so CarPaint_YU7 and carPaint_10 always map to paint
  if (mn.startsWith('carpaint')) return 'paint';
  if (mn === 'windows' || mn === 'd_glass' || n.includes('carglass') || n.includes('carroof')) {
    return 'glass';
  }
  if (n.includes('carplate')) return 'badge';
  if (n.includes('carlight_backbulb') || (n.includes('carlight_bulb') && worldCenterZ < -0.5)) {
    return 'taillight';
  }
  if (mn === 'car_l' || n.includes('carlight')) {
    return worldCenterZ < -0.5 ? 'taillight' : 'headlight';
  }
  if (
    n.includes('caliper') ||
    n.includes('tyre') ||
    n.includes('rim') ||
    n.includes('disk') ||
    n.includes('wheel') ||
    n.includes('scuffplate') ||
    n.includes('brake')
  ) {
    return 'wheel';
  }
  if (
    n.includes('xiaomi') ||
    n.includes('logo') ||
    mn === 'alum' ||
    n.includes('lidar') ||
    n.includes('radar')
  ) {
    return 'badge';
  }
  if (
    n.includes('int_door') ||
    n.includes('int_') ||
    n.includes('yu7lambert272') ||
    n.includes('carinternal')
  ) {
    return 'interior';
  }
  return 'trim';
}

function reverseWinding(index){
  for(let i=0;i<index.count;i+=3){
    const b=index.getX(i+1);
    index.setX(i+1,index.getX(i+2));
    index.setX(i+2,b);
  }
  index.needsUpdate=true;
}
// The 3.8 × 6.6 m plane uses +Z down the canvas. Keep the tyre cores
// and softer underbody occlusion in one draw call.
// Modelled width is authoritative for imported wheels. The configurable YU7
// actually resizes the tyre carcass, so take its selected front/rear sizes.
function footprint(tyres,spec){
  const c=document.createElement('canvas');
  c.width=760;c.height=1320;
  const g=c.getContext('2d');
  function oval(x,z,w,h,core,alpha){
    g.setTransform(w*200,0,0,h*200,380+x*200,660+z*200);
    const ramp=g.createRadialGradient(0,0,core,0,0,1);
    ramp.addColorStop(0,'rgba(0,0,0,'+alpha+')');
    ramp.addColorStop(.48+.52*core,'rgba(0,0,0,'+alpha*.53+')');
    ramp.addColorStop(1,'transparent');
    g.fillStyle=ramp;g.fillRect(-1,-1,2,2);
  }
  // Feather the long sill separately from the wider sky occlusion.
  // Nested, rounded footprints approximate the loss of open sky under
  // the battery tray. Taper the ends towards the two narrow bumpers.
  oval(0,0,1.76,3.23,.36,.38);
  g.setTransform(200,0,0,200,380,660);
  for(let i=16;i>=0;i--){
    const t=i/16,w=.741+.57*t,z=1.51+.72*t;
    g.beginPath();
    for(const side of [1,-1]){
      g.lineTo(side*w,-side*z);
      g.quadraticCurveTo(side*(w+.043),0,side*w,side*z);
      g.bezierCurveTo(side*w,side*(z+.34),-side*w,side*(z+.34),-side*w,side*z);
    }
    g.fillStyle='rgba(0,0,0,'+(.175*(1-t)**1.5)+')';
    g.fill();
  }
  for(const z of [-1.44,1.44])oval(0,z,1.21,1.19,.41,.61);
  for(const wheel of tyres){
    const {centerX:x,z}=wheel;
    const width=spec?parseInt(z<0&&spec.rear||spec.front,10)/1000:wheel.width;
    const half=wheel.halfWidth=THREE.MathUtils.clamp(width*.5,.087,.195);
    oval(x,z,.43,.57,.13,.56);
    oval(x,z,half+.16,.37,.34,.92);
    oval(x,z,half+.066,.202,.54,1);
    oval(x,z,half+.026,.142,.63,.99);
    g.setTransform(200,0,0,200,380+x*200,660+z*200);
    g.fillStyle='#000';
    g.fillRect(-half,-.078,2*half,.156);
  }
  return new THREE.CanvasTexture(c);
}

function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 16, cx, cx, cx);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.88)');
  grad.addColorStop(0.58, 'rgba(0, 0, 0, 0.85)');
  grad.addColorStop(0.78, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Project moulded markings onto each sidewall in metres, independent of the
// source tyre UVs. Model-space centres follow the car during transitions.
function createSidewallTexture(sizeText) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#aaa';
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.translate(512, 512);
  for (const radius of [351, 361, 368, 450, 457, 473]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = '#585858';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = '#777';
    ctx.fillRect(0, -473, 2, 12);
    ctx.rotate(Math.PI / 120);
  }
  ctx.textAlign = 'center';
  ctx.font = 'bold italic 32px Arial';
  const michelin=sizeText.endsWith('21');
  const model=michelin?'PRIMACY 5 ENERGY':'iON evo SUV';
  for (const [text,angle] of [[michelin?'MICHELIN':'HANKOOK',-.265],[model,michelin?.46:.37],
    [sizeText,1.58],[michelin?'MICHELIN':'HANKOOK',Math.PI-.265],
    [model,Math.PI+(michelin?.46:.37)],['EV • RADIAL',-1.6]]) {
    ctx.font=text===sizeText?'bold 29px Arial':text.length>9?'italic bold 25px Arial':'italic 900 34px Arial';
    ctx.save();
    const step=text.length>9?.046:.066;
    ctx.rotate(angle-.5*step*(text.length-1));
    for (const letter of text) {
      ctx.fillStyle = '#ddd';
      ctx.fillText(letter, 1, -425);
      ctx.fillStyle = '#454545';
      ctx.fillText(letter, 0, -423);
      ctx.rotate(step);
    }
    ctx.restore();
  }
  for(const angle of [.94,2.15,4.08,5.24]){
    ctx.save();ctx.rotate(angle);
    for(let j=0;j<33;j++){
      ctx.fillStyle=j%3?'#737373':'#505050';
      ctx.fillRect(0,-430,1.65,29-j*.36);ctx.rotate(.0085);
    }
    ctx.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 4;
  return map;
}

function createWheelCapTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;

  // Dark metallic obsidian center hubcap
  const g = ctx.createRadialGradient(c, c - 18, 12, c, c, c);
  g.addColorStop(0, '#2a2f38');
  g.addColorStop(0.65, '#12151b');
  g.addColorStop(1, '#0a0c10');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(c, c, c - 2, 0, Math.PI * 2);
  ctx.fill();

  const metal=ctx.createLinearGradient(0,20,0,230);
  metal.addColorStop(0,'#fcfcfe');
  metal.addColorStop(.54,'#bfc3cd');
  metal.addColorStop(1,'#818a99');
  ctx.fillStyle=metal;
  ctx.beginPath();ctx.roundRect(32,32,192,192,61);ctx.fill();
  ctx.fillStyle='#15181f';
  ctx.fill(new Path2D('M62 164V93H119Q151 93 151 122V164H132V124Q132 111 117 111H81V164ZM98 122H116V164H98ZM167 93H186V164H167Z'));

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// The horizon follows world up even when the camera tilts. Share the
// lightweight plates with the waterfront, including during 4K capture.
const waterfrontProbe=carriageLight+`
  // Frost starts at the panel seams and the upper shoulder of the glass.
  // Both glazing and paint sample the same field in metres.
  float crystalHash(vec2 p){
    vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
    h+=dot(h,h.yzx+33.33);
    return fract((h.x+h.y)*h.z);
  }
  float crystal(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(crystalHash(i),crystalHash(i+vec2(1,0)),f.x),
      mix(crystalHash(i+vec2(0,1)),crystalHash(i+vec2(1)),f.x),f.y);
  }
  float adhesion(vec3 p,vec3 n,float load,float glass){
    float flank=smoothstep(.48,.88,abs(n.x));
    vec2 coords=mix(vec2(p.z+p.y*.19,p.x+p.y*.39),vec2(p.z,p.y*1.16),flank);
    float field=.53*crystal(coords*10.1)+.32*crystal(coords*48.)+.15*crystal(coords*151.);
    float face=clamp(n.y,.0,1.);
    float reach=face+.086*glass*smoothstep(.93,1.56,p.y);
    float edge=.72*load+reach*.735+.53*(field-.5)-.995;
    if(glass>.5&&flank>.0){
      float sill=1.-smoothstep(.98,1.14,p.y);
      float rim=smoothstep(1.21,1.52,p.y);
      float frame=.69*load+.39*rim+.29*sill+.34*face+.63*(field-.5)-1.;
      edge=mix(edge,frame,flank);
    }
    return smoothstep(-.08,.11,edge)*smoothstep(.53,.81,p.y)*smoothstep(.005,.12,load);
  }
  uniform vec4 skyEnergy[4];
  uniform vec3 skySources[4];
  // Broad solid-angle return from glowing dust around the sharper stars.
  // Retain the separate colours of overlapping bursts across curved panels.
  vec3 fireworksFill(vec3 ray,vec3 normalDir){
    vec3 fill=vec3(0.);
    for(int i=0;i<4;i++){
      vec3 pos=skySources[i];
      vec3 dir=pos*inversesqrt(max(1.,dot(pos,pos)));
      float spec=clamp(dot(ray,dir),0.,1.);
      float face=max(0.,dot(normalDir,dir));
      float response=.15*pow(spec,31.)+.054*pow(spec,6.)+.019*face;
      fill+=skyEnergy[i].rgb*response;
    }
    return fill;
  }

  uniform sampler2D practicalMap;
  uniform vec4 movingLight;
  uniform vec3 coaches[5],irradiance[9];
  vec3 diffuseSky(vec3 v){
    vec3 e=irradiance[0]+irradiance[1]*v.x+irradiance[2]*v.y+irradiance[3]*v.z;
    e+=irradiance[4]*v.x*v.y+irradiance[5]*v.y*v.z+irradiance[6]*v.z*v.x;
    return clamp(e+irradiance[7]*(v.x*v.x-v.z*v.z)+irradiance[8]*(3.*v.y*v.y-1.),.095,2.86);
  }
  float dapple(vec3 point){
    vec2 q=vec2(.19*point.z-.075*point.x,.068*point.x-.21*point.y)+vec2(.58,.62);
    q+=vec2(.024*shotCue.z+.009*sin(1.76*shotCue.w+point.y),.008*sin(shotCue.w*.62));
    float leaf=textureLod(practicalMap,q,3.52).r;
    return (1.-smoothstep(.095,.46,leaf))*smoothstep(-.78,1.29,point.z);
  }
  uniform float studio;
  uniform sampler2D landscape,nightView,banksMap,bankDistances;
  uniform vec4 crownCenters;
  uniform sampler2D reflectedClouds,reflectedPlaza;
  uniform float plazaGain;
  uniform float radianceReady;
  uniform vec3 cloudLight;
  uniform vec3 siteSun;
  uniform samplerCube nearby,canopyPrior;
  uniform float canopyProgress;
  vec4 treeReflection(vec3 dir,float lod){
    vec4 now=textureLod(nearby,dir,lod);
    if(canopyProgress>=1.)return now;
    return mix(textureLod(canopyPrior,dir,lod),now,canopyProgress);
  }
  uniform float probeWeight;
  uniform bool bankReady;
  uniform vec3 conditions,skyTint;
  uniform vec2 shoreAir;
  // Evaluate small beads in vehicle space. A random centre remains at
  // least its own radius from the cell bounds. No UV seams on the bonnet
  // or side window and no projected lines on faces parallel to an axis.
  vec4 rainBead(vec3 p,vec3 surface,float rate){
    vec3 cell=floor(p*rate);
    vec3 key=fract(cell*vec3(.1031,.103,.0973));
    key+=dot(key,key.zxy+33.33);
    vec3 u=fract((key.xxy+key.yxx)*key.zyx);
    float r=.088+.197*pow(fract(dot(u,vec3(11.23,17.34,5.86))),1.65);
    vec3 q=(fract(p*rate)-mix(vec3(r),vec3(1.-r),u))/r;
    float d2=dot(q,q);
    float extent=.39*rate*(length(dFdx(p))+length(dFdy(p)))/r;
    float footprint=clamp(extent,.067,.96);
    float profile=1.-smoothstep(1.-footprint,1.+footprint,d2);
    vec3 deflect=q-dot(q,surface)*surface;
    // Below one sensor pixel the water contributes to film roughness only.
    profile*=1.-smoothstep(.47,1.55,extent);
    return vec4(deflect*profile,profile);
  }
  // Ray hit on a fixed elliptical studio cyclorama, in vehicle metres.
  // Both transparent panes and opaque parts see exactly the same fixtures.
  vec3 studioBanks(vec3 p,vec3 r){
    vec2 u=p.xz*vec2(.217,.154),v=r.xz*vec2(.217,.154);
    float a=max(.0001,dot(v,v)),b=dot(u,v);
    float t=(sqrt(max(.0,b*b+a*(1.-dot(u,u))))-b)/a;
    vec3 hit=p+t*r;
    float side=smoothstep(.45,3.67,abs(hit.x));
    float height=hit.y-2.74+.12*hit.z-.47*(1.-side);
    float lip=1.-smoothstep(.043,.243,abs(height+.12));
    float broad=1.-smoothstep(.12,1.59,abs(height-.39));
    float end=1.-smoothstep(.19,.92,abs(hit.y-3.96-.095*hit.x));
    float base=1.-smoothstep(.04,.49,abs(hit.y-.39-.067*hit.z));
    vec2 roof=p.xz+r.xz*((5.73-p.y)/max(.05,r.y));
    float ceiling=(1.-smoothstep(.33,1.42,abs(abs(roof.x)-2.67)))
      *(1.-smoothstep(3.9,6.2,abs(roof.y)))*smoothstep(.4,.78,r.y);
    float center=1.-smoothstep(3.7,6.25,abs(hit.z+.61));
    vec3 light=vec3(1.,.965,.912)*(lip*1.32+broad*.29)*(.32+.68*center);
    light+=vec3(.89,.931,1.)*(.26*ceiling+.34*end*(1.-side)+.091*base);
    float strip=(1.-smoothstep(.05,.55,abs(hit.y-3.54+.089*hit.z)))*side;
    light+=vec3(.92,.976,1.)*strip*(.69+.68*center);
    return light;
  }
  vec3 studioReflection(vec3 worldRay){
      float elevation=worldRay.y;
      // A pair of broad photographic strip boxes with feathered edges.
      float soft=1.-smoothstep(.022,.15,abs(elevation-.42-.07*worldRay.x));
      float edge=1.-smoothstep(.008,.055,abs(elevation-.12+.035*worldRay.z));
      float ceiling=1.-smoothstep(.047,.145,abs(elevation-.72+worldRay.z*.13));
      float gate=smoothstep(-.82,-.49,worldRay.z)*(1.-smoothstep(.43,.83,worldRay.z));
      float rim=1.-smoothstep(.012,.052,abs(worldRay.x+.81));
      return vec3(1.07,1.04,1.)*soft*(.51+.41*worldRay.z)+vec3(.28,.41,.64)*edge
        +vec3(.69,.85,.99)*ceiling*gate+vec3(.51,.67,.85)*rim*max(0.,elevation);
  }
  vec3 waterfrontReflection(vec3 ray,vec3 worldRay,float lod,vec3 eyeToSurface){
    float elevation=worldRay.y;
    vec2 at=vec2(.5+.475*worldRay.x,.492+.46*elevation);
    if(bankReady){
      float longitude=atan(worldRay.x,worldRay.z);
      at.x=.46+.137*sin(longitude*3.)+.048*cos(longitude*2.);
      at.y=mix(at.y,.733+.235*max(0.,elevation),smoothstep(-.045,.055,elevation));
    }
    float level=lod+.76*shoreAir.x-.44*conditions.y;
    vec3 c=vec3(0.);
    if(conditions.x<1.)c=textureLod(landscape,at,level).rgb;
    if(conditions.x>.001)c=mix(c,textureLod(nightView,at,level).rgb,conditions.x);
    if(bankReady){
      // The old fallback plates depict another camera and should never be
      // projected on finished doors. Horizon detail comes from the live bank.
      vec3 ground=mix(vec3(.182,.156,.129),vec3(.093,.127,.172),skyTint.z);
      ground=mix(ground,vec3(.58,.67,.77),conditions.z*.74);
      ground*=1.-.48*conditions.y;
      ground=mix(ground,vec3(.016,.023,.048),conditions.x);
      c=mix(ground,cloudLight*.61,smoothstep(-.076,.078,elevation));
    }
    // Project downward specular rays onto the actual deck. This keeps the
    // luminous inlay in the same place on the door and on the pavement.
    if(elevation<-.03){
      vec3 origin=cameraPosition-(vec4(eyeToSurface,0.)*viewMatrix).xyz;
      vec2 hit=origin.xz+(vec4(ray,0.)*viewMatrix).xz*((${GROUND}-origin.y)/elevation);
      float radius=length(hit);
      if(bankReady&&radius<12.){
        float light=1.-smoothstep(10.,12.,radius);
        vec2 coord=mat2(.346,.047,-.047,.346)*hit;
        vec3 sampleStone=textureLod(reflectedPlaza,coord,clamp(2.4+lod*.8+radius*.22,3.,8.)).rgb;
        float value=dot(sampleStone,vec3(.31,.51,.18));
        c*=1.+light*plazaGain*(clamp(2.63*value-.23,.42,1.5)-1.);
        // Partial shade under the sills and tires breaks up the reflected ground.
        c*=.43+.57*smoothstep(.85,2.6,length(hit*vec2(.65,1.)));
        c*=.86+.14*smoothstep(.19,.81,abs(sin(dot(hit,vec2(.83,1.57)))));
      }
      float seam=abs(radius-5.72);
      float soft=.054+.025*lod;
      float band=1.-smoothstep(.0,soft,seam);
      c+=skyTint.z*vec3(.035,.54,1.)*band*(.08+.66*conditions.x);
      if(skyTint.z<.5&&radius>5.7&&radius<7.5){
        float angle=atan(hit.y,hit.x);
        float bed=smoothstep(.08,.55,sin(5.*angle+.53)+.46*cos(9.*angle));
        c*=1.-.44*bed*(1.-smoothstep(.22,.76,abs(radius-6.57)));
      }
    }
    if(bankReady&&elevation>.0){
      vec2 skyUV=vec2(.5+atan(worldRay.x,worldRay.z)*.15915494,
        asin(clamp(elevation,.0,1.))*.63661977);
      vec3 deck=textureLod(reflectedClouds,skyUV,max(.27,.74*lod-1.27)).rgb;
      // Follow the live cloud columns. Reflections drift with the same
      // wind as the water even between the costlier PMREM refreshes.
      vec3 clear=cloudLight*mix(vec3(1.26,1.15,1.),vec3(.29,.53,.94),sqrt(elevation));
      vec3 veil=cloudLight*(.46+1.77*deck.g*deck.g);
      vec3 dynamicSky=mix(clear,veil,deck.r);
      if(radianceReady>.5)dynamicSky=4.*deck*deck*mix(vec3(1.),vec3(.027,.058,.126),conditions.x);
      c=mix(c,dynamicSky,smoothstep(.015,.23,elevation)*(.72-.31*conditions.x));
    }
    if(bankReady){
      float align=clamp(dot(worldRay,siteSun),0.,1.);
      float shaft=pow(align,116.)+.49*pow(align,14.);
      c+=vec3(.86,.61,.35)*shaft*(1.-conditions.x)*(1.-shoreAir.x);
    }
    // This capture is already lit. Composite after applying sky tint to the
    // fallback image to avoid applying dusk and fog twice to the buildings.
    c*=mix(vec3(1.),vec3(1.34,.78,.53),skyTint.x*(1.-radianceReady));
    c*=1.-.30*shoreAir.x-.31*shoreAir.y;
    if(bankReady&&abs(elevation)<.39){
      vec3 origin=cameraPosition-(vec4(eyeToSurface,0.)*viewMatrix).xyz-vec3(0.,.98,0.);
      vec3 d=worldRay+origin/76.;
      float side=0.,forward=1.,lateral=0.;
      if(abs(d.x)>abs(d.z)){
        side=d.x>0.?1.:3.;forward=abs(d.x);lateral=d.x>0.?d.z:-d.z;
      }else{
        side=d.z<0.?0.:2.;forward=abs(d.z);lateral=d.z<0.?d.x:-d.x;
      }
      vec2 local=.5+.5*vec2(lateral,d.y*2.4)/forward;
      vec2 atBank=vec2((side+clamp(local.x,.003,.997))*.25,clamp(local.y,.007,.993));
      // Correct the first horizon estimate with the actual per-texel
      // projected Z of the four shore captures (near 5, far 205).
      float z=textureLod(bankDistances,atBank,0.).x;
      float axial=1025./(205.-z*200.);
      float offset=(1./axial-1./(76.*forward));
      float dx=abs(d.x)>abs(d.z)?sign(d.x)*origin.z:-sign(d.z)*origin.x;
      float dz=abs(d.x)>abs(d.z)?sign(d.x)*origin.x:sign(d.z)*origin.z;
      vec2 shift=.5*offset*(vec2(dx,origin.y*2.4)-dz*(2.*local-1.));
      local=clamp(local+shift*(1.-step(.9999,z)),vec2(.003,.007),vec2(.997,.993));
      atBank=vec2((side+local.x)*.25,local.y);
      float rough=clamp(.11+1.14*(lod-2.42)+.44*shoreAir.x-.19*conditions.y,.08,2.32);
      vec2 pad=exp2(ceil(rough))/(vec2(textureSize(banksMap,0))*vec2(.25,1.));
      local=clamp(local,pad,1.-pad);
      atBank=vec2((side+local.x)*.25,local.y);
      vec4 bank=textureLod(banksMap,atBank,rough);
      float blend=1.-smoothstep(.28,.39,abs(elevation));
      c=mix(c,c*(1.-bank.a)+bank.rgb,blend*.93);
    }
    if(probeWeight>.01){
      vec3 direction=(vec4(ray,0.)*viewMatrix).xyz;
      vec3 origin=cameraPosition-(vec4(eyeToSurface,0.)*viewMatrix).xyz-vec3(0.,.98,0.);
      // Select a finite crown by the reflected ray's azimuth. The two
      // trees stand at different distances on the city and lake decks.
      vec2 side=dot(direction.xz,crownCenters.xy-crownCenters.zw)>0.?crownCenters.xy:crownCenters.zw;
      float radius=max(4.,length(side)-.37);
      float height=2.56*direction.y;
      radius=sqrt(radius*radius+height*height);
      float along=dot(origin,direction);
      float reach=sqrt(max(.01,radius*radius-dot(origin,origin)+along*along))-along;
      // Never resolve individual texels of a wind-driven branch in the
      // paint. Preserve the broad shape across discrete probe updates.
      vec4 closeView=treeReflection(origin+reach*direction,clamp(lod-1.39,1.14,3.1));
      c=c*(1.-probeWeight*closeView.a)+probeWeight*closeView.rgb;
    }
    if(movingLight.w>.001){
      vec3 target=movingLight.xyz-cameraPosition+(vec4(eyeToSurface,0.)*viewMatrix).xyz;
      vec3 delta=worldRay-normalize(target);
      delta.y*=mix(1.5,4.,skyTint.z);
      float spot=1.-smoothstep(.009,.105+.008*lod,length(delta));
      if(skyTint.z<.5)c+=spot*movingLight.w*vec3(1.4,.36,.055);
      else{
        vec3 start=cameraPosition-(vec4(eyeToSurface,0.)*viewMatrix).xyz;
        float blur=.068+.081*lod;
        for(int j=0;j<5;j++){
          vec3 center=coaches[j];
          vec3 n=normalize(vec3(center.x,0.,center.z));
          vec3 b=center-start;
          float along=dot(n,b)/max(.05,dot(n,worldRay));
          vec3 d=worldRay*along-b;
          float x=dot(d,vec3(-n.z,0.,n.x));
          float sill=1.-smoothstep(.146,.216+blur,abs(d.y));
          float envelope=1.-smoothstep(2.16,2.57+blur,abs(x));
          float mullion=abs(fract(x/.569+.5)-.5);
          float panes=1.-.58*smoothstep(.29,.48,mullion);
          c+=vec3(1.8,1.04,.47)*panes*envelope*sill*movingLight.w;
        }
      }
    }
    return c;
  }
  vec3 reflectedView(vec3 ray,float lod,vec3 eyeToSurface){
    vec3 worldRay=(vec4(ray,0.)*viewMatrix).xyz;
    vec3 rgb=vec3(0.);
    if(studio>.5) rgb=studioReflection(worldRay);
    else rgb=waterfrontReflection(ray,worldRay,lod,eyeToSurface);
    return rgb;
  }
`;

export class YU7System {
  constructor(parentScene) {
    this.landscape = { value:null };
    this.nightView={value:null};
    this.nearby={value:null};
    this.canopyPrior={value:null};this.canopyProgress={value:1};
    this.banksMap={value:null};
    this.bankDistances={value:null};
    this.crownCenters={value:new THREE.Vector4()};
    this.reflectedPlaza={value:null};this.plazaGain={value:0};
    this.reflectedClouds={value:null};this.radianceReady={value:0};
    this.cloudLight={value:new THREE.Vector3()};
    this.deckLight={value:new THREE.Vector3()};
    this.bankGI={value:null};
    this.bankReady={value:false};
    this.siteSun={value:new THREE.Vector3(0,1,0)};
    this.probeWeight={value:0};
    this.irradiance={value:new Float32Array(27)};
    this.coaches={value:new Float32Array(15)};
    this.shoreAir={value:new THREE.Vector2()};
    this.skyLight = { value:null };
    this.unlitSky=Array.from({length:4},()=>new THREE.Vector4(0,0,0,0));
    this.unlitSources=Array.from({length:4},()=>new THREE.Vector3());
    this.skyEnergy={value:this.unlitSky};
    this.skySources={value:this.unlitSources};
    this.conditions={value:new THREE.Vector3()};
    this.canopy={value:null};
    this.sunPatch={value:new THREE.Vector3()};
    this.shotCue={value:new THREE.Vector4()};
    this.practicalMap={value:null};
    this.movingLight={value:new THREE.Vector4()};
    this.studio={value:0};
    this.skyTint={value:new THREE.Vector3()};
    this.root = new THREE.Group();
    this.root.name = 'Xiaomi_YU7_Root';
    parentScene.add(this.root);

    this.carPivot = new THREE.Group();
    this.root.add(this.carPivot);

    this.modelGroup = new THREE.Group();
    this.carPivot.add(this.modelGroup);

    this.paintMaterial = null;
    this.lightMaterials = [];
    this.welcome = {value:1};
    this.paneFilm=windowRain();
    this.rainTime = {value:0};
    this.headlampLevel=0;
    this.glassMaterials = [];
    this.carMeshes = [];

    // Stardust particle cloud
    this.pixelRatio={value:1};
    this.particleGeo = null;
    this.particleMat = null;
    this.particlePoints = null;
    this.particleCount = 0;
    this.partIndices = {
      paint: [],
      glass: [],
      trim: [],
      wheel: [],
      headlight: [],
      taillight: [],
      badge: [],
      interior: [],
    };

    // Animation state
    this.mode = 'particles'; // 'particles' | 'showcase'
    this.modeBlend = 0; // 0 = particles, 1 = showcase
    this.targetModeBlend = 0;
    this.convergenceT = 1; // 0 = exploded vortex, 1 = fully converged
    this.isConverging = false;
    this.sceneId = 'orrery';
    this.targetLift = 0.08;
    this.currentLift = 0.08;
    this.currentPaint = 'titanium';
    this.trimId='blue';
    this.trimMaterials=[];
    this.seatEdge={value:new THREE.Color(trims.blue[1])};
    this.currentPalette = null;

    // Contact shadow
    this.createContactShadow();
  }

  createContactShadow() {
    const tex = createContactShadowTexture();
    const geo = new THREE.PlaneGeometry(3.8, 6.6);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    // Pools of light sit on the same plane as the tyre contact patches.
    this.pools=new THREE.Group();
    this.pools.visible=false;
    this.root.add(this.pools);
    for(const front of [true,false]){
      const light=new THREE.MeshBasicMaterial({map:tex,color:front?0xd0e6ff:0xff2139,
        blending:THREE.AdditiveBlending,opacity:front?.115:.073,transparent:true,depthWrite:false});
      const plane=new THREE.PlaneGeometry(front?1.55:1.05,front?3.2:1.56).rotateX(-Math.PI/2);
      for(const sign of [-1,1]){
        const pool=new THREE.Mesh(plane,light);
        pool.position.set(sign*.77,.021,front?3.15:-2.61);
        pool.rotation.y=sign*(front?.13:-.09);
        this.pools.add(pool);
      }
    }
    this.shadowMesh = new THREE.Mesh(geo, mat);
    this.shadowMesh.position.y = GROUND+.001;
    this.shadowMesh.renderOrder = 5;
    this.root.add(this.shadowMesh);
  }

  updateLighting(t,dt,world){
    const darkness=world.lighting?.uNight.value??0;
    this.skyEnergy.value=world.effects?.pools??this.unlitSky;
    this.skySources.value=world.effects?.centers??this.unlitSources;
    const wet=world.air?.film??world.lighting?.wet.value??0;
    const snow=world.lighting?.cover.value??0;
    if(this.snowpack&&!world.powder)this.snowpack.mesh.visible=false;
    this.conditions.value.set(darkness,wet,snow);
    const env=world.lighting;
    if(this.visibilityLight){
      const s=env?.sunset.value||0,d=env?.dawn.value||0;
      const sun=env?(1.-darkness)*(1.-.83*env.cloud.value):0;
      this.visibilityLight.value.set(sun*(1.-s)*(1.-d),sun*d,sun*s*(1.-d),.83);
    }
    this.nightView.value=world.nightView?.value||null;
    this.probeWeight.value=0;
    this.nearby.value=null;this.canopyPrior.value=null;this.canopyProgress.value=1;
    this.banksMap.value=null;
    this.bankDistances.value=null;
    this.bankGI.value=null;
    this.bankReady.value=false;
    this.reflectedClouds.value=env?.skyField?.value||null;
    this.radianceReady.value=env?.skyMode?.value||0;
    this.reflectedPlaza.value=env?.floorColor?.value||null;
    this.plazaGain.value=env?.pavers?.value||0;
    if(env){
      this.cloudLight.value.copy(env.skyFill.value);
      this.siteSun.value.copy(env.sunDir.value);
      this.deckLight.value.copy(env.landFill.value);
    }else this.deckLight.value.set(0,0,0);
    this.shoreAir.value.set(env?.haze.value||0,env?.deep.value||0);
    this.sunPatch.value.set(0,0,0);
    this.canopy.value=null;
    this.skyTint.value.set(env?.sunset.value||0,env?.snow.value||0,env?.uCity.value||0);
    this.rainTime.value=t;
    this.paneFilm.step(t,dt,world,wet);
    this.studio.value=env?0:1;
    if(env){
      this.movingLight.value=env.movingLight.value;
      this.coaches.value=env.coaches.value;
      const warm=env.sunset.value,cityNight=env.uCity.value*env.uNight.value;
      for(let k=0;k<27;k++){
        const earth=noon[k]+(dusk[k]-noon[k])*warm;
        this.irradiance.value[k]=earth+(quay[k]-earth)*cityNight;
      }
      this.shotCue.value=env.shotCue.value;
      this.practicalMap.value=env.flag.value;
    }else{
      this.shotCue.value=new THREE.Vector4();
      this.practicalMap.value=null;
      this.movingLight.value=new THREE.Vector4();
    }
    const level=THREE.MathUtils.smoothstep(darkness,.22,.92);
    if(level>.02&&this.headlampLevel<=.02)this.welcome.value=0;
    if(level<=.02)this.welcome.value=1;
    this.headlampLevel=level;
    this.welcome.value=Math.min(1,this.welcome.value+dt*.77);
    const on=level*THREE.MathUtils.smoothstep(this.welcome.value,.26,.86);
    this.pools.visible=on>.005&&this.modelGroup.visible;
    if(this.pools.visible){
      for(const pool of this.pools.children){
        pool.material.opacity=on*(pool.position.z>0 ? .145 : .081)*(1+.48*wet);
      }
    }
    for(const lamp of this.lightMaterials)lamp.emissiveIntensity=2.1+level*2.9;
    this.shadowMesh.material.opacity=this.modelGroup.visible ? .96-.09*(env?.cloud.value||0):.24;
  }

  async readModel(url, onProgress) {
    const initial=onProgress?await window.yu7Download:await this.finishResponse;
    if(onProgress)delete window.yu7Download;
    else this.finishResponse=null;
    const response=initial||await fetch(url,{priority:onProgress?'high':'low'});
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const length = Number(response.headers.get('content-length'));
    let loaded = 0;
    const progress = new TransformStream({
      transform(chunk, controller) {
        loaded += chunk.length;
        onProgress?.(length ? Math.min(.84, loaded / length * .84) : .2,
          '载入车身与轮胎 · ' + (loaded / 1e6).toFixed(1) + ' MB');
        controller.enqueue(chunk);
      },
    });
    const stream = response.body.pipeThrough(progress).pipeThrough(new DecompressionStream('gzip'));
    const bytes = await new Response(stream).arrayBuffer();
    return bytes;
  }

  async finishModel(frozen) {
    // Material references, wheel state, shadow masks and particle mode must
    // survive the swap, including user changes made during a slow download.
    const layers=new Map();
    this.modelGroup.traverse(o=>{
      const id=o.userData.refineId;
      if(!o.isMesh||id==null)return;
      if(!layers.has(id))layers.set(id,[]);
      layers.get(id).push(o);
    });
    if(!layers.size)return;
    for(let attempt=0;attempt<2;attempt++){
      try{
        const bytes=await this.readModel('./assets/models/yu7-finish-v1.dat');
        const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes,'');
        const replacements=new Map();
        gltf.scene.traverse(o=>{if(o.isMesh)replacements.set(o.userData.refineId,o.geometry)});
        for(const [id,meshes] of layers){
          const geometry=replacements.get(id);
          if(!geometry?.index||!geometry.attributes.normal)throw Error('Incomplete refinement');
          if(meshes[0].userData.quarterPair)orderQuarters(geometry);
          if(meshes[0].userData.reverseArch)reverseWinding(geometry.index);
        }
        while(frozen()||document.hidden)await new Promise(resolve=>setTimeout(resolve,200));
        const old=new Set();
        for(const [id,meshes] of layers)for(const mesh of meshes){
          old.add(mesh.geometry);
          mesh.geometry=replacements.get(id);
        }
        for(const geometry of old)geometry.dispose();
        this.refined=true;
        performance.mark('yu7-detail');
        await vehicleTransfer(this,frozen);
        await refineAccessories(this,frozen);
        // Visibility and accessory remaps must see the original GLB order.
        try{await finishPanels(this,frozen)}
        catch(e){console.warn('保留原始车身曲面',e)}
        return;
      }catch(error){
        if(attempt===1){console.warn('精细曲面未载入，保留基础车模',error);return}
        await new Promise(resolve=>setTimeout(resolve,2400));
      }
    }
  }

  async load(url, onProgress) {
    const details=loadWorkshop();
    let bytes;
    for(let attempt=0;attempt<3;attempt++){
      try{ bytes=await this.readModel(url,onProgress); break; }
      catch(err){
        if(attempt===2 || err instanceof ReferenceError)throw err;
        onProgress?.(0,'连接中断，正在重新加载车辆…');
        await new Promise(resolve=>setTimeout(resolve,850*(attempt+1)));
      }
    }
    // Pipeline the low-priority response with initial GPU compilation.
    this.finishResponse=fetch('./assets/models/yu7-finish-v1.dat',{priority:'low'}).catch(()=>null);
    onProgress?.(.86, '正在装配车身…');
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes, '');

    if (onProgress) onProgress(0.88, '正在匹配车漆与光照…');

    const model = gltf.scene;

    // Compute raw bounding box & scale to exact 1:1 Xiaomi YU7 length (5.00m)
    const rawBox = new THREE.Box3().setFromObject(model);
    const rawSize = rawBox.getSize(new THREE.Vector3());
    const scaleFactor = 5.0 / Math.max(rawSize.z, rawSize.x);
    model.scale.setScalar(scaleFactor);

    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    model.position.x -= center.x;
    model.position.y -= box.min.y; // ground tires at y = 0
    model.position.z -= center.z;
    model.updateMatrixWorld(true);

    await details;
    this.mountBody(model,gltf);
    if (onProgress) onProgress(1.0, '车辆已就绪');
    return box.getSize(new THREE.Vector3());
  }

  async mountFleet(id,spec,resources) {
    this.vehicleId=id;this.fleet=spec;this.resources=resources;
    await loadWorkshop();
    this.mountBody(resources.root);
    installParts(this);
    if(!this.paintMaterial)throw Error('车漆分区缺失');
    applyTransport(this,resources.root.children,null,resources.foot);
    this.refined=true;
    if(id==='max'||id==='su7')await finishPanels(this,()=>false);
    this.shadowMesh.material.map.dispose();
    this.shadowMesh.material.map=footprint(this.hubs);
  }

  mountBody(model,gltf){
    // Enhance PBR materials & hide original 21" rims so we mount exact 19" Diamond Wheels
    const defaultPaint = PAINT_PRESETS[this.currentPaint] || PAINT_PRESETS.titanium;
    const matMap = new Map();
    const bindWindowLight=shader=>{
      shader.uniforms.conditions=this.conditions;
      shader.uniforms.movingLight=this.movingLight;
      shader.uniforms.coaches=this.coaches;
      shader.uniforms.irradiance=this.irradiance;
      shader.uniforms.shotCue=this.shotCue;
      shader.uniforms.practicalMap=this.practicalMap;
      shader.uniforms.studio=this.studio;
      shader.uniforms.nightView=this.nightView;
      shader.uniforms.nearby=this.nearby;
      shader.uniforms.canopyProgress=this.canopyProgress;shader.uniforms.canopyPrior=this.canopyPrior;
      shader.uniforms.bankDistances=this.bankDistances;
      shader.uniforms.reflectedClouds=this.reflectedClouds;
      shader.uniforms.radianceReady=this.radianceReady;
      shader.uniforms.plazaGain=this.plazaGain;
      shader.uniforms.reflectedPlaza=this.reflectedPlaza;
      shader.uniforms.cloudLight=this.cloudLight;
      shader.uniforms.crownCenters = this.crownCenters;
      shader.uniforms.banksMap=this.banksMap;
      shader.uniforms.bankReady=this.bankReady;
      shader.uniforms.siteSun=this.siteSun;
      shader.uniforms.probeWeight=this.probeWeight;
      shader.uniforms.shoreAir=this.shoreAir;
      shader.uniforms.glowMap=this.skyLight;
      shader.uniforms.skyEnergy=this.skyEnergy;
      shader.uniforms.skySources=this.skySources;
      shader.uniforms.rainTime=this.rainTime;
      shader.uniforms.skyTint=this.skyTint;
      shader.uniforms.landscape=this.landscape;
    };
    this.mirrorOmit=[];
    if(this.fleet)prepare(this,model);
    const hiddenOldRims = [];
    const tireBounds = [];
    this.sidewalls=new Map();
    this.calipers=[];
    this.rims=new Map();

    // Dedicated satin-matte black material for wheel arch cladding (prevents glossy Plastic_SH from washing out silver under bright skies)
    const wheelArchMat = new THREE.MeshStandardMaterial({
      name: 'WheelArch_SatinBlack',
      color: new THREE.Color(0x0f1115),
      metalness: 0.05,
      roughness: 0.49,
      envMapIntensity: 0.44,
    });

    model.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.userData.sourcePart=gltf?.parser.associations.get(obj)?.meshes;
      obj.castShadow = false;
      obj.receiveShadow = false;

      const origMat = obj.material;
      if (!origMat) return;
      const matName = origMat.name || '';
      const tag=obj.userData;
      const lower = tag.body?'carpaint':tag.lens?'light_glass':tag.lamp?'car_l':matName.toLowerCase();
      if (/^(int_|caliper|disk|light_chrome_sh|light_plastic_sh)/.test(lower)) this.mirrorOmit.push(obj);
      const nodeLower = (obj.name || '').toLowerCase();

      if(tag.arch){
        obj.material=wheelArchMat;this.carMeshes.push(obj);return;
      }
      if(this.fleet&&!tag.body&&!tag.pane&&!tag.soft&&!tag.lens&&!tag.lamp){
        this.carMeshes.push(obj);
        return;
      }
      // Record exact 4 tire bounding boxes so 19-inch Diamond Wheels sit perfectly concentric inside each tire
      if (nodeLower.includes('cartyre') || lower === 'tyre_3') {
        const tb = new THREE.Box3().setFromObject(obj);
        const tc = tb.getCenter(new THREE.Vector3());
        const side = tc.x >= 0 ? 1 : -1;
        const outerX = side > 0 ? tb.max.x : tb.min.x;
        const rubber = origMat.clone();
        rubber.metalness = 0;
        rubber.roughness = 0.72;
        rubber.emissive.setHex(0x07080a);
        rubber.envMapIntensity = .81;
        rubber.color.setHex(0x38393d);
        const center = obj.worldToLocal(tc.clone());
        const sidewall={value:null},bead={value:.263};
        rubber.onBeforeCompile = shader => {
          shader.uniforms.rubberWeather=this.conditions;
          shader.uniforms.hub = { value: center };
          shader.uniforms.loadedRadius={value:tc.y};
          shader.uniforms.sidewall = sidewall;shader.uniforms.bead=bead;
          shader.vertexShader = 'uniform vec3 hub; uniform float loadedRadius,bead; varying vec3 tyreLocal; varying vec2 tyreUV;\n' + shader.vertexShader;
          shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
            #include <begin_vertex>
            vec3 offset = mat3(modelMatrix) * (position - hub);
            // Flatten the tread over ~14 cm and let the sidewall bulge.
            // Offset in metres after the width correction, before projection.
            float h=max(.0,loadedRadius+offset.y);
            float load=1.-smoothstep(.012,.115,h);
            float side=smoothstep(.067,.119,abs(offset.x));
            vec3 flex=vec3(sign(offset.x)*.0058*load*side,
              -min(.009,h)*load*(1.-.54*side),.0);
            transformed+=inverse(mat3(modelMatrix))*flex;
            float radius=length(offset.yz);
            vec2 shoulder=offset.yz/max(radius,.001);
            // Hold overall rolling radius while moving the bead and inner
            // sidewall to meet each of the three metal flange diameters.
            vec2 shift=shoulder*(bead-.276)*(1.-smoothstep(.273,.346,radius));
            transformed+=inverse(mat3(modelMatrix))*vec3(0.,shift);
            offset.yz+=shift;
            tyreLocal=offset+flex;
            tyreUV = vec2(-sign(offset.x)*offset.z, offset.y) / 0.8 + 0.5;
          `);
          shader.fragmentShader = 'varying vec3 tyreLocal; uniform vec3 rubberWeather; uniform sampler2D sidewall; varying vec2 tyreUV;\n' + shader.fragmentShader;
          shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
            #include <map_fragment>
            float mould=texture2D(sidewall,tyreUV).r;
            vec2 localTyre=tyreUV-.5;
            float radius=length(localTyre);
            float shoulder=smoothstep(.405,.466,radius);
            float fine=1.-smoothstep(.001,.003,fwidth(radius));
            float rib=sin(2340.*radius)*fine;
            // Circumferential channels and sipes on the road-facing rubber.
            // Filter the tread at shallow angles and keep the sidewall clear.
            float belt=smoothstep(.456,.488,radius);
            float across=abs(tyreLocal.x);
            float channel=min(abs(across-.026),abs(across-.073));
            float pitch=atan(tyreLocal.y,tyreLocal.z)*10.18592;
            float stripe=pitch+across*8.1+.135*sin(pitch*1.472);
            float aa=clamp(fwidth(stripe),.015,.58);
            float blocks=(1.-smoothstep(.025,.086+aa*.33,abs(fract(stripe)-.5)))*
                         (1.-smoothstep(.19,.59,aa))*smoothstep(.032,.092,across);
            float trench=1.-smoothstep(.002,.006+min(.003,fwidth(across)),channel);
            float tread=belt*max(blocks,trench);
            diffuseColor.rgb*=1.-.62*tread;
            diffuseColor.rgb*=pow(mould,1.08)*(.91+.19*shoulder+.045*rib)*(1.-.21*rubberWeather.y);
          `).replace('#include <roughnessmap_fragment>',`
            #include <roughnessmap_fragment>
            roughnessFactor=mix(roughnessFactor-.085*shoulder+.03*rib,.36,rubberWeather.y*.72)+.082*tread;
          `).replace('#include <normal_fragment_maps>',`
            #include <normal_fragment_maps>
            // Sidewall relief fades out once the lettering is subpixel.
            vec2 raised=vec2(dFdx(mould),dFdy(mould));
            normal=normalize(normal-vec3(raised*.52*fine,0.)+vec3(dFdx(tread),dFdy(tread),0.)*.12);
          `).replace('#include <opaque_fragment>',`
            float road=1.-smoothstep(-.394,-.255,tyreLocal.y);
            float emboss=(mould-.666)*smoothstep(.363,.41,radius)*(1.-smoothstep(.434,.47,radius));
            outgoingLight*=max(.19,1.+emboss*1.32)*(1.-.6*road-.17*smoothstep(.22,.38,tyreLocal.y));
            float rimLight=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
            vec3 sideReturn=mix(vec3(.016,.018,.021),vec3(.019,.013,.009),road);
            // Grazing sky on the shoulder and the narrow bright bead
            // separate rubber from the wheel well without lifting the tread.
            vec3 tyreN=(vec4(normal,0.)*viewMatrix).xyz;
            float edgeRoll=smoothstep(.08,.67,tyreN.y)*(.22+.78*shoulder);
            float sheenR=exp(-abs(radius-.438)*106.);
            float casing=(.41+.54*mould+.078*rib)*(1.-.92*road)*(1.-.86*tread);
            outgoingLight+=vec3(.016,.018,.021)*casing*(.21+.81*edgeRoll+.24*sheenR+.37*rimLight)*(1.-.34*rubberWeather.x);
            outgoingLight+=sideReturn*(.21+shoulder*.57+rimLight)*(1.-.67*rubberWeather.x)*(1.-.87*road);
            vec3 tyView=normalize((vec4(vViewPosition,0.)*viewMatrix).xyz);
            vec3 rubberRay=reflect(-tyView,tyreN);
            float roll=smoothstep(.16,.3,radius)*(1.-smoothstep(.473,.486,radius));
            float crown=exp(-13.6*pow(abs(rubberRay.y-.53),2.));
            float edgeGloss=exp(-155.*abs(radius-.448));
            float grazing=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
            float key=exp(-42.*abs(radius-.45))*(1.-smoothstep(.05,.5,abs(rubberRay.y-.37)));
            float gloss=(.009+.065*crown+.024*edgeGloss+.035*grazing+.068*key)*roll;
            outgoingLight+=vec3(.95,.97,1.)*gloss*casing*(.37+.63*shoulder)
              *(1.-.61*rubberWeather.x)*(.78+.66*rubberWeather.y);
            if(rubberWeather.z>.03){
              vec3 speck=fract(floor(tyreLocal*143.)*vec3(.1031,.1137,.13787));
              speck+=dot(speck,speck.yzx+15.41);
              float snowDust=fract((speck.x+speck.y)*speck.z);
              float frost=smoothstep(.24,.78,.46*road+.31*edgeRoll+.26*snowDust-.13);
              vec3 salt=mix(vec3(.44,.51,.61),vec3(.071,.13,.26),rubberWeather.x);
              outgoingLight=mix(outgoingLight,salt,rubberWeather.z*frost*snowDust*.52);
            }
            #include <opaque_fragment>
          `);
        };
        obj.material = rubber;
        this.carMeshes.push(obj);
        // Scale about the tyre centre along its axle, regardless of GLB node orientation.
        const axis=['x','y','z'].find((_,i)=>Math.abs(new THREE.Vector3().setFromMatrixColumn(obj.matrixWorld,i).normalize().x)>.99);
        tireBounds.push({ centerX:tc.x,x:outerX-side*.014,y:tc.y,z:tc.z,side,
          obj,sidewall,bead,axis,width:tb.max.x-tb.min.x,center,
          scale:obj.scale.clone(),origin:obj.position.clone() });
        return;
      }

      // Completely remove ALL original 21-inch rim components (spokes, silver faceplate, hub cap, lug plate, valve stem, old logo)
      // Keep tires, brake discs & dark graphite calipers, and keep door scuffplates
      const isScuffPlate = nodeLower.includes('scuffplate');
      const isOld21Rim =
        lower === 'yu7rim_c1' ||
        lower === 'rim_c2' ||
        nodeLower.includes('wheelrim') ||
        nodeLower.includes('wheelhub') ||
        nodeLower.includes('wheelairvent') ||
        (!isScuffPlate && (nodeLower.includes('wheellogobase') || nodeLower.includes('wheellogofont')));

      if (isOld21Rim) {
        obj.visible = false;
        hiddenOldRims.push(obj);
        return;
      }

      // Only the front calipers change finish with the selected wheel package.
      if(nodeLower.includes('carcaliper_partfront_')){
        // The source lettering belongs to another brake package. Keep
        // the mesh in the irradiance layout, with its material hidden.
        obj.material=origMat.clone();
        obj.material.visible=false;
        return;
      }
      if (lower === 'caliper_c2') {
        const lrCaliper = new THREE.MeshStandardMaterial({
          name: 'Caliper_LongRange_Graphite',
          color: new THREE.Color(0x2a2e36),
          metalness: 0.68,
          roughness: 0.34,
        });
        if(nodeLower.includes('mainfront')){
          this.calipers.push(lrCaliper);
          const decal=document.createElement('canvas');
          decal.width=512;decal.height=128;
          const ink=decal.getContext('2d');
          ink.textAlign='center';ink.fillStyle='white';ink.font='bold 122px Arial';
          ink.fillText('xiaomi',256,103);
          const mark=new THREE.CanvasTexture(decal);
          mark.anisotropy=4;
          lrCaliper.onBeforeCompile=shader=>{
            shader.uniforms.stamp={value:mark};
            shader.vertexShader='varying vec3 brake;\n'+shader.vertexShader.replace('#include <begin_vertex>',
              '#include <begin_vertex>\nbrake=position;');
            shader.fragmentShader='uniform sampler2D stamp; varying vec3 brake;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
              vec2 at=.5+vec2((.382-brake.y)/.143,(brake.x+1.283)*sign(brake.z)/.03575);
              float ink=texture2D(stamp,at).a*smoothstep(.843,.851,abs(brake.z));
              vec3 pigment=diffuseColor.r>.5?vec3(.013,.01,.006):vec3(.041,.041,.039);
              outgoingLight=mix(outgoingLight,pigment,ink);
              #include <opaque_fragment>`);
          };
        }
        obj.material = lrCaliper;
        this.carMeshes.push(obj);
        return;
      }

      this.carMeshes.push(obj);

      // Wheel arch fender flares (all 4 arches + rear door front-half arch extensions & lower rocker cladding)
      if (
        nodeLower.includes('carplastic_brilliantblack_1_1') ||
        nodeLower.includes('carplastic_brilliantblack_1_6')
      ) {
        // The two mirrored right-hand door trims in yu7.glb have inward
        // winding but correct outward vertex normals. Keep the smooth normals.
        if (/carplastic_brilliantblack_1_6_[23]__/.test(nodeLower)) {
          obj.userData.reverseArch=true;
          reverseWinding(obj.geometry.index);
        }
        obj.material = wheelArchMat;
        return;
      }

      // The plate shares the lamp atlas, but is lit only by reflected light.
      if(lower==='car_l' && (tag.plate||nodeLower.includes('carplate'))){
        const plate=origMat.clone();
        if(tag.plate){plate.emissiveMap=null;plate.emissive.setScalar(0)}
        plate.name='Plate_Satin';
        plate.emissiveIntensity=.02;plate.color.multiplyScalar(.93);
        plate.metalness=.13;
        plate.roughness=.56;
        plate.onBeforeCompile=shader=>{
          shader.uniforms.plateWeather=this.conditions;
          shader.fragmentShader='uniform vec3 plateWeather;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
            // Reflective white substrate, keeping the original dark lettering.
            outgoingLight+=diffuseColor.rgb*(.32-.19*plateWeather.x);
            #include <opaque_fragment>`);
        };
        obj.material=plate;
        return;
      }

      const pane=tag.pane||paneFor(nodeLower,lower);
      if(pane==='rear'&&nodeLower.includes('carglass_back_2_side_carglass')){
        obj.userData.quarterPair=true;
        orderQuarters(obj.geometry);
      }
      const emblem=lower==='alum'&&nodeLower.includes('carbonnetlogo');
      const cacheKey=tag.body?'fleet-body':emblem?'frontBadge':pane||(lower==='alum'&&nodeLower.includes('carxiaomi_')?'rearBadge':origMat);
      if (matMap.has(cacheKey)) {
        obj.material = matMap.get(cacheKey);
        return;
      }

      if (lower === 'carpaint') {
        const paint = new THREE.MeshPhysicalMaterial({
          name: 'CarPaint_YU7',
          color: new THREE.Color(defaultPaint.hex),
          metalness: defaultPaint.metalness,
          roughness: defaultPaint.roughness,
          clearcoat: defaultPaint.clearcoat ?? 0.8,
          clearcoatRoughness: defaultPaint.clearcoatRoughness ?? 0.14,
          reflectivity: 0.52,
          envMapIntensity: 0.9,
        });
        paint.onBeforeCompile = shader => {
          shader.uniforms.conditions=this.conditions;
          shader.uniforms.movingLight=this.movingLight;
          shader.uniforms.coaches=this.coaches;
          shader.uniforms.irradiance=this.irradiance;
          shader.uniforms.shotCue=this.shotCue;
          shader.uniforms.practicalMap=this.practicalMap;
          shader.uniforms.studio=this.studio;
          shader.uniforms.nightView=this.nightView;
          shader.uniforms.nearby=this.nearby;
      shader.uniforms.canopyProgress=this.canopyProgress;shader.uniforms.canopyPrior=this.canopyPrior;
          shader.uniforms.bankDistances=this.bankDistances;
          shader.uniforms.reflectedClouds=this.reflectedClouds;
          shader.uniforms.radianceReady=this.radianceReady;
          shader.uniforms.reflectedPlaza=this.reflectedPlaza;
          shader.uniforms.plazaGain=this.plazaGain;
          shader.uniforms.cloudLight=this.cloudLight;
          shader.uniforms.crownCenters = this.crownCenters;
          shader.uniforms.sedanMask={value:Number(this.vehicleId==='max'||this.vehicleId==='su7')};
          shader.uniforms.banksMap=this.banksMap;
          shader.uniforms.bankGI=this.bankGI;
          shader.uniforms.deckLight=this.deckLight;
          shader.uniforms.bankReady=this.bankReady;
          shader.uniforms.siteSun=this.siteSun;
          shader.uniforms.probeWeight=this.probeWeight;
          shader.uniforms.shoreAir=this.shoreAir;
          shader.uniforms.canopy=this.canopy;
          shader.uniforms.sunPatch=this.sunPatch;
          shader.uniforms.skyTint=this.skyTint;
          shader.uniforms.landscape = this.landscape;
          shader.uniforms.skyLight = this.skyLight;
          shader.uniforms.skyEnergy=this.skyEnergy;
          shader.uniforms.skySources=this.skySources;
          shader.fragmentShader = waterfrontProbe+'uniform float sedanMask; uniform vec3 sunPatch,deckLight; uniform samplerCube skyLight; uniform sampler2D canopy,bankGI;\n' + shader.fragmentShader.replace('#include <clearcoat_normal_fragment_maps>',`
            #include <clearcoat_normal_fragment_maps>
            #ifdef USE_CLEARCOAT
              // Water gathers in beads on the clearcoat. Keep perturbations
              // in the top layer, so the metallic base stays smooth.
              vec3 body=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
              vec3 filmN=normalize((vec4(clearcoatNormal,0.)*viewMatrix).xyz);
              vec4 water=vec4(0.);
              if(conditions.y>.001){
                // Resolved coalesced beads catch the environment. Microfilm
                // survives underneath as a distinct clear-coat lobe.
                water=rainBead(body,filmN,30.)*.74;
                water+=rainBead(body,filmN,64.);
                water+=rainBead(body+vec3(.37,.13,.06),filmN,113.)*.63;
              }
              float bead=conditions.y*min(1.,water.a);
              vec3 slope=(viewMatrix*vec4(water.xyz,0.)).xyz*conditions.y;
              // Subtle long-wave clearcoat texture. Filter the derivative
              // before a highlight becomes smaller than a pixel.
              vec2 roll=vec2(body.x+body.y*.74,body.z-body.y*.63)*303.;
              vec2 peel=sin(roll+sin(roll.yx*1.34))*cos(.73*roll.yx);
              float fadeCoat=1.-smoothstep(.6,3.1,length(fwidth(roll)));
              clearcoatNormal=normalize(clearcoatNormal+slope*.26+vec3(.00076*peel*fadeCoat,0.));
              // Integrate slope variance over the pixel footprint before
              // sampling the clearcoat BRDF. Preserve broad panel highlights.
              vec3 coatDx=dFdx(clearcoatNormal),coatDy=dFdy(clearcoatNormal);
              float coatVariance=min(.046,.50*(dot(coatDx,coatDx)+dot(coatDy,coatDy)));
              roughnessFactor=sqrt(roughnessFactor*roughnessFactor+.42*coatVariance);
            #endif
          `).replace('#include <lights_physical_fragment>',`
            #include <lights_physical_fragment>
            #ifdef USE_CLEARCOAT
              material.clearcoatRoughness=sqrt(min(1.,material.clearcoatRoughness*material.clearcoatRoughness*(1.-.23*conditions.y)+coatVariance+.012*bead));
            #endif
          `).replace('#include <opaque_fragment>', `
            vec3 glossN=normal;
            #ifdef USE_CLEARCOAT
              // Keep the horizon straight in dry clearcoat. Small orange
              // peel belongs in the broad lobe. Only real drops refract
              // the high-resolution capture of the opposite bank.
              glossN=normalize(normal+slope*.169);
            #endif
            vec3 skyRay = reflect(-normalize(vViewPosition),glossN);
            vec3 stars=normalize((vec4(skyRay,0.)*viewMatrix).xyz);
            vec3 surf=(vec4(normal,0.)*viewMatrix).xyz;
            float gloss=smoothstep(.025,.72,surf.y);
            // Clearcoat, flake and diffuse reflection respond at different angles.
            // Integrate the mirror footprint at a sharp body crease.
            // Suppress isolated bright reflections that occupy less than a pixel.
            float facet=smoothstep(.002,.14,length(fwidth(stars)));
            float sparkleLod=.71+1.37*roughnessFactor+1.38*facet;
            vec3 glint=textureLod(skyLight,stars,sparkleLod).rgb;
            vec3 bodyGlow=textureLod(skyLight,stars,2.68+roughnessFactor).rgb;
            vec3 scatter=textureLod(skyLight,stars,4.83).rgb;
            glint/=1.+.13*max(glint.r,max(glint.g,glint.b));
            vec3 scenery = reflectedView(skyRay,2.19-.18*gloss+.086*conditions.x+.84*roughnessFactor+1.07*facet,vViewPosition);
            // Preserve chroma in bright reflections, especially neon and window lights.
            float hot=max(scenery.r,max(scenery.g,scenery.b));
            scenery /= 1.+.121*hot;
            float localAngle=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
            float reflectedRim=pow(1.-localAngle,3.);
            float edge = pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
            #ifdef USE_CLEARCOAT
              float sheenDot=clamp(dot(clearcoatNormal,normalize(vViewPosition)),0.,1.);
              float coatF=.04+.96*pow(1.-sheenDot,5.);
              float dew=pow(clamp(-slope.y+.29*bead,0.,1.),2.);
              outgoingLight*=1.-bead*.086;
              outgoingLight+=(dew+.059*bead)*vec3(.48,.52,.61)*(.37+.64*coatF);
            #endif
            float warmth=skyTint.x*(.18+.49*gloss);
            float cool=conditions.x*(.12+.22*skyTint.y);
            outgoingLight*=mix(vec3(1.),vec3(1.35,.83,.59),warmth);
            outgoingLight*=mix(vec3(1.),vec3(.45,.72,1.24),cool);
            float sheen=skyTint.z*conditions.x;
            vec3 neon=mix(vec3(.058,.42,.88),vec3(.64,.12,.52),smoothstep(-.4,.42,stars.x));
            outgoingLight+=neon*sheen*(.008+.041*edge+.017*gloss);
            float clearLayer=.051+.249*edge+.078*gloss+.072*conditions.y+.052*conditions.x;
            clearLayer+=(1.-studio)*(.033+.068*conditions.x)*(.54+.46*localAngle);
            clearLayer*=1.-.42*roughnessFactor;
            #ifdef USE_CLEARCOAT
              clearLayer*=.83+.49*coatF;
            #endif
            clearLayer*=1.+(.12+.29*reflectedRim)*(1.-studio);
            // Replace part of the broad PMREM lobe with the parallax-correct view.
            float localWeight=radianceReady*(1.-studio);
            outgoingLight*=1.-localWeight*(.09+.094*edge+.19*gloss)*(1.-.64*conditions.x);
            // Two scales of reflection share the same angle-dependent energy.
            // Avoid washing out the horizon with a second broad diffuse lobe.
            float tangentBand=(1.-smoothstep(.08,.65,abs(stars.y)))*localWeight;
            // Fade fine horizon detail where a convex panel covers many
            // reflected directions in one pixel. Keep the broad lobe.
            float spreadRay=smoothstep(.015,.16,length(fwidth(stars)));
            float clearStrength=clearLayer*(1.+localWeight*(.52+.31*conditions.x))
              +.087*tangentBand;
            clearStrength*=1.-.27*spreadRay;
            outgoingLight*=1.-localWeight*(.107+.165*tangentBand);
            // A sharp clear-coat return and the wider metallic base response.
            float skyAccess=smoothstep(-.06,.12,stars.y)*smoothstep(-.35,.09,surf.y);
            vec3 shellReflection=glint*(.19+.57*gloss+.67*reflectedRim)
              +bodyGlow*(.24+.25*gloss+.26*edge)+scatter*(.16+.32*gloss);
            vec3 coatReturn=shellReflection*skyAccess+scenery*clearStrength;
            float coatPeak=max(max(coatReturn.r,coatReturn.g),coatReturn.b);
            // Attenuate light transmitted into the flake layer at grazing
            // incidence and roll off the shared specular shoulder in linear light.
            float boundary=.04+.96*pow(1.-localAngle,5.);
            outgoingLight*=1.-.12*boundary*(1.-studio);
            outgoingLight+=coatReturn*(.94+.081*conditions.y+.128*boundary)/(1.+.32*max(0.,coatPeak-.49));
            if(conditions.x>.02)outgoingLight+=fireworksFill(stars,surf)*(.26+.67*gloss+.56*edge);
            // Reflect the brighter sky on convex shoulders without tinting the doors.
            float horizon=smoothstep(-.11,.18,dot(surf,vec3(0.,1.,0.)));
            vec3 cold=mix(vec3(.76,.87,1.),vec3(1.,.72,.43),skyTint.x);
            outgoingLight+=cold*edge*(.013+.059*horizon)*(1.-.59*conditions.x);
            outgoingLight*=.93+.07*horizon;
            vec3 wp=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
            if(studio<.5){
              vec3 skyBounce=diffuseSky(normalize(surf));
              float pavementFacing=1.-smoothstep(-.4,.16,surf.y);
              outgoingLight+=diffuseColor.rgb*diffuseSky(vec3(0.,-1.,0.))
                *pavementFacing*.068*smoothstep(.08,.46,wp.y);
              float skyOpen=.53+.47*smoothstep(.15,1.28,wp.y);
              outgoingLight*=mix(vec3(1.),.37+.63*skyBounce,.215*skyOpen);
              outgoingLight+=diffuseColor.rgb*skyBounce*(.011+.012*horizon)*skyOpen;
              // A low band of diffuse pavement return and a grazing clearcoat glint.
              float skirt=(1.-smoothstep(.16,.86,wp.y))*(1.-horizon);
              vec3 bounce=mix(vec3(.94,.84,.73),vec3(.54,.74,1.),skyTint.z);
              bounce=mix(bounce,vec3(.78,.88,1.),skyTint.y);
              float level=.5+clamp(1.43*surf.y-.73*skirt,-1.,1.)/3.;
              vec4 shoreLight=textureLod(bankGI,vec2(atan(surf.x+1.e-6,-surf.z)*.15915494,level),.0);
              float lateral=1.-surf.y*surf.y;
              outgoingLight*=1.-.058*shoreLight.a*lateral;
              outgoingLight+=shoreLight.rgb*(.029+.074*lateral+.19*skirt)*(.18+diffuseColor.rgb);
              // Reuse the blurred local tree capture as a diffuse occluder
              // and a coloured return on panels facing the planted side.
              if(probeWeight>.01){
                vec3 lookup=surf*6.81+wp+vec3(0.,.72,0.);
                vec4 crown=treeReflection(lookup,5.57);
                float weight=probeWeight*(.57+.43*lateral);
                outgoingLight*=1.-crown.a*weight*(.19+.07*gloss);
                outgoingLight+=crown.rgb*weight*(.083+.19*diffuseColor.rgb);
              }
              // Broad face flop of the metallic base under the dielectric
              // clearcoat. The reflected bank remains coloured at grazing incidence.
              float flop=pow(1.-localAngle,1.74);
              float strip=smoothstep(-.09,.175,stars.y)*(1.-smoothstep(.18,.69,stars.y));
              float skyEdge=.14+.76*flop+.23*gloss;
              vec3 pearl=mix(diffuseColor.rgb,sqrt(max(diffuseColor.rgb,vec3(.0))),.55);
              vec3 fillSky=mix(vec3(.32,.48,.72),vec3(1.04,.77,.55),skyTint.x);
              outgoingLight*=.98+.105*gloss+.11*flop;
              outgoingLight+=fillSky*(.03+.088*pearl)*skyEdge*strip*(1.-.62*conditions.x);
              outgoingLight+=scenery*(.038+.172*flop+.084*strip)*(.77+.46*conditions.x);
              outgoingLight+=shoreLight.rgb*(.064+.16*conditions.x)*(.39+pearl)*lateral;
              outgoingLight*=1.-.17*skirt;
              vec3 pavementReturn=deckLight*(.055+.12*diffuseColor.rgb)*(.63+.52*edge);
              outgoingLight+=skirt*(pavementReturn+.008*bounce*conditions.x);
              // The backlit arc reads across clearcoat, rocker and glass.
              float over=pow(max(.0,dot(stars,normalize(vec3(.43,.54,-.61)))),7.);
              float softbox=exp(-92.*(stars.y-.28)*(stars.y-.28));
              outgoingLight+=vec3(.12,.164,.227)*over*(.47+flop);
              outgoingLight+=mix(vec3(.26,.23,.17),vec3(.115,.19,.28),skyTint.z)*softbox*(.13+flop*.84);
              if(skyTint.z>.5){
                outgoingLight+=relay(wp,surf)*(.32+.84*gloss+.38*flop);
              }else{
                float shade=dapple(wp)*(.22+.14*shotCue.z)*(1.-conditions.x)*(1.-conditions.z);
                outgoingLight*=1.-vec3(1.,.92,.73)*shade;
              }
              outgoingLight*=1.-.23*(1.-smoothstep(.15,.41,wp.y));
              vec3 sunHalf=normalize(siteSun+normalize(cameraPosition-wp));
              float lobe=pow(max(0.,dot(surf,sunHalf)),154.);
              outgoingLight+=cold*lobe*(.17+.26*edge)*(1.-conditions.x)*(1.-conditions.y)*(1.-shoreAir.x);
            }
            if(studio>.5){
              // Put the contrast in the reflected environment. Keep the
              // near-black door returns and the broad paint response separate.
              float upPanel=smoothstep(.12,.95,surf.y);
              float under=smoothstep(.03,.6,-surf.y);
              float flag=smoothstep(.16,.54,-stars.y);
              float wash=.45+.55*smoothstep(-.32,.63,stars.y);
              outgoingLight*=max(.19,.75-.356*upPanel-.154*flag-.18*under);
              // Narrow black cards below the long softboxes separate the
              // shoulder from the concave lower door, including at low angles.
              float card=1.-smoothstep(.042,.282,abs(stars.y+.124));
              outgoingLight*=1.-.29*card*smoothstep(.38,.83,abs(surf.x));
              outgoingLight+=diffuseColor.rgb*(.028+.045*wash)*(1.-.76*under);
            }
            // The pigment absorbs the wide neutral lobe much more strongly
            // than the narrow clearcoat highlight. Keep brilliant speculars
            // and night lights free to return their own colour.
            vec3 baseRGB=diffuseColor.rgb;
            float mx=max(baseRGB.r,max(baseRGB.g,baseRGB.b));
            float mn=min(baseRGB.r,min(baseRGB.g,baseRGB.b));
            float chroma=smoothstep(.12,.93,1.-mn/max(.001,mx));
            float primary=clamp(max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)),.0,1.);
            // City light changes colour temperature without washing out
            // the base layer. Keep narrow reflections neutral on wet paint.
            float dye=chroma*mix(.553+.117*conditions.x,.802,studio)*(1.-.63*edge);
            vec3 pigment=sqrt(max(vec3(.0),baseRGB)/max(.001,mx));
            outgoingLight*=mix(vec3(1.),.16+pigment*.99,dye*(1.-smoothstep(.51,1.,primary)));
            // A dimmer face at high pigment concentration is most
            // apparent on the dark green and cherry metallic finishes.
            float deepDye=chroma*(1.-smoothstep(.056,.32,mx));
            outgoingLight*=1.-studio*deepDye*(.33+.29*gloss);
            // The unpigmented top coat faces the sky before the light enters
            // the coloured base. Its specular reflection stays neutral.
            float coatView=.041+.959*pow(1.-localAngle,5.);
            if(studio>.5){
              vec3 lamps=studioBanks(wp,stars);
              float satinMetal=smoothstep(.48,.79,metalnessFactor)*(1.-.71*chroma);
              outgoingLight*=1.-satinMetal*(.122+.089*smoothstep(.12,.95,surf.y));
              float quality=1.-smoothstep(.14,.35,roughnessFactor)*.52;
              vec3 baseLobe=mix(vec3(1.),pigment,.65*chroma);
              float band=smoothstep(-.25,.33,surf.y);
              outgoingLight+=lamps*(baseLobe*(.046+.059*metalnessFactor)+
                (.054+.18*coatView)*(.48+.52*band))*quality;
              outgoingLight+=mix(baseRGB,vec3(.34),.032)*(.019+.017*band);
            }else{
              // Keep titanium distinct from white pearl under the brighter
              // outdoor sky, especially where the body turns under the sill.
              float alloy=smoothstep(.47,.79,metalnessFactor)*(1.-.69*chroma);
              float hollow=1.-smoothstep(-.14,.33,stars.y);
              outgoingLight*=1.-alloy*(.091+.16*hollow)*(1.-.46*conditions.x);
              vec3 bounceTone=mix(vec3(1.),pigment,.53*chroma);
              float skyBand=smoothstep(.04,.74,stars.y)*smoothstep(-.38,.23,surf.y);
              vec3 fill=max(vec3(.0),cloudLight)*skyBand;
              outgoingLight+=fill*(.029+.049*metalnessFactor)*bounceTone;
              outgoingLight+=baseRGB*(.042+.031*horizon)*(1.-.51*conditions.x);
            }
            if(sunPatch.z>.001){
              vec2 patchUV=.5+(wp.xz-siteSun.xz*max(0.,wp.y-${GROUND})/max(.12,siteSun.y))/${2*SHORE}.0+sunPatch.xy;
              float leaves=textureLod(canopy,patchUV,.91).r;
              float facing=smoothstep(-.1,.86,dot(surf,siteSun));
              outgoingLight*=1.-vec3(.5,.45,.37)*leaves*facing*sunPatch.z;
            }

            // Metallic sparkle fades below one pixel to prevent shimmer on distant panels.
            // Filter the aluminium flakes independently of the broad coat.
            // Their coordinate system stays fixed on the car and does not
            // inherit camera jitter. The response is zero-mean at a distance.
            vec3 grain=wp*673.;
            float visible=1.-smoothstep(.36,1.12,length(fwidth(grain)));
            vec3 dust=fract(floor(grain)*vec3(.1031,.11369,.13787));
            dust+=dot(dust,dust.yzx+19.19);
            float fleck=fract((dust.x+dust.y)*dust.z);
            float scatterWeight=visible*metalnessFactor*(1.-.68*conditions.y);
            float bright=smoothstep(.74,.996,fleck);
            outgoingLight*=1.+(fleck-.5)*.148*scatterWeight;
            outgoingLight+=(bright-.13)*min(outgoingLight+.026,vec3(.4))*scatterWeight*.142;
            outgoingLight+=edge*vec3(.013,.016,.022)*(1.-conditions.x*.6);
            // Mirror cap shares the door material in the early sedan files.
            if(sedanMask>.5 && abs(wp.x)>.889 && wp.y>.95 && wp.z>.37 && wp.z<.806){
              outgoingLight=.093*vec3(dot(outgoingLight,vec3(.28,.59,.13)))+.042*sqrt(max(scenery,vec3(.0)))+vec3(.0035);
            }
            if(conditions.z>.003){
              float coat=adhesion(wp,surf,conditions.z,0.);
              vec3 white=mix(vec3(.65,.735,.87),vec3(.127,.188,.31),conditions.x);
              outgoingLight=mix(outgoingLight,white*(.71+.29*max(0.,surf.y)),coat*.96);
            }
            #include <opaque_fragment>
          `);
        };
        if(this.vehicleId==='ultra'&&origMat.map){
          // Retain the livery and logos in the source atlas. Paint only the
          // yellow base while the reflections remain neutral.
          paint.map=origMat.map;
          const base=paint.onBeforeCompile;
          paint.customProgramCacheKey=()=> 'ultra-atlas-123';
          paint.onBeforeCompile=shader=>{
            base(shader);
            shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
              vec4 atlas=texture2D(map,vMapUv);
              float colour=smoothstep(.054,.23,min(atlas.r,atlas.g)-atlas.b);
              diffuseColor.rgb=mix(atlas.rgb,diffuseColor.rgb*mix(.8,1.06,atlas.r),colour);
            `);
          };
        }
        matMap.set(cacheKey, paint);
        obj.material = paint;
        this.paintMaterial = paint;
      } else if (lower === 'car_l') {
        if(this.fleet&&!origMat.emissiveMap&&origMat.map){
          origMat.emissiveMap=origMat.map;
          origMat.emissive.setScalar(.62);
        }
        origMat.envMapIntensity = 0.85;
        origMat.emissiveIntensity = 1.75;
        origMat.roughness = 0.25;
        origMat.onBeforeCompile=shader=>{
          shader.uniforms.welcome=this.welcome;
          shader.uniforms.sedanLamp={value:Number(this.vehicleId==='max'||this.vehicleId==='su7')};
          shader.fragmentShader='uniform float welcome,sedanLamp;\n'+shader.fragmentShader.replace(
            '#include <emissivemap_fragment>', `
              #include <emissivemap_fragment>
              float lateral=abs(cameraPosition.x-(vec4(vViewPosition,0.)*viewMatrix).x);
              float trail=welcome*1.48-lateral;
              float lens=abs(dot(normal,normalize(vViewPosition)));
              float rear=-cameraPosition.z+(vec4(vViewPosition,0.)*viewMatrix).z;
              float red=smoothstep(1.86,2.19,rear)*smoothstep(.025,.31,totalEmissiveRadiance.r);
              totalEmissiveRadiance*=mix(vec3(1.),vec3(1.03,.062,.087),red);
              // Separate the narrow daytime blade from the four inset
              // projectors. The original atlas emitted every white texel.
              if(sedanLamp>.5 && rear< -1.8){
                float height=cameraPosition.y-(vec4(vViewPosition,0.)*viewMatrix).y;
                float distanceToGuide=abs(height-(.602+.178*(lateral-.53)));
                float guide=1.-smoothstep(.012,.033+fwidth(height),distanceToGuide);
                totalEmissiveRadiance*=mix(.14,1.28,guide);
                totalEmissiveRadiance+=vec3(.16,.17,.19)*guide*smoothstep(.55,.62,lateral)*(1.-smoothstep(.81,.87,lateral));
              }
              totalEmissiveRadiance*=.79+.28*smoothstep(.1,.86,lens);
              totalEmissiveRadiance*=.26+.74*smoothstep(-.04,.16,trail)+1.35*exp(-90.*trail*trail);
            `);
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
            if(sedanLamp>.5){
              vec3 point=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
              if(point.z< -1.93){
                outgoingLight*=vec3(.68,.073,.085);
              }
              if(point.z>1.82){
                float aim=abs(point.y-(.602+.178*(abs(point.x)-.53)));
                outgoingLight*=mix(.42,1.,1.-smoothstep(.009,.029+fwidth(aim),aim));
              }
            }
            #include <opaque_fragment>`);
        };
        this.lightMaterials.push(origMat);
        matMap.set(origMat, origMat);
      } else if (pane) {
        const optics=panes[pane];
        const longCab=this.fleet?.group==='sky';
        const front=longCab?(pane==='front'?.82:pane==='windshield'?.86:1):1;
        const glass = new THREE.MeshPhysicalMaterial({
          name: 'YU7_Glass_'+pane,
          color: optics.tint, metalness:0, ior:1.52,
          roughness:optics.roughness, envMapIntensity:.78,
          transparent:true, opacity:1-optics.through*front,
          depthWrite:true,
        });
        glass.onBeforeCompile=shader=>{
          shader.uniforms.joinedGlass={value:this.vehicleId==='max'?2:Number(this.vehicleId==='su7')};
          shader.fragmentShader='uniform float joinedGlass;\n'+shader.fragmentShader;
          shader.uniforms.heatedGlass={value:Number(pane==='backlight')};
          shader.fragmentShader='uniform float heatedGlass;\n'+shader.fragmentShader;
          bindWindowLight(shader);
          shader.uniforms.paneWind=this.paneFilm.weather;
          shader.uniforms.paneHeight=this.paneFilm.tex;
          shader.uniforms.paneAxis={value:pane==='roof'?2:pane==='windshield'||pane==='backlight'?1:0};
          shader.fragmentShader=filmUniforms+waterfrontProbe+'uniform float rainTime; uniform samplerCube glowMap;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
            ${glassOptics}
            ${glassRain}
            vec3 surf=(vec4(normal,0.)*viewMatrix).xyz;
            float panePeak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
            outgoingLight/=1.+.102*max(0.,panePeak-.81);
            float coat=conditions.z>.003?adhesion(wp,surf,conditions.z,1.)*outside:0.;
            outgoingLight=mix(outgoingLight,mix(vec3(.68,.76,.9),vec3(.125,.19,.32),conditions.x),coat);
            // Snow closes the aperture. Rain leaves the interlayer unchanged.
            diffuseColor.a=mix(diffuseColor.a,1.,coat);
            #include <opaque_fragment>
          `);
        };
        matMap.set(cacheKey, glass);
        obj.material = glass;
        this.glassMaterials.push(glass);
      } else if (lower === 'light_glass') {
        origMat.transparent = true;
        origMat.opacity = 0.185;
        origMat.depthWrite = false;
        origMat.roughness = 0.05;
        origMat.envMapIntensity = .98;
        origMat.onBeforeCompile=shader=>{
          // Clear polycarbonate cover over the separate projectors. Preserve
          // the dark reflector wells and let only the grazing lip catch sky.
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
            float incidence=abs(dot(normal,normalize(vViewPosition)));
            float rim=pow(clamp(1.-incidence,0.,1.),4.);
            diffuseColor.a=.12+.57*rim;
            outgoingLight=outgoingLight*(.78+.36*rim)+vec3(.04,.05,.064)*rim;
            #include <opaque_fragment>`);
        };
        matMap.set(origMat, origMat);
      } else if (lower === 'mirrors') {
        // The mirror must reflect the same light field as the windows.
        // A polished white base at twice the environment intensity clipped
        // the whole mirror to a white oval while circling the back of the car.
        origMat.color.setHex(0x9ba7ae);
        origMat.metalness=.975;
        origMat.roughness=.085;
        origMat.envMapIntensity=.53;
        origMat.onBeforeCompile=shader=>{
          bindWindowLight(shader);
          shader.fragmentShader=waterfrontProbe+'uniform samplerCube glowMap;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
            vec3 mirrorRay=reflect(-normalize(vViewPosition),normal);
            vec3 mirrorDir=(vec4(mirrorRay,0.)*viewMatrix).xyz;
            vec3 field=reflectedView(mirrorRay,1.12,vViewPosition)+textureLod(glowMap,mirrorDir,.53).rgb;
            outgoingLight=outgoingLight*.48+field*vec3(.31,.35,.38);
            #include <opaque_fragment>
          `);
        };
        matMap.set(origMat,origMat);
      } else if(emblem){
        const shield=origMat.clone();
        shield.name='Bonnet satin silver';
        shield.color.setHex(0xd2d3d6);shield.metalness=.81;shield.roughness=.22;
        shield.envMapIntensity=1.19;
        obj.material=shield;matMap.set(cacheKey,shield);
      } else if (lower==='blaack_paint'){
        const shell=new THREE.MeshPhysicalMaterial({name:'Gloss black mirror shell',
          color:0x090a0b,metalness:.25,roughness:.28,clearcoat:.83,clearcoatRoughness:.14,envMapIntensity:.73});
        obj.material=shell;matMap.set(cacheKey,shell);
      } else if (lower==='alum'&&nodeLower.includes('carxiaomi_')) {
        // Rear lettering has dark flanks and a polished face. Isolate it
        // from the sill plates, which also share the source aluminium.
        const badge=origMat.clone();
        badge.name='Badge_SatinChrome';
        badge.color.setHex(0xc5cbd1);
        badge.roughness=.205; badge.metalness=.86;
        badge.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
            vec3 n=(vec4(normal,0.)*viewMatrix).xyz;
            float polished=smoothstep(.56,.91,abs(n.z));
            outgoingLight*=.26+.72*polished;
            outgoingLight+=vec3(.066,.073,.078)*polished;
            #include <opaque_fragment>
          `);
        };
        matMap.set(cacheKey,badge);
        obj.material=badge;
      } else if (lower === 'disk') {
        origMat.onBeforeCompile=shader=>{
          // Gently lift iron in the wheel well. The source texture retains
          // its engraved slots and near-black drill holes even at low light.
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
            outgoingLight+=sqrt(max(outgoingLight,vec3(0.)))*.185;
            #include <opaque_fragment>`);
        };
        matMap.set(origMat,origMat);
      } else if (lower === 'black_mat') {
        // Keep wheel-well liners, diffuser & matte-black plastics truly matte black (avoid 0.76 metalness silver sheen)
        origMat.color.setHex(0x090b0e);
        origMat.metalness = 0.06;
        origMat.roughness = 0.78;
        origMat.envMapIntensity = 0.22;
        matMap.set(origMat, origMat);
      } else if (lower.startsWith('int_') || lower === 'yu7lambert272') {
        const seat=lower.includes('seat');
        const part=seat?0:lower==='int_console'?3:2;
        origMat.metalness=.025;
        origMat.roughness=seat?.61:.7;
        origMat.envMapIntensity=seat?.72:.53;
        this.trimMaterials.push([origMat,part]);
        origMat.color.setHex(trims[this.trimId][part]);
        if(seat){
          // Define the two-tone seam in vehicle metres. Both rows share the
          // same shader and colour uniform, so switching never rebuilds them.
          origMat.customProgramCacheKey=()=> 'yu7-seat-122';
          origMat.onBeforeCompile=shader=>{
            shader.uniforms.seatEdge=this.seatEdge;
            shader.uniforms.cabinLight=this.conditions;
            shader.uniforms.cabinStudio=this.studio;
            shader.uniforms.seatSize={value:this.fleet?.group==='sky'?1.186:
              this.fleet?.group==='su'?1.006:1.093};
            shader.fragmentShader='uniform vec3 seatEdge,cabinLight;uniform float cabinStudio,seatSize;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
              #include <color_fragment>
              vec3 site=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
              float side=abs(abs(site.x)-.382);
              float shoulder=smoothstep(seatSize+.104,seatSize+.141,site.y);
              // Preserve texture relief while tinting the leather rather
              // than multiplying the new colour by the source upholstery.
              #ifdef USE_MAP
                float texel=dot(texture2D(map,vMapUv).rgb,vec3(.24,.64,.12));
                diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*(.32+.69*sqrt(texel)),.81);
              #endif
              float edge=smoothstep(.126,.16,side);
              diffuseColor.rgb=mix(diffuseColor.rgb,seatEdge,max(shoulder,edge));
              vec2 hide=vec2(site.x,site.y-.18*site.z);
              float pitch=length(fwidth(hide*163.));
              float holes=1.-smoothstep(.058,.199,length(fract(hide*163.)-.5));
              float knit=holes*(1.-smoothstep(.19,.81,pitch))*(1.-edge);
              diffuseColor.rgb*=1.-.38*knit;
            `).replace('#include <opaque_fragment>',`
              vec3 face=normalize((vec4(normal,.0)*viewMatrix).xyz);
              float top=smoothstep(.57,1.27,site.y);
              float sideLight=smoothstep(-.32,.85,face.x*sign(site.x));
              float wrap=.29+.42*top+.43*sideLight+.2*max(0.,face.y);
              // The roof and the front row intercept most sky light
              // reaching the bench. Light falls through side openings, with
              // the seat shoulders facing the windows catching a narrow rim.
              float bench=1.-smoothstep(-.81,-.49,site.z);
              float nearPane=smoothstep(.15,.58,abs(site.x));
              float throughRoof=1.-smoothstep(1.28,1.46,site.y)*.52;
              float windowKey=clamp(.43+.57*dot(face,normalize(vec3(sign(site.x),.52,.34))),0.,1.);
              float windscreen=.23+.77*max(0.,dot(face,normalize(vec3(-.17,.48,.86))));
              float skyLight=(1.-cabinLight.x)*(.175+.143*cabinStudio);
              float thread=1.-smoothstep(.001,.0034+fwidth(side),abs(side-.141));
              float piping=thread*(1.-smoothstep(.99,1.065,site.y));
              float rim=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
              outgoingLight+=diffuseColor.rgb*wrap*(skyLight+.035);
              outgoingLight+=sqrt(diffuseColor.rgb)*(.024+.19*rim+.09*piping)*wrap*(.18+skyLight);
              float shelter=(.46+.33*top+.21*nearPane)*throughRoof;
              float openView=.39+.47*windowKey+.34*windscreen;
              float recess=1.-.23*exp(-47.*abs(site.y-1.133))*(1.-edge);
              outgoingLight*=shelter*openView*recess*mix(1.,.29+.18*nearPane,bench);
              outgoingLight+=vec3(.99,.95,.91)*pow(windowKey,6.)*skyLight*top
                *(.025+.09*rim)*(.35+.65*nearPane)*(1.-.74*bench);
              #include <opaque_fragment>`);
          };
        }
        matMap.set(origMat, origMat);
      } else {
        if (lower === 'plastic_sh') {
          origMat.roughness = 0.24;
          origMat.envMapIntensity = 0.72;
        } else {
          if (origMat.metalness !== undefined && origMat.metalness < 0.35) {
            origMat.roughness = Math.max(0.35, origMat.roughness ?? 0.45);
          }
          origMat.envMapIntensity = 1.05;
        }
        matMap.set(origMat, origMat);
      }
    });

    this.snowBody=model;
    this.modelGroup.add(model);

    // Fit the saved wheel package after loading the body.

    if(!this.fleet)this.hubs=tireBounds;
    // Close the bright slit between the axles in low and mirrored views.
    if(tireBounds.length===4){
      const pan=new THREE.Mesh(new THREE.BoxGeometry(1.57,.069,2.04),
        new THREE.MeshStandardMaterial({color:0x1d2023,roughness:.83}));
      pan.name='Undertray';
      pan.position.y=.198;
      this.modelGroup.add(pan);
    }

    this.modelGroup.visible=false;
  }

  setWheel(id){
    if(this.fleet)return fleetWheels(this,id);
    if(!this.hubs)return;
    if(id===this.wheelId){
      this.rims.get(id).inlay.color.copy(this.paintMaterial.color);
      return;
    }
    const spec=wheelTypes[id];
    const contact=this.shadowMesh.material;
    contact.map.dispose();
    contact.map=footprint(this.hubs,spec);
    const prev=this.rims.get(this.wheelId);
    if(prev){
      prev.group.visible=false;
      this.carMeshes.length=this.bodyMeshCount;
      if(this.particleGeo){
        this.carPivot.remove(this.particlePoints);
        this.particleGeo.dispose();this.particleMat.dispose();
        this.particleGeo=this.particleMat=this.particlePoints=null;
        for(const indices of Object.values(this.partIndices))indices.length=0;
      }
    }else this.bodyMeshCount=this.carMeshes.length;
    for(const h of this.hubs){
      const size=h.z<0&&spec.rear||spec.front;
      if(!this.sidewalls.has(size))this.sidewalls.set(size,createSidewallTexture(size));
      h.sidewall.value=this.sidewalls.get(size);
      h.bead.value=spec.inch*.0127+.022;
      const width=parseInt(size,10)/1000;
      if(h.axis){
        const {obj,axis,scale,origin,center}=h;
        obj.scale[axis]=scale[axis]*width/h.width;
        const shift=new THREE.Vector3();
        shift[axis]=center[axis]*(scale[axis]-obj.scale[axis]);
        obj.position.copy(origin).add(shift.applyQuaternion(obj.quaternion));
        obj.updateMatrix();
        h.x=h.centerX+h.side*(width*.5-.014);
      }
    }
    for(const m of this.calipers){
      m.color.setHex(id==='diamond'?0x858581:0xf2ab14);
      m.metalness=id==='diamond'?.68:.28;
    }
    if(!this.rims.has(id))this.rims.set(id,this.buildRims(id));
    const active=this.rims.get(id);
    active.inlay.color.copy(this.paintMaterial.color);
    active.group.visible=true;
    this.carMeshes.push(...active.parts);
    this.wheelId=id;
    if(this.mode==='showcase'&&!this.particleGeo)this.setMode('showcase',true);
  }

  buildRims(id,inch=wheelTypes[id].inch){
    const hubs=this.hubs;
    // Include the outer flange beyond the nominal tyre bead seat.
    const scale=(inch*.0127+.022)/.249;
    const inlay=new THREE.MeshPhysicalMaterial({name:'Body-coloured annulus',metalness:.27,
      roughness:.245,clearcoat:.79,clearcoatRoughness:.166,envMapIntensity:1.26});
    inlay.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float edge=1.-abs(dot(normal,normalize(vViewPosition)));
        outgoingLight+=.29*sqrt(diffuseColor.rgb)*(.91+.64*edge);
        #include <opaque_fragment>`);
    };
    const parts=[];
    const group=new THREE.Group();
    group.name='YU7_'+id;
    this.modelGroup.add(group);
    const darkBarrelMat = new THREE.MeshStandardMaterial({
      name: 'Wheel_Diamond19_Barrel',
      color: new THREE.Color(0x06070a),
      metalness: 0.14,
      roughness: 0.62,
      envMapIntensity: 0.22,
    });
    // Visible inside the hollow rim, behind the bright face and ahead of
    // the recessed liner. Occlusion increases towards the brake assembly.
    const milledBarrel=new THREE.MeshStandardMaterial({
      name:'Wheel_InnerDrum',side:THREE.DoubleSide,color:0x36383c,
      metalness:.73,roughness:.294,envMapIntensity:.69
    });
    milledBarrel.onBeforeCompile=shader=>{
      shader.vertexShader='varying float drumDepth;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ndrumDepth=-position.z;');
      shader.fragmentShader='varying float drumDepth;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float access=1.-smoothstep(.012,.146,drumDepth);
        vec3 drumRay=(vec4(reflect(-normalize(vViewPosition),normal),0.)*viewMatrix).xyz;
        float glint=1.-smoothstep(.015,.37,abs(drumRay.y-.34));
        outgoingLight=(outgoingLight*(.57+.59*glint)+vec3(.014,.015,.018)*glint)*(.24+.76*access);
        #include <opaque_fragment>`);
    };
    const outerAeroRingMat = new THREE.MeshStandardMaterial({
      name: 'Wheel_Diamond19_OuterAeroRing',
      color: new THREE.Color(0x171b22),
      metalness: 0.28,
      roughness: 0.48,
      envMapIntensity: 0.34,
    });
    const aeroPetalMat = new THREE.MeshStandardMaterial({
      name: 'Wheel_Diamond19_AeroBlack',
      color: new THREE.Color(0x17191e),
      metalness: 0.18,
      roughness: 0.56,
      envMapIntensity: 0.72,
    });
    // Local coordinates follow the rotation of each vane. Slightly darken
    // the inset towards the hub and polish the shoulder near the rim.
    aeroPetalMat.onBeforeCompile=shader=>{
      shader.vertexShader='varying float radial;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nradial=length(position.xy);');
      shader.fragmentShader='varying float radial;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight*=.25+.33*smoothstep(.11,.23,radial);
        float shoulder=smoothstep(.212,.245,radial);
        vec3 ray=reflect(-normalize(vViewPosition),normal);
        float top=((vec4(ray,0.)*viewMatrix).xyz).y;
        outgoingLight*=.74+.41*smoothstep(-.65,.47,top);
        outgoingLight+=vec3(.016,.019,.024)*smoothstep(-.29,.61,top)*smoothstep(.08,.18,radial);
        float arc=1.-smoothstep(.014,.43,abs(top-.28));
        float flange=smoothstep(.172,.228,radial);
        outgoingLight+=vec3(.003,.004,.005)+vec3(.006,.008,.011)*shoulder;
        outgoingLight+=vec3(.021,.024,.028)*arc*(.19+.81*flange);
        outgoingLight+=vec3(.025,.03,.04)*pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
        #include <opaque_fragment>`);
    };
    const machinedSilverMat = new THREE.MeshStandardMaterial({
      name: 'Wheel_Diamond19_SilverCut',
      color: new THREE.Color(0xdde0e7),
      emissive: new THREE.Color(0x262b34),
      emissiveIntensity: 0.48,
      metalness: 0.62,
      roughness: 0.22,
      envMapIntensity: 1.25,
    });
    // Fine concentric machining is filtered out below pixel scale.
    machinedSilverMat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec2 cutFace;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ncutFace=position.xy;');
      shader.fragmentShader='varying vec2 cutFace;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float cutR=length(cutFace);
        float grain=sin(cutR*2870.)*(1.-smoothstep(.00039,.00107,fwidth(cutR)));
        vec2 axis=cutFace/max(cutR,.001);
        float brushed=mix(pow(abs(dot(axis,vec2(.56,.828))),6.),.3125,smoothstep(.043,.19,fwidth(cutR)/max(.002,cutR)));
        float satin=.72+.19*cos(cutR*28.-cutFace.y*13.)+.038*grain+.44*brushed;
        // Radial machining broadens the highlight perpendicular to the cut.
        vec3 reflected=reflect(-normalize(vViewPosition),normal);
        float azimuth=abs(dot(axis,normalize(reflected.xy+vec2(.0001,0.))));
        float widthCut=clamp(fwidth(azimuth)*2.7,0.,1.);
        float strip=mix(pow(azimuth,10.),.28*pow(azimuth,3.),widthCut);
        // Roll off the cut edge under the studio softboxes, retaining
        // the dark valve slots and polished shoulders in close-up.
        float rY=(vec4(reflected,0.)*viewMatrix).y;
        float sweep=1.-smoothstep(.012,.24,abs(rY-.135));
        outgoingLight*=satin*(.58+.42*sweep);
        outgoingLight/=1.+.38*outgoingLight;
        outgoingLight+=vec3(.235,.254,.269)*(strip*(.43+1.4*brushed)+.54*sweep);
        #include <opaque_fragment>`);
    };
    const lugMat = new THREE.MeshStandardMaterial({
      name: 'Wheel_Diamond19_Lug',
      color: new THREE.Color(0x1b1f27),
      metalness: 0.45,
      roughness: 0.45,
      envMapIntensity: 0.45,
    });

    // Shared geometries (19-inch rim outer lip R = 0.256m, inner tire bead seat ring seals cleanly to tire r_in = 0.265m)
    const profile=[[.259,.003],[.251,.003],[.247,.001],[.245,-.005],
      [.244,-.012],[.24,-.017],[.234,-.021],[.23,-.027],[.229,-.036],
      [.229,-.051],[.232,-.062],[.237,-.078],[.24,-.105],[.24,-.142]];
    const barrelGeo=new THREE.LatheGeometry(profile.map(([r,z])=>new THREE.Vector2(r,z)),144);
    barrelGeo.rotateX(Math.PI/2);

    // Dark bead-seat collar closing the 19-inch rim outer flange cleanly into the tire bead (zero gap)
    const beadSeatGeo = new THREE.RingGeometry(0.253, 0.268, 168);
    const outerAeroRingGeo = new THREE.RingGeometry(0.232, 0.254, 168);
    const rimLipGeo = new THREE.TorusGeometry(.251,id==='diamond'?.0026:.0023,14,192);
    const linerGeo = new THREE.CircleGeometry(.254,168);
    const hubTrimGeo = new THREE.RingGeometry(.024,.046,80);
    const tooling=milledSpokes(id,machinedSilverMat,aeroPetalMat,inlay);
    const spokes=tooling?.layers||spokeSet(id,machinedSilverMat,inlay,aeroPetalMat);
    group.userData.milled=!!tooling;

    // Compact matte-black center hub + 5 recessed lug wells + crisp 'mi' center cap
    const hubBossGeo = new THREE.CylinderGeometry(id==="rice"?.043:.053,.068,.025,72);
    hubBossGeo.rotateX(Math.PI / 2);
    hubBossGeo.translate(0, 0, -0.007);

    const lugWellGeo = new THREE.CylinderGeometry(.0168,.0186,.004,36);
    lugWellGeo.rotateX(Math.PI / 2);
    const lugGeo = new THREE.CylinderGeometry(.0106,.0115,.007,6);
    lugGeo.rotateX(Math.PI / 2);

    const valveBase=new THREE.CylinderGeometry(.011,.013,.011,18);
    const valveTip=new THREE.CylinderGeometry(.0042,.0042,.009,16);
    for(const part of [valveBase,valveTip])part.rotateX(Math.PI/2);
    const capRingGeo = new THREE.TorusGeometry(.0233,.0021,12,64);
    const capTex = this.capTex??=createWheelCapTexture();
    const capGeo = new THREE.CircleGeometry(.023,64);
    const capMat = new THREE.MeshStandardMaterial({
      name: 'Wheel_Diamond19_Cap',
      map: capTex,
      metalness: 0.35,
      roughness: 0.28,
    });

    const wheelGroupAll = new THREE.Group();
    wheelGroupAll.name='WheelSamples_'+id;

    hubs.forEach((h, idx) => {
      const wg = new THREE.Group();
      wg.name='Wheel_'+id+'_'+idx;
      wg.position.set(h.x, h.y, h.z);
      // Face outward along +X (right) or -X (left)
      wg.rotation.y = h.side > 0 ? Math.PI / 2 : -Math.PI / 2;

      const barrel = new THREE.Mesh(barrelGeo, milledBarrel);
      const beadSeat = new THREE.Mesh(beadSeatGeo, darkBarrelMat);
      beadSeat.position.z = -0.014;
      const outerAeroRing = new THREE.Mesh(outerAeroRingGeo, outerAeroRingMat);
      outerAeroRing.position.z = -0.024;
      const liner=new THREE.Mesh(linerGeo,darkBarrelMat);
      liner.position.z=-.142;
      const rimLip = new THREE.Mesh(rimLipGeo,outerAeroRingMat);
      rimLip.position.z = 0.0018;
      const hubBoss = new THREE.Mesh(hubBossGeo, darkBarrelMat);
      const capRing = new THREE.Mesh(capRingGeo,outerAeroRingMat);
      capRing.position.z = 0.0102;
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.z = 0.0106;

      for(const part of [barrel,beadSeat,outerAeroRing,rimLip,liner])part.scale.set(scale,scale,1);
      wg.add(barrel,beadSeat,outerAeroRing,rimLip,hubBoss,capRing,cap,liner);
      if(id==='plum'){
        const trim=new THREE.Mesh(hubTrimGeo,machinedSilverMat);
        trim.position.z=.006;
        wg.add(trim);
      }

      const count=tooling?.count??(id==='rice'?8:id==='ray'?24:id==='leaf'?8:id==='prism'?4:5);
      for(let k=0;k<count;k++){
        const angle=(tooling?.phase??(id==='blade'?.933:id==='leaf'?1.446:id==='lowDrag'?1.31:Math.PI/2))+k*2*Math.PI/count;
        for(const [geo,mat] of spokes){
          const part=new THREE.Mesh(geo,mat);
          part.rotation.z=angle;
          part.scale.set(scale,scale,1);
          if(!tooling&&id==='rice'&&k%2&&geo.boundingBox?.max.y<=.028)part.scale.y*=.58;
          wg.add(part);
        }
      }
      for(let k=0;k<5;k++){
        const ang=Math.PI/2+k*2*Math.PI/5;
        // 5 subtle dark recessed lug bolts nestled inside the dark hub
        const lugAng=ang+(id==='plum'?0:Math.PI/5);
        const lugWell = new THREE.Mesh(lugWellGeo, darkBarrelMat);
        lugWell.position.set(Math.cos(lugAng) * 0.048, Math.sin(lugAng) * 0.048, 0.0095);
        const lug = new THREE.Mesh(lugGeo, lugMat);
        lug.position.set(Math.cos(lugAng) * 0.048, Math.sin(lugAng) * 0.048, 0.0112);
        if(['plum','blade','lowDrag','dual','five','sport','mirror','alloy','graphite'].includes(id))wg.add(lugWell, lug);
      }
      const valve=new THREE.Mesh(valveBase,outerAeroRingMat);
      const tip=new THREE.Mesh(valveTip,machinedSilverMat);
      const angle={diamond:-.89,plum:-.95,blade:-2.31,rice:-Math.PI/2}[id]??-.61;
      const r=(id==='diamond'?.214:.224)*scale;
      valve.position.set(r*Math.cos(angle),r*Math.sin(angle),.009);
      tip.position.set(valve.position.x,valve.position.y,.017);
      wg.add(valve,tip);
      wheelGroupAll.add(wg);
      wg.traverse((child) => {
        if (child.isMesh) {
          child.userData.forceParticleClass = 'wheel';
          parts.push(child);
        }
      });
    });

    // Batch repeated geometry, keeping the original transforms for surface sampling.
    const batches=new Map();
    wheelGroupAll.updateMatrixWorld(true);
    wheelGroupAll.traverse(part=>{
      if(!part.isMesh)return;
      if(!batches.has(part.geometry))batches.set(part.geometry,[]);
      batches.get(part.geometry).push(part);
    });
    wheelGroupAll.visible=false;
    group.add(wheelGroupAll);
    for(const [geometry,parts] of batches){
      const batch=new THREE.InstancedMesh(geometry,parts[0].material,parts.length);
      batch.name=parts[0].material.name;
      parts.forEach((part,i)=>batch.setMatrixAt(i,part.matrixWorld));
      group.add(batch);
    }
    return {group,parts,inlay};
  }

  buildStardustParticles(targetCount = 18000) {
    this.modelGroup.updateMatrixWorld(true);

    const buckets = {
      paint: [],
      glass: [],
      trim: [],
      wheel: [],
      headlight: [],
      taillight: [],
      badge: [],
      interior: [],
    };

    const vA = new THREE.Vector3();
    const vB = new THREE.Vector3();
    const vC = new THREE.Vector3();
    const center = new THREE.Vector3();

    // Balanced distribution across all 8 authentic YU7 component classes
    const areaWeights = {
      paint: 6400,
      glass: 1250,
      trim: 2100,
      wheel: 2900,
      headlight: 900,
      taillight: 1200,
      badge: 550,
      interior: 2700,
    };

    for (const mesh of this.carMeshes) {
      const geo = mesh.geometry;
      const posAttr = geo.attributes.position;
      const normAttr = geo.attributes.normal;
      if (!posAttr) continue;
      const idx = geo.index;
      const triCount = idx ? idx.count / 3 : posAttr.count / 3;
      const matName = mesh.material?.name || '';

      for (let t = 0; t < triCount; t++) {
        const i0 = idx ? idx.getX(t * 3) : t * 3;
        const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

        vA.fromBufferAttribute(posAttr, i0).applyMatrix4(mesh.matrixWorld);
        vB.fromBufferAttribute(posAttr, i1).applyMatrix4(mesh.matrixWorld);
        vC.fromBufferAttribute(posAttr, i2).applyMatrix4(mesh.matrixWorld);

        const abx = vB.x - vA.x, aby = vB.y - vA.y, abz = vB.z - vA.z;
        const acx = vC.x - vA.x, acy = vC.y - vA.y, acz = vC.z - vA.z;
        const area2 = Math.hypot(
          aby * acz - abz * acy,
          abz * acx - abx * acz,
          abx * acy - aby * acx
        );
        if (area2 < 1e-8) continue;

        center.copy(vA).add(vB).add(vC).multiplyScalar(1 / 3);
        const cls = mesh.userData.forceParticleClass || classifyMesh(mesh.name, matName, center.z);

        // Emphasize upper silhouette crests, hood shoulder lines, fender flares & light rims
        let edgeBoost = 1.0;
        if (cls === 'paint') {
          const h = center.y;
          const ax = Math.abs(center.x);
          if (h > 1.25) edgeBoost *= 1.55;
          if (ax > 0.86 && h > 0.55 && h < 1.18) edgeBoost *= 1.4;
        }
        if (normAttr) {
          const n0x = normAttr.getX(i0), n0y = normAttr.getY(i0), n0z = normAttr.getZ(i0);
          const n1x = normAttr.getX(i1), n1y = normAttr.getY(i1), n1z = normAttr.getZ(i1);
          const dn = Math.abs(n0x - n1x) + Math.abs(n0y - n1y) + Math.abs(n0z - n1z);
          if (dn > 0.35) edgeBoost *= 1.35;
        }

        buckets[cls].push(vA.x, vA.y, vA.z, vB.x, vB.y, vB.z, vC.x, vC.y, vC.z, area2 * 0.5 * edgeBoost);
      }
    }

    const positions = [];
    const colors = [];
    const sizes = [];
    const phases = [];
    const scatterDirs = [];
    const delays = [];

    let seed = 42077;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    let pIndex = 0;
    for (const key of Object.keys(areaWeights)) {
      const arr = buckets[key];
      const triN = Math.floor(arr.length / 10);
      if (triN === 0) continue;

      const cumArea = new Float64Array(triN);
      let totalArea = 0;
      for (let i = 0; i < triN; i++) {
        totalArea += arr[i * 10 + 9];
        cumArea[i] = totalArea;
      }

      const count = Math.round((areaWeights[key] / 18000) * targetCount);
      for (let k = 0; k < count; k++) {
        const rTarget = rand() * totalArea;
        let lo = 0, hi = triN - 1;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (cumArea[mid] < rTarget) lo = mid + 1;
          else hi = mid;
        }
        const base = lo * 10;
        let u = rand();
        let v = rand();
        if (u + v > 1) {
          u = 1 - u;
          v = 1 - v;
        }
        const w = 1 - u - v;
        const px = arr[base] * w + arr[base + 3] * u + arr[base + 6] * v;
        const py = arr[base + 1] * w + arr[base + 4] * u + arr[base + 7] * v;
        const pz = arr[base + 2] * w + arr[base + 5] * u + arr[base + 8] * v;

        positions.push(px, py, pz);
        colors.push(1, 1, 1);

        let sz = 1.15;
        if (key === 'headlight' || key === 'taillight') sz = 1.75;
        else if (key === 'badge' || key === 'wheel') sz = 1.32;
        else if (key === 'paint') sz = 1.08 + rand() * 0.36;
        else sz = 0.96 + rand() * 0.32;
        sizes.push(sz);

        phases.push(rand() * Math.PI * 2);

        const ang = Math.atan2(pz, px) + (rand() - 0.5) * 2.1;
        const rad = 4.4 + rand() * 7.5;
        const sy = -1.2 + rand() * 5.6;
        scatterDirs.push(Math.cos(ang) * rad, sy, Math.sin(ang) * rad);
        delays.push(THREE.MathUtils.clamp((py / 2.0) * 0.42 + rand() * 0.58, 0, 1));

        this.partIndices[key].push(pIndex++);
      }
    }

    this.particleCount = pIndex;
    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    this.particleGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    this.particleGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
    this.particleGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
    this.particleGeo.setAttribute('aScatter', new THREE.Float32BufferAttribute(scatterDirs, 3));
    this.particleGeo.setAttribute('aDelay', new THREE.Float32BufferAttribute(delays, 1));

    this.particleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 1.0 },
        uAlpha: { value: 1.0 },
        uSceneMode: { value: 0 },
        uPixelRatio: this.pixelRatio,
      },
      vertexShader: `
        attribute vec3 color;
        attribute float aSize;
        attribute float aPhase;
        attribute vec3 aScatter;
        attribute float aDelay;

        uniform float uTime;
        uniform float uProgress;
        uniform float uSceneMode;
        uniform float uPixelRatio;

        varying vec3 vColor;
        varying float vAlpha;
        varying float vSpark;

        void main() {
          float localP = clamp((uProgress * 1.34) - aDelay * 0.34, 0.0, 1.0);
          float ease = 1.0 - pow(1.0 - localP, 3.0);

          vec3 targetPos = position;

          vec3 drift = vec3(0.0);
          if (uSceneMode < 0.5) {
            drift.y = sin(uTime * 1.4 + aPhase) * 0.01;
          } else if (uSceneMode < 1.5) {
            drift.x = sin(uTime * 0.9 + aPhase * 1.7) * 0.015;
            drift.y = cos(uTime * 1.2 + aPhase) * 0.012;
          } else {
            float scan = sin(position.y * 14.0 - uTime * 4.5);
            drift.x = step(0.96, scan) * sin(uTime * 36.0 + aPhase) * 0.02;
            drift.y = sin(uTime * 5.0 + aPhase) * 0.005;
          }
          targetPos += drift;

          float swirl = (1.0 - ease) * (uSceneMode > 1.5 ? 4.8 : 2.8);
          float cs = cos(swirl);
          float sn = sin(swirl);
          vec3 scat = vec3(
            aScatter.x * cs - aScatter.z * sn,
            aScatter.y,
            aScatter.x * sn + aScatter.z * cs
          );

          vec3 pos = mix(scat, targetPos, ease);

          float twinkle = 0.62 + 0.38 * sin(uTime * 2.8 + aPhase * 3.2);
          float lockFlash = sin(localP * 3.14159) * 0.75;
          vSpark = twinkle + lockFlash;
          vColor = color;

          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          gl_PointSize = clamp(aSize * uPixelRatio * (15.0 / max(-mv.z, 2.0)) * (1.0 + lockFlash * 0.4), 1.35, 6.2);
          vAlpha = (0.48 + 0.42 * twinkle) * (0.38 + 0.62 * ease);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uAlpha;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vSpark;

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;

          float core = exp(-d * d * 46.0);
          float halo = exp(-d * d * 10.5) * 0.36;
          float alpha = (core + halo) * vAlpha * uAlpha;
          if (alpha < 0.02) discard;

          vec3 col = vColor * (1.02 + 0.36 * core * vSpark);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.particlePoints = new THREE.Points(this.particleGeo, this.particleMat);
    this.carPivot.add(this.particlePoints);
  }

  applyPalette(palette, sceneId) {
    this.currentPalette = palette;
    if (!this.particleGeo) return;
    const colAttr = this.particleGeo.attributes.color;
    const c = new THREE.Color();

    for (const [partKey, indices] of Object.entries(this.partIndices)) {
      const hex = palette[partKey] || '#ffffff';
      c.set(hex);
      // Gently harmonize body-paint particles with chosen real paint swatch
      if(partKey==='interior')c.lerp(this.seatEdge.value,.8);
      if (partKey === 'paint') {
        const preset = this.activeFinish||PAINT_PRESETS[this.currentPaint];
        if (preset) {
          const pc = new THREE.Color(preset.swatch || preset.hex);
          c.lerp(pc, this.currentPaint === 'titanium' ? 0.34 : 0.24);
        }
      }
      for (let i = 0; i < indices.length; i++) {
        const idx = indices[i];
        colAttr.setXYZ(idx, c.r, c.g, c.b);
      }
    }
    colAttr.needsUpdate = true;

    if (this.particleMat) {
      this.particleMat.uniforms.uSceneMode.value =
        sceneId === 'orrery' ? 0 : sceneId === 'xianxia' ? 1 : 2;
    }
  }

  setTrim(id){
    if(this.fleet){trimFleet(this,id);return id}
    this.trimId=Object.hasOwn(trims,id)?id:'blue';
    const colors=trims[this.trimId];
    this.seatEdge.value.setHex(colors[1]);
    for(const [material,part] of this.trimMaterials)material.color.setHex(colors[part]);
    if(this.particleGeo)this.applyPalette(this.currentPalette,this.sceneId);
    return this.trimId;
  }

  setPaint(paintId, palette,finish) {
    const preset = finish||PAINT_PRESETS[paintId];
    this.activeFinish=preset;
    if (!preset) return;
    this.currentPaint = paintId;
    if (this.paintMaterial) {
      this.paintMaterial.color.set(preset.hex);
      this.paintMaterial.metalness = preset.metalness;
      this.paintMaterial.roughness = preset.roughness;
      this.paintMaterial.clearcoat = preset.clearcoat ?? 0.8;
      this.paintMaterial.clearcoatRoughness = preset.clearcoatRoughness ?? 0.14;
    }
    if(this.fleet)this.rims.get(this.wheelId)?.inlay.color.copy(this.paintMaterial.color);
    this.applyPalette(palette || this.currentPalette || {}, this.sceneId);
  }

  setSceneLift(sceneId, liftHeight) {
    this.sceneId = sceneId;
    this.targetLift = liftHeight;
    this.syncVisibility();
  }

  setMode(mode, instant = false) {
    if (mode === 'particles' && !this.particleGeo && this.carMeshes.length) {
      this.buildStardustParticles();
      this.applyPalette(this.currentPalette, this.sceneId);
    }
    this.mode = mode;
    this.targetModeBlend = mode === 'showcase' ? 1 : 0;
    if (instant) {
      this.modeBlend = this.targetModeBlend;
      this.syncVisibility();
    } else if (mode === 'particles') {
      this.replayConvergence();
    }
  }

  replayConvergence() {
    if (this.mode !== 'particles') {
      this.setMode('particles', true);
    }
    this.convergenceT = 0;
    this.isConverging = true;
  }

  syncVisibility() {
    const showSolid = this.modeBlend > 0.62;
    this.modelGroup.visible = showSolid;
    if(!showSolid&&this.snowpack)this.snowpack.mesh.visible=false;
    if (this.shadowMesh) {
      this.shadowMesh.material.opacity = showSolid ? (this.sceneId === 'xianxia' ? .62 : .78) : .24;
    }
    if (this.particleMat) {
      // Particles shine fully in particle mode, gently fade out when solid PBR car materializes
      const alpha = THREE.MathUtils.clamp(1.0 - this.modeBlend * 1.25, 0, 1);
      this.particleMat.uniforms.uAlpha.value = alpha;
      this.particlePoints.visible = alpha > 0.01;
    }
  }

  update(t, dt) {
    // Smooth lift interpolation per scene
    this.currentLift = THREE.MathUtils.lerp(this.currentLift, this.targetLift, Math.min(1, dt * 4.5));
    const floatAmp = this.sceneId === 'cyberpunk' ? 0.008 : 0.032;
    const floatY = Math.sin(t * 1.35) * floatAmp;
    this.carPivot.position.y = THREE.MathUtils.lerp(this.currentLift + floatY, GROUND, this.modeBlend);

    // Mode crossfade blend
    if (Math.abs(this.modeBlend - this.targetModeBlend) > 0.001) {
      this.modeBlend = THREE.MathUtils.lerp(this.modeBlend, this.targetModeBlend, Math.min(1, dt * 5.0));
      this.syncVisibility();
    }

    // Stardust convergence animation (2.4s smooth cinematic lock-in)
    if (this.isConverging) {
      this.convergenceT = Math.min(1, this.convergenceT + dt / 2.35);
      if (this.convergenceT >= 1) this.isConverging = false;
    }

    if (this.particleMat) {
      this.particleMat.uniforms.uTime.value = t;
      this.particleMat.uniforms.uProgress.value = this.convergenceT;
    }
  }
}
