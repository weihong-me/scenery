import {GROUND,SHORE,FAR_BANK} from './site.js';
import * as THREE from 'three';

// A continuous plaza, lake and distant horizon in world coordinates.
// Quality changes never move or reorient the geometry.
export function buildQuay(u,dispose){
  const strip=new THREE.BufferGeometry(),v=[0,GROUND,0],idx=[];
  const sectors=144;
  function ring(radius,y){
    const first=v.length/3;
    for(let j=0;j<sectors;j++){
      const a=j*Math.PI*2/sectors;
      v.push(-radius*Math.sin(a),y,-radius*Math.cos(a));
      const a0=first+j,a1=first+(j+1)%sectors;
      if(first===1)idx.push(0,a0,a1);
      else idx.push(a0-sectors,a0,a1-sectors,a0,a1,a1-sectors);
    }
  }
  ring(SHORE,GROUND);
  for(let i=1;i<=31;i++){
    const f=i/31;
    ring(SHORE+(FAR_BANK-SHORE)*f*(.38+.62*f),GROUND);
  }
  ring(190,GROUND);
  ring(190,107);
  // Continue the horizon above the widest aerial view. An inward roof closes
  // the last rays on split screens without changing UVs on the old cylinder.
  ring(190,214);
  ring(.01,214);
  strip.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  strip.setIndex(idx);
  // Two adjacent slices per lookup for coherent 3D cloud noise. The red
  // channel remains identical for stone, rain, stars and plant variation.
  const data=new Uint8Array(2*256*256);
  let seed=5791;
  for(let i=0;i<data.length;i+=2)data[i]=(seed=Math.imul(seed,1664525)+1013904223)>>>24;
  for(let i=0;i<65536;i++){
    const x=(i+37)&255,y=((i>>8)+17)&255;
    data[i*2+1]=data[(y*256+x)*2];
  }
  const rgba=new Uint8Array(256*256*4);
  for(let j=0;j<65536;j++){
    rgba[4*j]=data[2*j];rgba[4*j+1]=data[2*j+1];
    rgba[4*j+2]=rgba[4*j+3]=128;
  }
  const grain=new THREE.DataTexture(rgba,256,256,THREE.RGBAFormat);
  grain.wrapS=grain.wrapT=THREE.RepeatWrapping;
  grain.generateMipmaps=true;
  grain.minFilter=THREE.LinearMipmapLinearFilter;
  grain.magFilter=THREE.LinearFilter;
  grain.needsUpdate=true;
  dispose.push(strip,grain);
  u.bankNormal={value:new THREE.Vector3()};
  u.grain={value:grain};
  u.shadowLeaves={value:null};
  u.canopyWind={value:new THREE.Vector3()};
  u.banks={value:new THREE.Vector2()};
  u.framed={value:false};
  const forward=new THREE.Vector3(),point=new THREE.Vector3();
  function align(mesh,camera){
    camera.updateMatrixWorld();
    camera.getWorldDirection(forward);
    forward.y=0;forward.normalize();
    u.bankNormal.value.copy(forward);
    function row(distance){
      point.copy(forward).multiplyScalar(distance);
      point.y=GROUND;
      return .5+.5*point.project(camera).y;
    }
    u.banks.value.set(row(SHORE),row(FAR_BANK));
  }
  return {strip,align};
}

