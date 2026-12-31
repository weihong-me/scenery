import * as THREE from 'three';

// The live carriage, the relay on the roadside, its bounce and the rail cue
// all consume this same phase, including during reverse or still sampling.
export function railBearing(seconds){
  return 1.282+(49-seconds)*.215;
}
export function rig(city,u,dispose,group){
  const cue=new THREE.Vector4();
  u.shotCue={value:cue};
  u.flag={value:null};
  let branch,retired=false;
  const loader=new THREE.TextureLoader();
  let pending;
  dispose.push({dispose(){retired=true}});
  async function load(){
    const url='./assets/film/';
    const tex=await loader.loadAsync(url+(city?'night-express.jpg':'silver-willow.jpg'));
    if(u.snapshot)await u.snapshot;
    if(retired){tex.dispose();return}
    tex.colorSpace=THREE.SRGBColorSpace;
    tex.wrapS=tex.wrapT=THREE.MirroredRepeatWrapping;
    tex.anisotropy=4;
    dispose.push(tex);
    u.flag.value=tex;
    if(city)return;
    const res=await fetch(url+'salix.dat');
    if(!res.ok)throw Error('Salix '+res.status);
    const data=await res.arrayBuffer();
    if(u.snapshot)await u.snapshot;
    if(retired)return;
    const header=new Uint32Array(data,0,2),[count,tris]=header;
    if(!count||data.byteLength!==8+count*8+tris*12)throw Error('Branch bounds');
    const values=new Int16Array(data,8,count*4);
    const xyz=new Float32Array(count*3),id=new Float32Array(count);
    for(let i=0;i<count;i++){
      for(let j=0;j<3;j++)xyz[i*3+j]=values[i*4+j]/5000;
      id[i]=(values[i*4+3]&65535)/65535;
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(xyz,3));
    g.setAttribute('specimen',new THREE.BufferAttribute(id,1));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(data,8+count*8),1));
    g.computeVertexNormals();
    const m=new THREE.ShaderMaterial({
      uniforms:u,side:THREE.DoubleSide,
      vertexShader:`
        attribute float specimen;
        uniform vec4 shotCue;
        uniform float uTime,wet,snow,autumn;
        uniform vec4 flow;
        uniform vec3 sunDir,skyFill,beam;
        varying vec3 tint;
        void main(){
          vec3 p=position;
          float flex=1.-smoothstep(0.,2.9,p.y);
          float a=sin(uTime*1.2+.73*p.x+.37*p.y+1.5*p.z);
          float gust=.27+.64*shotCue.z+.64*flow.z;
          p.x+=flex*gust*(.13*a+.044*sin(3.12*uTime+4.*p.z)+.22);
          p.z+=.18*flex*gust*sin(.81*uTime+2.*p.x+p.z);
          vec3 N=normalize(mat3(modelMatrix)*normal);
          float sun=abs(dot(N,sunDir));
          vec3 wood=vec3(.045,.024,.014);
          vec3 blade=mix(vec3(.059,.108,.016),vec3(.265,.355,.062),specimen);
          blade=mix(blade,vec3(.425,.149,.021)*(.66+specimen*.66),autumn);
          vec3 surface=mix(wood,blade,step(.2,specimen));
          tint=surface*(.65*skyFill+beam*(.28+.69*sun)*(.48+.52*specimen));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`varying vec3 tint; void main(){gl_FragColor=vec4(tint,1.);}`
    });
    branch=new THREE.Mesh(g,m);
    branch.name='Salix · foreground';
    branch.rotation.y=.82;
    branch.scale.setScalar(.48);
    branch.position.set(1.56,1.81,5.52);
    dispose.push(g,m);group.add(branch);
  }
  return function(t){
    pending??=load().catch(e=>console.warn('Practical detail unavailable',e));
    const a=railBearing((u.airState?.value.trainTime??t)+(u.airState?.value.plan?.trainPhase||0));
    const gain=city&&u.airState?.value.ecology?.train!==false?u.uNight.value*(1-.65*u.haze.value):0;
    const offset=(a+.289-Math.PI*.5);
    const glow=gain*Math.pow(Math.max(0,Math.cos(offset)),13);
    const gust=.5+.31*Math.sin(.88*t-2.01)+.19*Math.sin(.45*t-.93);
    cue.set(10*Math.sin(offset),glow,gust,t);
    if(branch)branch.visible=u.snow.value<.44&&u.wishTime.value<0&&u.spring.value+u.autumn.value>.15;
  }
}

// Linear emitter response. The segment of the rail visible through gaps in
// the station creates a soft travelling key, with smaller recesses at doors.
export const carriageLight=`
  uniform vec4 shotCue;
  vec3 relay(vec3 point,vec3 normal){
    float d=point.z-.29*point.x-shotCue.x;
    float cone=exp(-d*d*1.42);
    float line=exp(-d*d*8.1);
    float rim=pow(max(.0,normal.y*.85+.41*abs(normal.x)),3.);
    float top=smoothstep(.21,.97,point.y);
    float shutter=.86+.14*sin(13.6*d);
    vec3 light=vec3(.17,.53,.95)*cone*(.13+.44*rim);
    light+=vec3(1.,.65,.32)*line*shutter*(.46+.81*rim);
    return shotCue.y*light*(.22+.78*top);
  }
`;

// Mirror-facing windows are separate panes set forward of the bodywork.
// The Cycles plate is filtered at projected size, also in the water pass.
export function cabinWindows(vessel,u,dispose){
  const pos=[],uv=[],pane=[],idx=[];
  for(let k=0;k<5;k++){
    for(let j=-4;j<=4;j++){
      const start=pos.length/3;
      for(const h of [0,1])for(const side of [-1,1]){
        const x=-k*5.6+j*.55+side*.216;
        pos.push(x,.344+.37*h,.477);
        uv.push(.5+(j+.5*side)/9+.155*k,h);
        pane.push(.5+.5*side,k*9+j+4);
      }
      idx.push(start,start+1,start+2,start+2,start+1,start+3);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('pane',new THREE.Float32BufferAttribute(pane,2));
  g.setIndex(idx);
  const mat=new THREE.ShaderMaterial({uniforms:u,side:THREE.DoubleSide,
    vertexShader:`attribute vec2 pane;varying vec2 frame,room;varying float parallax;void main(){frame=pane;room=uv;vec4 v=modelViewMatrix*vec4(position,1.);parallax=clamp(v.x/length(v.xyz),-.58,.58);gl_Position=projectionMatrix*v;}`,
    fragmentShader:`varying vec2 frame,room;varying float parallax;uniform sampler2D flag;uniform float uNight,uTime;
      uniform vec4 streetClock;
      void main(){
        vec3 tint=texture2D(flag,room).rgb*vec3(1.53,1.08,.74);
        float lamp=exp(-28.*abs(room.y-.86));
        float bay=floor(frame.y+.5);
        float cabin=floor(bay/9.);
        float seed=fract(sin(bay*91.37+3.2)*761.6);
        float door=step(2.9,abs(mod(bay,9.)-4.));
        float jamb=door*(1.-smoothstep(.016,.045,abs(frame.x-.5)));
        float glass=smoothstep(.01,.081,min(frame.x,1.-frame.x));
        float shade=1.-smoothstep(.81-.28*seed,.86-.28*seed,room.y);
        vec3 interior=tint+vec3(.093,.053,.032)+vec3(.87,.61,.32)*lamp;
        interior*=mix(vec3(1.04,.88,.71),vec3(.61,.77,1.),.5+.5*sin(2.32*cabin));
        interior*=.52+.52*seed+.17*sin(cabin*3.74);
        interior*=1.-.37*(1.-shade)*step(.59,seed);
        // Window-space silhouettes move with their coach. Traffic controls
        // occupancy in parked shots. Parallax separates faces from frames.
        float occupied=smoothstep(seed-.065,seed+.065,.08+.73*streetClock.y);
        float lean=.019*sin(uTime*2.26+bay)+.034*sin(1.07*uTime+bay*.71);
        float standing=step(.665,fract(seed*16.88));
        vec2 body=vec2(frame.x-.49-.29*sin(9.13*bay)-parallax*.25-lean,
                       room.y-.481-.176*standing);
        float head=length(body*vec2(8.21,7.06));
        float torso=length((body+vec2(.024,.424-.066*standing))*vec2(3.53,3.07));
        float person=1.-smoothstep(.74,1.25,min(head,torso));
        interior*=1.-occupied*person*(.69+.13*seed);
        float pole=1.-smoothstep(.012,.041,abs(frame.x-.22-.36*door));
        interior*=1.-pole*.33*step(.56,seed);
        interior*=mix(.27,1.,glass)*(1.-.89*jamb)*(.72+.28*smoothstep(.0,.33,room.y));
        vec3 reflected=vec3(.028,.077,.146)*(.36+.27*cos(room.x*15.+room.y*.74));
        gl_FragColor=vec4(interior*(.42+.86*uNight)+reflected,1.);
      }`
  });
  const obj=new THREE.Mesh(g,mat);
  obj.name='Express · glazed cabin';vessel.add(obj);dispose.push(mat,g);
}
