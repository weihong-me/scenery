import * as THREE from 'three';
import {rawSurvey} from './valley.js';
import {airShader} from './daylight.js';
import {GROUND} from './site.js';

// Evaluated, indexed surfaces from production/seasons/build.py. One copy
// per species in memory. The receiving shore, reflection and car probe
// share the same transforms, rather than separate camera-facing scenery.
const palette=[0x665044,0x70a346,0xff9db6,0xffbc56,0xffb258,0xb7915f,
  0x29415a,0x384450,0x9b978b,0x693727,0x74ddfc,0xdbd0be,0xb53722,0x344151,0xb32226,0x293625];
const promises=new Map();
function file(name){
  if(!promises.has(name))promises.set(name,rawSurvey('garden/'+name+'-127.dat').catch(e=>{promises.delete(name);throw e}));
  return promises.get(name);
}
export function readPlant(buffer){
  const [n,indices,bytes]=new Uint32Array(buffer,0,3);
  const stride=(buffer.byteLength-12-indices*bytes)/n;
  if(!n||!indices||indices%3||![2,4].includes(bytes)||![12,16].includes(stride))
    throw Error('Invalid promenade mesh');
  const p=new Float32Array(n*3),normal=new Int8Array(n*3),tags=new Uint8Array(n*3);
  const data=new DataView(buffer),energy=new Uint8Array(n*4);
  for(let i=0,j=12;i<n;i++,j+=stride){
    if(stride===16)for(let c=0;c<4;c++)energy[4*i+c]=data.getUint8(j+12+c);
    for(let k=0;k<3;k++){
      p[3*i+k]=data.getInt16(j+2*k,true)*.0004;
      normal[3*i+k]=data.getInt8(j+6+k);
      tags[3*i+k]=data.getUint8(j+9+k);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setIndex(new THREE.BufferAttribute(new (bytes===2?Uint16Array:Uint32Array)(buffer,12+stride*n),1));
  geo.setAttribute('position',new THREE.BufferAttribute(p,3));
  geo.setAttribute('normal',new THREE.BufferAttribute(normal,3,true));
  geo.setAttribute('energy',new THREE.BufferAttribute(energy,4,true));
  geo.setAttribute('tag',new THREE.BufferAttribute(tags,3));
  geo.computeBoundingSphere();geo.boundingSphere.radius+=.48;
  return geo;
}

const vertexShader=`
  attribute vec3 tag;
  attribute vec4 energy;
  varying vec3 site,N,matter,local;
  varying vec4 bakedLight;
  uniform vec4 flow,seasonMix,snowBed;
  uniform float uTime;
  void main(){
    local=position;
    bakedLight=energy*energy;
    matter=tag*vec3(1.,.004,1./176.);
    vec4 w=modelMatrix*vec4(position,1.);
    N=mat3(modelMatrix)*normal;
    float part=matter.x;
    if(part<3.5||part==14.){
      float sway=sin(1.65*uTime-dot(w.xz,flow.xy)*1.1+.46*w.y);
      float twig=sin(4.45*uTime+w.y*2.8+w.x*.5+w.z);
      float bend=pow(max(.0,w.y)*.21,2.);
      w.xz+=flow.xy*flow.z*bend*(.21+.13*sway+.027*twig);
      w.y-=bend*snowBed.y*.115;
    }
    site=w.xyz;
    gl_Position=projectionMatrix*viewMatrix*w;
  }`;

const fragmentShader=`
  varying vec3 site,N,matter,local;
  varying vec4 bakedLight;
  uniform vec3 sunDir,burstColor,lanternHue,holidayLight;
  uniform vec3 dye[16];
  uniform float daylightGain,uNight,uTime,wet,flash,uCity,wishTime,sunset;
  uniform vec3 wishTint;
  uniform vec4 seasonMix,streetClock,surfaceLife,thermals;
  uniform sampler2D grain;
  ${airShader}
  void main(){
    int tile=int(matter.x+.5);
    float k=matter.y;
    bool blade=tile==1;
    bool petal=tile==2||tile==3;
    float phase=clamp(surfaceLife.y,0.,1.);
    if(blade&&k>.004+dot(seasonMix,vec4(.23+.49*phase,1.,.91-.56*phase,.004)))discard;
    if(petal&&k>seasonMix.x*(.48+.52*sin(phase*3.14159))+.043*seasonMix.y)discard;
    if(tile==14&&k>seasonMix.z+.23*seasonMix.w)discard;
    vec3 n=normalize(N+vec3(.00001)),v=normalize(cameraPosition-site);
    if(dot(n,v)<0.)n=-n;
    float up=max(.0,n.y);
    vec2 uv=(site.xz+site.y*vec2(.37,.714))*vec2(.126,.28);
    float fine=texture2D(grain,uv).g;
    float fissure=texture2D(grain,site.xz*.051+site.y*vec2(.18,.025)).r;
    vec3 ink=dye[tile]*matter.z*(.78+.34*k);
    if(blade){
      ink=mix(ink,vec3(.031,.112,.026)*(.52+.96*k)*matter.z,seasonMix.y*.81);
      ink=mix(ink,mix(vec3(.59,.072,.009),vec3(.89,.42,.042),smoothstep(.02,.74,k))*matter.z,seasonMix.z);
    }
    if(petal)ink*=mix(vec3(1.,.39,.51),vec3(1.45,1.54,1.8),k);
    if(tile==0||tile==8||tile==7){
      ink*=.55+.61*fine+.34*fissure;
      if(tile==8)ink=mix(ink,vec3(.048,.063,.025),.69*smoothstep(.55,.78,fissure)*(1.-seasonMix.w));
    }
    float depth=tile==8?snowBed.x:tile<4?snowBed.y:snowBed.w;
    float cap=snowCatch(site,up+.17*float(blade),depth,fine);
    float shelter=1.-smoothstep(.34,1.,matter.z);
    float rain=wet*(1.-shelter*thermals.z*.63);
    float rime=thermals.x*up*smoothstep(.39,.71,fine)*.39;
    ink=mix(ink*(1.-rain*.26),vec3(.72,.83,.95),rime);
    ink=mix(ink,vec3(.87,.91,.96),cap);
    float nl=dot(n,sunDir);
    vec3 bounce=diffuseSky(n)*(.56+.44*smoothstep(-.1,1.61,local.y));
    vec3 direct=beam*daylightGain*cloudGap(site)*mountainSun(site,n);
    vec3 c=ink*(bounce+direct*(max(nl,0.)+float(blade||petal)*.75*max(-nl,0.)));
    // The two Cycles fields share the indexed vertex stream. Day is
    // indirect-only, night includes spill from windows and actual lamps.
    float lampsOn=smoothstep(.11,.87,uNight+.23*sunset);
    vec3 dayReturn=bakedLight.x*(.79*skyFill+.21*landFill);
    vec3 localReturn=bakedLight.yzw*(1.+.22*min(1.,length(holidayLight)));
    c+=ink*(1.-.45*rain)*mix(dayReturn*1.6,localReturn,lampsOn);
    float edge=pow(1.-clamp(dot(n,v),0.,1.),4.);
    if(tile==6){
      // Recessed rooms behind the storefront. The blinds stay on the glass.
      vec3 back=local-v*mix(.7,1.98,k)/max(.29,abs(dot(n,v)));
      float bay=floor((site.x+.67*site.z)*.5);
      float tenant=fract(sin(bay*14.38+floor(site.y*.34)*73.01)*493.51);
      float lit=smoothstep(.29,.65,.48*k+.64*tenant+.14*sin(streetClock.x+bay*.9+uTime*.015));
      float bars=smoothstep(.78,.94,cos(local.y*25.3+tenant*9.))*(1.-smoothstep(.04,.18,fwidth(local.y)));
      float recess=smoothstep(.08,.18,fract((back.x+.4*back.z)*.39));
      float shade=smoothstep(.03,.42,fract(back.y*.32))*(.21+.79*recess);
      vec3 glow=mix(vec3(1.34,.41,.10),vec3(.38,.82,1.17),uCity*smoothstep(.7,.95,k));
      c+=.24*skyFill*(.33+edge)+glow*(.036+.62*uNight)*lit*(1.-bars*.51)*(.13+.87*shade);
      c+=glow*pow(max(.0,cos(2.01*back.y+tenant)),42.)*lit*.36*uNight;
    }
    if(tile==4||tile==10){
      vec3 glow=mix(dye[tile],lanternHue,.29*min(1.,length(holidayLight)));
      c+=glow*(.096+uNight*(tile==4?1.78:1.18))*(.84+.16*sin(k*10.+uTime*.42));
    }
    if(tile==4||tile==6||tile==10){
      float distanceAlong=abs(site.x+.47*site.z)*.037;
      float beat=wishTime-distanceAlong;
      float parade=exp(-3.4*abs(beat-2.1))+exp(-2.9*abs(beat-6.48))+exp(-2.4*abs(beat-13.6));
      float ember=pow(.5+.5*cos(.53*uTime+distanceAlong*8.+k),6.);
      c+=holidayLight*ember*(.064+.18*uNight)+wishTint*parade*(.27+.46*uNight);
    }
    bool metal=tile==5||tile==13;
    if(metal||tile==6||rain>.08){
      vec3 h=normalize(v+sunDir);
      float nv=max(.001,dot(n,v)),ndl=max(.0,nl);
      float rough=metal?.28+.19*k:tile==6?.182+.1*k:.62+.13*fine;
      float width=max(.045,rough*rough*(1.-.58*rain)+.23*fwidth(dot(n,h)));
      float a2=width*width;
      float d=dot(n,h);d=d*d*(a2-1.)+1.;
      float g=width*.5;
      float spec=a2*ndl/(12.56637*d*d*(nv*(1.-g)+g)*(ndl*(1.-g)+g));
      vec3 f0=metal?ink*.77:vec3(.042);
      vec3 reflectance=mix(f0,vec3(1.),pow(1.-clamp(dot(v,h),0.,1.),5.));
      c+=direct*reflectance*spec/(1.+.22*spec);
      c+=skyFill*edge*(.116+rain*.22);
    }
    if(tile==8){
      float stain=(1.-smoothstep(.07,1.31,site.y+.38*fissure))*(1.-cap);
      c*=mix(vec3(1.),vec3(.51,.64,.52),stain);
      c+=landFill*vec3(.04,.062,.057)*stain;
    }
    if(tile==0||tile==9) c+=holidayLight*ink*.18*uNight;
    c+=ink*(flash*burstColor*.92+uNight*vec3(.081,.092,.15));
    gl_FragColor=vec4(airPath(c,site,0.),1.);
  }`;

export function promenadeAssets(near,models,u,city,dispose){
  const names=city?['avenue','arcade','guideway']:['prunus','stones','teahouse','arch'];
  let pending,retired=false;
  const shared={...u,dye:{value:palette.map(x=>new THREE.Color(x))}};
  const material=new THREE.ShaderMaterial({uniforms:shared,side:THREE.DoubleSide,vertexShader,fragmentShader});
  dispose.push(material,{dispose(){retired=true}});
  u.gardenReady={value:0};
  const definitions=city?{
    guideway:[[0,0,4,0]],
    avenue:[[4,10.93,.95,-.39],[118,10.93,.69,1.84],[173,10.85,.81,.79]],
    arcade:[[108,49,.7,.04],[24,54,.77,-.11],[150,51,.83,.22]]
  }:{
    prunus:[[12,10.61,1.09,-.11],[162,10.59,.73,2.91]],
    arch:[[1.185*180/Math.PI,44,.78,-.18]],
    stones:[[91,9.67,1.22,.7],[116,9.97,.92,-.3],[22,10.35,.97,1],[158,9.66,.77,1.8]],
    teahouse:[[104,51,.86,.11],[24,50,1.1,-.24],[145,53,.87,-.05]]
  };
  const feet=[];
  function attach(name,buffer){
    if(retired)return;
    const geom=readPlant(buffer);dispose.push(geom);
    // Keep the full crown on the primary tree. Distant specimens share
    // the vertex buffer but only submit complete, stable clusters.
    let reduced;
    for(const [deg,r,scale,turn] of definitions[name]){
      const a=deg*Math.PI/180,mesh=new THREE.Mesh(geom,material);
      mesh.position.set(-Math.sin(a)*r,r>15?-.235:GROUND,-Math.cos(a)*r);
      if(name==='arch')mesh.position.y=0;
      if(name==='guideway')mesh.position.set(0,0,0);
      mesh.rotation.y=a+turn;
      mesh.scale.setScalar(scale);
      if(scale<.84&&(name==='avenue'||name==='prunus')){
        if(!reduced){
          reduced=new THREE.BufferGeometry();
          for(const [key,value] of Object.entries(geom.attributes))reduced.setAttribute(key,value);
          const index=geom.index.array,tag=geom.attributes.tag.array,order=[];
          for(let i=0;i<index.length;i+=3){
            const j=index[i]*3,kind=tag[j];
            if((kind===1||kind===2||kind===3||kind===14)&&tag[j+1]%5<2)continue;
            order.push(index[i],index[i+1],index[i+2]);
          }
          reduced.setIndex(order);reduced.boundingSphere=geom.boundingSphere.clone();
          dispose.push(reduced);
        }
        mesh.geometry=reduced;
      }
      mesh.name='Promenade / '+name+' / '+deg;
      mesh.updateMatrix();mesh.matrixAutoUpdate=false;
      if(r>15||name==='guideway')models.bankObject(mesh);
      else{
        near.add(mesh);
        feet.push([mesh.position.x,mesh.position.z,scale*(name==='stones'?2.37:1.92)]);
      }
    }
    u.propVersion.value++;
    u.gardenReady.value++;
  }
  near.userData.feet=feet;
  return function ensure(){
    if(!pending)pending=Promise.allSettled(names.map(async n=>attach(n,await file(n))));
    return pending;
  };
}