export const quayVertex=`
  uniform bool framed;
  uniform vec2 banks;
  uniform float uCity,uParallax,uAspect,uTime,wet,snow;
  float waveHeight(vec2 p){
    return .019*sin(dot(p,vec2(.38,.74))+uTime*1.25)
          +.011*sin(dot(p,vec2(-.81,.34))-uTime*1.8)
          +.0068*sin(dot(p,vec2(.91,-1.42))+uTime*2.28)*(.54+.46*sin(.24*p.y+.48*uTime+.35*sin(.14*p.x)))
          +.0045*sin(dot(p,vec2(1.41,.37))-uTime*1.57);
  }
  varying vec4 clip;
  varying vec4 original;
  varying float relief;
  varying vec3 site;
  uniform float planted;
  void main(){
    site=(modelMatrix*vec4(position,1.)).xyz;
    float radius=length(site.xz);
    if(planted>.5&&radius>${SHORE}.0&&radius<${FAR_BANK}.0){
      float edge=smoothstep(0.,6.,min(radius-${SHORE}.0,${FAR_BANK}.0-radius));
      site.y+=edge*waveHeight(site.xz)*(1.+wet*.55-snow*.48);
    }
    clip=framed?vec4(position.xy,.999,1.):projectionMatrix*viewMatrix*vec4(site,1.);
    original=clip;
    relief=planted*smoothstep(50.,118.,radius)*.45;
    gl_Position=clip;
  }`;

export const quayFragment=`
  varying vec4 clip;
  varying vec4 original;
  varying float relief;
  varying vec3 site;
  uniform bool framed;
  uniform vec2 banks;
  uniform vec3 canopyWind;
  uniform sampler2D grain,shadowLeaves,floorColor,floorNormal;
  uniform float shoreGain;
  // Project the plate onto the three connected surfaces. Off-axis and tiled
  // cameras use the original clip coordinates instead of framebuffer pixels.
  float plateY(float y){
    if(framed)return y;
    if(y<banks.x)return .43*y/max(.001,banks.x);
    if(y<banks.y)return .43+.082*(y-banks.x)/max(.001,banks.y-banks.x);
    return .512+.488*(y-banks.y)/max(.001,1.-banks.y);
  }
  // Signed distance to bevelled slab edges with screen-space antialiasing.
  vec3 pavement(vec2 p,float city,float wet,float snow,float night){
    vec2 slab=mix(vec2(1.05,.56),vec2(1.9,1.12),city);
    vec2 cell=p/slab;
    cell.x+=.5*mod(floor(cell.y),2.)*(1.-city);
    vec2 grid=(.5-abs(fract(cell)-.5))*slab;
    float joint=min(grid.x,grid.y);
    float px=max(.001,max(length(dFdx(p)),length(dFdy(p))));
    float visible=1.-smoothstep(.045,.26,px);
    // Small losses at the arris of the stone. Filter the joint itself
    // instead of thickening the grout as it recedes towards the water.
    float wear=texture2D(grain,p*.061).r;
    float chip=smoothstep(.56,.95,wear)*(1.-.82*city);
    float gap=.003+.009*chip;
    float line=(1.-smoothstep(.001,gap+px*.68,joint))*visible*min(1.,.014/px);
    float rim=(1.-smoothstep(.003,.012+px,joint))*visible-line;
    float tile=textureLod(grain,(floor(cell)+.5)/256.,0.).r-.5;
    float mineral=texture2D(grain,p*.44).r-.5;
    float poolNoise=texture2D(grain,p*.018).r-.5;
    float runoff=texture2D(grain,p*.0047+.002*wear).r;
    float puddle=wet*smoothstep(.52,.81,.72*runoff+.28*wear+tile*.084);
    float shade=(tile*.236+mineral*.258+poolNoise*.243)*(1.-.29*city);
    // Exposed aggregate and a broken edge under the polished coping.
    if(city>.5){
      float scale=texture2D(grain,p*.217).g;
      float feldspar=smoothstep(.62,.92,.62*wear+.38*scale);
      float lineLight=exp(-abs(joint-.017)*187.)*visible;
      shade+=.094*feldspar-.049*scale+.081*lineLight;
    }
    // Irregular mineral veins inside the individual paving blocks.
    float veins=texture2D(grain,p*vec2(.013,.047)+.004*wear).r;
    shade+=.108*(veins-.5)-.09*smoothstep(.74,.9,veins)*(1.-city);
    shade+=.13*(runoff-.5)-.16*puddle;
    float relief=1.+(shade-.42*line+.13*rim)*(1.-snow*.7);
    return vec3(relief,poolNoise+.33*mineral-.48*puddle,line);
  }`;

