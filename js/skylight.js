import {rawSurvey} from './valley.js';
import * as THREE from 'three';

// RGB stores integrated optical density, direct exposure and cirrus.
// The fourth channel is the shadow of the same cloud bank on the landscape.
const columns=`
  uniform sampler2D grain,highSun,lowSun;
  uniform float skyMode,sunset;
  uniform vec3 sunDir;
  uniform float uTime,wet,cloud;
  uniform vec4 surfaceLife;
  varying vec2 at;
  float noise3(vec3 p){
    vec3 base=floor(p);
    vec3 f=fract(p);
    f=f*f*(3.-2.*f);
    vec2 uv=base.xy+vec2(37.,17.)*base.z+.5+f.xy;
    vec2 rg=textureLod(grain,uv/256.,0.).rg;
    return mix(rg.x,rg.y,f.z);
  }
  float bank(vec2 p,float h){
    vec3 q=vec3(p,h*.87);
    mat2 m=mat2(.8,-.6,.6,.8);
    float broad=noise3(q);
    q=vec3(m*q.xy*2.14+1.31,q.z*1.93+5.);
    float billow=noise3(q);
    float body=.61*broad+.39*billow;
    return body+.29*cloud-.24*abs(h-.41);
  }
  float mass(vec2 p,float h){
    float shape=bank(p,h);
    vec3 f=vec3(mat2(.6,.8,-.8,.6)*p,h*.64)*5.13;
    float curl=noise3(f);
    float roughness=.13*(curl-.5)+.074*(noise3(2.22*f+curl)-.5);
    float taper=smoothstep(-.05,.21,h)*(1.-smoothstep(.63,1.1,h));
    // Erode the fringe but retain dense, rounded cores.
    float rim=1.-smoothstep(.48,.73,shape);
    return smoothstep(.492,.71,shape+roughness*(1.+.68*rim))*taper;
  }
  void main(){
    float a=(at.x-.5)*6.2831853,e=at.y*1.5707963;
    vec2 ray=vec2(sin(a),cos(a))*cos(e)/sqrt(.008+sin(e)*sin(e));
    vec2 wind=surfaceLife.zw*.026;
    vec2 light=.63*sunDir.xz/max(.24,sunDir.y);
    if(skyMode>.5){
      float bearing=atan(sunDir.x,sunDir.z)*.15915494;
      float drift=.00039*surfaceLife.z+.00017*surfaceLife.w+.0027*sin(uTime*.016);
      vec2 look=vec2(at.x-bearing+drift,at.y);
      vec3 noon=texture2D(highSun,look).rgb;
      vec3 dusk=texture2D(lowSun,look).rgb;
      vec3 clear=noon*noon*vec3(.74,.91,1.07);
      vec3 sky=4.*mix(clear,dusk*dusk*vec3(1.8,1.01,.56),sunset);
      float grey=dot(sky,vec3(.21,.68,.11));
      vec3 veil=vec3(.33,.411,.49)*(.7+.62*grey);
      sky=mix(sky,veil,cloud*.92);
      float sheet=smoothstep(.52,.99,cloud);
      sky=mix(sky,vec3(.38,.44,.49)*(.72+.34*grey),sheet*.58);
      // Project sky opacity down onto the same sun plane used by the terrain.
      vec2 above=(at-.5)*.83+sunDir.xz/max(.17,sunDir.y);
      vec2 occ=vec2(.5+atan(above.x,above.y)*.15915494-bearing+drift,
         atan(1.,length(above))*.63661977);
      float cloudMass=textureLod(highSun,occ,4.).r;
      float direct=1.-.39*smoothstep(.32,.63,cloudMass)*(1.-sunset);
      gl_FragColor=vec4(sqrt(max(vec3(.0),sky*.25)),direct);
      return;
    }
    float through=1.,energy=0.;
    for(int i=0;i<8;i++){
      float z=(float(i)+.5)*.125;
      vec2 p=ray*(.79+z*.39)+wind;
      float rho=mass(p,z);
      float nearer=bank(p+.16*light,z+.16);
      float farther=bank(p+.38*light,z+.38);
      float shade=smoothstep(.38,.68,nearer)*(1.-smoothstep(.67,.94,z));
      shade+=.48*smoothstep(.36,.64,farther)*(1.-smoothstep(.36,.77,z));
      float escape=exp(-1.73*shade);
      float incident=.18+.31*z+.54*escape+.32*max(.0,rho-shade);
      float extinction=1.-exp(-rho*.74);
      energy+=through*extinction*incident;
      through*=1.-extinction;
    }
    float cirrus=noise3(vec3(ray*vec2(.83,2.12)+wind*.36,1.87));
    vec2 base=(at-.5)*330./88.+wind+sunDir.xz/max(.12,sunDir.y)*.79;
    float shadow=.55*bank(base+.29*light,.29)+.45*bank(base+.64*light,.64);
    float gap=1.-.61*smoothstep(.477,.68,shadow);
    gl_FragColor=vec4(1.-through,energy/max(.001,1.-through),cirrus,gap);
  }`;

