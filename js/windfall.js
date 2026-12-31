import * as THREE from 'three';
import {GROUND} from './site.js';

// A folded lamina with a central ridge and rolled margins. World units are
// metres. The auxiliary rectangle receives only a soft ground shadow.
export function leafBlade(){
  const g=new THREE.InstancedBufferGeometry(),points=[],uv=[],indices=[];
  for(let j=0;j<=12;j++){
    const t=j/12;
    const width=.222*Math.sin(Math.PI*t)**.79*(1.19-.45*t);
    for(let k=0;k<=4;k++){
      const x=(k-2)/2;
      points.push(t-.53,.018+.108*(t-.46)**2+.042*x*x+.027*Math.sin(t*5.4)*x,
        x*width*(1+.07*Math.cos(19*t+2*x))+.033*Math.sin(5*t));
      uv.push(t,x);
      if(j&&k){
        const i=j*5+k;
        indices.push(i-6,i-1,i,i-6,i,i-5);
      }
    }
  }
  for(const s of [-1,1])for(const t of [-1,1]){
    points.push(.76*s,0,.46*t);uv.push(2+s*.48,t);
  }
  indices.push(65,66,67,67,66,68);
  g.setIndex(indices);
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  return g;
}

// Clusters collect at the planter lip, with a few windrows reaching the
// paving. A leaf drops, brakes, settles, then fades before the next gust.
export function windfall(group,u,dispose,random){
  const g=leafBlade();
  const sites=[],motion=[];
  for(let i=0;i<420;i++){
    const a=6.283*random();
    const nest=i%7<4;
    const radius=nest?6.57+.38*Math.sin(7*a)+(random()+random()-1)*1.21:
      2.75+7.5*random();
    sites.push(Math.sin(a)*radius,Math.cos(a)*radius,random(),random());
    motion.push(.057+.092*random(),3.6+random()*3.43,random(),random());
  }
  g.setAttribute('landing',new THREE.InstancedBufferAttribute(new Float32Array(sites),4));
  g.setAttribute('life',new THREE.InstancedBufferAttribute(new Float32Array(motion),4));
  const material=new THREE.ShaderMaterial({
    uniforms:u,side:THREE.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 landing,life;
      uniform float uTime,wet,wishTime;
      uniform vec4 flow;
      varying vec3 point;
      varying vec2 shape;
      varying vec4 attr;
      mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
      void main(){
        float t=uTime;
        float f=fract(landing.z+t*(.031+.022*life.w));
        float drift=.23+.21*life.z;
        float air=max(0.,1.-f/drift);
        float swing=6.283*landing.w+(.79+.64*life.w)*t;
        float lift=smoothstep(.36,.76,flow.z)*smoothstep(.26,.69,landing.w)*(1.-wet);
        float tumble=lift*max(0.,sin(1.91*t+life.z*6.28))*(1.-air);
        float h=life.y*air*(.915+.085*air)+.14*tumble;
        float flutter=smoothstep(.0,.48,h);
        vec2 center=landing.xy+(1.-wet)*(flow.xy*(.38*tumble-air*(.86+1.6*flow.z))+
          vec2(.39*flutter*sin(swing),.31*flutter*cos(1.54*swing)));
        float az=6.283*life.z+flutter*(1.3*sin(.62*swing)+air*5.7);
        vec3 p=position*life.x;
        if(uv.x<=1.){
          float tip=pow(uv.x,3.)*(.12+.43*life.w);
          p.y+=tip*.08*life.x*(1.+.45*sin(swing*2.31))*(1.-wet);
          p.yz=rot(1.26*flutter*cos(swing*1.71))*p.yz;
          p.xy=rot(.91*flutter*sin(swing*1.37))*p.xy;
          p.y+=h;
        }
        p.xz=rot(az)*p.xz+center;
        p.y+=${GROUND}+.0008;
        float fade=smoothstep(.0,.045,f)*(1.-smoothstep(.86,1.,f));
        fade*=1.-.9*smoothstep(.01,1.8,wishTime);
        fade*=1.-wet*smoothstep(.01,.22,h);
        point=p;shape=uv;attr=vec4(landing.w,life.w,h,fade);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 point;
      varying vec2 shape;
      varying vec4 attr;
      uniform float wet,uNight,daylightGain,uCity;
      uniform vec3 skyFill,beam,sunDir,landFill;
      void main(){
        vec3 n=normalize(cross(dFdx(point),dFdy(point)));
        float a=attr.w*smoothstep(.62,2.,distance(cameraPosition,point));
        if(shape.x>1.){
          vec2 p=vec2((shape.x-2.)*2.2,shape.y);
          gl_FragColor=vec4(.009,.007,.005,a*.56*exp(-3.55*dot(p,p)-18.*attr.z));
          return;
        }
        float rib=1.-smoothstep(.014,.074,abs(shape.y));
        float vein=abs(fract(shape.x*7.6-.33*abs(shape.y))-.5);
        float edge=smoothstep(.64,1.,abs(shape.y));
        float fleck=sin(42.*shape.x+20.*attr.x)*cos(8.*shape.y+15.*shape.x);
        vec3 pigment=mix(vec3(.29,.031,.007),vec3(.94,.39,.046),attr.x);
        pigment=mix(pigment,vec3(.48,.26,.024),attr.y*.49);
        pigment*=1.+.19*rib+.11*exp(-210.*vein*vein)-.39*edge+.14*fleck;
        float sun=dot(n,sunDir);
        vec3 light=skyFill*(.63+.16*n.y)+.19*landFill;
        light+=beam*daylightGain*(.79*max(sun,0.)+.34*max(-sun,0.));
        light+=uNight*mix(vec3(.28,.122,.049),vec3(.13,.19,.35),uCity);
        vec3 h=normalize(sunDir+normalize(cameraPosition-point));
        float glint=pow(max(0.,dot(h,n)),29.+57.*wet);
        vec3 c=pigment*light*(.89-.25*wet)+beam*daylightGain*glint*(.05+.21*wet);
        gl_FragColor=vec4(c,a);
      }`
  });
  const mesh=new THREE.Mesh(g,material);
  mesh.name='Windfall';mesh.renderOrder=17;mesh.frustumCulled=false;
  group.add(mesh);dispose.push(g,material);
  return (on,lean)=>{mesh.visible=on;g.instanceCount=lean?168:420};
}
