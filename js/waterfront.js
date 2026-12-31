import {promenadeAssets} from './promenade.js';
import {microclimate} from './microclimate.js';
import {surfaceSpectrum} from './surface-spectrum.js';
import {rig} from './practicals.js';
import {lakesideGarden} from './botany.js';
import {photo} from './valley.js';
import {outdoorLight,burstLight,crownShader} from './daylight.js';
import {snowfall,deposits} from './snowfall.js';
import {snowpack} from './snowpack.js';
import {leafLight} from './leaf-light.js';
import {weatherVolume} from './weather-volume.js';
import {skyLight,skyShader} from './skylight.js';
import {FAR_BANK,SHORE} from './site.js';
import {shoreModels,buildShoreParcel} from './shore-models.js';
import * as THREE from 'three';
import {makeCelebration} from './celebration.js';
import {sceneryDetail} from './scenery-detail.js';
import {makeReflection} from './reflection.js';
import {buildQuay,quayVertex,quayFragment} from './quay.js';
import {naturalHistory} from './ecology.js';
import {estuary} from './estuary.js';
import {waterfrontLife} from './life.js';

if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)buildShoreParcel(self);
const periods={dawn:[.22,.56],day:[0,0],dusk:[.52,1],night:[1,0],late:[1,0]};
export function waterfront(manager,city){
  const group=new THREE.Group(),disposables=[],effects=makeCelebration(group,disposables);
  const powder=snowfall(),air=microclimate(city);
  air.ecology=naturalHistory(city);
  const stageLight=new THREE.Vector3();
  const fields={snowBed:new THREE.Vector4(),snowAir:new THREE.Vector4(),snowRoof:null,snowCar:0,crownMass:new Float32Array(24),lens:new THREE.Matrix4(),sunDir:new THREE.Vector3(-7,12,6).normalize(),treeA:new THREE.Vector2(),treeB:new THREE.Vector2(),planted:0,wishZoom:0,wishPan:0,wishTime:-1,wishMask:null,wishCenter:.245,
    holidayLight:new THREE.Vector3(),wishTint:new THREE.Color(),pools:effects.pools,shellCenter:effects.centers,base:null,nightMap:null,winter:null,uReflection:null,uSky:null,uNight:0,
    dawn:0,daylightGain:1,uCity:+city,uAspect:innerWidth/innerHeight,uParallax:0,uDim:1,uTime:0,autumn:0,spring:0,
    pyroNight:0,burstColor:new THREE.Color(),burstX:0,snow:0,cover:0,haze:0,sunset:0,flash:0,cloud:0,wet:0,deep:0};
  const u=Object.fromEntries(Object.entries(fields).map(([k,value])=>[k,{value}]));
  // Wind direction XZ, gust energy and active rainfall. Stored surface
  // water has a separate lifetime so puddles do not keep spawning rain.
  u.flow={value:new THREE.Vector4(1,0,.23,0)};
  u.surfaceLife={value:new THREE.Vector4()};
  u.streetClock={value:new THREE.Vector4()};
  u.thermals={value:new THREE.Vector4()};
  u.airState={value:air};
  u.seasonMix={value:new THREE.Vector4()};
  u.surfaceEvent={value:new THREE.Vector4()};
  u.tyrePatch={value:new THREE.Vector4(.835,1.511,.855,-1.483)};
  u.tyreSpan={value:new THREE.Vector2(.1225,.1225)};
  u.bodyFoot={value:new THREE.Vector2(.971,2.5)};
  air.ecology.foot=u.bodyFoot.value;
  u.wavesReady={value:0};
  const waves=surfaceSpectrum().then(({buf,backend})=>{
    if(disposed)return;
    // Keep the fragment pass at the WebGL2 minimum of 16 texture units.
    // RG retain the exact two cloud slices. BA store the combined gradient.
    const tex=u.grain.value,rgba=tex.image.data;
    for(let i=0;i<65536;i++){
      for(let k=0;k<2;k++)rgba[4*i+2+k]=Math.round(.69*buf[4*i+k]+.31*buf[4*i+2+k]);
    }
    tex.needsUpdate=true;
    u.wavesReady.value=backend==='webgpu'?2:1;
  });
  const practical=rig(city,u,disposables,group);
  const daylight=outdoorLight(THREE.Vector3,THREE.Vector4,u);
  const quay=buildQuay(u,disposables);
  const illumination=skyLight(u,disposables);
  const fields1k={barkAlbedo:'bark_willow_02_diff',barkNormal:'bark_willow_02_nor_gl',
    cliffAlbedo:'cliff_side_diff',cliffNormal:'cliff_side_nor_gl',cliffRough:'cliff_side_rough'};
  for(const key in fields1k)u[key]={value:null};
  u.scanDetail={value:0};
  let acquiring=false;
  async function acquireSurfaces(){
    if(acquiring||disposed||u.scanDetail.value)return;
    acquiring=true;
    const keys=Object.keys(fields1k);
    const images=await Promise.allSettled(keys.map(key=>photo('field-'+fields1k[key]+'_1k.jpg')));
    if(u.snapshot)await u.snapshot;
    acquiring=false;
    if(disposed||images.some(v=>v.status==='rejected')){
      for(const image of images)image.value?.dispose();
      return;
    }
    images.forEach(({value},i)=>{disposables.push(value);u[keys[i]].value=value});
    u.scanDetail.value=1;
  }
  u.twigTips={value:[]};
  u.littleRoof={value:new THREE.Vector3()};
  u.puddle={value:new THREE.Vector4()};
  u.spur={value:new THREE.Vector3()};
  u.tokenShade={value:new THREE.Vector3()};
  u.stray={value:new THREE.Vector3()};
  u.catCast={value:new THREE.Vector4()};
  u.tailCast={value:new THREE.Vector3()};
  u.paw={value:Array.from({length:4},()=>new THREE.Vector3())};
  u.brood={value:Array.from({length:5},()=>new THREE.Vector4())};
  u.shoal={value:Array.from({length:4},()=>new THREE.Vector4())};
  u.bankStone={value:null};u.bankVeins={value:null};
  const models=shoreModels(group,u,city,disposables,import.meta.url);
  const life=waterfrontLife(models.stage,u,city,disposables,models.wild);
  const wildlife=estuary(models.wild,u,disposables);
  const ensurePromenade=promenadeAssets(life.near,models,u,city,disposables);
  if(!city)lakesideGarden(life.near,u,disposables);
  // Reuse the three existing material slots; mobile WebGL2 may only expose 16.
  u.floorColor={value:null};u.floorNormal={value:null};u.floorRough={value:null};u.pavers={value:0};
  let pavement,loading,retry=0,disposed=false;
  disposables.push({dispose(){disposed=true}});
  async function loadPavers(){
    try{
      const maps=await Promise.all(['color','normal','rough'].map(k=>photo('pavers-'+k+'.jpg')));
      if(u.snapshot)await u.snapshot;
      if(disposed){maps.forEach(t=>t.dispose());return}
      disposables.push(...maps);pavement=maps;
    }catch(e){retry=performance.now()+45000;console.warn('Retaining slab material',e)}
    finally{loading=null}
  }
  function groundMaterial(){
    if(!city&&!pavement&&!loading&&u.slow===false&&u.planted.value&&performance.now()>retry)loading=loadPavers();
    const use=pavement&&u.shoreGain.value>.01;
    u.pavers.value=use?1:0;
    u.floorColor.value=use?pavement[0]:u.rockColor.value;
    u.floorNormal.value=use?pavement[1]:u.rockNR.value;
    u.floorRough.value=use?pavement[2]:u.slate.value;
  }
  const litter=leafLight(group,u,disposables);
  const weather=weatherVolume(group,u,disposables);
  const mat=new THREE.ShaderMaterial({uniforms:u,
    vertexShader:quayVertex,
    fragmentShader:quayFragment+crownShader+`
      uniform float wavesReady;
      uniform vec4 flow,surfaceLife,surfaceEvent,tyrePatch,seasonMix,thermals;
      uniform vec2 tyreSpan,bodyFoot;
      uniform sampler2D wishMask,transit,sunMask,bankGI,floorRough;
      uniform vec4 shotCue;
      uniform float pavers;
      uniform float pavingGain;
      uniform mat4 sunProjection,lens;
      uniform vec3 sunDir;
      uniform float sunStrength,shadeSpread,parked;
      // Each impact excites a pair of travelling waves. Their signed slope
      // perturbs both the reflected vehicle and the actual skyline.
      vec3 impact(vec2 p,float clock,float seed){
        vec2 tile=floor(p);
        vec3 key=textureLod(grain,(tile+vec2(seed,.5))/256.,0.).rgb;
        float cycle=clock*(.57+.37*key.x)+13.72*key.y;
        float age=fract(cycle);
        vec2 center=fract(key.yz*vec2(37.2,19.7)+floor(cycle)*vec2(.3819,.7236));
        vec2 ray=fract(p)-.5-.36*(center-.5);
        float range=length(ray);
        float edge=range-.28*age;
        float crest=exp(-960.*edge*edge);
        float trough=exp(-1360.*(edge+.039)*(edge+.039));
        float life=smoothstep(.02,.15,age)*(1.-smoothstep(.26,1.,age));
        float tilt=life*(crest-.72*trough);
        return vec3(ray*tilt/max(.013,range),life*(crest+.18*trough));
      }
      uniform vec2 treeA,treeB;
      const float planted=1.;
      uniform vec3 skiff,bankNormal;
      uniform vec2 course;
      uniform vec4 boatForm,paddleHits[10];
      uniform float wishZoom,wishPan,wishTime,wishCenter;
      uniform vec3 wishTint;
      uniform vec4 pools[4],shoal[4],brood[5];
      uniform vec3 stray,paw[4],littleRoof,tokenShade,spur;
      uniform vec4 puddle;
      uniform vec4 catCast;
      uniform vec3 tailCast;
      uniform vec3 shellCenter[4];
      uniform vec4 lanternLight[4];
      uniform vec3 lanternHue;
      uniform samplerCube uSky;
      uniform sampler2D base,nightMap,winter,uReflection;
      uniform vec3 burstColor;
      uniform float burstX;
      uniform float daylightGain;
      uniform vec3 landFill;
      uniform float pyroNight;
      uniform float uCity,uNight,uAspect,uParallax,uDim,uTime,autumn,spring,snow,haze,sunset,flash,cloud,wet,deep,cover;
      // Restore fine contrast only when the source is magnified. Limit the
      // correction at bright lanterns and dark branches to avoid edge halos.
      vec3 backdrop(sampler2D src,vec2 uv,float amount){
        vec3 c=texture2D(src,uv).rgb;
        if(amount>.001&&textureSize(src,0).x<3000){
          vec3 soft=textureLod(src,uv,1.15).rgb;
          vec3 limit=min(c,1.-c)*.18;
          c+=clamp((c-soft)*amount,-limit,limit);
        }
        return c;
      }
      // Direction is defined in the plaza, independent of camera yaw.
      float azimuthUV(vec2 p){
        vec2 dir=normalize(p+vec2(.00001));
        float a=dot(dir,vec2(-.7992,-.6011)),b=dot(dir,vec2(-.6011,.7992));
        // Sample the cloud field only. Ridge contours belong to the mesh.
        float arc=atan(b,a);
        float sweep=abs(fract(.25+arc*.95492966)-.5)-.25;
        return mix(.427+.328*sweep,.52+.66*sweep,uCity);
      }
      ${skyShader}
      void main(){
        vec2 screen=.5+.5*clip.xy/clip.w;
        vec2 vUv=mix(vec2(.5+.5*original.x/original.w,plateY(screen.y)),vec2(.5,1.),wishZoom)+vec2(wishPan,0.);
        float t=uTime;
        float bank=mix(.36,.385,uCity);
        vec2 uv=vec2(.5+(vUv.x-.5)*clamp(.73*uAspect,.645,.98)-uParallax*.14,
          vUv.y<.43 ? .013+vUv.y*(bank-.013)/.43 : bank+(vUv.y-.43)*(1.-bank)/.57);

        float radiusWorld=length(site.xz);
        float direction=azimuthUV(site.xz);
        float skyBase=mix(.789,.637,uCity);
        if(planted>.5){
          if(radiusWorld>117.7){
            float high=site.y/mix(34.,48.,uCity);
            uv=vec2(direction,skyBase+(.991-skyBase)*(1.-exp(-high)));
          }else if(radiusWorld>=${SHORE}.0){
            float band=clamp((radiusWorld-${SHORE}.0)/(${FAR_BANK}.0-${SHORE}.0),0.,1.);
            uv=vec2(.11+.76*azimuthUV(site.xz-cameraPosition.xz),mix(bank+.013,mix(.428,.463,uCity),sqrt(band)));
          }else{
            uv=vec2(.5+.024*site.x,.155+.012*site.z);
          }
        }
        // Restrict motion to the hanging foliage. Trunks, roofs and
        // the waterline stay anchored even during a gust.
        if(uCity<.5&&uv.y>.68){
          float willow=(1.-smoothstep(.115,.222,uv.x))*smoothstep(.69,.79,uv.y);
          float crown=smoothstep(.69,.81,uv.x)*smoothstep(.79,.94,uv.y);
          float gust=.62+.31*sin(t*.59)+.22*sin(t*1.13+uv.x*16.);
          float wind=(.76+.94*wet-.38*snow)*gust;
          float sway=sin(t*1.61+uv.x*41.+uv.y*6.)+.33*sin(t*2.34+uv.x*86.);
          uv.x+=wind*sway*(.0043*willow+.00165*crown)*(1.-smoothstep(.86,1.,uv.y));
          uv.y+=wind*.0015*crown*sway;
        }
        // Keep hard edges of the tree planter, jetty and rail still.
        if(uCity>.5&&uv.x>.897&&uv.y>.485&&uv.y<.75){
          float tips=smoothstep(.898,.945,uv.x)*smoothstep(.49,.59,uv.y)*(1.-smoothstep(.67,.75,uv.y));
          uv.xy+=vec2(.0016,.00072)*tips*(1.+wet)*sin(1.44*t+uv.x*52.+uv.y*22.);
        }
        if(uCity<.5&&uv.y<.18){
          float stems=smoothstep(.373,.474,abs(uv.x-.5))*smoothstep(.014,.071,uv.y)*(1.-smoothstep(.085,.18,uv.y));
          uv.x+=.0026*stems*(.72+wet)*sin(1.61*t+uv.x*41.+uv.y*6.);
        }
        float nearBank=bank+.003;
        float farBank=mix(.447,.476,uCity);
        float water=smoothstep(nearBank,nearBank+.009,uv.y)*(1.-smoothstep(farBank-.01,farBank,uv.y))
          *(1.-smoothstep(.726+.19*uCity,.743+.19*uCity,uv.x))*smoothstep(.008,.042,uv.x);
        // Both low path lights project above the city quay.
        if(uCity>.5&&uv.y<.444){
          float pole=min(abs(uv.x-.022),abs(uv.x-.915));
          water*=max(smoothstep(.009,.017,pole),smoothstep(.431,.444,uv.y));
        }
        if(planted>.5)water=step(${SHORE}.0,radiusWorld)*(1.-step(117.7,radiusWorld));
        float waterArea=water;
        float wave=sin(uv.y*521.+t*2.7+sin(uv.x*31.+t)*2.)+.5*sin(uv.y*185.-t*2.+uv.x*15.);
        float across=planted>.5?smoothstep(12.,58.,radiusWorld):clamp((uv.y-nearBank)/(farBank-nearBank),0.,1.);
        // The far shore is almost still. Let broader ripples reach the foreground.
        float amplitude=(1.-.57*across)*(1.+.21*wet-.31*snow);
        float ripple=0.;
        if(water>.0){
          float eddy=sin(uv.x*67.-uv.y*328.+t*1.12);
          ripple=sin(uv.y*1723.+t*3.6+wave*1.72+uv.x*43.+eddy)
            *(.68+.32*sin(uv.x*108.+t*.81+wave))+.24*eddy;
        }
        vec2 ringTilt=vec2(0.);
        // Irregular expanding rings on a foreshortened plane. No particle textures.
        if(flow.w>.01&&water>.001){
          vec2 grid=framed?uv*vec2(42.,186.):site.xz*1.36;
          grid.x+=.29*grid.y;
          vec2 cell=floor(grid);
          // Give each patch its own rain clock. The oblique lattice and
          // unequal offsets prevent aligned rows on a moving reflection.
          float seed=fract(52.982*fract(dot(cell,vec2(.06711056,.00583715))));
          grid+=(vec2(seed,fract(seed*17.23))-.5)*.27;
          float age=fract(t*(.71+seed*.56)+seed*17.);
          vec2 delta=grid-cell-.5;
          float radius=length(delta);
          float ring=radius-.325*age;
          float band=flow.w*(1.-age)*smoothstep(.0,.13,age)*exp(-215.*ring*ring);
          band*=1.-smoothstep(.33,.362,radius);
          ripple+=band*sin(ring*47.);
          ringTilt=delta/max(.015,radius)*band*.038*cos(ring*47.)*(1.-smoothstep(.08,.27,fwidth(radius)));
        }
        float fresnel=.5,sunGlint=0.;
        vec3 reflectedSky=vec3(0.),fireMirror=vec3(0.);
        vec2 reflectedSlope=vec2(0.);
        vec2 opposite=vec2(uv.x,farBank+.007+(1.-across)*.112);
        if(!framed&&water>.001){
          vec2 p=site.xz;
          vec3 eye=normalize(cameraPosition-site);
          float gust=textureLod(grain,p*.0039-surfaceLife.zw*.019,.7).r-.5;
          gust*=.54+1.46*flow.z;
          vec2 a=vec2(.38,.74),b=vec2(-.81,.34);
          float ph=dot(p,a)+t*1.25,ph2=dot(p,b)-t*1.8;
          float swell=sin(ph)+.58*sin(ph2);
          vec2 gradient=.019*a*cos(ph)+.011*b*cos(ph2);
          float capillary=sin(dot(p,vec2(3.7,6.8))+t*3.1+gust*2.);
          wave=mix(wave,swell,.72);
          float micro=textureLod(grain,p*vec2(.082,.29)+t*vec2(.02,.041),.8+across*1.4).r-.5;
          // Filter unresolved ripples on the actual water plane. Screen
          // coordinates would drag the waves along with a moving lens.
          vec2 footprint=fwidth(p);
          float resolved=1.-smoothstep(.09,.92,max(footprint.x,footprint.y));
          float crossRipple=sin(dot(p,vec2(-7.7,3.6))+t*3.63+gust*2.4);
          ripple=(.26*crossRipple+.42*capillary+micro*(.89+.53*wet))*(.21+.79*resolved);
          gradient+=.008*vec2(capillary,cos(ph2*1.73+gust*4.))*(1.-across);
          float windChop=dot(p,vec2(.91,-1.42))+2.28*t+.64*gust;
          float crossWave=dot(p,vec2(1.41,.37))-1.57*t;
          float front=.54+.46*sin(.24*p.y+.48*t+.35*sin(.14*p.x));
          gradient+=.0068*vec2(.91,-1.42)*cos(windChop)*front+.0045*vec2(1.41,.37)*cos(crossWave);
          vec2 slope=(-gradient+vec2(gust*.017,ripple*.022))*(.79+.91*flow.z+.29*flow.w-.37*snow);
          slope+=vec2(ringTilt.x,ringTilt.y+.29*ringTilt.x);
          if(radiusWorld<17.2&&brood[0].w>.0){
            for(int i=0;i<5;i++){
              vec2 d=p-brood[i].xy;
              vec2 a=vec2(cos(brood[i].z),-sin(brood[i].z));
              float trail=dot(d,a);
              vec2 crossDir=vec2(-a.y,a.x);
              float x=dot(d,crossDir);
              float ridge=abs(x)-.271*trail;
              float fade=smoothstep(.06,.27,trail)*(1.-smoothstep(.31,1.62,trail));
              slope+=.056*crossDir*sign(x)*sin(ridge*34.-t*2.)*exp(-33.*ridge*ridge)*fade*brood[i].w;
            }
          }
          // A pair of oblique trails follow each actual caudal fin.
          // Restrict the calculation to the two metres outside the quay.
          if(radiusWorld<14.5&&shoal[0].w>.0){
            for(int i=0;i<4;i++){
              vec2 d=p-shoal[i].xy;
              vec2 along=vec2(cos(shoal[i].z),-sin(shoal[i].z));
              float run=dot(along,d);
              vec2 left=vec2(-along.y,along.x);
              float off=dot(d,left);
              float ridge=abs(off)-.26*run;
              float wake=(1.-smoothstep(.19,1.32,run))*smoothstep(.07,.3,run);
              float curl=sin(31.*ridge+run*3.)*exp(-54.*ridge*ridge);
              slope+=left*(.043*sign(off)*wake*curl*shoal[i].w*resolved);
            }
          }
          // Small short-lived wind streaks broaden the highlights only
          // where wind meets the water, never in screen coordinates.
          vec2 sweep=flow.xy;
          float windPatch=smoothstep(.04,.32,gust)*resolved*(1.-.8*snow);
          float chopPhase=dot(p,sweep)*14.3-5.72*t+gust*5.7;
          slope+=sweep*(.011+.012*wet)*windPatch*cos(chopPhase);
          if(wavesReady>.5){
            // Tangent-space micro slopes travel in two different wind fields.
            // Texture gradients keep the far shore stable on a long lens.
            vec2 q=p*.132+vec2(-.057,.021)*t;
            vec2 small=texture2D(grain,q+.009*vec2(swell,windPatch)).ba-.5;
            vec2 crossChop=(texture2D(grain,vec2(-p.y,p.x)*.185-vec2(.017,.023)*t).ab-.5)*vec2(1.,-1.);
            float rough=.034+.029*wet+.013*windPatch;
            slope+=(small+.51*crossChop)*rough*(1.-.71*snow)*(.8+.39*shotCue.z);
          }
          // Bow and diverging wake disturb the same normal as the wind.
          if(boatForm.x>.0&&distance(p,skiff.xy)<14.){
            vec2 rel=p-skiff.xy;
            vec2 acrossHull=vec2(-course.y,course.x);
            float along=-dot(course,rel);
            float side=dot(acrossHull,rel)-.5*boatForm.z*along*along;
            along-=boatForm.x*.74;
            float edge=abs(side)-boatForm.y*.82-.205*along;
            // Ten world-space entries persist behind the moving crew.
            if(abs(side)<2.55&&abs(along+boatForm.x*.74)<5.8){
              for(int k=0;k<10;k++){
                vec4 hit=paddleHits[k];float age=t-hit.z;
                if(hit.w>.0&&age>=.0&&age<1.31){
                  vec2 offset=p-hit.xy;
                  float d=length(offset);
                  float dr=d-.61*age;
                  float ripple=sin(dr*42.)*exp(-71.*dr*dr);
                  slope+=.094*offset/max(.045,d)*ripple*hit.w*(1.-smoothstep(.28,1.31,age));
                }
              }
            }
            float tail=smoothstep(-1.5,.7,along)*(1.-smoothstep(2.,10.,along));
            float ridge=cos(13.*edge+.46*t)*exp(-5.8*edge*edge);
            float wavelet=sin(8.1*along-2.2*t)*exp(-side*side/(.47+.28*max(.0,along)));
            float crest=abs(side)-.34*along;
            float train=sin(16.8*crest+.72*along-2.12*t)*exp(-1.53*crest*crest);
            slope+=skiff.z*tail*.027*train*(sign(side)*acrossHull-.34*course);
            slope+=skiff.z*tail*(.064*acrossHull*sign(side)*ridge+.031*course*wavelet);
          }
          if(surfaceEvent.w>.0){
            vec2 ray=p-surfaceEvent.xy;
            float radius=length(ray),age=surfaceEvent.z;
            float r=radius-.87*age;
            float packet=exp(-9.8*r*r)*sin(r*23.+age*4.2);
            slope+=ray/max(radius,.051)*packet*.12*surfaceEvent.w*
              smoothstep(0.,.18,age)*(1.-smoothstep(.46,4.56,age))/(1.+age);
          }
          vec3 normal=normalize(vec3(slope.x,1.,slope.y));
          // Project the perturbation relative to a flat mirror, including
          // camera pitch and focal length. Limit it at grazing angles.
          vec3 bounce=reflect(-eye,normal);
          vec4 projected=lens*vec4(bounce.x,-bounce.y,bounce.z,0.);
          vec2 shift=.5+.5*projected.xy/max(.08,projected.w)-screen;
          reflectedSlope=clamp(shift,vec2(-.051,-.12),vec2(.051,.12))*vec2(.29,-.099)*amplitude;
          fresnel=.022+.978*pow(1.-clamp(dot(eye,normal),0.,1.),5.);
          wave=.51*wave+.61*swell+gust*(.25+.34*shotCue.z);
          // Reflect the view ray into the animated sky above the shore.
          // The water normal is filtered here so tiny ripples don't flip the horizon.
          if(planted>.5&&banks.y<.985){

            vec3 r=reflect(-eye,normalize(vec3(.28*slope.x,1.,.28*slope.y)));
            reflectedSky=atmosphere(r,1.06);
            if(uNight>.01){
              vec3 d=normalize(site-cameraPosition);
              vec3 bounced=reflect(d,normalize(vec3(.46*slope.x,1.,.46*slope.y)));
              // Intersect the sky shell rather than projecting on a flat
              // horizon. Filter primarily along the stretched vertical lobe.
              float halfB=dot(site,bounced);
              float path=sqrt(max(0.,halfB*halfB+18225.-dot(site,site)))-halfB;
              vec3 hit=normalize(site+bounced*path-vec3(0.,.98,0.));
              vec3 axis=vec3(0.,.009+.031*abs(ripple)+.017*abs(wave),0.);
              fireMirror=.74*textureLod(uSky,hit,.92).rgb
                +.19*(textureLod(uSky,hit+axis,1.85).rgb+textureLod(uSky,hit-axis,1.85).rgb)
                +.32*textureLod(uSky,hit,3.66).rgb;
              fireMirror/=1.+.23*max(max(fireMirror.x,fireMirror.y),fireMirror.z);
              reflectedSky+=fireMirror*(1.42+.73*pyroNight);
            }
            vec3 disc=sunDir;
            sunGlint=pow(max(dot(reflect(-eye,normal),disc),0.),145.);
          }
        }
        float chop=ripple*.42+wave*.58;
        float breeze=.82+.18*sin(uv.x*16.-t*.57)+wet*.21-snow*.26;
        water*=min(1.,breeze)*amplitude;
        float drift=(.0025+.011*(1.-across))*chop*amplitude;
        float show=smoothstep(.2,2.2,wishTime);
        float reveal=smoothstep(11.08,13.03,wishTime);
        float emblem=smoothstep(5.4,6.7,wishTime)*(1.-smoothstep(7.91,9.36,wishTime));
        vec3 channel=vec3(reveal,0.,emblem);
        uv+=vec2(.0016*wave+.00068*ripple,.00082*chop)*water;
        float falls=(1.-uCity)*smoothstep(.165,.19,uv.x)*(1.-smoothstep(.21,.23,uv.x))
          *smoothstep(.54,.61,uv.y)*(1.-smoothstep(.65,.68,uv.y));
        // A fine broken ribbon with a separate, slower plume at the foot.
        float cascade=0.;
        if(falls>.001){
          cascade=falls*(.5+.5*sin(uv.y*162.+t*6.8+sin(uv.x*790.)));
          uv.x+=.00058*falls*sin(uv.y*78.+t*3.4);
          uv.y+=cascade*.002;
        }
        float enhance=.33*(1.-smoothstep(.52,1.12,fwidth(uv.x)*float(textureSize(base,0).x)))*(1.-water);
        vec3 day=backdrop(base,uv,enhance);
        vec3 night=backdrop(nightMap,uv,enhance);
        vec3 col=mix(day,night,uNight);
        float leaf=smoothstep(.004,.055,day.g-max(day.r*.83,day.b*1.1))*smoothstep(.49,.58,uv.y);
        float l=dot(col,vec3(.28,.57,.15));
        col=mix(col,l*vec3(.84,.89,.93),leaf*seasonMix.w*.83);
        col*=mix(vec3(1.),vec3(.64,1.09,.84),seasonMix.y*leaf);
        float leafBand=.5+.5*sin(uv.x*34.+uv.y*27.+sin(uv.x*80.));
        col=mix(col,l*mix(vec3(2.1,.28,.06),vec3(2.,1.02,.1),leafBand),autumn*leaf);
        col=mix(col,l*vec3(1.85,.70,1.12),spring*leaf*smoothstep(.26,.69,leafBand));
        if(snow>.001){
          vec3 frost=backdrop(winter,uv,enhance);
          float snowMask=smoothstep(.08,.5,frost.b)*.87;
          vec3 icy=max(frost*vec3(.13,.21,.38),night*(1.-snowMask*.82));
          col=mix(col,mix(frost,icy,uNight),snow);
        }
        bool dome=planted>.5&&radiusWorld>117.7;
        if(dome){
          vec3 ray=normalize(site-cameraPosition);
          col=atmosphere(ray,0.);
        }
        col+=cascade*smoothstep(.28,.72,col.b)*vec3(.074,.085,.095)*(1.-.8*uNight);
        float sky=smoothstep(.5,.96,uv.y);
        if(!dome)col=mix(col,col*vec3(1.38,.76,.59)+vec3(.32,.085,.035)*sky,sunset);
        // Keep the highlights warm and the shaded water cool at the ends of the day.
        vec2 sun=vec2((uv.x-.32)*1.38,uv.y-.68);
        float glimmer=exp(-9.*dot(sun,sun))*sunset*(1.-cloud);
        col+=vec3(.27,.126,.043)*glimmer*float(!dome)*smoothstep(.39,.64,uv.y);
        col+=vec3(.21,.084,.026)*glimmer*water*max(0.,.51+chop);
        // Broad bands of light drift independently of the time preset.
        if(!dome&&uv.y>.64){
          float veil=.5+.5*sin(uv.x*13.+uv.y*5.-t*.077+sin(uv.y*17.-t*.035));
          float openSky=smoothstep(.64,.95,uv.y)*(1.-leaf)*(1.-cloud);
          float sunlit=smoothstep(.16,.74,l)*(1.-uNight);
          col+=openSky*veil*vec3(.046,.032,.014)*sunlit;
          col+=openSky*(1.-veil)*vec3(.002,.004,.011)*uNight*(1.-smoothstep(.04,.26,l));
        }
        if(planted>.5&&radiusWorld>117.7){
          vec3 ray=normalize(site-cameraPosition);
          float alignment=clamp(dot(ray,sunDir),0.,1.);
          float angle=length(ray-sunDir);
          float aa=max(.00043,fwidth(angle));
          float disk=1.-smoothstep(.008-aa,.008+aa,angle);
          float corona=exp(-angle*33.)+.14*pow(alignment,56.);
          float gap=sunGap();
          col+=beam*(vec3(1.,.87,.68)*corona+vec3(6.4,5.,3.62)*disk)
            *(1.-optics.w)*(1.-cloud)*gap;
        }
        float clouds=.84+.09*sin(uv.x*19.+t*.11+sin(uv.y*21.))+.07*sin(uv.x*36.-uv.y*28.-t*.17);
        float ridges=smoothstep(.018,.18,l);
        float mask=cloud*(dome?0.:1.)*smoothstep(.56,.88,uv.y)*(1.-.75*max(leaf,ridges*uNight));
        vec3 overcast=mix(vec3(.47,.55,.65),vec3(.024,.042,.089),uNight)*clouds;
        col=mix(col,overcast,mask);
        col*=1.-deep*.37;
        col=mix(col,mix(vec3(.59,.74,.88),vec3(.038,.063,.128),uNight),
          relief*(.035+.09*haze)*(1.-.6*uNight));
        // Thin veils of mist drift independently over the far bank.
        float mistLine=.493+.009*sin(uv.x*22.+t*.14)+.008*sin(uv.x*43.-t*.09);
        float wisps=exp(-pow(abs(uv.y-mistLine)*29.,2.))*(.53+.3*sin(uv.x*17.-t*.12)+.17*sin(uv.x*39.+t*.15));
        col=mix(col,mix(vec3(.84,.84,.79),vec3(.13,.2,.31),uNight),
          wisps*(.065+.13*haze+.095*snow)*(1.-.74*uCity));
        if(uCity>.5&&uNight>.02){
          float neon=smoothstep(.075,.64,max(col.b,col.r));
          float skyline=smoothstep(.50,.59,uv.y)*(1.-smoothstep(.87,.98,uv.y));
          vec2 block=floor(uv*vec2(95.,61.));
          float phase=fract(dot(block,vec2(.754877,.56984)))*6.283;
          float windows=smoothstep(.30,.79,max(col.b,col.r))*skyline;
          // Only existing lit windows vary, in groups and over tens of seconds.
          col*=1.+windows*uNight*(.09*sin(phase*3.+t*.24)-.064*deep);
          col+=vec3(.016,.105,.15)*neon*uNight*smoothstep(.46,.64,uv.y);
        }
        // Cool morning valleys, with light coming through the gap above the bridge.
        if(!dome&&uCity<.5&&uv.y>.45&&uv.y<.84){
          float gate=smoothstep(.45,.53,uv.y)*(1.-smoothstep(.63,.84,uv.y));
          float layers=sin(uv.x*31.+uv.y*18.+t*.098)*.5+.5;
          float depth=exp(-32.*(uv.x-.38)*(uv.x-.38));
          float mist=gate*depth*(.055+.083*layers+.07*haze)*(1.-.82*uNight);
          col=mix(col,mix(vec3(.71,.86,.95),vec3(1.,.63,.32),sunset),mist);
        }
        col*=1.+water*wave*.075;
        // The water moves with the scenery. The reflected subjects live in screen space.
        if(water>.001){
          vec2 bankUV=opposite+vec2(.41*drift,.005*chop);
          bankUV.y=max(farBank+.002,bankUV.y);
          float blur=1.05+.79*wet+.38*abs(chop);
          // Match physical blur when swapping between small and UHD plates.
          vec3 shore=reflectedSky;
          if(planted<.5){
            if(uNight<1.&&snow<1.)shore=textureLod(base,bankUV,blur+log2(float(textureSize(base,0).x)/1672.)).rgb;
            if(snow>.001)shore=mix(shore,textureLod(winter,bankUV,blur+log2(float(textureSize(winter,0).x)/1672.)).rgb,snow);
            if(uNight>.001)shore=mix(shore,textureLod(nightMap,bankUV,blur+log2(float(textureSize(nightMap,0).x)/1672.)).rgb,uNight);
            shore*=mix(vec3(.62,.79,.87),vec3(1.17,.68,.42),sunset)*(1.-deep*.37);
          }
          float facet=clamp(.54+.32*chop+.16*ripple,.1,1.);
          float strength=(.19+.36*fresnel)*(.57+.51*facet)*(1.-.53*haze);
          // Muted jade shallows with an intermittent wet edge along the quay.
          float shallow=(1.-smoothstep(.01,.27,across))*(1.-uCity)*(1.-.75*uNight);
          col=mix(col,col*vec3(.73,1.08,.93),shallow);
          float wash=1.-smoothstep(.0,.037,abs(across-.086-.018*chop));
          col+=vec3(.059,.082,.078)*shallow*wash*waterArea;
          col=mix(col,shore,waterArea*strength);
          col+=vec3(1.,.84,.55)*water*sunGlint*(.15+.51*facet)*(1.-cloud)*(1.-uNight);
          // Broken highlights, strongest near the camera and in clear sun.
          float sparkle=smoothstep(1.34,1.95,ripple+.59*wave);
          float sunpath=1.-smoothstep(.015,.24,abs(uv.x-.37+.026*chop));
          if(planted>.5)sunpath=pow(max(0.,dot(normalize(site.xz-cameraPosition.xz),normalize(sunDir.xz))),142.);
          col+=water*sunpath*sparkle*(1.-cloud)*(1.-uNight)*(.12+.44*sunset)*vec3(1.,.88,.62);
          float lantern=smoothstep(.16,.67,max(col.r,col.b));
          col+=col*lantern*water*uNight*(.13*ripple+.05*wave);
        }
        // Keep stone and buildings still. Only water breaks up bright lights.
        col+=col*uNight*(.075+.06*water*ripple)*smoothstep(.12,.52,max(col.r,col.b));
        float fog=haze*exp(-pow(abs(uv.y-.54)*3.6,2.))*(.83+.15*sin(uv.x*11.+t*.23));
        if(haze>.5){
          float dense=smoothstep(.5,.82,haze);
          float nearTree=smoothstep(.70,.96,uv.x)+.74*(1.-smoothstep(.018,.19,uv.x));
          float valley=smoothstep(.30,.56,uv.y);
          float distanceFog=(.14+.73*valley)*(1.-nearTree*(.83-.42*uCity));
          float pocket=sin(uv.x*12.+t*.09+uv.y*14.)*.08;
          fog*=mix(1.,max(.025,distanceFog+pocket*valley),dense);
        }
        if(!dome)col=mix(col,mix(vec3(.65,.73,.82),vec3(.09,.13,.24),uNight),fog);
        if(pyroNight>.001&&dome){
          col*=mix(vec3(1.),vec3(.19,.275,.42),pyroNight);
        }
        if(flash>.001){
          vec3 ray=normalize(site-cameraPosition);
          vec3 wash=vec3(0.);
          for(int i=0;i<4;i++){
            vec3 dir=normalize(shellCenter[i]-cameraPosition);
            float lobe=max(0.,dot(ray,dir));
            wash+=pools[i].rgb*(.021+.48*pow(lobe,24.)+.152*pow(lobe,6.)*(.54+clouds*.46));
          }
          col+=(wash+.045*burstColor*flash)*(.47*sqrt(max(col,vec3(.002)))+.058*sky);
        }
        if(waterArea>.001&&planted>.5){
          // Perturb the mirror in the camera basis so ripples remain on the
          // water when the viewer turns, with less displacement at the bank.
          // Propagating, oblique wave fronts stay in world space in every pass.
          float capPhase=dot(site.xz,vec2(6.31,-4.87))+t*2.44+wave*1.27;
          float visibleWaves=1.-smoothstep(.9,4.8,fwidth(capPhase));
          float capillary=sin(capPhase)*visibleWaves;
          float gusts=texture2D(grain,site.xz*.0038+vec2(t*.00024,-t*.00057)).g;
          float gustMix=(.24+.76*gusts)*(.63+.37*wet);
          vec2 q=vec2(screen.x+.09*drift,1.-screen.y+.0011*chop*amplitude);
          q.y+=.00139*capillary*gustMix*(1.-across*.68);
          q+=reflectedSlope*(.29+.51*(1.-across))*(.72+.6*gustMix);
          // The same slope drives light streaks and disturbance of the
          // projected shore. Resolve calm pockets around the bridge piers.
          float calm=clamp(.31+.68*across-.34*gustMix-.48*wet,0.,1.);
          vec2 spread=vec2(.00042+.043*abs(reflectedSlope.x),.00151+.085*abs(reflectedSlope.y));
          spread*=(.73+.68*wet+.46*abs(chop))*(1.-.64*calm);
          // Filter the live bank in reflection space. Restrict averaging
          // to disturbed wavelets so the still areas keep readable windows.
          float micro=clamp(.32*abs(chop)+.74*gustMix+.73*wet,.0,1.52)*(1.-.47*calm);
          vec4 mirrored=.58*textureLod(transit,q,.47*micro)
            +.21*(textureLod(transit,q+spread,micro)+textureLod(transit,q-spread,micro));
          float depth=smoothstep(12.,22.,radiusWorld);
          vec3 waterTint=mix(vec3(.027,.142,.128),vec3(.014,.069,.108),depth);
          waterTint=mix(waterTint,vec3(.015,.054,.112),uCity);
          waterTint*=1.-.91*uNight;
          // Gaps in the reflected bank show the same sky that the camera sees.
          vec3 skyWater=reflectedSky*mix(vec3(.48,.68,.74),vec3(.78,.86,.94),fresnel);
          skyWater*=1.-.32*deep;
          skyWater*=mix(vec3(.72,.87,.889),vec3(.85,.94,1.),uCity);
          waterTint*=.86+.18*gusts;
          // Exponential RGB attenuation over the submerged shelf. The lakebed
          // stays fixed while the refracted ray and caustics drift across it.
          if(radiusWorld<21.&&uNight<.99){
            float range=max(.0,radiusWorld-12.);
            float path=.24+range*(.31+.16*uCity);
            vec2 bed=site.xz+vec2(reflectedSlope.x,-reflectedSlope.y)*path*3.;
            float fine=texture2D(grain,bed*.031).r;
            float gravel=texture2D(grain,bed*.0083+.003*fine).g;
            vec3 floorColor=mix(vec3(.032,.084,.067),vec3(.39,.338,.203),gravel);
            vec2 folds=sin(bed*vec2(3.6,4.7)+vec2(wave,.7*ripple)+.44*t);
            float glimmer=exp(-14.*abs(folds.x+folds.y));
            floorColor*=skyFill*.66+beam*daylightGain*(.46+glimmer*.71+.26*fine);
            vec3 transmission=exp(-vec3(2.14,.96,.81)*path);
            waterTint=mix(waterTint,floorColor,transmission*(1.-.66*uCity)*(1.-depth));
          }
          vec3 lake=mix(waterTint,skyWater,.115+.68*fresnel);
          col=mix(col,lake,.68+.29*(1.-uNight));
          float layer=waterArea*clamp(.088+.893*fresnel+.036*ripple+.047*calm,.21,.967);
          if(wet>.001){
            // Break up long, bright reflected signs in rainy weather.
            vec2 wide=vec2(spread.x*.41,spread.y*2.62);
            vec4 scatter=.5*(texture2D(transit,q+wide)+texture2D(transit,q-wide));
            mirrored=mix(mirrored,scatter,wet*(.14+.15*across));
          }
          layer*=1.-haze*.34*smoothstep(18.,58.,radiusWorld);
          // The raised embankment returns a cool diffuse band under the reflected sky.
          col*=1.-.14*(1.-smoothstep(12.,15.4,radiusWorld))*(1.-uCity);
          // Elongate sparse night lights along the wave slope. The two
          // off-axis taps use the same captured lamps as the main image.
          if(uNight>.05){
            vec2 fan=vec2(.12*reflectedSlope.x,.004+.012*gusts+.008*wet)*(1.-.62*calm);
            vec4 trace=.5*(textureLod(transit,q+fan,micro+.45)+textureLod(transit,q-fan,micro+.45));
            float crest=smoothstep(.06,.85,abs(capillary+.34*chop));
            mirrored=mix(mirrored,trace,uNight*(.046+.18*crest));
            mirrored.rgb+=max(trace.rgb-.15,vec3(0.))*crest*(.21*uNight);
          }
          mirrored.rgb*=mix(vec3(.71,.89,.94),vec3(.97,.99,1.),fresnel);
          vec3 sparkle=beam*sunGlint*(1.-cloud)*(1.-optics.w)*(.17+sunset*.54);
          sparkle*=textureLod(skyField,vec2(.5),1.).a*(.52+.48*clamp(chop+.61,0.,1.));
          float facets=pow(max(0.,capillary),12.)*smoothstep(.48,.81,abs(chop))*(1.-across);
          sparkle*=.72+.87*gusts+1.7*facets;
          col+=beam*facets*.038*(1.-cloud)*(1.-optics.w);
          mirrored.rgb+=sparkle*mirrored.a;
          col=col*(1.-mirrored.a*layer)+mirrored.rgb*layer;
          // Retain shell colours over the opaque reflected bank. Vertical
          // glints break along the very same ripple used by the mirror.
          if(flash>.001){
            vec3 glints=vec3(0.);
            for(int i=0;i<4;i++){
              vec2 src=normalize(shellCenter[i].xz-site.xz);
              vec2 line=normalize(site.xz-cameraPosition.xz);
              float offset=length(line-src+vec2(-src.y,src.x)*(.93*reflectedSlope.x+.011*chop));
              float alignment=max(0.,dot(line,src));
              float curtain=exp(-offset*(16.+33.*across));
              float core=exp(-offset*(54.+47.*across));
              glints+=pools[i].rgb*alignment*(.91*curtain+core)*(1.+.67*pyroNight);
            }
            float broken=smoothstep(.16,1.23,.46*wave+ripple+.44);
            float strands=.21+.79*smoothstep(-.38,.59,ripple+.66*chop+.18*wave);
            col+=(glints*(.029+.37*broken)+fireMirror*mirrored.a*.52)
              *(.46+.54*fresnel)*strands*waterArea*(1.-.46*haze);
          }
          if(wishTime>0.&&wishTime<6.4){
            float side=dot(site.xz,vec2(.601,-.799));
            float lane=clamp(floor(side/7.94+.5),-1.,1.);
            float spread=side-lane*7.94+.21*ripple;
            float run=dot(site.xz,vec2(-.799,-.601))-20.7-4.1*abs(lane);
            float gleam=exp(-.21*spread*spread-.049*run*run);
            gleam*=smoothstep(1.55,3.17,wishTime)*(1.-smoothstep(3.34,5.84,wishTime));
            col+=wishTint*gleam*(.26+.11*chop)*(.32+.68*uNight);
          }
          if(boatForm.x>.0){
            vec2 delta=site.xz-skiff.xy;
            float along=-dot(delta,course);
            float lateral=dot(delta,vec2(-course.y,course.x));
            float beam=abs(lateral);
            float end=max(.0,abs(along)-.71*boatForm.x);
            float shadow=exp(-1.47*beam*beam-.94*end*end);
            col*=1.-.61*shadow*waterArea;
            col+=vec3(.48,.142,.018)*uNight*(1.-boatForm.w)*waterArea*exp(-6.*(along+2.125)*(along+2.125)-.94*beam)*max(0.,.31+.55*ripple);
            float edge=abs(lateral-.5*boatForm.z*along*along)-boatForm.y*.82-.205*(along-boatForm.x*.74);
            float wake=exp(-edge*edge*13.)*smoothstep(.1,1.7,along-boatForm.x*.74)*(1.-smoothstep(3.,12.,along));
            col+=vec3(.19,.31,.3)*wake*abs(skiff.z)*(.55+.41*sin(18.*edge+3.*t))*(1.-.72*uNight);
          }
        }
        float floorMask=1.-smoothstep(.4,.43,vUv.y);
        if(planted>.5)floorMask=1.-step(${SHORE}.0,radiusWorld);
        float rough=0.,shine=0.;
        vec4 ref=vec4(0.);
        vec3 stone=vec3(1.,0.,0.);
        if(floorMask>0.){
          if(!framed){
            stone=pavement(site.xz,uCity,wet,snowBed.x,uNight);
            if(planted>.5){
              // Light the plaza in metres. Rotating the camera must not drag
              // the old backdrop texture through the paving or the shadows.
              float rim=smoothstep(3.,11.,radiusWorld);
              float towards=dot(site.xz,sunDir.xz)/max(1.,radiusWorld);
              vec3 slab=mix(vec3(.336,.312,.27),vec3(.224,.267,.318),uCity);
              slab=mix(slab,vec3(.75,.805,.85),snowBed.x);
              float gap=textureLod(skyField,.5+site.xz/330.,1.).a;
              float direct=gap*daylightGain*max(.0,sunDir.y);
              vec3 ambient=skyFill*(.77+.13*rim)+landFill*.22;
              float wash=textureLod(grain,site.xz*.0023,1.).r;
              float shelter=crownCover(site,vec3(0.,1.,0.));
              ambient*=leafBounce(shelter,autumn,snow)*(.92+.16*wash);
              // Open stone facing the lake receives a cool low-angle return.
              ambient+=skyFill*vec3(.018,.065,.077)*rim*(1.-shelter);
              vec3 local=mix(vec3(.138,.041,.009),vec3(.009,.064,.139),uCity);
              vec3 banksLight=textureLod(bankGI,vec2(atan(site.x+1.e-6,-site.z)*.15915494,.67+.15*rim),.0).rgb;
              ambient+=local*uNight*(.19+.49*rim)+banksLight*(.14+.32*rim);
              col=slab*(ambient+beam*direct*(.87+.14*towards))*(1.-.33*deep);
              col+=beam*vec3(.13,.07,.029)*sunset*max(.0,towards)*gap;
            }else{
              float mask=floorMask*(1.-smoothstep(.41,.5,abs(vUv.x-.5)));
              float mip=log2(float(textureSize(base,0).x)/205.);
              vec3 light=textureLod(base,uv,mip).rgb;
              if(snow>.01)light=mix(light,textureLod(winter,uv,mip).rgb,snow);
              if(uNight>.01)light=mix(light,textureLod(nightMap,uv,log2(float(textureSize(nightMap,0).x)/205.)).rgb,uNight);
              light*=mix(vec3(1.),vec3(1.38,.76,.59),sunset)*(1.-deep*.37);
              col=mix(col,light,mask*.78*(1.-.63*haze)*(1.-.5*snow*uNight));
              float overhead=smoothstep(.58,1.07,banks.x);
              vec3 slab=mix(vec3(.42,.39,.36),vec3(.23,.31,.4),uCity);
              slab=mix(slab,vec3(.63,.72,.81),snowBed.x);
              slab*=mix(vec3(1.),vec3(.082,.117,.19),uNight);
              col=mix(col,slab,overhead*.96*floorMask);
            }
            // Keep the slab layout but break the stone grain at each joint.
            if(shoreGain>.001&&planted>.5){
              vec2 floorUV=site.xz/mix(vec2(1.05,.56),vec2(1.9,1.12),uCity);
              floorUV.x+=.5*mod(floor(floorUV.y),2.)*(1.-uCity);
              vec2 uvStone=site.xz*.48+fract(floor(floorUV)*vec2(.479,.353));
              vec2 dx=dFdx(site.xz)*.48,dy=dFdy(site.xz)*.48;
              if(pavers>.5){
                mat2 basis=mat2(.346,.047,-.047,.346);
                uvStone=basis*site.xz;
                dx=basis*dFdx(site.xz);dy=basis*dFdy(site.xz);
                stone=vec3(1.,0.,0.);
              }
              vec3 texel=textureGrad(floorColor,uvStone,dx,dy).rgb;
              vec3 nr=textureGrad(floorNormal,uvStone,dx,dy).rgb;
              if(pavers>.5){
                nr.b=textureGrad(floorRough,uvStone,dx,dy).r;
                stone.z=1.-smoothstep(.13,.39,texel.g);
                vec3 mineral=mix(vec3(dot(texel,vec3(.3,.5,.2))),texel,.39);
                mineral*=vec3(.991,1.,1.052);
                col*=mix(vec3(1.),clamp(pow(mineral/.481,vec3(1.48)),vec3(.16),vec3(1.79)),1.-snowBed.x*.94);
              }
              float mineral=dot(texel,vec3(.24,.64,.12));
              float pores=smoothstep(.18,.58,mineral);
              float amount=shoreGain*(1.-.79*snowBed.x)*(1.-.40*uCity);
              if(uCity<.5&&radiusWorld>5.3&&radiusWorld<7.9){
                vec2 q=site.xz/max(.01,radiusWorld);
                float t=min(length(q-vec2(-.06915,-.9976)),length(q-vec2(-.97685,.21393)));
                float r=radiusWorld-6.56;
                float earth=r*r+7.9*t*t+.096*(mineral-.5)+.028*stone.y;
                float bed=shoreGain*(1.-smoothstep(.092,.159,earth));
                vec3 loam=mix(vec3(.043,.031,.019),vec3(.079,.098,.034),pores);
                loam=mix(loam,vec3(.58,.67,.79),snowBed.x*.86);
                col=mix(col,loam*mix(vec3(1.),vec3(.12,.22,.34),uNight),bed);
                stone=mix(stone,vec3(1.,.47,1.),bed);
                col*=1.-.62*shoreGain*(1.-smoothstep(.02,.42,earth));
              }
              vec2 reliefXY=(nr.rg-.5)*1.14;
              if(pavingGain>.001&&pavers<.5){
                vec2 scale=mix(vec2(1.05,.56),vec2(1.9,1.12),uCity);
                vec2 orientation=mix(vec2(-1.),vec2(1.),step(vec2(.5),textureLod(grain,(floor(floorUV)+.5)/256.,0.).rg));
                vec2 detailUV=fract(floorUV)*orientation;
                vec3 cut=textureGrad(floorRough,detailUV,dFdx(site.xz)*orientation/scale,dFdy(site.xz)*orientation/scale).rgb;
                vec2 local=(cut.xy-.5)*orientation;
                float weight=pavingGain*(1.-.82*snowBed.x)*(.83-.43*uCity);
                reliefXY+=local*2.94*weight;
                float bevel=clamp((1.-cut.b)*5.+dot(local,local)*4.,.0,.58);
                col*=1.-weight*(.69*bevel+.12*stone.z);
                stone.y+=weight*(local.x-.71*local.y);
              }
              vec3 n=normalize(vec3(reliefXY.x,1.,-reliefXY.y));
              float key=dot(n,sunDir)-sunDir.y;
              float gloss=1.-clamp(nr.b-.39*wet,.12,.96);
              vec3 v=normalize(cameraPosition-site);
              float spot=pow(max(0.,dot(n,normalize(v+sunDir))),12.+gloss*65.);
              col*=1.+amount*((mineral-.52)*mix(1.04,.16,pavers)+.59*key*(1.-cloud)-.1*(1.-pores));
              col+=mix(vec3(1.),vec3(1.,.53,.23),sunset)*spot*amount*gloss*(1.-cloud)*(1.-uNight)*.29;
              stone.y+=amount*((nr.b-.53)*.62+.33*reliefXY.x+.19*reliefXY.y);
              // Moss darkens damp joints along the planted perimeter.
              float margin=smoothstep(4.6,7.1,length(site.xz))*(1.-uCity);
              col*=1.-vec3(.42,.19,.47)*margin*stone.z*pores*amount;
            }
            col*=mix(1.,stone.x,floorMask);
            // Narrow stone lip and a damp capillary band at the waterline.
            float setback=${SHORE}.0-(planted>.5?radiusWorld:dot(site,bankNormal));
            float lip=1.-smoothstep(.025,.072,abs(setback-.23));
            float damp=1.-smoothstep(.0,.7,setback);
            col*=1.-(.26*lip+.16*damp)*(1.-snowBed.x*.82);
            if(planted>.5){
              vec2 a=site.xz-treeA,b=site.xz-treeB;
              float d=min(dot(a,a),dot(b,b));
              col*=1.-.63*exp(-d*1.9)-.22*exp(-d*.31);
            }
            float radius=length(site.xz);
            if(uCity>.5){
              float halo=.34*exp(-9.*abs(radius-5.72));
              col+=vec3(.024,.34,.63)*halo*(.14+uNight)*(.32+.56*wet);
            }else if(radius>5.6&&radius<7.5){
              float angle=atan(site.z,site.x);
              float bed=smoothstep(.08,.55,sin(5.*angle+.53)+.46*cos(9.*angle));
              float soil=1.-smoothstep(.123,.185,min(abs(angle+1.64),abs(angle-2.926)));
              col*=1.-max(.54*bed,.78*soil*planted)*(1.-smoothstep(.18,.51,abs(radius-6.57)));
            }
            if(canopyWind.z>.001){
              vec2 q=site.xz/${2*SHORE}.0;
              float shade=textureLod(shadowLeaves,.5+q+canopyWind.xy,1.08+.68*cloud).r;
              float filtered=textureLod(shadowLeaves,.5+q+canopyWind.xy,3.45).r;
              shade=mix(shade,filtered,.24+.26*cloud);
              float fade=1.-smoothstep(.46,.5,max(abs(q.x),abs(q.y)));
              col*=1.-vec3(.72,.65,.54)*shade*fade*canopyWind.z*floorMask;
            }
          }
          rough=framed?.5+.5*sin(uv.y*285.+sin(uv.x*124.+uv.y*56.)*1.8)
                       :clamp(.48+stone.y*.93+stone.z*.28,0.,1.);
          float spread=1.-smoothstep(.015,.265,vUv.y);
          vec2 mirror=vec2(screen.x,1.-screen.y);
          // Small, mostly stationary wet paving ridges, separate from lake waves.
          float ridge=framed?sin(uv.y*1352.+sin(uv.x*76.)*2.1):stone.y*2.+.21*stone.z;
          mirror+=vec2(.00046,.0014)*(ridge+.048*wet*wave)*(.23+spread);
          float pool=(1.-smoothstep(.04,.36,rough))*wet;
          // Stable, low depressions collect water first. Break the reflection
          // at mineral seams, then fade out the wavelets under the cover.
          vec2 stoneSite=site.xz*vec2(.037,.043);
          vec2 gradient=textureLod(grain,stoneSite,1.35).rg-.5;
          float depression=texture2D(grain,stoneSite*.194+gradient*.0036).r;
          float glaze=smoothstep(.28,.76,depression-.38*stone.z+.23*stone.y);
          // A pitched surface drains towards bands between the concrete pours.
          float run=textureLod(grain,site.xz*vec2(.0041,.0113)+gradient*.0018,0.).r;
          float slab=textureLod(grain,(floor(site.xz/vec2(1.9,1.12))+.5)/256.,0.).g;
          float wetBed=smoothstep(.29,.68,.57*run+.24*slab+.19*glaze-.2*stone.z);
          // Each stone has a shallow crown. Depressions fill from the
          // joints while evaporation exposes the high centres first.
          vec2 course=fract((site.xz+.024*gradient)/vec2(1.9,1.12))-.5;
          float pitch=dot(course,vec2(.16,-.23))+.25*dot(course,course);
          float filmDrain=smoothstep(.12,.78,surfaceLife.x*.59+.48*depression+pitch-.22*stone.z);
          wetBed=clamp(wetBed*(.57+.46*filmDrain)+.09*filmDrain,.0,1.);
          pool=max(pool,glaze*wet)*(.18+.82*wetBed)*(.34+.66*surfaceLife.x);
          vec2 joint=abs(fract((site.xz+.024*gradient)/vec2(1.9,1.12))-.5);
          float channel=smoothstep(.464,.498,max(joint.x,joint.y));
          float retained=channel*surfaceLife.x*smoothstep(.19,.64,slab+.19*gradient.r);
          pool=mix(max(pool,retained*.79),pool*.83,channel*stone.z);
          glaze=clamp(glaze*(.45+.55*wetBed)+retained*.41,.0,1.);
          mirror+=gradient*vec2(.0037,.0083)*wet*(1.-wetBed);
          mirror+=gradient*vec2(.0013,.0032)*(.39+.61*wet)*(1.-pool*.87);
          if(planted>.5&&flow.w>.015){
            vec2 q=site.xz;
            float under=parked*(1.-smoothstep(bodyFoot.x-.14,bodyFoot.x+.07,abs(q.x-.14*flow.x*flow.z)))*(1.-smoothstep(bodyFoot.y-.26,bodyFoot.y+.05,abs(q.y-.14*flow.y*flow.z)));
            float weight=flow.w*(1.-under)*(1.-snow)*(.24+.76*wetBed)*(.35+.65*glaze);
            float span=length(fwidth(q));
            weight*=1.-smoothstep(.015,.064,span);
            if(weight>.002){
              mat2 rot=mat2(.8,.6,-.6,.8);
              vec3 a=impact(q*1.89,t,.5),b=impact(rot*q*3.08,t*1.21,31.5);
              vec3 rippleFront=(a+vec3(transpose(rot)*b.xy,b.z)*.66)*weight;
              // The two door mirrors shed discrete drops even after rain eases.
              vec2 splashAt=vec2(abs(q.x)-1.071,q.y-.79);
              float rr=length(splashAt);
              if(rr<.49&&parked>.5){
                float phase=fract(.84*t+(q.x>0.?.31:.79));
                float rad=.32*phase;
                float annulus=sin(244.*(rr-rad))*exp(-520.*(rr-rad)*(rr-rad))*(1.-phase)*wet;
                rippleFront+=annulus*vec3(splashAt/max(.015,rr),.53);
              }
              vec2 view=normalize(cameraPosition.xz-q+vec2(.0001));
              vec2 tilt=vec2(dot(vec2(-view.y,view.x),rippleFront.xy),dot(view,rippleFront.xy));
              mirror+=tilt*vec2(.0058,.0146);
              vec3 sky=mix(vec3(.68,.75,.78),vec3(.17,.32,.54),uNight);
              col+=sky*rippleFront.z*(.073+.12*pool);
              rough=clamp(rough+.25*rippleFront.z,.0,1.);
            }
          }
          float blur=mix(3.25,.37,wet)+spread*1.9+rough*(.42+.8*wet);
          blur=blur*(1.-.51*pool)+wet*(1.-wetBed)*3.56+.53*wet*(1.-filmDrain);
          ref=textureLod(uReflection,mirror,blur);
          shine=(.082+.245*uNight+.46*wet+.069*uCity)*floorMask*smoothstep(-.065,.128,vUv.y);
          shine*=(1.-wet*(.14*rough+.13*spread+.36*stone.y))*(1.-.72*stone.z);
          col*=1.-(.16+.10*rough+.063*glaze)*wet*floorMask;
          float rimIce=thermals.x*glaze*(1.-wet)*.21;
          col+=rimIce*vec3(.09,.13,.165)*(1.-uNight*.87);
          float wetStone=mix(.033,.14,uCity)*glaze*(1.-.87*snow)+.09*rimIce;
          shine=clamp(shine+wetStone*(.26+.55*uNight),.0,.94);
          if(snowBed.x*floorMask>.001){
            vec2 p=site.xz;
            float grainSnow=textureLod(grain,p*.13,.6).r;
            float dune=textureLod(grain,p*.011,.6).g;
            float sheltered=1.-smoothstep(bodyFoot.x-.32,bodyFoot.x+.09,abs(p.x));
            sheltered*=1.-smoothstep(bodyFoot.y-.63,bodyFoot.y+.09,abs(p.y));
            // Leave an occluded strip under the chassis and scalloped bare
            // patches where wind sweeps around the tree trunks and the kerb.
            float underTree=crownCover(site,vec3(0.,1.,0.));
            float load=snowBed.x*(1.-.36*underTree);
            float scud=snowGrain(site*vec3(.64,1.,1.65));
            float blanket=snowCatch(site,1.,load,.46*grainSnow+.33*dune+.21*scud);
            float newSnow=floorMask*blanket*(1.-sheltered*parked);
            if(littleRoof.z>.5){
              vec2 e=abs(p-littleRoof.xy);
              newSnow*=.1+.9*smoothstep(.34,.6,max(.89*e.x,e.y)+.073*(grainSnow-.5));
            }
            vec3 powder=vec3(.66,.78,.96)*(.56-.447*uNight)+.17*landFill;
            float ridge=snowGrain(vec3(p.x*1.9,0.,p.y*4.3));
            float relief=.72+.183*grainSnow+.19*scud+.058*ridge-.22*underTree;
            relief*=.86+.14*smoothstep(.02,.55,blanket);
            col=mix(col,powder*relief,newSnow*.59);
            shine*=1.-.82*newSnow;
          }
          if(wet*floorMask>.01){
            vec2 p=vec2(uv.x+.002*wave,.52+(.43-vUv.y)*.52+.006*wave);
            // The light almost disappears between pockets of smooth wet stone.
            float sheen=framed?.5:1.-smoothstep(.06,.95,rough);
            float glints=smoothstep(.46,.88,sheen)*(1.-stone.z);
            shine*=(.53+.18*sheen+.22*pool)*(.36+.63*wetBed);
            if(planted>.5){
              // Sample the actual bank above a wet tile, including the
              // opposite buildings when no car is in the mirror.
              vec3 roadRay=normalize(site-cameraPosition);
              vec4 spill=textureLod(bankGI,vec2(atan(roadRay.x,-roadRay.z)*.15915494,.65),0.);
              float grazing=pow(max(.0,1.+roadRay.y),4.);
              float film=(.13+.62*grazing)*(.26+.74*sheen)*wet;
              vec3 distant=spill.rgb+skyFill*(1.-spill.a)*.28;
                // Lake and plaza share the same horizontal plane and
                // off-axis camera. Reuse the live mirror under wet paving.
                vec2 at=mirror+vec2(.0017*stone.y,.0052*ridge);
                vec2 width=vec2(.0011,.0049)*(.63+rough*2.68);
                float blur=clamp(rough*(2.3-wet)+.57*stone.z,.0,2.5);
                vec4 real=.48*textureLod(transit,at,blur)+.26*(textureLod(transit,at+width,blur+.7)+textureLod(transit,at-width,blur+.7));
                float filmClear=(.46+.54*wetBed)*(.74-.42*rough)*(1.-smoothstep(.14,.67,stone.z));
                distant=distant*(1.-real.a*filmClear)+real.rgb*filmClear;
                col=mix(col,distant,film*(1.-ref.a*.87)*(.9+.67*sheen));
            }
            vec3 lights=planted>.5?ref.rgb:mix(textureLod(base,p,2.6).rgb,textureLod(nightMap,p,2.6).rgb,uNight);
            col+=lights*lights*(.035+.125*uNight)*wet*floorMask*(.45+.55*rough+.49*glints);
            col+=vec3(.018,.031,.05)*glints*wet*floorMask*uNight*uCity;
          }
        }
        if(!framed&&show>0.&&water>.001){
          float dx=dot(site.xz,vec2(.601,-.799))*.054+drift;
          float pulse=.55+.32*sin(t*1.41+wave)+.13*ripple;
          float reach=exp(-16.*dx*dx)*(.32+.68*(1.-across));
          col+=wishTint*reach*water*max(.0,pulse)*(.12+.28*uNight)*(emblem+reveal);
        }
        // The two reflected arcs run on lake time. Their secondary ring
        // begins when the monogram opens. Never gate them on the city pass.
        if(uCity<.5&&water>.025&&show>0.&&wishTime<20.){
          vec2 local=vec2(abs(dot(site.xz,vec2(.601,-.799))),dot(site.xz,vec2(-.799,-.601)));
          float radius=length(local-vec2(4.6,19.6))+.063*wave;
          float offset=radius-1.37*(wishTime-.73);
          float second=radius-1.05*(wishTime-6.5);
          float ring=exp(-1.84*offset*offset)+.79*exp(-1.19*second*second)*smoothstep(6.5,7.1,wishTime);
          float crest=.69+.31*cos(12.*offset+.57*wave+2.43*ripple);
          float lift=show*(1.-smoothstep(15.6,19.2,wishTime));
          col+=wishTint*lift*ring*.163*water*crest*(.39+.61*uNight)*exp(-.037*radius);
        }
        if(uCity>.5&&show>0.){
          // Sweep lit windows and the corresponding columns of water, leaving dark sky intact.
          float x=.5+dot(site.xz,vec2(.601,-.799))/max(22.,length(site.xz))+water*drift;
          float distanceToCenter=abs(x-.5);
          float front=fract(max(0.,wishTime-1.25)*.154);
          float sweep=exp(-125.*pow(abs(distanceToCenter-front*.84+.15),2.));
          float beat=exp(-2.1*abs(wishTime-6.5))+exp(-1.6*abs(wishTime-14.))
                    +exp(-1.4*abs(wishTime-17.));
          float windows=smoothstep(.044,.42,max(max(col.r,col.b),col.g));
          float height=smoothstep(.465,.53,uv.y)*(1.-smoothstep(.84,.97,uv.y));
          vec3 neon=mix(vec3(.09,.56,1.),wishTint,.38+.34*sin(x*9.+wishTime*.86));
          float score=1.-smoothstep(17.,20.,wishTime);
          float energy=show*(.18+.82*uNight)*(.085+score*(.62*sweep+.58*beat));
          col+=neon*energy*(height*windows*.62+water*(.063+.36*windows)*(.68+.31*ripple));
          if(reveal+emblem>0.&&floorMask>.01){
            vec2 q=vec2(.5+dot(site.xz,vec2(.601,-.799))*.049+.009*wave,1.-wishCenter-.04*emblem+(length(site.xz)-6.)*.043);
            float gleam=dot(textureLod(wishMask,q,3.1).rgb,channel);
            col+=neon*gleam*floorMask*(.065+.155*wet)*(.2+.8*rough);
          }
        }
        col=col*(1.-shine*ref.a)+ref.rgb*shine;
        if(shotCue.y>.001){
          float spreadZ=site.z-.29*site.x-shotCue.x;
          float streak=exp(-spreadZ*spreadZ*1.42);
          float puddles=textureLod(grain,site.xz*vec2(.004,.023),.95).r;
          float spill=.29+.62*wet;
          col+=shotCue.y*streak*(.19+.81*puddles)*spill*(1.-ref.a*.73)*
            mix(vec3(.025,.069,.105),vec3(.17,.083,.034),smoothstep(.5,1.,streak))*floorMask;
        }
        if(sunStrength>.001&&floorMask>.0){
          vec2 at=.5+.5*(sunProjection*vec4(site,1.)).xy;
          vec2 gather=textureLod(sunMask,at,2.23).rg;
          float height=6.*gather.y/max(.058,gather.x);
          // Contact hardening from blocker elevation and solar altitude.
          float penumbra=(.0095+.037*cloud)*height*shadeSpread;
          float width=clamp(log2(1.+penumbra*61.94),.19,4.46);
          vec2 blur=exp2(width)*vec2(.00044,.00029);
          float occlusion=.31*textureLod(sunMask,at,width).r;
          occlusion+=.1725*(textureLod(sunMask,at+blur,width).r+textureLod(sunMask,at-blur,width).r);
          occlusion+=.1725*(textureLod(sunMask,at+vec2(blur.y,-blur.x),width).r+textureLod(sunMask,at-vec2(blur.y,-blur.x),width).r);
          occlusion*=1.-smoothstep(.465,.497,max(abs(at.x-.5),abs(at.y-.5)));
          col*=1.-occlusion*sunStrength*vec3(.681,.606,.512);
        }
        if(floorMask>.0){
          // Underbody occlusion varies continuously with distance to
          // the sill. Release it when a wish hides the entire vehicle.
          if(stray.z>.0){
            vec2 d=site.xz-stray.xy;
            if(dot(d,d)<.8){
              vec2 axis=catCast.xy;
              vec2 body=vec2(dot(d,axis),dot(d,vec2(-axis.y,axis.x)));
              float rolled=clamp(stray.z-1.,0.,1.);
              float shade=(.69+.14*rolled)*exp(-dot(body*body,mix(vec2(13.,43.),vec2(12.,35.),rolled)));
              shade+=rolled*.34*exp(-dot(body*body,vec2(31.,108.)));
              vec2 head=site.xz-catCast.zw;
              shade+=(.34+.3*rolled)*exp(-dot(head,head)*52.);
              vec2 tail=site.xz-tailCast.xy;
              shade+=.46*tailCast.z*exp(-dot(tail,tail)*91.);
              vec2 sun=sunDir.xz/max(sunDir.y,.45);
              float lift=1.-min(1.,stray.z);
              shade*=1.-.73*lift;
              vec2 castOffset=d+sun*(.184+.177*lift);
              vec2 chin=head+sun*.27;
              shade+=(.23*exp(-dot(castOffset,castOffset)*21.)+.15*exp(-dot(chin,chin)*47.))*clamp(daylightGain,0.,1.);
              for(int i=0;i<4;i++){
                vec2 sole=site.xz-paw[i].xy;
                vec2 toe=sole-axis*.016;
                shade+=paw[i].z*(.52*exp(-dot(sole,sole)*437.)+.48*exp(-dot(toe,toe)*1110.));
              }
              if(tokenShade.z>.001){
                vec2 token=site.xz-tokenShade.xy;
                shade+=.59*tokenShade.z*exp(-dot(token,token)*798.);
              }
              col*=1.-min(shade,.84);
            }
          }
          if(spur.z>0.){
            vec2 stem=site.xz-spur.xy;
            col*=1.-spur.z*(.57*exp(-dot(stem,stem)*21.)+.24*exp(-dot(stem+.21*sunDir.xz,stem+.21*sunDir.xz)*32.));
          }
          if(puddle.z>.01){
            vec2 q=site.xz-puddle.xy;
            float r=length(q);
            if(r<.135){
              float lip=length(q*vec2(1.08,.87))+.005*sin(q.y*117.)+.008*sin(q.x*66.+q.y*42.);
              float pool=1.-smoothstep(.063,.078,lip+.037*(1.-puddle.z));
              float wave=(r-.165*puddle.w);
              float ring=exp(-wave*wave*4900.)*cos(426.*wave)*(1.-smoothstep(.07,.76,puddle.w));
              float echo=r-.11*max(0.,puddle.w-.073);
              ring+=.44*exp(-echo*echo*5500.)*cos(333.*echo)*smoothstep(.055,.12,puddle.w)*(1.-smoothstep(.25,.84,puddle.w));
              vec3 view=normalize(cameraPosition-site);
              float shine=pow(1.-abs(view.y),4.);
              vec3 reflected=mix(.49*skyFill+.16*landFill,ref.rgb,min(1.,ref.a));
              float edgeLight=exp(-280000.*pow(abs(lip-.066+.037*(1.-puddle.z)),2.));
              vec3 wetRock=col*.64+reflected*(.045+.36*shine+.054*edgeLight);
              wetRock+=ring*(.038+.21*reflected)+.064*edgeLight*skyFill;
              col=mix(col,wetRock,pool);
              col=max(vec3(0.),col);
            }
          }
          if(littleRoof.z>.5){
            vec2 roof=abs(site.xz-littleRoof.xy);
            vec2 foot=max(vec2(0.),vec2(abs(site.x-littleRoof.x+.135)-.307,roof.y-.332));
            vec2 castRoof=abs(site.xz-littleRoof.xy+.55*sunDir.xz/max(.42,sunDir.y));
            float roofShade=(1.-smoothstep(.37,.57,max(castRoof.x,castRoof.y*1.25)))*max(.0,sunDir.y);
            col*=1.-.51*exp(-dot(foot,foot)*368.)-.29*(1.-smoothstep(.24,.55,max(roof.x,roof.y*1.25)))-.37*roofShade;
          }
          vec2 edge=abs(site.xz)-bodyFoot*vec2(.81,.78);
          float gap=length(max(edge,vec2(0.)));
          float shelter=parked*exp(-3.7*gap*gap);
          // Four measured contact patches. Snow forms a ragged lip at
          // the shoulders and compacted ice darkens immediately below them.
          if(parked>.5&&gap<.56){
            bool front=site.z>0.;
            vec2 hub=front?tyrePatch.xy:tyrePatch.zw;
            float width=front?tyreSpan.x:tyreSpan.y;
            vec2 relative=vec2(abs(site.x),site.z)-hub;
            vec2 section=abs(relative)-vec2(width,.076);
            float pressure=length(max(section,vec2(.0)));
            float shadow=exp(-29.*pressure);
            float lip=exp(-375.*pow(abs(pressure-.11),2.));
            float contact=exp(-7.*pressure);
            col*=1.-shadow*(.59+.07*wet)-contact*(.097+.033*wet);
            float grit=snowGrain(site*vec3(2.6,1.,3.1));
            col+=snowBed.x*lip*vec3(.071,.092,.108)*(.36+.74*grit)*(1.-.63*uNight);
          }
          col*=1.-shelter*mix(vec3(.24,.21,.165),vec3(.32,.29,.26),uNight);
          vec3 V=normalize(cameraPosition-site);
          for(int i=0;i<4;i++){
            vec4 lamp=lanternLight[i];
            vec3 L=lamp.xyz-site;
            float d2=dot(L,L);
            float warmth=lamp.w/(1.5+d2)*(.14+.41*exp(-.064*d2));
            vec3 h=normalize(normalize(L)+V);
            float glint=pow(max(.0,h.y),mix(19.,94.,wet));
            col+=lanternHue*warmth*(.47+.9*sqrt(max(col,vec3(0.)))+glint*(.4+3.6*wet));
          }
        }
        col*=1.-.24*smoothstep(.38,.7,length(vUv-.5));
        gl_FragColor=vec4(col*mix(uDim,1.,show),1.);
      }`});
  const quad=new THREE.Mesh(quay.strip,mat);
  // The quay is true depth-writing geometry. Run its expensive sky, puddle
  // and lake shader after opaque subjects so early Z rejects hidden tiles.
  // Glass and the contact decals still composite over it in the transparent pass.
  quad.frustumCulled=false;quad.renderOrder=4;quad.name='Quay and sky';group.add(quad);
  // Keep the showroom light count. A second punctual light recompiles
  // every car material even when there is no firework in the sky.
  const burstPosition=new THREE.Vector3();
  disposables.push(mat);
  const capture=makeReflection(u,disposables,manager.keyLight);
  function reflect(renderer,scene,camera,car,world,still){
    quay.align(quad,camera);
    u.lens.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    models.place(camera,config);
    if(config){wildlife.place(config,camera);litter(car,camera)}
    groundMaterial();
    u.snowCar.value=+(car.root.visible&&car.modelGroup.visible);
    if(car.hubs?.length){
      const axle=car.hubs.find(h=>h.centerX>0&&h.z>0),back=car.hubs.find(h=>h.centerX>0&&h.z<0);
      if(axle&&back){
        u.tyrePatch.value.set(axle.centerX,axle.z,back.centerX,back.z);
        u.tyreSpan.value.set(axle.halfWidth??.1225,back.halfWidth??.1225);
        const track=Math.max(axle.centerX+u.tyreSpan.value.x,back.centerX+u.tyreSpan.value.y);
        u.bodyFoot.value.set(track+.016,(axle.z-back.z)*.5+(car.fleet?.group==='sky'?1.075:1.0));
      }
    }
    snowpack(car,u,config?.weather==='snow');
    world.volume=!!config&&weather(config,config.eco||manager.limited);
    world.grove=models.trees;
    illumination.clouds(renderer,still,manager.economize||config?.eco);
    models.captureGrove(renderer,car,still,manager.economize||config?.eco);
    // Outside the shallow focal plane, the filtered bank and vehicle
    // reflections do not resolve individual texels. Keep the subject,
    // MSAA, aperture and primary shore at their normal resolution.
    const close=!still&&camera.userData.catFocus>.25;
    wildlife.mirror(true,u.wet.value>.009);
    try{models.reflect(renderer,camera,still,close||manager.economize||config?.eco)}
    finally{wildlife.mirror(false,false)}
    if(car.bankReady.value)illumination.bake(renderer,manager.scene,car,still);
    if(!still&&config)models.listen(camera,effects);
    capture(renderer,scene,camera,car,world,still,!!config?.eco,close||manager.economize);
  }
  const loader=new THREE.TextureLoader(),cache=new Map(),ready=new Map();
  const hd=sceneryDetail(manager,city,u,ready);
  const stillHD=hd.still;
  hd.still=async()=>{
    // A quick wallpaper request may precede the first ground draw. Join
    // the in-flight pavement job before the tile renderer freezes materials.
    if(!city&&!loading&&!pavement&&!u.slow&&performance.now()>retry)loading=loadPavers();
    const [ok]=await Promise.all([stillHD(),Promise.race([
      Promise.all([waves,loading,models.ensureGarden(),models.ensureRelief(),models.prepareRiver?.(),ensurePromenade()]),new Promise(resolve=>setTimeout(resolve,6500))
    ])]);
    return ok;
  };
  function load(key){
    if(!cache.has(key)){
      const path='./assets/'+(city?'metro':'lake')+'-'+key+'.webp';
      const request=loader.loadAsync(path).catch(async error=>{
        // A navigation or radio handoff can abort just the selected plate.
        // Reuse a single retry for prepare() and configure(), and do not
        // retry in the background if the user has already left this world.
        await new Promise(resolve=>setTimeout(resolve,380));
        if(document.hidden||!group.visible||navigator.onLine===false)throw error;
        return loader.loadAsync(path);
      }).then(tex=>{
        tex.colorSpace=THREE.SRGBColorSpace;disposables.push(tex);ready.set(key,tex);return tex;
      }).catch(error=>{cache.delete(key);throw error});
      cache.set(key,request);
    }
    return cache.get(key);
  }
  // While the selected plate downloads, issue shader links in the same
  // linear render target and light configuration as the real passes.
  let primed=false,shaders=0;
  const camera=new THREE.PerspectiveCamera();
  const warmTarget=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false});
  function* stages(){
    // Submit the two longest links before generating their vertex arrays.
    yield [models.programs];
    yield [quad,manager.scene];
    yield [illumination.sheet];
    let obj;
    while((obj=models.step()))yield [obj];
    yield [models.stage];
    yield [group,manager.scene];
  }
  const pending=stages();
  let links;
  disposables.push(warmTarget);
  function warm(idle=false){
    if(idle&&shaders>=3)return false;
    if(primed||group.visible||shaders>=3&&!models.assembled)return false;
    shaders++;
    const {renderer}=manager,pass=pending.next();
    if(pass.done){
      primed=true;
      warmTarget.dispose();
      return false;
    }
    const prev=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
    // Only the linear output format matters. Compilation does not draw.
    try{
      renderer.setRenderTarget(warmTarget);
      if(pass.value[0]===models.programs&&renderer.extensions.has('KHR_parallel_shader_compile')){
        links=renderer.compileAsync(models.programs,camera).catch(()=>{});
        // Start asynchronous linking before yielding to the geometry jobs.
        renderer.getContext().flush();
      }else renderer.compile(pass.value[0],camera,pass.value[1]);
    }finally{
      renderer.setRenderTarget(prev,face,level);
    }
    return true;
  }
  // Start the selected transfer before the first long geometry task.
  // Give input a chance between CPU batches while the GPU is linking.
  let entering;
  const nextSlot=()=>new Promise(done=>setTimeout(done,10));
  // Use the already visible scene while linking and uploading the bank.
  // The material arrays include late field trees and their separate masks.
  // Upload static buffers one at a time, submitting only a single triangle.
  // Draw ranges and render targets are restored before every yield.
  async function stageBuffers(){
    const r=manager.renderer,seen=new Set(),large=[];
    models.stage.traverse(o=>{
      const g=o.geometry;
      if(!g?.attributes.position||o.isInstancedMesh||!o.material?.isShaderMaterial||
        seen.has(g.attributes.position)||g.attributes.position.count<14000)return;
      seen.add(g.attributes.position);large.push(o);
    });
    for(const o of models.trees?.children||[])if(o.geometry&&!o.isInstancedMesh&&o.material===models.trees.leafMaterial)large.push(o);
    // The fine coat is a transparent variant. A cold draw when the
    // animal first passes 13.8% of frame height can stall the whole scene.
    // Stage both skins and one strand in the real linear output format.
    models.wild.traverse(o=>{
      if(o.name==='Marmalade / fine coat'||o.name==='Estuary / Birch'||o.name==='Estuary / BirchLow'){
        if(!large.includes(o))large.push(o);
      }
    });
    const target=new THREE.WebGLRenderTarget(2,2,{type:THREE.HalfFloatType});
    try{
      for(const o of large){
        if(disposed||group.visible||r.getContext().isContextLost())break;
        const old=r.getRenderTarget(),face=r.getActiveCubeFace(),level=r.getActiveMipmapLevel();
        const g=o.geometry,start=g.drawRange.start,count=g.drawRange.count;
        const instances=g.instanceCount;
        const proxy=new THREE.Mesh(g,o.material);
        proxy.frustumCulled=false;
        try{
          r.setRenderTarget(target);
          if(g.isInstancedBufferGeometry)g.instanceCount=1;
          g.setDrawRange(0,3);
          r.render(proxy,camera);
        }finally{
          if(g.isInstancedBufferGeometry)g.instanceCount=instances;
          g.setDrawRange(start,count);
          r.setRenderTarget(old,face,level);
        }
        await nextSlot();
      }
    }finally{target.dispose()}
  }
  async function stageMaterials(jobs){
    const r=manager.renderer;
    await Promise.allSettled(jobs);
    if(disposed||group.visible)return;
    const seen=new Set(),textures=new Set();
    group.traverse(o=>{
      if(!o.material)return;
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        if(seen.has(m))continue;
        seen.add(m);
        for(const uniform of Object.values(m.uniforms||{}))if(uniform?.value?.isTexture)textures.add(uniform.value);
      }
    });
    const target=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false});
    const old=r.getRenderTarget(),face=r.getActiveCubeFace(),level=r.getActiveMipmapLevel();
    try{
      r.setRenderTarget(target);
      if(r.extensions.has('KHR_parallel_shader_compile')){
        const later=r.compileAsync(group,camera,manager.scene).catch(()=>{});
        links=Promise.all([links,later]);
      }
    }finally{r.setRenderTarget(old,face,level);target.dispose()}
    for(const t of [...ready.values(),...textures,...(pavement||[])]){
      if(group.visible||disposed||r.getContext().isContextLost())break;
      if(!t?.isTexture||t.isRenderTargetTexture||t.isDepthTexture||!t.image||!t.version)continue;
      r.initTexture(t);
      if(t.image.width>=512)await nextSlot();
    }
  }
  // Use otherwise idle driver link time for the five optional indirect
  // light channels. Stop at presentation and resume the normal frame path.
  async function streamBank(){
    for(let i=0;i<6&&!group.visible&&!disposed;i++){
      models.primeDetail();
      await new Promise(done=>setTimeout(done,90));
    }
  }
  function prime(){
    if(!primed&&!disposed&&!group.visible)models.prepareGeometry();
  }
  async function finishWarmup(film=false,low=false,curtain){
    // The iterator can finish before the driver does, including on a
    // partially warmed switch. Reuse the same promise in both cases.
    if(primed)return settleLinks(film);
    curtain?.update(city?'正在搭建街区':'正在铺展山林');
    const geometry=models.prepareGeometry(low);
    const net=navigator.connection,fast=!low&&!net?.saveData&&!/2g/.test(net?.effectiveType||'')&&!(navigator.deviceMemory<=2);
    const animal=wildlife.prepare();
    const jobs=[models.prepareRiver?.(),fast&&!film?animal.then(()=>{
      if(!disposed&&!group.visible)wildlife.prime();
    }):animal];
    if(fast){
      if(!city&&!loading&&!pavement&&performance.now()>retry)loading=loadPavers();
      jobs.push(acquireSurfaces(),loading,ensurePromenade());
      models.primeSurveys();
    }
    while(shaders<3&&warm())await new Promise(done=>setTimeout(done,0));
    await geometry;
    curtain?.update('正在准备光影');
    let stamp=0;
    while(warm()){
      if(!stamp||performance.now()-stamp>18){
        await new Promise(done=>setTimeout(done,0));
        stamp=performance.now();
      }
    }
    if(fast){
      // Streaming upgrades continue in the background on slow connections.
      // Never make a failed optional texture a condition of scene entry.
      jobs.push(models.ensureGarden(),models.ensureRelief());
      if(!film&&net?.effectiveType!=='3g')
        streamBank().catch(e=>console.warn('Optional bank detail deferred',e));
      await Promise.race([stageMaterials(jobs).catch(e=>console.warn('Deferred material warmup',e)),
        new Promise(r=>setTimeout(r,1600))]);
    }
    await settleLinks(film);
    curtain?.update('正在合成画面');
    if(fast&&!film)await stageBuffers().catch(e=>console.warn('Deferred buffer upload',e));
  }
  function settleLinks(film){
    if(!links||!film)return links;
    // A running decoder should not compete with a new outdoor program
    // link. Bound the wait because a driver can report completion late.
    return Promise.race([links,new Promise(done=>setTimeout(done,1250))]);
  }
  // In full 3D, a missing photographic plate only affects rough
  // reflections. Keep the sky, buildings, trees and water interactive.
  // The flat profile still needs the complete background before switching.
  function skyProxy(high,low){
    const tex=new THREE.DataTexture(new Uint8Array([...low,255,...high,255]),1,2);
    tex.magFilter=tex.minFilter=THREE.LinearFilter;
    tex.needsUpdate=true;
    disposables.push(tex);
    return tex;
  }
  const proxies=[skyProxy([99,147,204],[57,59,60]),skyProxy([3,8,21],[6,6,9]),skyProxy([163,183,207],[138,152,177])];
  const progressive=c=>first&&!c.eco&&!manager.limited;
  function prepare(c,enter=false,film=false,curtain){
    // Stage the shared rock and bark sources during the opening hold.
    if(film&&!c.eco)acquireSurfaces();
    const cold=c.weather==='snow'||(c.season==='winter'&&!!c.cover);
    const n=periods[c.time][0];
    const missing=(!cold&&n<1&&!ready.has('day'))||(n&&!ready.has('night'))||(cold&&!ready.has('winter'));
    const plates=Promise.all([!cold&&n<1?load('day'):null,n?load('night'):null,cold?load('winter'):null]);
    if(enter&&progressive(c)){
      // configure() consumes the shared requests and owns retry/commit.
      plates.catch(()=>{});
      return entering??=finishWarmup(film,c.eco||manager.limited,curtain).finally(()=>{entering=null});
    }
    if(enter&&primed&&!group.visible&&missing){
      // New weather can select a plate that the last visit never uploaded.
      return plates.then(async maps=>{
        for(const map of maps)if(map){
          manager.renderer.initTexture(map);
          await nextSlot();
        }
        return maps;
      });
    }
    if(enter&&!primed)return Promise.all([plates,entering??=finishWarmup(film,c.eco||manager.limited,curtain).finally(()=>{entering=null})]).then(([p])=>p);
    return plates;
  }
  let config,revision=0,target={},first=true;
  const landscape={value:null},nightView={value:null};
  async function configure(c,commit){
    const rev=++revision;
    // Reuse decoded textures on subsequent time and weather changes.
    const [n,s]=periods[c.time];
    const ice=c.weather==='snow'||(c.season==='winter'&&!!c.cover);
    try{
      const cached=(ice||n===1||ready.has('day'))&&(!n||ready.has('night'))&&(!ice||ready.has('winter'));
      const install=([day,dark,frost])=>{
        landscape.value=ice?frost:day||ready.get('day')||dark;
        nightView.value=dark||ready.get('night')||landscape.value;
        u.base.value=day||ready.get('day')||landscape.value;
        u.nightMap.value=nightView.value;
        u.winter.value=frost||ready.get('winter')||landscape.value;
      };
      const immediate=!cached&&(progressive(c)||!!config);
      const apply=()=>{
        if(u.wishTime.value<0)effects.configure(c,city);
        u.moonSize.value=c.event==='moon'?.038:.0158;
        life.configure(c);wildlife.prepare();
        models.prepareRiver?.();
        const intensity={national:.82,moon:.34,lunar:1,lantern:.9,newyear:.76,qixi:.84,love:.69,hill:.47,xmas:.68,pumpkin:.83,boat:.43};
        const hue=u.lanternHue.value;
        stageLight.set(hue.r,hue.g,hue.b).multiplyScalar((intensity[c.decor||c.event]||0)*(c.festivalGain??1));
        u.holidayLight.value.copy(stageLight);
        acquireSurfaces();
        const seasonCut=config&&c.season!==config.season;
        if(seasonCut&&!ice){
          // Jumping across months is different from watching a snowfall thaw.
          powder.cover=powder.depth=0;
          u.snow.value=0;
        }
        config=c;powder.configure(c);air.configure(c);
        u.seasonMix.value.set(+(c.season==='spring'),+(c.season==='summer'),+(c.season==='autumn'),+(c.season==='winter'));
        ensurePromenade();
        target={dawn:+(c.time==='dawn'),uNight:n,sunset:s,autumn:+(c.season==='autumn'),spring:+(c.season==='spring'),snow:+ice,
          haze:({fog:.82,rain:.28,cloud:.36,storm:.48,snow:.17})[c.weather]||0,
          cloud:({fog:.72,cloud:.55,rain:.9,storm:1,snow:.86})[c.weather]||0,
          wet:+['rain','storm'].includes(c.weather),deep:+(c.time==='late')};
        if(first)for(const k in target)u[k].value=target[k];
        first=false;
        commit?.();
      };
      if(immediate){
        // Do not leave stale props on the stage while waiting for a plate.
        // Keep any matching texture and use sky colour for missing slots.
        install(['day','night','winter'].map((key,i)=>ready.get(key)||proxies[i]));
        u.slow=!!navigator.connection?.saveData;
        primed=true;
        apply();
      }
      const plates=cached?[ready.get('day'),ready.get('night'),ready.get('winter')]:await prepare(c);
      if(u.snapshot)await u.snapshot;
      if(rev!==revision)return;
      install(plates);
      if(!cached)performance.mark(city?'yu7-city-plate':'yu7-lake-plate');
      // Prioritise the finished scene, including when the first plate was uncached.
      manager.slow=!!navigator.connection?.saveData;
      hd.select(ice?'winter':n>.45?'night':'day',!!c.eco);
      u.slow=!!manager.slow;
      if(!immediate)apply();
    }catch(err){
      if(rev!==revision)return;
      console.warn('环境素材加载失败',err);
      if(!u.base.value)u.base.value=await load('day').catch(()=>null);
      setTimeout(()=>{if(rev===revision && group.visible)configure(c,commit)},8000);
    }
  }
  let nextBolt=0,boltAt=-100;
  function update(t,dt,snowDt=dt){
    if(!config)return;
    hd.update();
    powder.update(snowDt,air);
    u.snowAir.value.set(powder.time,powder.flux,powder.wind,powder.drift);
    u.cover.value=powder.cover;
    air.step(t,snowDt,powder);
    const hit=air.splash;
    const ring=air.ecology.leaves?.ring;
    if(ring&&ring.age<1.47&&hit.age>1.3)u.surfaceEvent.value.set(ring.x,ring.z,ring.age,.083);
    else u.surfaceEvent.value.set(hit.x,hit.z,hit.age,hit.strength);
    u.flow.value.set(air.dx,air.dz,air.wind,air.rain);
    u.surfaceLife.value.set(air.pool,air.plan.phase,air.air,air.airZ);
    u.streetClock.value.set(air.plan.skylinePhase,air.traffic,air.temp,air.wind);
    u.thermals.value.set(air.frost,air.gust,air.shelter,air.drip);
    if(air.solar){
      const sky=air.solar;
      // Twilight arrives earlier in a snow-filled valley. Warm practicals
      // ramp up before darkness without turning the moon or fireworks on.
      const twilight=sky.dusk*(.19+.15*air.cloud+.119*u.snow.value);
      target.uNight=sky.night+(1-sky.night)*twilight;
      target.dawn=sky.dawn;
      target.sunset=sky.dusk+.56*sky.dawn;
    }
    target.wet=air.wet;
    target.cloud=air.cloud;
    if(config.season==='autumn')target.autumn=.41+.59*air.plan.phase;
    if(config.season==='spring')target.spring=.55+.45*air.bloom;
    if(config.weather==='snow'){
      target.haze=.105+.365*powder.flux+.11*powder.wind;
    }else{
      const fog=config.weather==='fog'?.81:config.weather==='cloud'?.32:.018;
      target.haze=Math.min(.94,fog+.41*air.rain+.08*air.drip+.056*target.dawn);
    }
    for(const k in target){
      const speed=k==='wet'?4:k==='cloud'||k==='haze'?.64:1.86;
      const v=THREE.MathUtils.damp(u[k].value,target[k],speed,dt);
      u[k].value=Math.abs(v-target[k])<.001?target[k]:v;
    }
    deposits(u.snowBed.value,u.snow.value,powder.cover);
    const n=u.uNight.value;
    u.pyroNight.value=THREE.MathUtils.damp(u.pyroNight.value,config.canFire&&config.fire!=='off'?1:0,2.8,dt);
    effects.air=air;
    effects.moon=u.lunarAxis.value;
    effects.zoom=u.wishZoom.value;
    effects.update(t,dt,manager.pixelRatio);
    const skyAct=effects.flight;
    u.holidayLight.value.copy(stageLight);
    if(skyAct.visible){
      for(const light of effects.pools){
        const gain=.094*(1-.48*u.wet.value);
        u.holidayLight.value.x+=light.x*gain;
        u.holidayLight.value.y+=light.y*gain;
        u.holidayLight.value.z+=light.z*gain;
      }
      const k=skyAct.gain*.41,col=skyAct.paint,l=u.holidayLight.value;
      l.multiplyScalar(1-.45*k);
      l.x+=k*col.r;l.y+=k*col.g;l.z+=k*col.b;
    }else if(config.night&&config.event!=='none'&&config.event!=='qing'){
      // A travelling, very slow festival wash in snow, mist or rain.
      // No exploding flashes or sky emitters penetrate bad weather.
      const wet=['snow','fog','rain','storm'].includes(config.weather);
      const gain=wet?.16:.05;
      u.holidayLight.value.multiplyScalar(1.+gain*Math.sin(.52*t)+gain*.48*Math.cos(.23*t));

    }
    air.ecology.skyAct=skyAct.visible?skyAct:null;
    air.ecology.step(config,air,t,dt,u.wishTime.value,u.snowBed.value.x);
    life.update(t,n,effects);
    u.uTime.value=t;
    practical(t);
    if(config.weather!=='storm'){nextBolt=0;boltAt=-100}
    else if(!nextBolt)nextBolt=t+5+Math.random()*9;
    else if(t>=nextBolt){
      boltAt=t;
      nextBolt=t+17+Math.random()*22;
      effects.onBolt?.({range:310+Math.random()*625,azimuth:.48+Math.random()*1.5,temp:air.temp});
    }
    const bolt=.33*Math.pow(Math.max(0,1-(t-boltAt)/.62),2);
    u.flash.value=effects.flash+bolt;
    u.burstX.value=bolt>0 ? .5:effects.origin;
    u.burstColor.value.setHex(effects.tint);
    if(bolt>0)u.burstColor.value.setRGB(.66,.78,1.);
    daylight(manager,t,bolt);
    burstLight(manager.fillLight,u,effects,burstPosition);
  }
  return {air,powder,stage:models.stage,group,hd,disposables,updatables:[update],effects,prepare,prime,warm,configure,reflect,landscape,nightView,sky:u.uSky,lighting:u,
    festival:life,
    setModeMood:mode=>u.uDim.value=mode==='particles'?.59:1,
    setViewportAspect:a=>u.uAspect.value=a};
}
