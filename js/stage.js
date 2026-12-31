import {GROUND} from './site.js';
import * as THREE from 'three';
import {makeReflection} from './reflection.js';

// Directional studio cyclorama and a world-space satin turntable.
export function buildStage(){
  const group=new THREE.Group(),disposables=[];
  const u={uReflection:{value:null},uNight:{value:0},time:{value:0},aspect:{value:1}};
  function mesh(geometry,vertexShader,fragmentShader,order){
    const material=new THREE.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,
      depthWrite:order===-998,depthTest:order===-998});
    const obj=new THREE.Mesh(geometry,material);
    obj.frustumCulled=false;
    obj.renderOrder=order;
    group.add(obj);
    disposables.push(geometry,material);
  }
  const backdrop=`
    uniform float aspect,time;
    vec3 sweep(vec2 uv){
      vec2 p=(uv-vec2(.5,.515))*vec2(min(aspect,1.7),1.);
      float light=exp(-3.8*p.x*p.x-21.*p.y*p.y);
      vec3 col=vec3(.006,.012,.030)+vec3(.15,.211,.32)*light;
      col+=vec3(.055,.051,.055)*exp(-9.*p.x*p.x-95.*p.y*p.y);
      return col;
    }
    vec3 studioSky(vec3 skyDir){
      vec3 rayDir=normalize(skyDir);
      float az=atan(rayDir.x,rayDir.z);
      vec2 v=vec2(.5-.52*sin(az-.926),.64+asin(clamp(rayDir.y,-1.,1.))*1.82);
      vec2 grid=vec2(az*57.29578,v.y*31.);
      vec2 id=floor(grid);
      vec3 rand=fract(vec3(id.xyx)*vec3(.1031,.1030,.0973));
      rand+=dot(rand,rand.yzx+33.33);
      rand=fract((rand.xxy+rand.yzz)*rand.zyx);
      vec2 d=fract(grid)-.15-.7*rand.xy;
      // Keep stars stable on low-density screens and soften only subpixel cores.
      float pixel=max(fwidth(grid.x),fwidth(grid.y));
      float spread=1.+72.*pixel*pixel;
      float stars=exp(-dot(d,d)*920./spread)/spread*smoothstep(.70,1.,rand.z)
        *smoothstep(.57,.83,v.y)*(.45+.17*sin(time*.55+id.y+id.x));
      // A grazing band of light follows a shallow orbit above the turntable.
      vec2 p=(v-vec2(.5,.5))*vec2(1.78,1.);
      float curve=p.y-.325+.16*p.x*p.x-.078*p.x;
      float fog=exp(-52.*curve*curve);
      float shimmer=.52+.28*sin(4.9*p.x+time*.052)+.2*cos(10.*p.x-time*.076);
      float filament=sin(173.*p.x+5.*sin(16.*p.x+time*.026));
      vec3 band=mix(vec3(.023,.088,.18),vec3(.082,.048,.16),smoothstep(-.35,.6,p.x));
      vec3 glow=band*fog*shimmer*(.87+.046*filament)*smoothstep(-.1,.24,p.y);
      float arc=exp(-300.*abs(curve+.014));
      glow+=vec3(.13,.19,.29)*arc*pow(shimmer,3.)*smoothstep(.06,.27,p.y);
      // A broad travelling highlight catches the same side of the floor rim.
      float focus=.57*sin(time*.093);
      float halo=exp(-17.*(p.x-focus)*(p.x-focus));
      glow+=halo*(.065*fog+.26*arc)*mix(vec3(.22,.51,.81),vec3(.72,.51,.92),focus+.5);
      if(p.y>.055){
        // A folded, translucent veil above the arc, fading before the roof.
        float fold=p.x*8.+sin(p.x*4.7+time*.073)+curve*1.7;
        float height=curve+.047*sin(fold+time*.062)+.011*sin(fold*3.-time*.045);
        float silk=.62+.25*cos(fold*2.)+.13*sin(fold*5.+height*6.);
        vec3 tint=mix(vec3(.009,.083,.078),vec3(.067,.025,.115),.5+.5*sin(fold*.61));
        glow+=tint*silk*exp(-abs(height)*11.)*smoothstep(.055,.24,p.y);
        float bright=smoothstep(.97,1.,rand.z)*smoothstep(.62,.86,v.y);
        vec2 ray=abs(d);
        stars+=bright*.23*max(0.,1.-min(ray.x,ray.y)*65.)*max(0.,1.-max(ray.x,ray.y)*7.);
      }
      vec2 tile=grid*2.65;
      vec3 dust=fract(vec3(floor(tile).xyx)*vec3(.1093,.0971,.1043));
      dust+=dot(dust,dust.zyx+39.3);
      dust=fract((dust.xxy+dust.yzz)*dust.zyx);
      vec2 fleck=fract(tile)-.12-.76*dust.xy;
      stars+=.43*smoothstep(.62,1.,dust.z)*exp(-dot(fleck,fleck)*125.)*fog;
      float elev=asin(clamp(rayDir.y,-1.,1.));
      float path=.093+.105*sin(az-.67)+.059*cos(2.*az+.71);
      float mist=exp(-116.*(elev-path)*(elev-path));
      float filigree=.61+.19*sin(13.*az+21.*elev)+.18*cos(19.*az-9.*elev+sin(7.*az));
      vec3 hazeTint=mix(vec3(.053,.071,.151),vec3(.021,.117,.153),.5+.5*sin(az*3.));
      vec3 veil=hazeTint*mist*filigree;
      float sparse=smoothstep(.992,.99999,dust.z);
      float pin=exp(-dot(fleck,fleck)*41.)*.54*sparse;
      return sweep(v)*vec3(.77,.845,.963)+glow*1.16+veil+
        vec3(.78,.86,1.)*(stars+pin*smoothstep(.58,.8,v.y));
    }`;
  mesh(new THREE.SphereGeometry(80,96,48).scale(-1,1,1),`
    varying vec3 skyDir;
    void main(){
      skyDir=position;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    }`,backdrop+`
    varying vec3 skyDir;
    void main(){
      gl_FragColor=vec4(studioSky(skyDir),1.);
    }`,-999);
  mesh(new THREE.PlaneGeometry(16,16).rotateX(-Math.PI/2).translate(0,GROUND,0),`
    varying vec4 clip;
    varying vec2 point;
    void main(){
      point=position.xz;
      clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_Position=clip;
    }`,backdrop+`
    uniform sampler2D uReflection;
    varying vec4 clip;
    varying vec2 point;
    void main(){
      vec2 uv=.5+.5*clip.xy/clip.w;
      float r=length(point);
      vec3 sight=normalize(vec3(point.x,${GROUND},point.y)-cameraPosition);
      float edge=r-3.49;
      float aa=max(fwidth(r),.001);
      float disc=1.-smoothstep(-aa,aa,edge);
      float pool=exp(-.14*r*r);
      vec3 floorColor=vec3(.011,.019,.035)+vec3(.052,.072,.11)*pool;
      floorColor+=disc*(vec3(.032,.042,.056)+vec3(.095,.11,.14)*(.27+.4*smoothstep(-3.7,3.7,-point.x)+.33*smoothstep(-3.7,3.7,-point.y)));
      vec4 reflection=textureLod(uReflection,vec2(uv.x,1.-uv.y),1.2+2.*smoothstep(1.7,3.5,r));
      float weight=disc*(.22+.18*pow(1.-abs(sight.y),3.));
      float satin=1.-smoothstep(.003,.013,aa);
      floorColor*=1.+disc*satin*.03*sin(r*356.);
      float lip=1.-smoothstep(.002,.009+aa,abs(edge+.073));
      floorColor+=vec3(.03,.049,.087)*lip*min(1.,.009/aa);
      // The filtered mirror already contains coverage at its edges.
      floorColor=floorColor*(1.-weight*reflection.a)+reflection.rgb*weight;
      float sweepX=point.x/3.49-.68*sin(time*.093);
      float accent=exp(-7.*sweepX*sweepX);
      floorColor+=disc*accent*vec3(.012,.019,.029)*smoothstep(1.6,3.48,r);
      float gap=abs(edge+.124);
      float channel=(1.-smoothstep(.004,.009+aa,gap))*min(1.,.01/aa);
      floorColor*=1.-.41*channel;
      vec2 film=point*mat2(.762,.648,-.648,.762);
      float brushing=sin(1213.*film.x+3.*sin(4.67*film.y));
      floorColor*=1.+.022*brushing*disc*(1.-smoothstep(.0012,.0051,fwidth(film.x)));
      float rim=1.-smoothstep(.0,.014+aa,abs(edge));
      floorColor+=mix(vec3(.47,.64,.92),vec3(.78,.91,1.),accent)*(rim*min(1.,.021/aa)+.095*exp(-abs(edge)*12.));
      gl_FragColor=vec4(mix(floorColor,studioSky(sight),smoothstep(4.1,7.93,r)),1.);
    }`,-998);
  const reflect=makeReflection(u,disposables);
  function update(t){
    u.time.value=t;
    u.aspect.value=innerWidth/innerHeight;
  }
  return {group,disposables,updatables:[update],reflect};
}
