import * as THREE from 'three';
import {airShader} from './daylight.js';

// A thin laminated envelope for the occupied floors. Rooms, partitions and
// blind rails are physical geometry behind this pass. A single transparent
// layer gives those opaque surfaces precedence in the depth buffer.
export function curtainGlass(u,dispose){
  const xyz=[],panes=[],indices=[];
  function pane(a,b,c,d,count,code){
    const i=xyz.length/3;
    xyz.push(...a,...b,...c,...d);
    panes.push(0,0,code,count,0,code,count,1,code,0,1,code);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  function finish(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('bay',new THREE.Float32BufferAttribute(panes,3));
    g.setIndex(indices);
    const m=new THREE.ShaderMaterial({uniforms:u,transparent:true,
      depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
      vertexShader:`
        attribute vec3 bay;
        varying vec3 p,v;
        void main(){
          v=bay;p=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        varying vec3 p,v;
        uniform sampler2D grain,roofProfile;
        uniform vec3 sunDir;
        uniform float skyMode,wet,uNight,uTime,flash;
        uniform vec3 burstColor;uniform vec4 flow,streetClock;
        ${airShader}
        void main(){
          vec2 cell=vec2(floor(v.x),v.z),f=vec2(fract(v.x),v.y);
          vec2 foot=clamp(fwidth(v.xy),.001,1.);
          vec2 data=textureLod(grain,(cell*vec2(7.,3.)+.5)/256.,0.).rg;
          vec3 eye=normalize(cameraPosition-p);
          vec3 N=normalize(cross(dFdx(p),dFdy(p)));
          vec3 T=normalize(vec3(N.z,0.,-N.x));
          vec2 warp=(data-.5)*.017+(f-.5)*.022*sin(f.x*3.14159)*sin(f.y*3.14159);
          vec3 n=normalize(N+T*warp.x+vec3(.0,warp.y,.0));
          vec3 ray=reflect(-eye,n);
          vec2 uv=vec2(.5+atan(ray.x,ray.z)*.15915494,asin(clamp(ray.y,0.,1.))*.63661977);
          vec3 film=textureLod(skyField,uv,1.42+.64*wet).rgb;
          vec3 sky=skyMode>.5?film*film*4.*mix(vec3(1.),vec3(.018,.042,.104),uNight):skyFill*(.43+1.35*film.g);
          vec2 dir=normalize(ray.xz);
          float across=dot(dir,p.xz);
          vec2 address=p.xz-2.*dir*across;
          vec3 profile=textureLod(roofProfile,vec2(atan(address.x,address.y)*.15915494,.5),0.).rgb;
          float dist=max(.01,length(address-p.xz)+profile.b*127.5-length(p.xz));
          float delta=p.y+ray.y*dist/max(.1,length(ray.xz))-profile.r*28.33;
          float skyline=(1.-smoothstep(-.67,.64,delta))*smoothstep(.1,4.,-across);
          vec3 screen=mix(landFill*.68,skyFill*.49,profile.g)+vec3(.024,.052,.121)*uNight*profile.g;
          // Reflect irregular lit suites at the ray intersection. Use the
          // reflected address, rather than the hit pane's own window grid.
          vec2 farBay=vec2(atan(address.x,address.y)*177.,(delta+profile.r*28.33)*2.74);
          vec2 fw=fwidth(farBay);
          vec2 reveal=smoothstep(vec2(.015),vec2(.116)+fw*.55,.5-abs(fract(farBay)-.5));
          vec2 block=floor(farBay/vec2(3.72,1.35));
          vec2 room=textureLod(grain,(block+.5)/256.,0.).rg;
          float exposedRoom=skyline*uNight*reveal.x*reveal.y*smoothstep(.47,.81,room.r);
          screen+=mix(vec3(.036,.105,.173),vec3(.217,.098,.036),room.g)*exposedRoom;
          vec3 color=mix(sky,screen,skyline);
          float rim=pow(1.-clamp(dot(eye,n),0.,1.),4.);
          color*=mix(vec3(.47,.68,.78),vec3(.79,.79,.67),data.r);
          color+=beam*pow(max(.0,dot(ray,sunDir)),146.)*.66;
          float gasket=(1.-smoothstep(.008,.034+foot.x*.5,min(f.x,1.-f.x)))*(1.-smoothstep(.16,.57,foot.x));
          color*=1.-.72*gasket;
          float coverage=.19+.39*rim+.11*data.g+.21*gasket;
          // Occupants are behind individual panes. Traversal is intermittent
          // and fades to rest before wrapping, independent of camera motion.
          float office=smoothstep(.42,.81,streetClock.y+.19*data.y);
          if(data.r>.64&&office>.01&&foot.x<.26){
            float phase=fract(uTime*(.017+.026*data.r)+data.y*14.+v.z*.21);
            float stride=(data.y>.5?phase:1.-phase)*1.66-.34;
            vec2 q=f-vec2(stride+.13*dot(eye,T),.63+.02*sin(63.*phase));
            float d=min(length(q*vec2(15.,10.)),length((q+vec2(.0,.257))*vec2(7.5,3.9)));
            float shadow=(1.-smoothstep(.69,1.34+foot.x*2.,d))*office;
            coverage+=.48*shadow*(1.-coverage);
            color*=1.-.62*shadow;
          }
          if(flow.w>.015&&foot.x<.115){
            vec2 streak=vec2(v.x*3.8+v.z*.47,p.y*.059+uTime*.11);
            float rain=texture2D(grain,streak*vec2(.25,.113)).g;
            color+=sky*(.09*flow.w*smoothstep(.36,.78,rain));
          }
          color+=burstColor*flash*(.077+.24*rim)*(.87+.13*cos(1.37*p.y+v.x));
          // Only the exterior sill collects a lip of snow. Broken patches
          // of condensation climb the glass where the gasket is coldest.
          if(snowBed.w>.01){
            float curl=snowBed.w*(.6+.4*data.y)*(.48+.52*snowGrain(p));
            float line=1.-smoothstep(.0,.026+foot.y*.55,max(0.,f.y-.037*curl));
            float fog=exp(-f.y*11.)*(.18+.39*gasket)*curl;
            float frost=clamp(fog+line*curl*(1.-smoothstep(.19,.62,foot.y)),0.,.87);
            color=mix(color,vec3(.71,.81,.92)*skyFill+uNight*vec3(.054,.078,.12),frost);
            coverage+=frost*(1.-coverage);
          }
          gl_FragColor=vec4(airPath(color,p,0.),coverage);
        }`});
    dispose.push(g,m);
    const mesh=new THREE.Mesh(g,m);
    mesh.name='Quayside · insulated glass';
    mesh.userData.bays=indices.length/6;
    return mesh;
  }
  return {pane,finish};
}