export const skyShader=`
  uniform sampler2D skyField,lunarMap;
  uniform vec3 lunarAxis;
  uniform float moonSize;
  uniform float skyMode;
  uniform vec3 beam,airLight,skyFill;
  uniform vec4 optics;
  float sunGap(){
    vec2 uv=vec2(.5+atan(sunDir.x,sunDir.z)*.15915494,asin(clamp(sunDir.y,.0,1.))*.63661977);
    return skyMode>.5?textureLod(skyField,vec2(.5),1.).a:1.-.89*textureLod(skyField,uv,.83).r;
  }
  vec3 atmosphere(vec3 ray,float blur){
    float h=clamp(ray.y,.0,1.);
    vec2 uv=vec2(.5+atan(ray.x,ray.z)*.15915494,asin(h)*.63661977);
    vec3 result=vec3(.0);
    vec3 deck=textureLod(skyField,uv,blur).rgb;
    if(skyMode>.5){
      vec3 sky=4.*deck*deck;
      float depth=exp(-h*8.)*(.42+optics.z*20.);
      float band=pow(clamp(1.-h,.0,1.),4.);
      float sparkle=textureLod(grain,vec2(uv.x*18.,h*3.),.0).r;
      vec3 night=mix(vec3(.0015,.004,.016),vec3(.02,.036,.087),band)+sky*vec3(.017,.036,.074);
      night+=uCity*vec3(.068,.029,.082)*band;
      night+=smoothstep(.956,.999,sparkle)*.33*(1.-cloud)*(1.-smoothstep(.22,.64,sky.r));
      result=mix(mix(sky,night,optics.w),airLight,depth);
    }else{
      vec2 plane=ray.xz/sqrt(.008+h*h);
      vec2 wind=vec2(.0076,-.0034)*uTime*(1.+wet*.53);
      vec2 p=plane*.985+wind;
      mat2 rot=mat2(.6,.8,-.8,.6);
      // Break up the low-resolution volume at cloud edges. A common drift
      // keeps high frequencies attached to the same cloud in the lake.
      float detail=textureLod(grain,rot*p*.034,blur+.64).r-.5;
      detail+=.54*(textureLod(grain,p*.081+detail*.004,blur+.75).r-.5);
      detail+=.24*(textureLod(grain,rot*p*.21+detail*.007,blur+1.1).r-.5);
      // Reconstruct the eroded edges at the current camera resolution.
      // Perturb the angular column instead of painting fixed noise on the sky.
      vec2 eddy=textureLod(grain,rot*p*.013+detail*.002,blur).gr-.5;
      vec3 filament=textureLod(skyField,uv+vec2(.0042,.0068)*eddy,blur).rgb;
      deck=mix(deck,filament,.57);
      float density=clamp(deck.r+detail*2.31*deck.r*(1.-deck.r),0.,1.);
      density=mix(density,smoothstep(.127,.849,density),.63*(1.-wet));
      float lit=clamp(deck.g+.29*detail,.0,1.);
      // A light-facing cloud edge and a dark, thicker base. Follow the
      // projected light in the same angular coordinates as the volume.
      vec3 shifted=normalize(ray+.043*sunDir);
      vec2 sampleUV=vec2(.5+atan(shifted.x,shifted.z)*.15915494,asin(clamp(shifted.y,.0,1.))*.63661977);
      float neighbour=textureLod(skyField,sampleUV,1.45+blur).r;
      float rim=max(.0,density-neighbour);
      lit=clamp(lit+.41*rim-.135*neighbour*(1.-cloud),0.,1.);
      float mu=clamp(dot(ray,sunDir),-1.,1.);
      float d=1.5184-1.44*mu;
      float forward=.4816/(d*sqrt(d));
      float horizon=exp(-7.6*h);
      vec3 optical=vec3(.043,.111,.246)/sqrt(.021+h*h);
      vec3 clear=(vec3(1.)-exp(-optical))*(.71+.25*mu*mu)*vec3(.65,.96,1.38);
      clear+=vec3(.024,.054,.081)*exp(-h*3.2);
      clear=mix(clear,vec3(.72,.795,.887),smoothstep(.51,.98,deck.b)*.17+.47*cloud);
      vec3 upper=mix(vec3(.067,.13,.26),vec3(.39,.22,.186),exp(-h*5.));
      clear=mix(clear,upper,sunset*.78);
      clear+=vec3(1.,.326,.064)*sunset*exp(-h*5.)*(.19+.18*mu);
      clear+=beam*.016*forward;
      vec3 dark=mix(vec3(.113,.182,.283),vec3(.093,.117,.163),cloud);
      vec3 bright=mix(vec3(1.54,1.53,1.51),vec3(.73,.789,.83),cloud);
      bright*=mix(vec3(1.),vec3(1.38,.65,.343),sunset);
      vec3 banks=mix(dark,bright,lit*lit);
      banks+=beam*.039*forward*(.13+.87*lit)*(1.-.7*density);
      banks+=beam*rim*(.27+.084*forward)*(1.-cloud);
      float mistLine=exp(-11.4*h);
      float silver=clamp(rim*(.57+.49*detail)+.19*detail,0.,1.)*(1.-cloud);
      banks+=beam*(.28+.27*forward)*silver;
      vec3 daylight=mix(clear,banks,density);
      daylight=mix(daylight,airLight*vec3(1.03,1.,.978),(.37+.34*cloud)*mistLine);
      float wisps=textureLod(grain,rot*p*vec2(.031,.007)+wind*.023,1.14+blur).r;
      daylight+=skyFill*vec3(.14,.133,.12)*smoothstep(.45,.82,deck.b*.54+wisps*.46)*(1.-density);
      vec3 night=mix(vec3(.002,.005,.018),vec3(.026,.064,.138),horizon);
      float star=textureLod(grain,vec2(uv.x*18.,h*3.),.0).r;
      night+=smoothstep(.949,.998,star)*.41*(1.-density)*(1.-cloud);
      night+=vec3(.021,.052,.103)*density*(.14+lit*1.12);
      night+=uCity*vec3(.04,.019,.05)*density*exp(-h*5.);
      vec3 c=mix(daylight,night,optics.w);
      float air=clamp(horizon*.78+optics.z*22.*exp(-h*2.6),0.,.92);
      result=mix(c,airLight+beam*forward*.032,air);
    }
    if(optics.w>.02&&dot(ray,lunarAxis)>.973){
      vec3 east=normalize(cross(lunarAxis,vec3(0.,1.,0.)));
      vec2 at=vec2(dot(ray,east),dot(ray,cross(east,lunarAxis)));
      float distance=length(at);
      float aa=max(.00033,.0006*(1.+blur));
      float disc=1.-smoothstep(moonSize-aa,moonSize+aa,distance);
      float halo=.25*exp(-distance*43.)+.034*exp(-distance*12.);
      vec3 textureMoon=textureLod(lunarMap,.5+.417*at/moonSize,blur).rgb;
      float thin=(1.-smoothstep(.14,.93,cloud))*(1.-.64*clamp(deck.r,0.,1.));
      vec3 tint=mix(vec3(1.,.846,.63),vec3(.64,.88,1.),uCity);
      result+=thin*optics.w*tint*(halo+disc*(.20+1.15*textureMoon));
    }
    return result;
  }`;

