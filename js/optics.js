import * as THREE from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

// Both live frames and 4K tiles pass through these same two linear HDR stages.
// World-unit distances come from the main camera's hardware depth. All tile
// coordinates are converted back into full-sensor coordinates for the lens.
const vertexShader=`
  varying vec2 uv0;
  void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const common=`
  uniform sampler2D source;
  uniform vec4 tile,frustum;
  uniform vec2 pixel,limits,film;
  uniform float phase,night,city,exterior,focus,iris;
  varying vec2 uv0;
  vec2 spiral(float i,float phi){
    float a=i*2.39996323+phi;
    return vec2(cos(a),sin(a));
  }
  float spin(){
    vec2 p=floor((tile.xy+uv0*tile.zw)*film);
    return 6.283185*fract(52.982*fract(dot(p,vec2(.06711,.005837)))+phase*.618034);
  }
`;
const contactShader=common+`
  uniform sampler2D zBuffer;
  uniform vec3 keyDir;
  uniform float haze,dusk;
  uniform sampler2D hillDepth,streetDepth;
  uniform mat4 hillView,streetView,cameraFrame;
  uniform vec2 shadowReady;
  uniform vec3 solar;
  float shadowAt(sampler2D map,vec3 q){
    float inside=min(min(q.x,1.-q.x),min(q.y,1.-q.y));
    float depth=textureLod(map,clamp(q.xy,.001,.999),0.).x;
    return smoothstep(.00047,.0022,q.z-depth)*smoothstep(.0,.026,inside);
  }
  // A single scattering integral over the visible portion of the camera
  // ray. The two orthographic shadow volumes have different bounds.
  vec3 particulate(vec3 base,vec3 p,float alignment){
    float distanceToEnd=min(length(p),132.);
    if(distanceToEnd<13. || max(shadowReady.x,shadowReady.y)<.012)return base;
    vec3 eyeWorld=cameraFrame[3].xyz;
    vec3 dir=mat3(cameraFrame)*normalize(p);
    vec3 stepRay=dir*(distanceToEnd-9.);
    vec4 start=vec4(eyeWorld+dir*9.,1.);
    vec3 hill0=.5+.5*(hillView*start).xyz;
    vec3 hillD=.5*(mat3(hillView)*stepRay);
    vec3 street0=.5+.5*(streetView*start).xyz;
    vec3 streetD=.5*(mat3(streetView)*stepRay);
    float seed=spin()*.15915494;
    vec2 integral=vec2(0.);
    for(int i=0;i<AIR_TAPS;i++){
      float t=(float(i)+seed)/float(AIR_TAPS);
      float height=max(0.,start.y+t*stepRay.y);
      float density=.19+.81*exp2(-.214*height);
      float cliff=shadowReady.x>.01?shadowAt(hillDepth,hill0+t*hillD):0.;
      float cityBlock=shadowAt(streetDepth,street0+t*streetD);
      float occ=max(cliff*shadowReady.x,cityBlock*shadowReady.y);
      integral+=density*vec2(1.,occ);
    }
    integral*=(distanceToEnd-9.)/(108.*float(AIR_TAPS));
    // Altitude-dependent, shaded mist. Remove radiance along the ray
    // before adding the light scattered into the camera, including at night.
    float optical=night*(.46+.54*city)*(.085+.31*haze)*integral.x;
    float transmission=exp(-optical);
    vec3 urban=mix(vec3(.068,.046,.032),vec3(.043,.072,.132),city);
    base=base*transmission+urban*(1.-transmission)*(.92-.38*integral.y/max(.001,integral.x));
    float lobe=.082+.29*pow(alignment,6.)+.63*pow(alignment,23.);
    float lit=max(.0,integral.x-integral.y);
    float strength=(.13+.43*dusk+.46*haze)*(1.-night)*lobe;
    // Correct for the light already in the analytic far haze. Contrast
    // between sun and shadow comes from geometry, never a radial mask.
    vec3 light=solar*vec3(1.,.94,.9);
    float veil=lit*strength;
    float occluded=integral.y*(.11+.29*dusk)*(.61+.39*alignment);
    return base*(1.-min(.34,occluded+.15*veil))+light*veil*.74;
  }
  float distanceAt(vec2 q){
    float z=texture2D(zBuffer,q).r;
    return limits.x*limits.y/(limits.y-z*(limits.y-limits.x));
  }
  vec3 eye(vec2 q,float z){
    return z*vec3((2.*(tile.xy+q*tile.zw)-1.+frustum.zw)/frustum.xy,-1.);
  }
  vec3 adjacent(vec2 q){return eye(q,distanceAt(q));}
  vec3 axis(vec3 p,vec2 stepUV){
    vec3 a=p-adjacent(uv0-stepUV),b=adjacent(uv0+stepUV)-p;
    return abs(a.z)<abs(b.z)?a:b;
  }
  void main(){
    float z=distanceAt(uv0);
    vec3 c=texture2D(source,uv0).rgb;
    vec3 p=eye(uv0,z);
    if(z<126.){
      vec3 n=cross(axis(p,vec2(pixel.x,0.)),axis(p,vec2(0.,pixel.y)));
      n*=inversesqrt(max(1.e-14,dot(n,n)));
      float r=mix(.36,2.32,smoothstep(15.,65.,z));
      float projected=.5*frustum.y*film.y*r/z;
      float pixels=clamp(projected,2.,MAX_RADIUS);
      r*=min(1.,MAX_RADIUS/projected);
      float phi=spin();
      float occlusion=0.;
      vec3 bounce=vec3(0.);
      // Sample a near hemisphere. A length gate rejects the sky, the far
      // bank and unrelated silhouettes on either side of a depth break.
      for(int i=0;i<AO_TAPS;i++){
        float t=(float(i)+.55)/float(AO_TAPS);
        vec2 q=uv0+pixel*spiral(float(i),phi)*max(1.35,pixels*t*sqrt(t));
        vec3 dp=adjacent(q)-p;
        float d2=max(dot(dp,dp),.0000001);
        float cosine=max(.0,dot(dp,n)*inversesqrt(d2)-.065);
        float horizon=cosine*(1.-smoothstep(.025,1.,d2/(r*r)));
        occlusion+=horizon;
        vec3 flux=texture2D(source,q).rgb;
        bounce+=horizon*flux/(1.+flux*1.7);
      }
      float k=1./float(AO_TAPS);
      float darkness=clamp(occlusion*k*2.06,.0,.67);
      float gain=1.-.49*smoothstep(.38,1.3,max(c.r,max(c.g,c.b)));
      c*=1.-darkness*vec3(.92,.88,.81)*gain;
      c+=bounce*k*(.17+.86*sqrt(min(c,vec3(1.))))*(.86+.34*night);
    }
    // Narrow-angle Mie forward scattering through the lower atmosphere.
    if(exterior>.5){
      float a=clamp(dot(normalize(p),keyDir),0.,1.);
      c=particulate(c,p,a);
      float air=(1.-exp(-max(.0,z-8.)*(.006+.012*haze)));
      float flare=pow(a,17.)*.28+pow(a,94.)*.62+pow(a,610.)*.76;
      // The lowest layer catches orange skylight at dusk, leaving
      // the ridge tops and roofs cooler than the banks at water level.
      float altitude=(cameraFrame*vec4(p,1.)).y;
      float shelf=exp(-.102*max(0.,altitude))*air*dusk*(1.-night);
      c=mix(c,vec3(.59,.324,.164),.121*shelf);
      c+=air*flare*mix(vec3(.124,.132,.149),vec3(.35,.168,.058),dusk)*(1.-night)*(.38+.62*dusk);
      c+=air*pow(a,48.)*night*vec3(.014,.019,.028);
      // The nearest few metres retain local contrast in front of the
      // distant air light. Operate on HDR radiance, before the response.
      float foreground=1.-smoothstep(13.,39.,z);
      float lit=dot(c,vec3(.2126,.7152,.0722));
      float dark=1.-smoothstep(.016,.33,lit);
      c*=1.+foreground*(.035+.23*night+.085*dark);
      // A wide, low energy scattering lobe around elevated light sources
      // softens specular rolloff without painting glow over the sky.
      float shadow=1.-smoothstep(.036,.22,lit);
      c+=foreground*night*shadow*min(vec3(.0026,.0035,.0051),c*.36);

    }
    gl_FragColor=vec4(max(c,vec3(0.)),z);
  }`;
const apertureShader=common+`
  uniform float dusk;
  // Circle of confusion in sensor pixels, using diopters so changing
  // subject distance, focal length and export resolution agree.
  float radius(float z){
    float delta=abs(1.-focus/max(z,.05));
    float keep=1.-smoothstep(1.80,3.12,abs(z-focus));
    float raw=iris*max(0.,delta-.053)*mix(1.,.22,keep);
    return min(raw,min(13.,film.y*.0045));
  }
  void main(){
    vec4 center=texture2D(source,uv0);
    float blur=radius(center.a);
    vec3 c=center.rgb;
    // Keep paint seams, the tyres and the leading edge of the subject crisp.
    float phi=spin();
    if(blur>.36){
      vec3 sum=c;float weight=1.;
      for(int i=0;i<LENS_TAPS;i++){
        float t=(float(i)+.45)/float(LENS_TAPS);
        vec2 d=spiral(float(i),phi)*sqrt(t)*blur;
        vec4 tap=texture2D(source,uv0+d*pixel);
        float aperture=radius(tap.a);
        float coverage=smoothstep(-.95,.54,aperture-length(d));
        // Far defocus cannot cover a sharp foreground silhouette.
        float cut=1.-smoothstep(.06,.19,(center.a-tap.a)/center.a);
        float w=mix(coverage,1.,cut);
        // A distant window cannot bleed across a sharply focused edge.
        float behind=smoothstep(.026,.155,(tap.a-center.a)/max(center.a,.08));
        w*=1.-behind*(1.-smoothstep(.97,3.6,blur));
        w*=1.+.47*smoothstep(.48,2.9,max(tap.r,max(tap.g,tap.b)));
        sum+=w*tap.rgb;weight+=w;
      }
      c=mix(c,sum/weight,smoothstep(.36,1.24,blur)*.89);
    }
    if(exterior>.5 && (night>.04 || dusk>.06)){
      // Sensor-space directional scatter. The support stays inside the
      // overscan of a 4K tile. Use symmetric taps so glints never crawl.
      vec3 flare=vec3(0.);
      vec2 stretch=pixel*min(1.,film.y/2160.);
      for(int i=1;i<=4;i++){
        float j=float(i)*1.27;
        vec2 offset=stretch*vec2(.55+j*j*.73,j*.025);
        vec3 a=texture2D(source,uv0+offset).rgb;
        vec3 b=texture2D(source,uv0-offset).rgb;
        vec3 peaks=max(a-.71,vec3(0.))+max(b-.71,vec3(0.));
        flare+=peaks/(1.+peaks*.42)*exp(-j*.33);
      }
      vec3 tint=mix(vec3(1.,.78,.54),vec3(.49,.83,1.),night);
      c+=tint*flare*(.027+.047*night);
    }
    #ifdef STILL
      // A small, finite support highlight veil fits inside the tile border.
      vec3 glow=vec3(0.);
      for(int i=0;i<20;i++){
        float r=(float(i)+.5)/20.;
        vec3 v=texture2D(source,uv0+pixel*spiral(float(i),.32)*(.87+28.*r*r)).rgb;
        float l=max(v.r,max(v.g,v.b));
        glow+=v*(1.-.48*r)*smoothstep(.61,2.08,l);
      }
      c+=min(glow*.009,vec3(.33))*vec3(1.04,1.,.96);
    #endif
    gl_FragColor=vec4(max(vec3(0.),c),1.);
  }`;

export function photography(still=false){
  const uniforms={source:{value:null},zBuffer:{value:null},
    hillDepth:{value:null},streetDepth:{value:null},shadowReady:{value:new THREE.Vector2()},
    solar:{value:new THREE.Vector3()},cameraFrame:{value:new THREE.Matrix4()},
    hillView:{value:new THREE.Matrix4()},streetView:{value:new THREE.Matrix4()},
    tile:{value:new THREE.Vector4(0,0,1,1)},pixel:{value:new THREE.Vector2()},film:{value:new THREE.Vector2()},
    limits:{value:new THREE.Vector2()},frustum:{value:new THREE.Vector4()},phase:{value:0},
    focus:{value:9},iris:{value:1},exterior:{value:0},night:{value:0},city:{value:0},
    haze:{value:0},dusk:{value:0},keyDir:{value:new THREE.Vector3()}};
  const defines=still?{STILL:1,AIR_TAPS:40,AO_TAPS:24,LENS_TAPS:38,MAX_RADIUS:'43.'}
    :{AIR_TAPS:5,AO_TAPS:6,LENS_TAPS:8,MAX_RADIUS:'32.'};
  const pass=fragmentShader=>new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms,defines,vertexShader,fragmentShader,depthTest:false,depthWrite:false,toneMapped:false}));
  const first=pass(contactShader),last=pass(apertureShader);
  let scratch,finished;
  function release(){
    scratch?.dispose();finished?.dispose();
    scratch=finished=null;
  }
  return {
    release,
    dispose(){release();first.material.dispose();last.material.dispose();first.dispose();last.dispose()},
    render(renderer,input,camera,world,focus,phase=0,rect){
      const u=uniforms,scene=world?.lighting;
      const {width:w,height:h}=input,m=camera.projectionMatrix.elements;
      if(!scratch){
        const target=()=>new THREE.WebGLRenderTarget(w,h,{depthBuffer:false,type:THREE.HalfFloatType});
        scratch=target();finished=target();
      }
      scratch.setSize(w,h);finished.setSize(w,h);
      u.tile.value.set(...(rect||[0,0,1,1]));
      u.pixel.value.set(1/w,1/h);
      u.film.value.set(w/u.tile.value.z,h/u.tile.value.w);
      u.frustum.value.set(m[0],m[5],m[8],m[9]);
      u.limits.value.set(camera.near,camera.far);
      // Fixed per-pixel spiral for AO, air and focus. A rotating pattern
      // injects fresh noise even into completely motionless silhouettes.
      u.phase.value=still?phase%16:0;
      u.exterior.value=+!!scene;
      u.night.value=scene?.uNight.value||0;
      u.city.value=scene?.uCity.value||0;
      u.haze.value=scene?.haze.value||0;
      u.dusk.value=scene?.sunset.value||0;
      u.shadowReady.value.set(0,0);
      if(scene){
        u.keyDir.value.copy(scene.sunDir.value).transformDirection(camera.matrixWorldInverse);
        u.cameraFrame.value.copy(camera.matrixWorld);
        u.solar.value.copy(scene.beam.value);
        const bank=scene.bankDepth?.value,hill=scene.ridgeDepth?.value;
        u.streetDepth.value=bank||null;u.hillDepth.value=hill||null;
        if(bank){
          u.streetView.value.copy(scene.bankLens.value);
          if(hill)u.hillView.value.copy(scene.ridgeLens.value);
          u.shadowReady.value.set(hill?scene.ridgeStrength.value:0,scene.bankShadow.value);
        }
      }
      u.focus.value=Math.max(.55,focus);
      // Meter against the entire sensor. Cropping an export tile must not
      // change the lens. Stop down on long outdoor views to keep the bank legible.
      const reach=.012*m[5];
      const focal=Math.min(.069,reach);
      const tele=THREE.MathUtils.smoothstep(reach,.038,.067);
      // Keep the principal shore readable at UHD. Opening the iris a
      // little at night preserves highlights in the tower windows.
      const greeting=scene?.wishTime?.value>=0;
      const fStop=scene?(greeting?2.8:5.85)-.56*u.night.value+tele*4.7:3.5;
      u.iris.value=(scene&&still&&!greeting?.44:1)*u.film.value.y*focal*focal/(.048*fStop*Math.max(.42,focus-focal));
      const close=camera.userData.catFocus||0;
      if(close>0)u.iris.value=Math.max(u.iris.value,close*close*7.9);
      u.zBuffer.value=input.depthTexture;u.source.value=input.texture;
      renderer.setRenderTarget(scratch);first.render(renderer);
      u.source.value=scratch.texture;
      renderer.setRenderTarget(finished);last.render(renderer);
      return finished;
    }
  };
}
