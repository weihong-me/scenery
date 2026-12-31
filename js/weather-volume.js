import * as THREE from 'three';


// A fixed volume around the plaza. Camera motion changes parallax and the
// depth buffer naturally hides precipitation falling behind the vehicle.
export function weatherVolume(group,u,dispose){
  let seed=774;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const geometry=new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  geometry.setIndex([0,1,2,0,2,3]);
  geometry.setAttribute('seed',new THREE.InstancedBufferAttribute(Float32Array.from({length:4*4200},random),4));
  // Allocate the larger snow volume only on first snowfall. Extra instances
  // use the same stable prefix when switching to the battery-saving profile.
  const fraction={value:1};
  let expanded=false;
  const mode={value:0},storm={value:0};
  const material=new THREE.ShaderMaterial({
    depthWrite:false,transparent:true,side:THREE.DoubleSide,forceSinglePass:true,
    uniforms:{...u,mode,storm,fraction},
    vertexShader:`
      attribute vec4 seed;
      uniform float uTime,mode,uNight,storm,wishTime,flash;
      uniform vec3 burstColor,skyFill,beam,holidayLight,littleRoof;
      uniform vec4 snowAir,flow,surfaceLife;
      uniform float fraction,uCity,snowCar,cover;
      uniform sampler2D snowRoof;
      varying vec3 frost;
      varying vec2 tex;
      varying vec4 tone;
      void main(){
        frost=vec3(0.);
        if(mode==2.){
          float t=snowAir.x;
          float flux=snowAir.y,wind=snowAir.z;
          float farLayer=step(.71,seed.x);
          float span=36.+farLayer*53.;
          float q=fract(seed.x*71.831+seed.w*41.613);
          float size=(.0055+.017*seed.w*seed.w+.005*q)*(.94+.28*flux);
          float speed=(.39+.62*seed.w+.21*seed.z);
          float height=10.+farLayer*17.;
          float y=fract(seed.z-t*speed/height)*height;
          float a=6.283*seed.y+t*(.61+seed.w*.95)+.41*sin(t*.61+q);
          vec2 p=vec2(fract(seed.x/.71)-.5,seed.y-.5)*span;
          if(farLayer>.5)p.x=(fract((seed.x-.71)/.29)-.5)*span;
          vec2 axis=vec2(.91,-.41);
          p+=(axis*.68*snowAir.w+surfaceLife.zw*.53)*(.78+.41*q);
          p+=vec2(sin(a)+.63*wind*sin(.33*t+.5*y),cos(.78*a))*(.29+.28*q);
          p=mod(p+.5*span,span)-.5*span;
          y+=.092*sin(a*1.39);
          float top=littleRoof.z>.5&&all(lessThan(abs(p-littleRoof.xy),vec2(.62,.56)))?.82:.02;
          if(snowCar>.5&&abs(p.x)<1.192&&abs(p.y)<2.53){
            float h=textureLod(snowRoof,.5+p/vec2(2.4,5.1),0.).r;
            if(h>.4)top=h+.017+.049*cover;
          }
          float alpha=smoothstep(.0,.057,y-top)*(1.-smoothstep(height-1.6,height,y));
          float order=float(gl_InstanceID)/fraction;
          alpha*=smoothstep(-.091,.0,flux-order);
          vec4 view=viewMatrix*vec4(p.x,y,p.y,1.);
          float z=max(.1,-view.z);
          float blur=1.-smoothstep(1.26,5.4,z);
          float farFade=1.-smoothstep(19.+13.*farLayer,25.+27.*farLayer,z);
          alpha*=smoothstep(.51,2.39,z)*farFade*(1.-.76*blur)*(.65+.33*q);
          // Flakes twirl about two axes, then leave a short shutter streak
          // in the direction of actual fall. Out-of-focus flakes grow softer.
          float flutter=.56+.44*abs(cos(a*1.83));
          float angle=a*1.13+q*4.;
          vec2 extent=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*(position.xy*vec2(1.,flutter));
          vec3 fall=vec3(.085+wind*.67+.19*cos(a),-speed,-.26*wind);
          vec2 motion=(mat3(viewMatrix)*fall).xy;
          float radius=max(.00088*z,size)*(1.+1.33*blur+.12*farLayer);
          vec2 dir=normalize(motion+vec2(.00001));
          view.xy+=radius*extent+.009*motion*dot(dir,extent);
          gl_Position=projectionMatrix*view;
          float lamp=exp(-.38*abs(y-2.1))*(.36+.64*pow(.5+.5*sin(.83*p.y+.41*p.x),3.));
          vec3 lit=vec3(.72,.84,1.)*(.43-.31*uNight)+1.3*skyFill+.35*beam;
          lit+=uNight*lamp*(mix(vec3(1.,.52,.19),vec3(.21,.68,1.),uCity)*.83+holidayLight*.43);
          float spark=pow(max(.0,sin(a*1.72+q*6.)),14.);
          lit*=.83+.23*flutter+.29*spark;
          alpha*=1.-.64*smoothstep(.5,2.2,wishTime);
          tone=vec4(lit,alpha);tex=position.xy;
          frost=vec3(blur,q,seed.z);
          return;
        }
        float speed=(8.9+storm*2.65)*(.71+.56*seed.w);
        float y=fract(seed.z-uTime*speed/10.)*10.;
        vec2 slope=flow.xy*(.086+.48*flow.z);
        vec2 p=(seed.xy-.5)*36.-slope*y;
        vec4 view=viewMatrix*vec4(p.x,y,p.y,1.);
        float d=-view.z;
        float nearFade=smoothstep(.93,3.8,d);
        float streak=(.071+.073*seed.w)*(1.+.28*storm);
        vec2 coord=position.xy;
        vec2 wind=(mat3(viewMatrix)*vec3(-slope.x,1.,-slope.y)).xy;
        view.xy+=wind*coord.y*streak+vec2(max(.0023,d*.00055)*coord.x,0.);
        gl_Position=projectionMatrix*view;
        vec3 color=mix(vec3(.93,.961,1.),vec3(.31,.49,.81),uNight);
        float alpha=nearFade*(1.-smoothstep(18.,31.,d))*smoothstep(.02,.31,y);
        if(littleRoof.z>.5&&all(lessThan(abs(p-littleRoof.xy),vec2(.62,.56))))alpha*=smoothstep(.79,.94,y);
        alpha*=(.076+.071*seed.y)*smoothstep(.0,.22,flow.w);
        alpha*=mix(1.,.26,smoothstep(.3,2.1,wishTime));
        tone=vec4(color+flash*burstColor*.81,alpha);
        tex=coord;
      }`,
    fragmentShader:`
      varying vec2 tex;
      varying vec4 tone;
      uniform float mode;
      varying vec3 frost;
      void main(){
        float alpha;
        if(mode<1.5)alpha=(1.-smoothstep(.0,1.,abs(tex.x)))*(1.-tex.y*tex.y);
        else{
          float d=length(tex);
          float angle=atan(tex.y,tex.x+.0001);
          float crystals=.08*cos(6.*angle+frost.y*4.)+.036*cos(11.*angle+frost.z*8.);
          float flake=1.-smoothstep(.16,.89,d+crystals);
          float bokeh=(1.-smoothstep(.59,.99,d))*(.48+.41*smoothstep(.34,.8,d));
          alpha=mix(flake,bokeh,frost.x);
        }
        gl_FragColor=vec4(tone.rgb,tone.a*alpha);
      }`
  });
  const veil=new THREE.Mesh(geometry,material);
  veil.frustumCulled=false;veil.name='Plaza weather';veil.renderOrder=22;
  group.add(veil);dispose.push(geometry,material);

  return (c,lean)=>{
    const rain=['rain','storm'].includes(c.weather);
    storm.value=+(c.weather==='storm');
    // Plant fragments have a persistent world-space solver in leaf-world.
    mode.value=rain?1:c.weather==='snow'?2:0;
    if(mode.value===2){
      if(!expanded){
        const prior=geometry.attributes.seed.array;
        const full=Float32Array.from({length:4*22320},random);
        full.set(prior);
        geometry.dispose();
        geometry.setAttribute('seed',new THREE.InstancedBufferAttribute(full,4));
        expanded=true;
      }
      fraction.value=lean?11200:22200;
      geometry.instanceCount=Math.ceil(fraction.value*Math.min(1,(u.snowAir?.value.y??1)+.092));
    }else{
      geometry.instanceCount=rain?Math.round(900+3300*Math.min(1,u.flow.value.w)):
        Math.round(106+345*(u.airState.value.bloom||0));
      if(lean)geometry.instanceCount=Math.floor(geometry.instanceCount*.52);
    }
    veil.visible=!!mode.value;
    return true;
  };
}