// Convolve a linear HDR capture of this world for all standard materials.
// Preserve finer local reflections in the vehicle's clearcoat pass.
export function skyLight(u,dispose){
  const axis=new THREE.Vector3(-.894,.226,-.474).normalize();
  u.lunarAxis={value:axis};u.moonSize={value:.0158};
  const moon=new THREE.TextureLoader().load('./assets/fullmoon.webp');
  dispose.push(moon);u.lunarMap={value:moon};
  u.highSun={value:null};u.lowSun={value:null};u.skyMode={value:0};
  let retired=false,loading=false,retry=0;
  dispose.push({dispose(){retired=true}});
  async function loadSky(){
    loading=true;
    try{
      const data=await Promise.all(['highsun','lowsun'].map(name=>rawSurvey(name+'-v1.dat')));
      if(u.snapshot)await u.snapshot;
      if(retired)return;
      if(data.some(v=>v.byteLength!==4096*1024*3))throw Error('Sky data size');
      [u.highSun.value,u.lowSun.value]=data.map(buffer=>{
        const packed=new Uint8Array(buffer),rgba=new Uint8Array(4096*1024*4);
        for(let j=0,k=0;j<packed.length;j+=3,k+=4){
          rgba[k]=packed[j];rgba[k+1]=packed[j+1];rgba[k+2]=packed[j+2];rgba[k+3]=255;
        }
        const t=new THREE.DataTexture(rgba,4096,1024);
        t.wrapS=THREE.RepeatWrapping;t.generateMipmaps=true;
        t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
        t.needsUpdate=true;dispose.push(t);return t;
      });
      next=-Infinity;
    }catch(error){retry=performance.now()+45000;console.warn('Retaining atmospheric fallback',error)}
    finally{loading=false}
  }
  const field=new THREE.WebGLRenderTarget(1536,384,{depthBuffer:false,
    wrapS:THREE.RepeatWrapping,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
  u.skyField={value:field.texture};
  const sheet=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms:u,depthTest:false,depthWrite:false,vertexShader:`
      varying vec2 at;
      void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:columns
  }));
  const viewer=new THREE.Camera();
  sheet.frustumCulled=false;
  dispose.push(field,sheet.geometry,sheet.material);
  let next=-Infinity,baked,probe,pmrem,dome,env,change=-1,stamp=-Infinity,observed;
  function clouds(renderer,still,low){
    const now=performance.now();
    if(now<next&&!still)return;
    if(!loading&&!u.highSun.value&&!low&&now>retry&&!navigator.connection?.saveData)loadSky();
    u.skyMode.value=Number(!!u.highSun.value);
    const width=low&&!still?768:u.skyMode.value?4096:1536;
    if((field.width>width&&next===-Infinity)||field.width<width)field.setSize(width,width/4);
    const prev=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(field);
      renderer.render(sheet,viewer);
    }finally{renderer.setRenderTarget(prev)}
    next=now+(low?670:245);
  }
  function bake(renderer,scene,car,still){
    const now=performance.now();
    const key=['skyMode','survey','uNight','cloud','sunset','haze','snow','wet','autumn','spring','deep']
      .map(k=>Math.round(6*u[k].value)).join('/')+'/'+
      Math.round(10*u.sunDir.value.x)+'/'+Math.round(10*u.sunDir.value.z)+'/'+
      Number(u.transferGain.value===1)+'/'+Number(u.forestGain.value===1)+'/'+Number(u.roomGain.value===1)+'/'+Number(u.cyclesGain.value===1)+'/'+u.propVersion.value;
    if(observed!==key){observed=key;change=now}
    // Let all four sectors settle before recomputing roughness mip levels.
    if(!env||still||(now-change>480&&now-stamp>750&&(key!==baked||now-stamp>20500))){
      if(!probe){
        const cube=new THREE.WebGLCubeRenderTarget(256,{type:THREE.HalfFloatType});
        probe=new THREE.CubeCamera(.1,10,cube);
        pmrem=new THREE.PMREMGenerator(renderer);
        const material=new THREE.ShaderMaterial({
          side:THREE.BackSide,uniforms:{...u,skyline:car.banksMap,leaves:car.nearby},
          vertexShader:`
            varying vec3 dir;
            void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader:`
            varying vec3 dir;
            uniform float uTime,uNight,sunset,wet,cloud,snow,uCity,deep;
            uniform vec3 sunDir,landFill;
            uniform sampler2D grain,skyline;
            uniform samplerCube leaves;
            ${skyShader}
            void main(){
              vec3 d=normalize(dir);
              vec3 sky=atmosphere(d,1.)*(1.-.35*deep);
              vec3 floorLight=mix(vec3(.295,.251,.217),vec3(.133,.191,.28),uCity);
              floorLight=mix(floorLight,vec3(.69,.732,.82),snow*.82);
              floorLight*=1.-.44*wet;
              floorLight=mix(floorLight,vec3(.049,.062,.091),uNight);
              floorLight=mix(floorLight,landFill,.51);
              vec3 c=mix(floorLight,sky,smoothstep(-.085,.072,d.y));
              if(abs(d.y)<.39){
                float forward=max(abs(d.x),abs(d.z));
                float side=abs(d.x)>abs(d.z)?(d.x>0.?1.:3.):(d.z<0.?0.:2.);
                float across=abs(d.x)>abs(d.z)?sign(d.x)*d.z:-sign(d.z)*d.x;
                vec2 uv=clamp(.5+.5*vec2(across,2.4*d.y)/forward,.004,.996);
                vec4 bank=texture2D(skyline,vec2((side+uv.x)*.25,uv.y));
                c=mix(c,bank.rgb,bank.a*(1.-smoothstep(.23,.38,abs(d.y))));
              }
              vec4 grove=textureLod(leaves,d,2.);
              c=c*(1.-grove.a*.78)+grove.rgb*.78;
              float alignment=max(0.,dot(d,sunDir));
              vec3 key=beam;
              float solarGap=sunGap();
              c+=key*solarGap*(1.-optics.w)*(4.28*pow(alignment,158.)+.51*pow(alignment,13.));
              // Broad return from low lamps outside the vehicle.
              c+=uNight*mix(vec3(.82,.49,.21),vec3(.23,.54,.84),uCity)*
                  exp(-abs(d.y-.08)*16.)*(.27+.72*d.x*d.x);
              c+=vec3(.17,.202,.264)*uNight*smoothstep(-.17,.39,d.y);
              gl_FragColor=vec4(c,1.);
            }`
        });
        dome=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),material);
        dispose.push(cube,material,dome.geometry,pmrem);
      }
      probe.update(renderer,dome);
      const target=pmrem.fromCubemap(probe.renderTarget.texture,env);
      if(!env)dispose.push(target);
      env=target;baked=key;stamp=now;
    }
    scene.environment=env.texture;
  }
  return {clouds,bake,sheet};
}
