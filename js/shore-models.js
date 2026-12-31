import {observe} from './ginger-discovery.js';
import {river} from './river.js';
import {moonBridge,landing} from './quay-mesh.js';
import {localProbe,shoreCache} from './shore-cache.js';
import {cabinWindows,railBearing} from './practicals.js';
import {fieldPlanting,plantingSites} from './field.js';
import {curtainGlass} from './window-glass.js';
import {clayRoofs} from './pan-tiles.js';
import {terraceDetails,skyline} from './landmarks.js';
import {rockFaces} from './outcrop.js';
import {valley} from './valley.js';
import {airShader} from './daylight.js';
import {indirectDetail} from './light-transfer.js';
import {assemble,growOffscreen,packDistrict,unpackDistrict,receiveGrove} from './atelier.js';
import {shoreAssets,shoreSource} from './shore-assets.js';
import {GROUND,mirrorView} from './site.js';
import {bankLight} from './bank-light.js';
import {canopyShadow} from './canopy-shadow.js';
import {bankShadow,ridgeShadow} from './bank-shadow.js';
import {district,districtMaterial,sectorMesh} from './district.js';
import {pier,lotus} from './wetland.js';
import {ridges,ridgesMaterial} from './ridges.js';
import {grove} from './grove.js';
import * as THREE from 'three';

// Batch the planks, ribs, windows and planting into one draw per moving group.
function batch(u,dispose,masonry=false){
  const vertices=[],colors=[],flex=[];
  const color=new THREE.Color();
  function tri(a,b,c,tint,gain=1,bend=0){
    color.setHex(tint).multiplyScalar(gain);
    for(const p of [a,b,c]){
      vertices.push(...p);
      colors.push(color.r,color.g,color.b);
      flex.push(bend*p[1]);
    }
  }
  function quad(a,b,c,d,tint,gain=1){
    tri(a,b,c,tint,gain);tri(a,c,d,tint,gain);
  }
  function box(x,y,z,w,h,d,tint,gain=1){
    const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2,k=y+h;
    quad([a,y,r],[b,y,r],[b,k,r],[a,k,r],tint,gain);
    quad([a,y,l],[b,y,l],[b,k,l],[a,k,l],tint,gain*.73);
    quad([a,k,l],[b,k,l],[b,k,r],[a,k,r],tint,gain*1.23);
    for(const i of [a,b])quad([i,y,l],[i,y,r],[i,k,r],[i,k,l],tint,gain*.68);
  }
  // Crown the small horizontal surfaces that can silhouette against the
  // sky. Boundary vertices stay embedded, so the cap grows without a gap.
  const caps=[];
  function drift(x,y,z,w,d,slope=0,h=.043){
    const start=flex.length;
    const point=(i,j)=>[x+i*w,y+i*w*slope,z+j*d];
    for(let i=0;i<8;i++){
      const corner=(k,s)=>point(Math.max(-1,Math.min(1,Math.cos(k*Math.PI/4)*1.4142))*s,
        Math.max(-1,Math.min(1,Math.sin(k*Math.PI/4)*1.4142))*s);
      const a=corner(i,.41),b=corner(i+1,.41);
      tri(point(0,0),a,b,0xf5f9ff);
      quad(a,b,corner(i+1,.501),corner(i,.501),0xe8f3ff);
    }
    for(let i=start;i<flex.length;i++){
      const X=vertices[i*3],Z=vertices[i*3+2];
      const edge=Math.max(Math.abs(X-x)/w,Math.abs(Z-z)/d);
      const lift=h*(.86+.11*Math.sin(17*X+6*Z)+.05*Math.cos(37*Z-X))*(edge>.45?0:edge>.1?.72:1.);
      caps.push([i,lift+.001]);
    }
  }
  // Vary each bank's width with wind exposure. The rim returns below
  // paving level, preserving contact shade around the lamp base.
  function mound(x,z,width){
    const ring=(j,t)=>{
      const a=j*Math.PI/9;
      const r=width*t*(.91+.096*Math.sin(3*a+x)+.08*Math.cos(5*a-z));
      return [x+r*Math.cos(a)*1.34+t*.067,GROUND-.003,z+.83*r*Math.sin(a)];
    };
    for(let i=0;i<18;i++)for(let j=0;j<5;j++){
      const t=j*.2;
      const start=flex.length;
      quad(ring(i,t),ring(i+1,t),ring(i+1,t+.2),ring(i,t+.2),0xe2eeff);
      for(const [k,u] of [t,t,t+.2,t,t+.2,t+.2].entries()){
        const dx=vertices[(start+k)*3]-x;
        const h=(.067+.025*Math.sin(11*dx+.7*z))*Math.exp(-10*(u-.29)**2)*(.89+.13*Math.sin(x));
        caps.push([start+k,.001+h]);
      }
    }
  }
  function snowLip(a,b,thickness){
    const start=flex.length;
    quad(a,b,b,a,0xe2eeff);
    for(const [j,k] of [0,0,1,0,1,1].entries()){
      const i=start+j;
      caps.push([i,k?thickness*(.89+.13*Math.sin(vertices[3*i]*2+vertices[3*i+2])):.0017]);
    }
  }
  function mesh(){
    const g=new THREE.BufferGeometry();
    if(caps.length){
      const amount=new Float32Array(flex.length);
      for(const [i,v] of caps)amount[i]=v;
      g.setAttribute('lift',new THREE.BufferAttribute(amount,1));
    }
    for(const [key,data,n] of [['position',vertices,3],['tone',colors,3],['flex',flex,1]])
      g.setAttribute(key,new THREE.Float32BufferAttribute(data,n));
    const m=new THREE.ShaderMaterial({defines:{...(masonry?{STONE:1}:{}),...(caps.length?{CAPS:1}:{})},uniforms:u,side:THREE.DoubleSide,
      vertexShader:`
        attribute vec3 tone;
        attribute float flex;
        uniform vec4 snowBed;
        #ifdef CAPS
          attribute float lift;
          varying float isCap;
        #endif
        uniform float uTime,uNight,haze,sunset,snow,wet,autumn,flash;
        uniform vec3 burstColor;
        varying vec3 tint;
        varying vec3 surface;
        varying float glow;
        void main(){
          vec3 p=position;
          vec3 c=tone;
          #ifdef CAPS
            isCap=step(.0001,lift);
            p.y+=lift*snowBed.w-isCap*.0016;
          #endif
          surface=p;
          if(flex<0.){
            p.y+=.013*sin(p.x*3.+uTime*2.1)+.009*sin(p.z*2.-uTime*.92);
            p.x+=.04*cos(p.z+uTime*.62);
          }
          if(flex>0.){
            float bend=flex*smoothstep(.0,.32,p.y)*(1.-.63*snow);
            float gust=.66+.27*sin(uTime*.59)+.19*sin(uTime*1.13+p.z);
            p.x+=bend*gust*(.085+.13*wet)*sin(1.61*uTime+p.z*.84+p.y);
            p.z+=bend*.038*sin(1.94*uTime+p.x*2.);
            p.y*=1.-flex*(.48*snowBed.y+.08*wet);
            c*=.29+.89*smoothstep(.02,.22,p.y);
            c=mix(c,c.g*vec3(2.3,.85,.11),autumn*.84);
            c=mix(c,vec3(.79,.88,1.),snowBed.y*smoothstep(.055,.21,p.y));
          }
          if(flex==0.&&c.r>c.b*1.5&&c.r<1.){
            c*=.38+.59*smoothstep(.32,1.36,p.y)+.09*sin(62.*p.y);
            c+=vec3(.23,.063,.01)*uNight*exp(-2.*abs(p.x-1.48));
          }
          float lit=smoothstep(1.15,1.7,max(c.r,max(c.g,c.b)));
          glow=lit;
          tint=c*mix(vec3(1.)+burstColor*flash*.23,vec3(.31+.63*uNight),lit);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        varying vec3 tint,surface;
        #ifdef CAPS
          varying float isCap;
        #endif
        varying float glow;
        uniform mat4 modelMatrix;
        uniform vec3 sunDir;
        uniform vec4 shotCue;
        #ifdef STONE
          uniform vec4 solePrint[4];
        #endif
        uniform float uNight,uCity,cloud,wet,snow,daylightGain,flash;uniform vec3 burstColor;
        uniform sampler2D grain;
        ${airShader}
        void main(){
          #ifdef CAPS
            if(isCap>.5&&snowBed.w<.065)discard;
          #endif
          vec3 n=normalize(cross(dFdx(surface),dFdy(surface)));
          vec3 worldN=normalize(mat3(modelMatrix)*n);
          float sun=max(0.,dot(worldN,sunDir));
          vec3 world=(modelMatrix*vec4(surface,1.)).xyz;
          float direct=daylightGain*cloudGap(world);
          vec3 exposure=diffuseSky(worldN)+beam*direct*sun;
          exposure+=skyFill*.135*(1.-abs(worldN.y));
          vec2 uv=vec2(surface.x+.76*surface.z,surface.y+.34*surface.z);
          float pores=texture2D(grain,uv*vec2(.16,.046)).r;
          vec3 c=tint*mix(exposure*(.78+.41*pores),vec3(1.),glow);
          vec3 eye=normalize(cameraPosition-world);
          #ifdef CURTAIN
            float edge=pow(1.-abs(dot(worldN,eye)),3.);
            float warp=texture2D(grain,vec2(world.x-world.z,world.y*.13)*.064).g;
            float reveal=.16+.68*smoothstep(.19,.82,warp+.3*edge);
            c*=mix(1.,reveal*(.051+.27*uNight),glow);
            float stripe=texture2D(grain,vec2(world.x-world.z*.7,world.y)*vec2(.037,.011)).r;
            vec3 reflected=skyFill*vec3(.16,.21,.28)+uNight*vec3(.022,.036,.065);
            c+=reflected*(.11+.77*edge+.71*stripe)*(.19+.81*reveal)*(1.-.85*glow);
          #endif
          float facing=max(.0,dot(worldN,normalize(eye+sunDir)));
          float falloff=.5+.5*worldN.y;
          float metal=smoothstep(.38,.84,falloff)*uCity;
          c+=beam*sun*pow(facing,24.+32.*wet)*(.038+.36*metal);
          c+=uNight*vec3(.034,.081,.133)*metal*(1.-glow);
          float returnLight=(1.-smoothstep(.09,2.6,world.y))*(1.-glow);
          c+=returnLight*vec3(.014,.064,.081)*(.18+.82*sun)*(.7+.3*pores);
          #ifdef STONE
          vec2 courses=vec2(surface.x+surface.z,surface.y)*vec2(1.85,4.5);
          // Voussoirs radiate from the arch. A recessed keystone band
          // separates the outer masonry from the dark intrados.
          vec2 arch=vec2(surface.x,surface.y/.69);
          float radius=length(arch);
          float ring=1.-smoothstep(4.88,4.96,radius);
          if(ring>.01)courses=vec2(atan(arch.x,arch.y)*9.55+.5,(radius-4.45)*2.14);
          c*=1.-.26*(1.-smoothstep(4.38,4.79,radius));
          c*=1.-.39*(1.-smoothstep(.0,.073,abs(radius-4.95)));
          courses.x+=.5*mod(floor(courses.y),2.);
          vec2 edge=abs(fract(courses)-.5);
          float pixel=max(fwidth(courses.x),fwidth(courses.y));
          float seam=smoothstep(.37,.49,max(edge.x,edge.y)+.065*(pores-.5));
          seam=mix(seam,.22,smoothstep(.28,.94,pixel));
          float grit=textureLod(grain,floor(courses)*.127,0.).r;
          c+=vec3(.031,.054,.051)*smoothstep(.23,.67,surface.y)*(1.-smoothstep(.71,2.88,surface.y))*(1.-uNight);
          c*=.81+.34*grit-.29*seam;
          float vault=(1.-smoothstep(4.42,4.78,radius))*(1.-smoothstep(.64,1.42,abs(surface.z)));
          float wash=1.-smoothstep(.04,2.9,world.y);
          c*=1.-.51*vault;
          c+=vec3(.048,.086,.109)*skyFill*wash*(.34+.66*vault);
          c+=bankLightAt(worldN)*(.14+.33*wash)*(.42+.58*grit);
          float run=texture2D(grain,vec2(surface.x*.076,surface.y*.007)).r;
          c*=1.-.23*run*smoothstep(.42,.79,pores+.21*run);
          c+=vec3(.061,.026,.003)*uNight*exp(-3.*abs(surface.y-3.65));
          float damp=1.-smoothstep(.28,1.25,surface.y+.54*grit-.37*pores);
          c*=mix(vec3(1.),vec3(.46,.65,.49),damp*(.67+.25*wet));
          c*=mix(vec3(.35,.46,.32),vec3(1.),smoothstep(.07,.83,surface.y+.29*pores));
          #endif
          // Upturned eaves catch snow. The underside picks up amber or blue bounce.
          float shore=step(11.95,length(surface.xz))*(1.-uCity);
          float deposit=snowCatch(surface,worldN.y,mix(snowBed.x,snowBed.w,smoothstep(.12,.54,surface.y)),pores);
          // Traffic clears the centre strips on the expressway.
          if(uCity>.5&&abs(surface.y-1.)<.01){
            float r=length(surface.xz);
            deposit*=1.-.82*(1.-smoothstep(.08,.18,abs(abs(r-53.)-.53)));
          }
          #ifdef CAPS
            if(isCap>.5){
              // The exposed side of an accumulated lip is near vertical.
              deposit=1.;
            }
          #endif
          c*=1.-shore*(1.-smoothstep(.01,.16,surface.y+.065*pores))*.45;
          vec3 powder=vec3(.76,.85,.94)*(.89+.19*pores)*(exposure+.06*skyFill);
          powder+=uNight*vec3(.035,.06,.098)+burstColor*flash*.22;
          #ifdef CAPS
            powder+=isCap*(.19*skyFill+uNight*vec3(.042,.062,.092));
          #endif
          c=mix(c,powder,deposit*(1.-glow));
          #ifdef STONE
            if(worldN.y>.58){
              float cover=0.;
              for(int i=0;i<4;i++){
                vec3 gap=(world-solePrint[i].xyz)*vec3(5.2,4.1,5.2);
                cover=max(cover,solePrint[i].w*(1.-smoothstep(.0,1.1,dot(gap,gap))));
              }
              c*=1.-cover*.57;
            }
          #endif
          float under=1.-smoothstep(1.52,2.55,surface.y);
          vec3 bounce=mix(vec3(.23,.066,.011),vec3(.012,.088,.17),uCity);
          c+=bounce*uNight*under*(.17+.56*glow)*smoothstep(.19,.8,surface.y);
          c*=1.-.17*wet*(1.-glow);
          float contact=1.-smoothstep(.0,.145,surface.y);
          #ifdef CAPS
            contact*=1.-.74*isCap;
          #endif
          c*=1.-.49*contact*(1.-glow);
          if(uCity>.5){
            float underpass=smoothstep(23.,37.,-world.x);
            float catchment=(world.z-3.66*shotCue.x)*.146;
            c+=vec3(.16,.086,.036)*shotCue.y*underpass*exp(-catchment*catchment)*smoothstep(1.1,5.7,world.y);
          }
          gl_FragColor=vec4(airPath(c,world,0.),1.);
        }`});
    dispose.push(g,m);
    return new THREE.Mesh(g,m);
  }
  return {tri,quad,box,mesh,drift,snowLip,mound};
}

// Irregular clusters with actual volume. One buffer for all shoreline crowns,
// visible in the same mirrored view as the bridge and houses.
// Low, planted extensions of the old embankment. Follow the waterline
// between landings and leave the sight line to the open tea house clear.
const headlands=[
  [.615,3.6,1.83,.19],[.656,2.16,1.49,.68],[.883,4.19,2.24,.41],
  [.975,2.92,1.78,.57],[1.082,2.81,1.59,.09],[1.209,3.68,1.87,.27],
  [1.406,3.41,1.97,.71],[1.78,2.81,1.61,.15],[2.473,3.7,1.83,.24],
  [3.071,3.88,2.31,.26],[3.131,2.73,1.54,.68],[3.971,3.42,1.75,.52],
  [4.571,2.92,1.44,.74],[4.889,3.53,2.03,.2],[5.531,3.21,1.94,.74],
  [5.882,2.31,1.41,.31],[6.014,4.04,2.13,.46]
];
function plantedQuays(b){
  for(const [angle,h,width,seed] of headlands){
    const s=Math.sin(angle),c=Math.cos(angle);
    const point=(u,y,depth)=>[u*c-depth*s,y,-u*s-depth*c];
    const count=11+Math.floor(seed*7);
    const bank=(i,y,lip=0)=>{
      const f=i/count,phi=Math.PI*f;
      const radius=(1+.092*Math.sin(3*phi+seed*7.1)+.048*Math.sin(7*phi+.6))*width;
      return point(Math.cos(phi)*(radius+lip),y,57.58-Math.sin(phi)*(2.53+lip+.28*Math.cos(phi*3.7+seed)));
    };
    for(let i=0;i<count;i++){
      const tint=.74+.16*Math.cos(i*8+seed*44);
      b.quad(bank(i,0,.074),bank(i+1,0,.074),bank(i+1,.356),bank(i,.356),0x686558,tint);
      b.quad(bank(i,.293,.08),bank(i+1,.293,.08),bank(i+1,.414,.085),bank(i,.414,.085),0x918571,tint);
      b.quad(bank(i,.414,.085),bank(i+1,.414,.085),bank(i+1,.412,-.11),bank(i,.412,-.11),0xa49984,tint);
      b.tri(bank(i,.397),bank(i+1,.397),point(0,.432,56.16),0x414127,tint);
      const [x,,z]=bank(i+.5,0,-.19);
      for(let k=0;k<9;k++){
        const theta=k*2.4+i,dx=Math.sin(theta),dz=Math.cos(theta);
        const length=.134+.078*Math.sin(theta+i*9),u=x+.13*dx,v=z+.11*dz;
        const leaf=(t,k)=>[u+dx*.176*t*t+dz*k,.392+length*(1.83*t-.91*t*t),v+dz*.136*t*t-dx*k];
        const colour=k%4?0x405329:0x687438;
        b.quad(leaf(0,-.021),leaf(0,.021),leaf(.55,.015),leaf(.55,-.015),colour,tint);
        b.tri(leaf(.55,-.015),leaf(.55,.015),leaf(1,0),colour,tint);
      }
    }
  }
  return b.mesh();
}

function thickets(u,dispose,city,field,blocks){
  const site=plantingSites(blocks);
  let seed=687;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const vertices=[],tone=[],tex=[],replaced=[];
  const arcs=Array.from({length:32},()=>[]);
  const {sin,cos,PI}=Math;
  const triangles=[[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]];
  // Set the wharf, orchard and wooded slope at different radii. A trunk
  // forks into independent crowns. The lobe planes never face the camera.
  function plant(a,r,h,width,tint,tree,fixed=false){
    const begin=vertices.length/3;
    const location=fixed?[a,r,h]:site(a,r,h,!tree);
    if(location){
      width*=location[2]/h;
      [a,r,h]=location;
    }
    const x=-r*sin(a),z=-r*cos(a);
    const lift=tree?.411:.318,lean=(rand()-.5)*.32*h;
    const px=(v,s)=>[x+cos(a)*(s+lean*v),lift+h*v,z-sin(a)*(s+lean*v)];
    function stem(start,end,w){
      for(const [u,v] of triangles){
        const p=v?end:start;
        const d=(u-.5)*w*(1.-v*.55);
        vertices.push(p[0]+d*cos(a),p[1],p[2]-d*sin(a));
        tone.push(-1,v);tex.push(0,0);
      }
    }
    if(tree){
      const joint=px(.29,.023*h*sin(a*74));
      stem(px(0,0),joint,.048*h);
      stem(joint,px(.65,0),.029*h);
    }
    const count=tree?7:3;
    for(let i=0;i<count;i++){
      const phi=i*2.4+tint*9.,f=i/count;
      const spread=width*f*(.65+.53*rand());
      const v=(tree?.79:.49)-f*(tree?.29:.19)+rand()*.127;
      const X=cos(phi)*spread,Z=sin(phi)*spread;
      const mid=px(v,X);
      mid[0]+=sin(a)*Z;mid[2]+=cos(a)*Z;
      if(tree&&i)stem(px(v*.59,0),mid,.014*h);
      const w=width*(tree?.49+.19*rand():.82);
      const height=h*(tree?.208+.085*rand():.612);
      const color=Math.max(.002,Math.min(.998,tint+.12*rand()-.06));
      for(let j=0;j<(tree?2:1);j++){
        const angle=a+(j?.91:-.51)+rand()*.56;
        const tip=(rand()-.5)*.81;
        for(const [s,t] of triangles){
          const offset=w*(s*2-1+(t-.5)*tip);
          vertices.push(mid[0]+cos(angle)*offset,mid[1]+height*(2*t-1),
            mid[2]-sin(angle)*offset+(t-.5)*w*.49);
          tone.push(color,.18+.51*v+.32*t);tex.push(s,t);
        }
      }
    }
    if(tree){
      // Distant crowns have individually rooted, staggered cross sections.
      // Keep the original three-dimensional branches in the weak-link profile.
      const gate=2*(1+Math.floor(tint*23));
      for(let i=begin;i<vertices.length/3;i++)tone[2*i+1]+=gate;
      for(let view=0;view<2;view++){
        const phi=a+(view?.71:-.48)+.17*sin(a*62+tint);
        const viewId=view+2*(tint>.47?1:0);
        // Four connected strips wrap around the branching axis. Both views
        // meet at the trunk. The upper crown opens toward the lake.
        for(let j=0;j<4;j++)for(let row=0;row<2;row++)for(const [u,v] of triangles){
          const t=row?.56+.44*v:.56*v;
          const s=(u+j)*.25,lateral=2*s-1;
          const outward=t*(1.-t)*4.;
          const twist=sin(19.*a+view*3.4+tint*7.1);
          const sideways=lateral*h*(.446+.22*tint)*(.92+.16*outward)
            +h*twist*(.066*outward+.035*t*lateral);
          const depth=h*(t*(.102-.23*lateral*lateral+.048*lateral*sin(a*23+view))
            +outward*(.17+.068*twist)*(1.-lateral*lateral));
          vertices.push(x+sideways*cos(phi)+depth*sin(phi)+lean*.63*t*cos(a),
            lift+h*(t*(1.16+.105*lateral*twist)-.044),z-sideways*sin(phi)+depth*cos(phi)-lean*.63*t*sin(a));
          tone.push(2+tint,viewId);tex.push(s,t);
        }
      }
    }
    // Consume the same seeded growth sequence at rejected sites to keep
    // the rest of the shoreline stable when one building changes.
    if(!location){
      vertices.length=begin*3;
      tone.length=tex.length=begin*2;
      return;
    }
    const external=tree&&field.plot(a,r,h,tint);
    for(let k=begin;k<vertices.length/3;k++)replaced.push(+external);
    const arc=arcs[Math.floor((1+a/(PI*2))*arcs.length)%arcs.length];
    for(let i=begin;i<vertices.length/3;i++)arc.push(i);
  }
  for(let j=0;j<66;j++){
    const center=(j+.74*rand())*PI/33;
    const density=.53+.26*sin(center*11)+.18*cos(center*19);
    for(let i=0;i<3+6*density;i++){
      const a=center+(rand()-.5)*.11;
      const h=(city?.91:1.12)*(.28+rand()**2*(.71+density));
      plant(a,57.91+rand()*.93,h,h*(.53+rand()*.61),rand()*.84,false);
    }
    for(let i=0;i<(city?2:4);i++){
      const a=center+(rand()-.5)*.112;
      const clear=cos(a-1.127)>.989||cos(a-.504)>.997||cos(a-.746)>.997;
      const back=i>0,r=back?65+rand()*2.4:58.5;
      if(!city&&!back&&clear)continue;
      const h=city?(back?2.2:1.32)+1.44*rand():
        (back?1.95+rand()*2.4+2.31*density:1.32+1.93*rand())*(clear?.48:1.);
      const tint=!city&&rand()<.12?.95:rand()*.79;
      plant(a,r,h,h*(.41+.34*rand()),tint,true);
    }
  }
  if(!city)for(const [a,h,width,tone] of headlands){
    plant(a,56.16,h,h*.51,tone,true,true);
    plant(a+.009,56.42,h*.24,width*.45,tone*.6,false,true);
    plant(a-.013,56.17,h*.16,width*.36,tone*.84,false,true);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
  g.setAttribute('shade',new THREE.Float32BufferAttribute(tone,2));
  g.setAttribute('replacement',new THREE.Uint8BufferAttribute(replaced,1));
  const m=new THREE.ShaderMaterial({uniforms:u,side:THREE.DoubleSide,alphaToCoverage:true,
    vertexShader:`
      varying vec3 p;
      varying vec2 leaf,twig;
      uniform float uTime,wet,snow;
      attribute vec2 shade;
      attribute float replacement;
      uniform float fieldReady;
      void main(){
        if(replacement*fieldReady>.5){gl_Position=vec4(2.,2.,2.,1.);return;}
        p=position;leaf=shade;twig=uv;
        float wave=position.z*.71+position.x*.64+uTime*1.31;
        float bend=uv.y*uv.y*(.77+.84*wet)*(1.-.6*snow);
        p.x+=bend*(.056*sin(wave)+.017*cos(2.21*wave+position.y));
        p.z+=bend*.027*sin(.86*wave);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 p;
      varying vec2 leaf,twig;
      uniform sampler2D grain,sprays,forestMap;
      uniform float forestGain,uCity,bankPass,coveragePhase;
      uniform float uNight,sunset,haze,autumn,spring,snow,daylightGain,cloud,wet;
      uniform vec3 sunDir;
      ${airShader}
      void main(){
        vec2 sprig=leaf;
        if(leaf.x>1.5){
          float phase=leaf.x-2.;
          // Change each individual tree at a different moment and keep
          // the same choice in the lake and reflection probes.
          if(forestGain<.04+.91*fract(floor(phase*23.)*.618))discard;
          float grid=textureSize(forestMap,0).x>1024?4.:2.;
          float id=leaf.y+(grid>2.?4.*floor(fract(phase*7.73)*4.):0.);
          vec2 tile=vec2(mod(id,grid),floor(id/grid));
          vec2 wind=sin(vec2(phase*29.+p.y*.97,phase*47.+dot(p.xz,vec2(.81,.51))));
          vec2 habit=texture2D(grain,p.xz*.052+p.y*vec2(.066,-.038)).rg;
          vec2 local=twig+(wind*(.056+.16*twig.y)+(habit-.5)*.27)*twig*(1.-twig);
          if(phase>.57)local.x=1.-local.x;
          vec4 baked=textureGrad(forestMap,(tile+local*.976+.012)/grid,dFdx(twig)*.81/grid,dFdy(twig)*.81/grid);
          float hole=texture2D(grain,p.xz*.119+p.y*.092).g;
          float width=clamp(.57*fwidth(baked.a),.036,.27);
          float cutoff=.254+.212*hole+.067*twig.y;
          // Keep the rectangular edge of densely baked crowns out of the sky.
          vec2 rim=min(twig,1.-twig);
          float contour=min(rim.x-.19*pow(abs(twig.y-.54),2.),rim.y);
          float feather=smoothstep(.004,.075+.09*hole,contour+.038*(habit.g-.5));
          float coverage=smoothstep(cutoff-width,cutoff+width,baked.a*feather);
          if(coverage<(coveragePhase>.0?coveragePhase:.19+.31*bankPass))discard;
          float sunward=dot(normalize(-p.xz),sunDir.xz);
          float canopyLight=.52+.75*twig.y+.17*sunward;
          float yaw=atan(-p.x,-p.z)+mix(-.48,.71,mod(leaf.y,2.));
          float right=dot(sunDir.xz,vec2(cos(yaw),-sin(yaw)));
          vec3 irradiance=baked.rgb*baked.rgb;
          float sideLight=mix(irradiance.r,irradiance.b,.5+(phase>.57?-.5:.5)*right);
          float skylit=.18+2.38*irradiance.g;
          float sunlit=.065+.54*irradiance.g+1.78*sideLight;
          float tips=smoothstep(.19,.66,baked.g+.24*hole);
          float fade=smoothstep(.09,.58,twig.y);
          float scatter=pow(max(.0,dot(normalize(p-cameraPosition),sunDir)),6.);
          vec3 tree=mix(vec3(.025,.072,.041),vec3(.142,.22,.065),phase);
          tree=mix(tree,vec3(.74,.32,.31),spring*smoothstep(.83,.96,phase));
          tree=mix(tree,mix(vec3(.33,.056,.008),vec3(.73,.32,.034),phase),autumn*(1.-.54*phase));
          tree=mix(tree,tree.g*mix(vec3(1.07,.78,.41),vec3(.59,.76,.46),phase),valleyAir.z*.64);
          tree=mix(tree,vec3(.063,.034,.021),1.-smoothstep(.16,.36,twig.y));
          tree=mix(tree,vec3(.68,.77,.85),snowCatch(p,baked.g*twig.y+.21*twig.y,snowBed.y,hole));
          tree*=mix(vec3(.76,.85,.93),vec3(1.15,1.08,.74),tips);
          vec3 fill=skyFill*skylit+beam*cloudGap(p)*daylightGain*sunlit*(.62+.24*sunward+.45*scatter);
          vec3 uplight=mix(vec3(.46,.169,.034),vec3(.055,.19,.37),uCity);
          fill+=uplight*uNight*(.18+1.34*irradiance.g)*(1.-.68*fade);
          vec3 c=tree*fill*canopyLight*(1.-.25*wet);
          c*=mix(vec3(.57,.68,.81),vec3(1.27,1.21,.96),smoothstep(.13,.85,.54*habit.x+.46*tips));
          c+=uplight*uNight*(.023+.043*hole)*tips*fade;
          c+=beam*vec3(.052,.082,.024)*scatter*tips*fade*daylightGain*(1.-snow)*(.45+.55*hole);
          gl_FragColor=vec4(airPath(c,p,0.),max(coverage,bankPass));
          return;
        }
        if(leaf.y>1.7){
          float gate=floor((leaf.y+.01)*.5);
          if(forestGain>=.04+.91*fract((gate-1.)*.618))discard;
          sprig.y-=2.*gate;
        }
        if(leaf.x<0.){
          gl_FragColor=vec4(airPath(vec3(.071,.047,.03)*(1.-.78*uNight),p,0.),1.);
          return;
        }
        float species=floor(leaf.x*2.99);
        vec4 branch=texture2D(sprays,(vec2(species,1.)+twig)*vec2(1./3.,.5),-.47);
        if(forestGain>.5){
          // A crop of the fine boughs gives a low hedge the same leaf
          // scale as the trees above it, including in the lake capture.
          float grid=textureSize(forestMap,0).x>1024?4.:2.;
          vec2 cell=floor(grid*fract(leaf.x*vec2(2.7,7.8)));
          vec2 tc=cell+vec2(.058+.87*twig.x,.325+.653*twig.y);
          vec4 canopyCrop=texture2D(forestMap,tc/grid,-.23);
          branch=vec4(vec3(.87*canopyCrop.g),canopyCrop.a);
        }
        vec2 loc=2.*twig-1.;
        float gaps=texture2D(grain,p.xz*.046+p.y*.041).r;
        float edge=length(loc)+.092*sin(7.*loc.x+leaf.x*11.)+.081*cos(6.*loc.y+leaf.x*21.);
        // A dense interior survives mip filtering. Resolve individual shoots
        // only near the silhouette, leaving fine gaps through to the roofs.
        float fine=texture2D(grain,p.xz*.193+p.y*.159).r;
        float edgeDist=min(.44+.34*branch.a+.33*gaps+.18*fine-edge,branch.a+.24*gaps-.076-.28*edge);
        float span=clamp(.52*fwidth(edgeDist),.035,.19);
        float mask=smoothstep(-span,span,min(edgeDist,3.6*(.93+.067*fine-max(abs(loc.x),abs(loc.y)))));
        if(mask<(coveragePhase>.0?coveragePhase:.19+.31*bankPass))discard;
        vec3 c=mix(vec3(.019,.053,.038),vec3(.166,.224,.061),leaf.x);
        c=mix(c,vec3(.68,.33,.32),spring*smoothstep(.8,.91,leaf.x)*(.47+.53*smoothstep(.59,.91,branch.g)));
        c=mix(c,vec3(.41,.104,.018),autumn*(1.-.72*leaf.x));
        c=mix(c,c.g*mix(vec3(.57,.71,.47),vec3(1.11,.83,.46),leaf.x),valleyAir.z*.64);
        c=mix(c,vec3(.69,.79,.87),snowCatch(p,sprig.y+loc.y*.19-.24,snowBed.y,sprig.y));
        vec3 normal=normalize(vec3(loc.x,loc.y+.31,.78));
        vec2 facing=normalize(-p.xz);
        vec3 canopy=vec3(facing.x*normal.z+facing.y*normal.x,normal.y,facing.y*normal.z-facing.x*normal.x);
        float key=max(.0,dot(canopy,sunDir))*cloudGap(p)*daylightGain;
        float scatter=pow(max(0.,dot(normalize(p-cameraPosition),sunDir)),5.);
        c*=sprig.y*(.31+.52*gaps+.71*branch.r+.69*fine);
        c*=diffuseSky(canopy)+beam*(key+.16*scatter);
        c+=beam*vec3(.042,.059,.015)*key*smoothstep(.47,.89,twig.y)*(1.-snow);
        c*=1.-.18*wet;
        c*=.59+.41*smoothstep(.46,1.47,p.y+.18*gaps);
        c+=uNight*sprig.y*(.012+.026*fine)*mix(vec3(.64,.22,.047),vec3(.08,.34,.57),uCity);
        gl_FragColor=vec4(airPath(c,p,0.),max(mask,bankPass));
      }`});
  dispose.push(g,m);
  return sectorMesh(g,m,arcs);
}

// The previous screen overlay could be sliced by the raised shoreline.
function snowFigure(b){
  function globe(x,y,z,r,h,tint,n=10){
    const at=(i,j)=>{
      const a=i*2*Math.PI/n,v=(j/7-.5)*Math.PI;
      return [x+r*Math.cos(v)*Math.cos(a),y+h*Math.sin(v),z+r*Math.cos(v)*Math.sin(a)];
    };
    for(let i=0;i<n;i++)for(let j=0;j<7;j++)
      b.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),tint,.76+.26*j/6);
  }
  globe(0,.29,0,.34,.36,0xf1f6ff,14);
  globe(0,.75,0,.249,.241,0xf7fbff,14);
  globe(0,.576,0,.278,.086,0xb01c2f);
  globe(0,.944,0,.259,.19,0xb42734);
  globe(0,.889,0,.276,.057,0xf9f4e7);
  globe(.071,1.128,0,.079,.078,0xf9f4e7);
  globe(0,.731,.254,.049,.042,0xff7d26,6);
  for(const sign of [-1,1]){
    globe(sign*.099,.792,.224,.024,.026,0x201b19,6);
    for(let j=0;j<4;j++)b.box(sign*(.298+j*.058),.4+j*.048,0,.078,.071,.039,0x644537);
  }
  b.box(.135,.299,.303,.092,.276,.059,0xb01c2f);
  for(const y of [.22,.386])globe(0,y,.332,.029,.033,0x352a26,6);
  const figure=b.mesh();
  figure.name='Winter snow figure';
  figure.position.set(-10.72,.017,.76);
  figure.rotation.y=.76;
  return figure;
}

// Low broken outcrops sit on the lake bed, with a dark wet foot and
// overlapping tilted caps. They share the quay draw and mirror pass.
function outcrops(b){
  let state=3856;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<45;i++){
    const far=i>=14;
    const angle=6.283*((far?i-14:i)+rand()*.81)/(far?31:14);
    const scale=far?1.42+rand():.31+.36*rand();
    for(let j=0;j<5;j++){
      const a=angle+(j-2)*scale*(far?.016:.066);
      const w=scale*(.31+.46*rand())*(1-.17*Math.abs(j-2));
      const r=far?57.55-w*.52:12.01+w*.34;
      const h=w*(.27+.48*rand()),tilt=rand()-.5;
      const point=(x,y,z)=>[x*Math.cos(a)-(r+z)*Math.sin(a),y,-x*Math.sin(a)-(r+z)*Math.cos(a)];
      const base=[],top=[],cap=point(.12*w,h,0);
      const tint=rand()<.38?0x727774:0x8a8277;
      for(let k=0;k<6;k++){
        const t=k*1.0472+rand()*.34;
        const x=w*Math.cos(t)*(.85+.39*rand()),z=.68*w*Math.sin(t);
        base.push(point(x,-.083,z));
        top.push(point((.52+.27*tilt)*x+.18*w,h*(.56+.27*rand()+tilt*x*.51/w),.57*z));
      }
      for(let k=0;k<6;k++){
        const n=(k+1)%6;
        b.quad(base[k],base[n],top[n],top[k],tint,.37+.22*rand());
        b.tri(top[k],top[n],cap,rand()<.26?0x657047:tint,.63+.27*rand());
      }
    }
  }
}

// Sections of reused coping at the waterline with low reed beds. A gap in
// front of the bridge preserves the view of the boat and the arch reflection.
function waterline(b){
  let state=182;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  for(const [a,len] of [[.432,3.1],[1.456,2.46],[2.3,4.7],[3.72,3.2],[4.49,2.1],[5.64,4.8]]){
    const point=(x,y,z)=>[x*Math.cos(a)-(11.62+z)*Math.sin(a),y,-x*Math.sin(a)-(11.62+z)*Math.cos(a)];
    let x=-len*.5;
    while(x<len*.5){
      const w=.38+rand()*.58,h=.096+rand()*.071,run=.4+.24*rand();
      const slab=(l,r,y,z,d,tint)=>{
        const v=point(l,y,z),u=point(r,y+.007,z),p=point(r,y,z+d),q=point(l,y+.007,z+d);
        b.quad(v,u,p,q,tint,.78+.32*rand());
        b.quad(v,u,point(r,-.02,z),point(l,-.02,z),tint,.57);
        b.quad(p,q,point(l,-.02,z+d),point(r,-.02,z+d),tint,.49);
        b.quad(v,q,point(l,-.02,z+d),point(l,-.02,z),tint,.52);
        b.quad(u,p,point(r,-.02,z+d),point(r,-.02,z),tint,.61);
      };
      slab(x,x+w,h,-.14,run,0x8b8b77);
      slab(x,x+w,h*.62,run-.14,.33,0x596050);
      x+=w+.009;
    }
    for(let j=0;j<68;j++){
      const l=rand(),q=len*(l-.5),r=.59+.39*rand(),mass=.21+.79*Math.pow(Math.cos(l*6.7),4);
      const h=mass*(.31+.51*rand());
      for(let i=0;i<6;i++){
        const dx=rand()*.12-.06,dz=rand()*.13;
        const curve=.062+.22*rand();
        const at=(v,w)=>point(q+dx+v*v*(dx*4+curve)+w,.024+h*(v-.33*v**3)*(.71+i*.073),r+dz+dz*v);
        const tint=i%2?0x749044:0x496b38;
        const shade=.85+.49*rand();
        b.quad(at(0,-.007),at(0,.007),at(.62,.011),at(.62,-.011),tint,shade*.74);
        b.tri(at(.62,-.011),at(.62,.011),at(1.1,0),tint,shade);
      }
      if(j%5===0){
        const tip=(t,w)=>point(q+.065*t*t+w,h*t+.04,r+.03*t);
        b.quad(tip(0,-.004),tip(0,.004),tip(1,.004),tip(1,-.004),0x8b945a);
        b.quad(tip(.8,-.009),tip(.8,.009),tip(1,.016),tip(1,-.008),0x977047);
      }
    }
  }
}
// A cable-stayed footbridge forms a third, nearer layer between the two
// shores. The side spans land on the revetment. The camera sees the same
// tapered mast, guys and walkway as the lake mirror and the paint probe.
function sailBridge(b){
  const {sin,cos,PI}=Math,az=.521,depth=45.6,end=35.88;
  const at=(x,y,z=0)=>[x*cos(az)-(depth-z)*sin(az),y,-x*sin(az)-(depth-z)*cos(az)];
  const h=x=>2.56+1.04*cos(PI*x/end)-.68*Math.pow(x/end,6);
  const edge=(x,dy,z)=>at(x,h(x)+dy,z);
  const V=THREE.Vector3;
  const up=new V(0,1,0),right=new V(1,0,0);
  function strut(a,c,r,s,color,gain=1,n=6){
    const A=new V(...a),B=new V(...c),d=B.clone().sub(A).normalize();
    const X=new V().crossVectors(d,Math.abs(d.y)>.9?right:up).normalize(),Y=new V().crossVectors(X,d);
    const p=(base,j,r)=>base.clone().addScaledVector(X,r*cos(j*PI*2/n)).addScaledVector(Y,r*sin(j*PI*2/n)).toArray();
    for(let j=0;j<n;j++)b.quad(p(A,j,r),p(A,j+1,r),p(B,j+1,s),p(B,j,s),color,gain);
  }
  const bottom=.36;
  for(let i=0;i<100;i++){
    const x=end*(i/50-1),y=end*((i+1)/50-1);
    b.quad(edge(x,0,-.94),edge(y,0,-.94),edge(y,0,.94),edge(x,0,.94),0x75848a);
    b.quad(edge(x,-bottom,-.86),edge(y,-bottom,-.86),edge(y,-bottom,.86),edge(x,-bottom,.86),0x263449);
    for(const side of [-1,1]){
      const strip=(z,d,e,color,gain)=>b.quad(edge(x,d,z*side),edge(y,d,z*side),edge(y,e,z*side),edge(x,e,z*side),color,gain);
      strip(.86,-bottom,0,0x576377,.79);
      strip(.944,-.13,.044,0x8996a5,1.);
      strip(.949,-.12,-.071,0xffc688,i%9===0?1:2.16);
      strip(.92,.386,.413,0xc6b7a7,.94);
      if(i%2===0)strut(edge(x,0,.912*side),edge(x,.4,.912*side),.024,.019,0x7b90a2);
    }
  }
  for(const x of [-34.1,-27.8,-20.8,0,18.42,26.65,33.7]){
    strut(at(x,-.38),at(x,.39),.81,.79,0x465976,1,10);
    strut(at(x,.33),at(x,.42),.81,.76,0x94b2bc);
    strut(at(x,.4),edge(x,-.31,0),.46,.29,0x9a9d9b,1,9);
    for(const sign of [-1,1])strut(at(x,.49),edge(x+sign*.93,-.24,0),.193,.137,0x617688);
  }
  const mast=(t,side,z=0)=>at(2.28*t*t+.43*sin(PI*t),.32+11.21*t,side*(.079+1.28*(1.-t)**1.37)+z);
  for(const side of [-1,1]){
    for(let j=0;j<26;j++){
      const t=j/26,T=(j+1)/26,r=.32-.23*t;
      strut(mast(t,side),mast(T,side),r+.01,r,0xc7c7bf,1.02,9);
      strut(mast(t,side,r),mast(T,side,r-.009),.037,.037,0xabe1ff,1.82);
    }
    for(const s of [-1,1])for(let k=0;k<12;k+=2){
      const x=s*(4.65+1.256*k);
      const t=.486+.042*k;
      const heel=edge(x,.126,.91*side),crown=mast(t,side);
      strut(edge(x,-.13,.925*side),heel,.065,.052,0xa7a196);
      // Reflective stainless steel strands with discreet sodium uplights.
      strut(heel,crown,.026,.018,side>0?0xfbe4c0:0xa6c4d5,side>0?1.26:.83,4);
    }
  }
  strut(mast(1,1),at(2.28,11.74),.073,.047,0xff4621,3);
  const deck=b.mesh();deck.name='Sail footbridge';
  return deck;
}

function promenade(b,city){
  if(!city){outcrops(b);waterline(b)}
  const point=(a,r,y)=>[-r*Math.sin(a),y,-r*Math.cos(a)];
  const n=144;
  for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n,d=(i+1)*2*Math.PI/n;
    const rock=city?0x6a8090:0xa19c91;
    const front=(r,y,h,c,g=1)=>b.quad(point(a,r,y),point(d,r,y),point(d,r,h),point(a,r,h),c,g);
    // Support both traffic lanes on a low causeway, below the railway.
    if(city){
      for(const [r,R,y,c] of [[51.99,54.01,1.,0x374251],[52.98,53.02,1.004,0xbed6dc],[51.94,52.01,1.106,0x8ab1c8]]){
        b.quad(point(a,r,y),point(d,r,y),point(d,R,y),point(a,R,y),c);
      }
      front(51.95,.77,1.106,0x485770);
      front(51.94,.831,.858,0x89e9ff,1.27);
      if(i%3===1){
        const [x,,z]=point(a,53,0);
        b.box(x,-.05,z,.59,.83,.59,0x415068);
        b.box(x,.62,z,.98,.16,.98,0x293749);
      }
    }
    // The distant revetment keeps buildings and pilings rooted to the bank.
    front(57.5,0,.38,city?0x364860:0x5f6158,.8+.21*Math.sin(i*3.5));
    // The inner kerb and planting bed catch the contact shade below shrubs.
    b.quad(point(a,57.68,.505),point(d,57.68,.505),point(d,59.3,.506),point(a,59.3,.506),
      city?0x304349:0x494735,.67+.21*Math.cos(a*32));
    front(57.49,0,.158,city?0x163344:0x383e2e);
    if(i%7!==1){
      const r=57.47;
      front(r,.16,.29,city?0x273b52:0x64614b,.82+.15*Math.sin(i));
      if(city&&i%5===0)front(r-.017,.27,.31,0x55e9ff,1.64);
    }
    front(57.48,.38,.49,rock);
    b.snowLip(point(a,57.475,.488),point(d,57.475,.488),.106);
    b.snowLip(point(a,11.611,.022),point(d,11.611,.022),.043);
    b.quad(point(a,57.5,.49),point(d,57.5,.49),point(d,city?99:67,.49),point(a,city?99:67,.49),rock);
    b.quad(point(a,11.62,.023),point(d,11.62,.023),point(d,12,.067),point(a,12,.067),rock,.79+.09*Math.sin(i*2.47));
    front(11.62,GROUND,.024,rock);
    if(city?(i%9!==1||i===28):![1,13,23,36,48,59,68,82,94,119,130].includes(i))continue;
    const [x,,z]=point(a,11.48,0);
    b.mound(x,z,city?.472:.68);
    if(city){
      b.box(x,.017,z,.184,.58,.184,0x31465a);
      b.box(x,.51,z,.195,.09,.195,0x55e9ff,2.3);
      b.box(x,.61,z,.21,.035,.21,0x586880);
      b.drift(x,.645,z,.21,.21);
    }else{
      b.box(x,.017,z,.38,.095,.38,0x817f79);
      b.box(x,.11,z,.17,.28,.17,0x8d877d);
      b.box(x,.39,z,.36,.061,.36,0x847b6c);
      b.box(x,.45,z,.235,.22,.235,0xffb958,1.96);
      for(const dx of [-.13,.13])for(const dz of [-.13,.13])b.box(x+dx,.45,z+dz,.026,.23,.026,0x5c5044);
      for(let k=0;k<4;k++){
        const rim=j=>[x+.34*Math.sin(j*Math.PI/2+.78),.69,z+.34*Math.cos(j*Math.PI/2+.78)];
        b.tri(rim(k),rim(k+1),[x,.848,z],0x525856);
      }
      b.box(x,.82,z,.07,.115,.07,0x79756b);
      b.drift(x,.935,z,.075,.075,0,.027);
    }
  }
  return b.mesh();
}

const trackRadius=61,railHeight=7.26;
function rail(a){
  return [1.57*Math.sin(a*2-.77)+.89*Math.sin(a*4+.92),.56*Math.sin(3*a+1.43)+.27*Math.cos(4*a-.22)];
}
function viaduct(b){
  // Use the same horizontal and vertical alignment for every flange, pier and car.
  const n=192,step=2*Math.PI/n;
  for(let j=0;j<n;j++){
    const at=(i,y,r=trackRadius)=>{
      const a=i*step,[dr,dy]=rail(a);
      return [-(r+dr)*Math.sin(a),y+dy*Math.min(1,y/2.3),-(r+dr)*Math.cos(a)];
    };
    function band(y,h,r,c,k=1){
      b.quad(at(j,y,r),at(j+1,y,r),at(j+1,y+h,r),at(j,y+h,r),c,k);
    }
    // A soffit, service walkway and expansion joints give the train
    // line thickness at grazing angles, including from below the deck.
    const bottom=railHeight-.35;
    b.quad(at(j,bottom,60.61),at(j+1,bottom,60.61),at(j+1,bottom,61.39),at(j,bottom,61.39),0x273440);
    band(bottom,.35,60.61,0x4b6480);
    band(bottom+.017,.048,60.55,0x21354b);
    band(railHeight-.033,.051,60.575,0xb1c4ca);
    b.snowLip(at(j,railHeight+.017,60.567),at(j+1,railHeight+.017,60.567),.084);
    b.quad(at(j,bottom+.013,60.52),at(j+.02,bottom+.013,60.52),at(j+.02,railHeight,60.52),at(j,railHeight,60.52),0x293847);
    band(railHeight-.14,.045,60.58,0x58bbfd,1.86);
    // Slung drainage run, inspection landings, joint covers and cable trays.
    // Each follows the deck radius and the same vertical curve as the train.
    band(bottom-.053,.041,60.699,0x7a8c92);
    band(bottom+.12,.023,60.572,0x0e1e34);
    const plate=(l,r,y,h,z,tint,gain=1)=>b.quad(at(j+l,y,z),at(j+r,y,z),at(j+r,y+h,z),at(j+l,y+h,z),tint,gain);
    for(let k=0;k<4;k++)plate(.25*k,.25*k+.023,bottom-.046,.185,60.56,0x445565);
    if([23,24,35,36,47,48,57,58,72,73,82,83].includes(j)){
      plate(0,1,6.71,.097,60.28,0x56677a);
      plate(0,1,6.75,.024,60.25,0xbb9153);
      plate(0,1,7.09,.035,60.26,0x939594);
      for(let k=0;k<6;k++)plate(k/6,k/6+.016,6.73,.383,60.24,0x83909a);
      for(const f of [.1,.92])b.quad(at(j+f,6.72,60.27),at(j+f,6.79,60.27),at(j+f,6.93,61.13),at(j+f,6.864,61.13),0x475365);
    }
    if(j%6===0){
      b.quad(at(j-.54,6.79,60.7),at(j+.54,6.79,60.7),at(j+.54,6.87,60.7),at(j-.54,6.87,60.7),0xffca94,1.97);
    }
    b.quad(at(j,railHeight,60.6),at(j+1,railHeight,60.6),at(j+1,railHeight,61.4),at(j,railHeight,61.4),0xbecdd9);
    if(j%6===0){
      // Solid anchor piers alternate with the lighter Y-shaped trestles.
      // Model the section in the round so its edge turns away from the sun.
      if([24,48,72].includes(j)){
        const sections=[[0,.42,.59],[.74,.35,.53],[.92,.24,.45],[4.31,.159,.31],
          [5.82,.199,.39],[6.17,.31,.43],[6.45,.63,.46],[6.78,.79,.49]];
        const vertex=([y,w,d],i)=>at(j+w*Math.cos(i*Math.PI/8),y,61+d*Math.sin(i*Math.PI/8));
        for(let q=1;q<sections.length;q++)for(let i=0;i<16;i++){
          const a=sections[q-1],c=sections[q];
          b.quad(vertex(a,i),vertex(a,i+1),vertex(c,i+1),vertex(c,i),q===2||q===7?0x394b63:0x778b9c);
        }
        for(const s of [-1,1]){
          const x=s*.13;
          plate(x-.02,x+.02,.91,5.33,60.629,0x2c3945);
          plate(x-.009,x+.009,1.12,4.86,60.616,0x9bc6dd,1.95);
        }
        for(let k=0;k<14;k++)plate(-.091,.092,1.26+k*.329,.037,60.57,0x495f71);
        plate(-.71,.71,6.65,.086,60.49,0x9b9f9d);
        plate(-.73,.73,6.81,.073,60.53,0x344158);
        continue;
      }
      for(const [lo,hi,a,c] of [[0,2.83,.16,.11],[2.83,railHeight-.34,.11,.225]]){
        b.quad(at(j-a,lo),at(j+a,lo),at(j+c,hi),at(j-c,hi),0x82919c);
        const bracket=(x,y,z)=>at(j+x,y,z);
        if(lo>0){
          for(const dir of [-1,1]){
            b.quad(bracket(dir*.075,4.32,60.94),bracket(dir*.075,4.87,60.94),bracket(dir*.886,6.76,60.94),bracket(dir*1.06,6.76,60.94),0x57697e);
            b.quad(bracket(dir*.1,4.57,60.92),bracket(dir*.1,4.61,60.92),bracket(dir*.916,6.76,60.92),bracket(dir*.945,6.76,60.92),0xffcb8f,1.63);
          }
          for(let f=0;f<6;f++)b.quad(bracket(-.15,3+f*.54,60.93),bracket(.15,3+f*.54,60.93),bracket(.15,3.055+f*.54,60.93),bracket(-.15,3.055+f*.54,60.93),0x303749);

          b.quad(bracket(-.78,6.72,60.75),bracket(.78,6.72,60.75),bracket(.78,6.87,60.75),bracket(-.78,6.87,60.75),0x6f8193);
        }else{
          b.quad(bracket(-.39,0,60.65),bracket(.39,0,60.65),bracket(.32,.85,60.65),bracket(-.32,.85,60.65),0x485361);
        }
        b.quad(at(j-a,lo,60.98),at(j-a+.024,lo,60.98),at(j-c+.024,hi,60.98),at(j-c,hi,60.98),0x6cd9ff,1.87);
        b.quad(at(j-a,lo,61.46),at(j-a,lo),at(j-c,hi),at(j-c,hi,61.46),0x37425a);
      }
    }
  }
  return b.mesh();
}

function express(b){
  for(let k=0;k<5;k++){
    const x=-k*5.6;
    // Break the sill into nine bays so that even the centre panes clear it on bends.
    for(let j=-4;j<=4;j++){
      const u=x+j*.605;
      b.box(u,.01,0,.605,.86,.856,0x94a3b6);
      b.box(u,.82,0,.605,.11,.716,0xb6cad9);
      b.box(u,.309,.432,.605,.443,.017,0x132134);
      b.box(u,.12,.44,.605,.057,.018,0xe7532b,1.56);
      b.box(u,.792,.428,.605,.016,.028,0xffd29f,2.15);
      if(j%3===1||j===-2)b.box(u,.928,0,.56,.064,.48,0x536176);
    }
    for(const dx of [-2.48,2.48])b.box(x+dx,.02,.45,.036,.76,.02,0x34415a);
    for(const dx of [-1.78,1.78])b.box(x+dx,-.06,.32,.63,.17,.144,0x102233);
    if(k>0)b.box(x+2.802,.08,0,.175,.715,.655,0x0f1625);
  }
  for(const z of [-.43,.43]){
    b.tri([2.7,.02,z],[4.16,.02,z],[2.7,.88,z],0xbdd3e5);
    b.tri([2.71,.39,z+.01],[3.45,.39,z+.01],[2.71,.8,z+.01],0x243953);
  }
  b.quad([2.7,.88,-.43],[2.7,.88,.43],[4.16,.02,.43],[4.16,.02,-.43],0xdde5f4);
  b.box(3.89,.076,.4,.21,.09,.1,0xfff7c7,3);
  return b.mesh();
}

// Cache transverse sections. All the windows and bodywork follow the same
// survey line including the bank and the varying elevation at the tail.
function onRails(vessel){
  const sections=new Map(),buffers=[];
  vessel.traverse(obj=>{
    const p=obj.geometry.attributes.position;
    p.setUsage(THREE.DynamicDrawUsage);
    obj.frustumCulled=false;
    buffers.push(p);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i);
      if(!sections.has(x))sections.set(x,[]);
      sections.get(x).push([p,i,p.getY(i),p.getZ(i)]);
    }
  });
  return a=>{
    const [bend,rise]=rail(a),r0=.6*(trackRadius+bend);
    vessel.rotation.y=a;
    vessel.position.set(-r0*Math.sin(a),.675*(railHeight+rise),-r0*Math.cos(a));
    for(const [x,points] of sections){
      const delta=x*.94/36.6,[dr,dy]=rail(a-delta);
      for(const [p,i,y,z] of points){
        const r=.6*(trackRadius+dr)-.94*z;
        p.setXYZ(i,r*Math.sin(delta)/.94,y+(dy-rise)*.675/.94,(r0-r*Math.cos(delta))/.94);
      }
    }
    for(const p of buffers)p.needsUpdate=true;
  };
}

function border(b,city){
  let seed=3281;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const polar=(a,r,y)=>[r*Math.cos(a),y,r*Math.sin(a)];
  const bed=a=>Math.sin(5*a+.53)+.46*Math.cos(9*a);
  const width=a=>.39*THREE.MathUtils.smoothstep(bed(a),.13,.72)*(.9+.11*Math.sin(27*a));
  for(let i=0;i<160;i++){
    const a=i*Math.PI/80,d=a+Math.PI/80;
    if(city){
      // Flush brushed-steel edging with a recessed luminous channel.
      const ring=(inner,outer,y,h,color,gain=1,end=d)=>{
        b.quad(polar(a,inner,y),polar(end,inner,y),polar(end,outer,h),polar(a,outer,h),color,gain);
      };
      ring(5.53,5.57,GROUND,.039,0x627381);
      ring(5.57,5.68,.039,.039,0x2b3e53,1,d-.00095);
      ring(5.68,5.69,.039,.021,0x0d202f);
      ring(5.69,5.75,.021,.021,0x468ab4,1.07,d-.0024);
      ring(5.75,5.77,.021,.04,0x9fbbcb);
      ring(5.77,5.86,.04,GROUND,0x47556b,1,d-.00095);
      continue;
    }
    // Small, irregular drifts of grass beyond the vehicle footprint.
    const wa=width(a),wd=width(d);
    if(wa+wd<.001)continue;
    // Clumps share a root, but fan out and curl in different directions.
    // Keep the soil inside the grass so its silhouette follows individual blades.
    b.quad(polar(a,6.58-wa*.61,.019),polar(d,6.58-wd*.61,.019),polar(d,6.58+wd*.61,.019),polar(a,6.58+wa*.61,.019),0x353723);
    // Damp stones and rosettes interrupt the bare strip at less common
    // viewing angles. Roots sit on the paving, not below the ground plane.
    const weight=(wa+wd)*1.28;
    if(weight>.14){
      const t=a+.02,r=6.58+(rand()-.5)*.4;
      const [x,,z]=polar(t,r,0);
      const s=(.055+rand()*.154)*weight;
      const stone=(k,v)=>{
        const phi=k*Math.PI/3+t;
        const r=s*(1-.37*v)*(.93+.13*Math.cos(3*phi+t*51));
        return [x+r*Math.cos(phi),.018+s*v*(.55+.16*Math.sin(phi+13*t)),z+r*Math.sin(phi)];
      };
      for(let k=0;k<6;k++){
        const p=stone(k,1),q=stone(k+1,1);
        b.quad(stone(k,0),stone(k+1,0),q,p,0x655841,.81);
        b.tri(p,q,[x,.018+s*.69,z],i%3?0x797653:0x827261,.82);
      }
      for(let j=0;j<3;j++){
        const [X,,Z]=polar(t+.024*rand(),r+.49*(rand()-.5),0);
        const len=(.16+.32*rand())*weight*(.75+.28*Math.sin(51*t));
        for(let k=0;k<6;k++){
          const phi=k*2.4+1.4*rand(),dx=Math.sin(phi),dz=Math.cos(phi);
          const h=len*(.7+.4*rand()),ext=h*(.33+.48*rand());
          const tone=k%3?0x60833a:0x749351;
          const radius=.034+.021*Math.cos(2.73*phi);
          const point=(f,u)=>{
            const width=h*radius*u*Math.max(.012,Math.sin(Math.PI*f)**.74);
            const offset=ext*(.32*f+.68*f*f);
            const h0=h*(f*1.21-(.66+.27*ext/h)*f*f);
            return [X+dx*offset+dz*width,.014+h0+.84*width*Math.sin(phi+3.7*f),Z+dz*offset-dx*width];
          };
          for(let n=0;n<5;n++){
            const l=n/5,t=(n+1)/5;
            b.tri(point(l,-1),point(l,1),point(t,-1),tone,.39+.56*t,1);
            b.tri(point(t,-1),point(l,1),point(t,1),tone,.39+.61*t,1);
          }
        }
      }
    }
    for(let j=0;j<Math.ceil(11*(wa+wd));j++){
      const theta=a+rand()*.03927,r=6.58+(rand()-.5)*2.26*width(theta);
      const h=(.08+.23*rand())*(.48+width(theta)*1.34);
      const tuft=.72+.28*Math.cos(theta*59.+Math.sin(theta*16.)*2.);
      const [x,,z]=polar(theta,r,.017);
      let v;
      for(let k=0;k<3;k++){
        const phi=theta+2.4*k+rand(),dx=Math.sin(phi),dz=Math.cos(phi);
        const lean=(.14+rand()*.84)*h,span=.003+rand()*.007;
        const tip=h*(.73+.57*rand())*tuft+.018;
        const foot=[x+dz*span,GROUND,z-dx*span],base=[x-dz*span,GROUND,z+dx*span];
        // A bent ribbon is broad at the base with a twisting, tapered tip.
        const bend=.29*lean+.016,side=span*(.64+.28*Math.sin(phi*3.));
        const mid=[x+bend*dx+dz*side,tip*.73,z+bend*dz-dx*side];
        const fold=[x+bend*dx-dz*side,tip*.74,z+bend*dz+dx*side];
        const end=[x+lean*dx+.019,tip,z+lean*dz];
        const shade=.47+.41*rand(),hue=k===2&&j%3===1?0xa39655:tuft>.81?0x597436:0x799342;
        b.tri(foot,base,mid,hue,shade,1);
        b.tri(mid,base,fold,hue,shade*1.1,1);
        b.tri(mid,fold,end,hue,shade*1.26,1);
        v=end;
      }
      if(rand()<.21){
        for(let k=0;k<5;k++){
          const p=k*1.257;
          const tip=t=>[v[0]+.023*Math.cos(t),v[1]+.012*Math.sin(t)+.014,v[2]+.015*Math.sin(t)];
          b.tri(v,tip(p),tip(p+.87),j%8?0xffc7c9:0xffedbf,1,1);
        }
      }
    }
  }
  return b.mesh();
}

// Runs in a dedicated worker using the same builders as the synchronous fallback.
export function buildShoreParcel(scope){
  let city,received=false,release;
  const ready=new Promise(r=>release=r);
  scope.onmessage=async({data})=>{
    if('wood' in data){release(data.wood);return}
    if(received)return;
    received=true;city=data.city;
    try{
      const u={},resources=[],add=batch(u,resources);
      const clay=city?null:clayRoofs(u,resources);
      const blocks=district(city,u,resources,null,terraceDetails(add),clay);
      const glass=city?curtainGlass(u,resources):null;
      const frame=city?skyline(add,glass):add.mesh();
      const [packed,transfer]=packDistrict([blocks,frame,(glass||clay).finish()],u);
      scope.postMessage({district:packed},transfer);
      const wood=await Promise.race([ready,new Promise(r=>setTimeout(()=>r(null),1400))]);
      if(!wood){scope.postMessage({done:true});return}
      const [trees,buffers]=growOffscreen(city,wood);
      scope.postMessage({trees,done:true},buffers);
    }catch(e){scope.postMessage({done:true,error:String(e)})}
  };
}
export function shoreModels(group,u,city,dispose,url){
  const root=new THREE.Group(),wild=new THREE.Group();
  wild.name='Live wildlife';root.add(wild);
  const field=fieldPlanting(city,u,dispose);
  const bounce=bankLight(u,dispose);
  const transfer=indirectDetail(city,u);
  const shade=bankShadow(city,u,dispose);
  const mountains=ridgeShadow(city,u,dispose);
  let crags,range,stoneData,scans,landmarks,loading,forestMaterial,retry=0;
  const exposures=[],extensions=[];
  const interim=[];
  u.survey={value:0};u.coveragePhase={value:0};
  let retired=false;
  dispose.push({dispose(){retired=true}});
  function dress(){
    if(!range||!stoneData||scans)return;
    scans=range.dress(stoneData);
    dispose.push(scans.geometry);
    bankObject(scans);
    recorded=-1;face=0;stamp=last=-Infinity;
  }
  u.quarryReady={value:0};
  async function extraRelief(forestMaterial){
    const resources=[];
    try{
      const faces=await rockFaces(u,resources,forestMaterial);
      if(u.snapshot)await u.snapshot;
      if(!retired){
        dispose.push(...resources);
        faces.forEach(bankObject);
        for(const f of faces)if(f.geometry.attributes.radiance)exposures.push(f);
        u.quarryReady.value=faces.length/2;
        recorded=-1;face=0;stamp=last=-Infinity;
        return;
      }
    }catch(error){
      console.warn('Retaining base cliffs',error);
    }
    resources.forEach(item=>item.dispose());
  }
  // Start the height-field worker independently of district packing.
  // Registration still occurs in build order, once the sectors exist.
  let survey;
  function readSurvey(){
    if(survey)return survey;
    const resources=[];
    return survey=valley(u,resources).then(pair=>({pair,resources}),err=>{
      resources.forEach(t=>t.dispose());survey=null;throw err;
    });
  }
  function primeSurveys(){
    if(!city&&!range)readSurvey().catch(()=>{});
    field.prefetch();
  }
  function ensureRelief(){
    if(city||retired||u.quarryReady.value||navigator.connection?.saveData)return;
    if(loading)return loading;
    if(performance.now()<retry)return;
    if(!built)build();
    // The first still and the reveal share a single preparation. A network
    // retry for a missing shell must not reinstall the entire valley.
    return loading=terrainUpgrade().finally(()=>{loading=null});
  }
  async function terrainUpgrade(){
    try{
      if(!range){
        const {pair:[land,forest],resources}=await readSurvey();
        survey=null;
        if(u.snapshot)await u.snapshot;
        if(retired){resources.forEach(t=>t.dispose());return}
        dispose.push(...resources);
        for(const item of interim)item.visible=false;
        range=land;forestMaterial=forest.material;
        bankObject(land);bankObject(forest);dress();
        u.survey.value=1;recorded=-1;face=0;stamp=-Infinity;
      }
      await extraRelief(forestMaterial);
      if(!u.quarryReady.value)retry=performance.now()+45000;
    }catch(e){
      retry=performance.now()+45000;console.warn('Retaining fallback relief',e);
    }
  }
  const shadeTrees=canopyShadow(u,dispose);
  const detail=shoreAssets(group,u,city,dispose,canopy=>{
    trees?.upgrade(canopy);
    stamp=-Infinity;
  },rock=>{
    stoneData=rock;
    if(range){dress();return}
    crags=terrain.outcrops(rock,sectorMesh);
    interim.push(crags,bankObject(crags));
  });
  let figure,companion,blocks,terrain,trees,probe,stamp=-Infinity,seasonKey;
  // Four narrow perspective views of the actual skyline. Keep moving lamps,
  // trees and the vehicle out of the static distant capture.
  // Two 672 x 280 strips per view fit in the previous single 960 x 400
  // budget. Keep the published colour and parallax depth in sync while
  // building the next four directions. Preserve the original 2.4 aspect.
  const panorama=new THREE.Group(),side=672,height=280;
  const lensCam=new THREE.PerspectiveCamera(2*Math.atan(height/side)*180/Math.PI,side/height,5,205);
  lensCam.position.y=.98;
  let atlas,published,face=0,pending=-1,since=0,recorded=-1;
  u.oppositeBank={value:null};u.bankRange={value:null};
  u.bankReflect={value:0};
  // Single-sample probes store opaque hits. Only the multisampled main
  // view can convert a fractional leaf edge into subpixel depth coverage.
  u.bankPass={value:0};
  function captureBanks(renderer,car,still,now){
    const key=2147483648*Math.round(u.snowBed.value.w*12)+Math.round(u.uNight.value*8)+16*Math.round(u.sunset.value*8)
      +256*Math.round(u.snow.value*8)+4096*Math.round(u.autumn.value*8)
      +65536*Math.round(u.spring.value*8)+1048576*Math.round(u.cloud.value*8)
      +16777216*Math.round(u.haze.value*8)+268435456*(+(u.cragGain.value>=1)+2*(u.surfaceGain.value>=1));
    if(!atlas){
      atlas=new THREE.WebGLRenderTarget(side*4,height,{
        type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,
        depthTexture:new THREE.DepthTexture(side*4,height,THREE.UnsignedShortType)
      });
      atlas.scissorTest=true;
      dispose.push(atlas);
    }
    const lightKey=key+2**46*(u.gardenReady?.value||0)+2**40*(Math.round(7*u.sunDir.value.x)+16*Math.round(7*u.sunDir.value.z))+4294967296*(+(u.transferGain.value===1)+2*(u.forestGain.value===1)+4*(u.roomGain.value===1)+8*u.skyMode.value+16*u.survey.value+32*(+(u.cyclesGain.value===1)));
    if(lightKey!==pending){pending=lightKey;since=now}
    // Avoid baking lightning or fireworks into persistent paint highlights.
    if(still||(!face&&lightKey!==recorded&&(!published||now-since>170))){
      face=4;recorded=lightKey;
    }
    if(face){
      const prev=renderer.getRenderTarget(),level=renderer.getActiveMipmapLevel(),slice=renderer.getActiveCubeFace();
      const flash=u.flash.value,previous=u.bankGI.value;
      const before=u.oppositeBank.value,range=u.bankRange.value;
      try{
        // Capture only the first bounce. Never feed a previous bake into itself.
        u.bankGI.value=null;
        // The atlas must never be read while attached for drawing. Capture
        // the direct radiance only and sample it later in the glass pass.
        u.oppositeBank.value=null;u.bankRange.value=null;u.bankReflect.value=0;
        u.flash.value=0;
        do{
          const i=4-face;
          lensCam.rotation.y=-i*Math.PI*.5;
          atlas.viewport.set(i*side,0,side,height);
          atlas.scissor.copy(atlas.viewport);
          renderer.setRenderTarget(atlas);
          u.bankPass.value=1;
          renderer.render(panorama,lensCam);
          face--;
        }while(still&&face);
        if(face===0)bounce(renderer,atlas.texture);
      }finally{
        u.bankPass.value=0;
        if(!u.bankGI.value)u.bankGI.value=previous;
        u.oppositeBank.value=before;u.bankRange.value=range;u.bankReflect.value=+!!before;
        u.flash.value=flash;
        renderer.setRenderTarget(prev,slice,level);
      }
      if(!face)[published,atlas]=[atlas,published];
    }
    if(published){
      u.oppositeBank.value=published.texture;u.bankRange.value=published.depthTexture;u.bankReflect.value=1;
      car.banksMap.value=published.texture;car.bankDistances.value=published.depthTexture;
      car.bankReady.value=true;
    }
  }
  function bankObject(obj){
    root.add(obj);
    obj.userData.bankShell=!city&&obj.isMesh&&!obj.material.transparent;
    const copy=obj.clone(false);
    copy.onBeforeRender=obj.onBeforeRender;
    if(obj.bankGeometry)copy.geometry=obj.bankGeometry;
    panorama.add(copy);
    return copy;
  }
  const receivers=new THREE.Group();
  function captureGrove(renderer,car,still,lean=false){
    if(root.visible){
      mountains(renderer,range||terrain,range?scans:crags,still,exposures);
      shade(renderer,blocks,structure,still,extensions);
    }
    shadeTrees(renderer,trees,car,still);
    car.probeWeight.value=0;
    car.banksMap.value=null;car.bankDistances.value=null;
    car.bankReady.value=false;
    car.bankGI.value=null;
    if(!trees?.visible)return;
    const now=performance.now();
    captureBanks(renderer,car,still,now);
    car.bankGI.value=u.bankGI.value;
    if(!car.root.visible||!car.modelGroup.visible)return;
    if(!probe){
      probe=localProbe(lean?256:320);
      dispose.push(probe);
    }
    const key=Math.round(u.spring.value*3)+4*Math.round(u.autumn.value*3)+16*Math.round(u.snow.value*3)
      +64*Math.round(u.uNight.value*3)+256*Math.round(u.sunset.value*3)+1024*u.propVersion.value+1048576*Math.round(u.snowBed.value.y*10);
    const cadence=u.slow?1460:lean?1280:Math.max(620,1170-390*u.flow.value.z);
    if(still||key!==seasonKey||probe.working||now-stamp>cadence){
      receivers.children.push(trees,root.userData.localSet);
      const flash=u.flash.value;
      try{
        u.flash.value=0;
        if(probe.capture(renderer,receivers,key,still)){
          stamp=now;seasonKey=key;
        }
      }finally{receivers.children.length=0;u.flash.value=flash}
    }
    car.nearby.value=probe.texture;
    // Interpolate only two complete probe snapshots. As soon as the back
    // buffer becomes a render target again it must no longer be sampled.
    const previous=probe.previous;
    car.canopyPrior.value=previous||probe.texture;
    car.canopyProgress.value=previous?THREE.MathUtils.smoothstep(now-stamp,0,286):1;
    car.crownCenters.value.set(u.treeA.value.x,u.treeA.value.y,u.treeB.value.x,u.treeB.value.y);
    car.probeWeight.value=.92;
  }
  const eye=new THREE.Vector3();
  const vessel=city?express(batch(u,dispose)):new THREE.Group();
  vessel.name=city?'City express':'Water transport';
  vessel.scale.setScalar(city?.94:1);
  if(city)cabinWindows(vessel,u,dispose);
  const moveRail=city?onRails(vessel):null;
  const planting=border(batch(u,dispose),city);
  const pierMesh=pier(batch(u,dispose),city);
  const pads=city?null:lotus(batch(u,dispose));
  if(!city){
    pads.rotation.y=.926;
    root.add(pads);
  }
  const docks=new THREE.Group();
  for(const angle of [1.38,2.43,3.71,5.18,.16]){
    const dock=pierMesh.clone();
    dock.position.set(-49*Math.sin(angle),0,-49*Math.cos(angle));
    dock.rotation.y=angle+.08;
    docks.add(dock);
  }
  if(!city)u.solePrint={value:Array.from({length:4},()=>new THREE.Vector4(0,0,0,0))};
  const structure=city?viaduct(batch(u,dispose)):moonBridge(batch(u,dispose,true));
  if(city)structure.scale.set(.60,.675,.60);
  else bankObject(landing(batch(u,dispose)));
  bankObject(structure);
  // The foot contacts move over static stone. Keep this one receiver
  // outside the slow bank cache and reuse the cached district around it.
  if(!city)structure.userData.bankShell=false;
  if(city)bankObject(sailBridge(batch(u,dispose)));
  root.add(promenade(batch(u,dispose),city));
  if(!city)bankObject(plantedQuays(batch(u,dispose)));
  root.add(docks,vessel);group.add(root,planting);
  const point=new THREE.Vector3();
  // Same build path for first tap and idle preparation. At most one heavy
  // geometry is constructed per idle slice. A tap consumes any pending steps.
  // No vertex upload here. Each material is reused by its final mesh.
  const walls=districtMaterial(city,u),rock=ridgesMaterial(city,u);
  const programs=new THREE.Mesh(new THREE.BufferGeometry(),[walls,rock]);
  const parcels={};
  let processing,assembled=false;
  function prepareGeometry(low=false){
    if(processing)return processing;
    const net=navigator.connection;
    const allowed=!low&&!net?.saveData&&!/2g/.test(net?.effectiveType||'')&&!(navigator.deviceMemory<=2);
    const source=allowed?shoreSource().then(x=>x.canopy):Promise.resolve(null);
    return processing=assemble(url,city,source,parcels).then(()=>{assembled=true});
  }
  function* geometry(){
    const additions=batch(u,dispose);
    const ceramics=city?null:clayRoofs(u,dispose);
    const glazing=city?curtainGlass(u,dispose):null;
    let skin;
    if(parcels.district){
      performance.mark(city?'work-city-streets':'work-lake-streets');
      landmarks=additions.mesh();
      skin=(glazing||ceramics).finish();
      blocks=unpackDistrict(parcels.district,u,dispose,walls,landmarks,skin);
      parcels.district=null;
    }else{
      blocks=district(city,u,dispose,walls,terraceDetails(additions),ceramics);
      landmarks=city?skyline(additions,glazing):additions.mesh();
      skin=(glazing||ceramics).finish();
    }
    if(glazing)bankObject(skin);
    if(city)landmarks.material.defines.CURTAIN=1;
    landmarks.name=city?'Financial district · upper floors':'Terraced alley · galleries';
    if(ceramics){
      const tiles=skin;
      // Under the pitched tiles the district mesh already carries the roof.
      tiles.userData.omitBank=true;
      extensions.push(tiles);
    }
    extensions.push(landmarks);
    extensions.forEach(bankObject);
    blocks.name=city?'District':'Canal facades';
    bankObject(blocks);
    yield blocks;
    terrain=ridges(city,u,dispose,rock);
    interim.push(terrain,bankObject(terrain));
    yield terrain;
    const forest=thickets(u,dispose,city,field,blocks);
    bankObject(forest);
    yield forest;
    trees=grove(city,u,dispose,true);
    group.add(trees);
    if(parcels.trees){
      performance.mark(city?'work-city-canopy':'work-lake-canopy');
      receiveGrove(parcels.trees,trees,u,dispose);
      parcels.trees=null;
      yield trees;
    }else{
      trees.grow();
      yield trees;
      trees.grow();
    }
  }
  const builder=geometry();
  let built=false;
  function step(){
    if(built)return;
    const result=builder.next();
    built=result.done;
    return result.value;
  }
  function build(){while(!built)step()}
  function place(camera,c){
    const t=u.uTime.value;
    // All geometry shares the plaza origin during camera orbits.
    u.movingLight.value.set(0,0,0,0);
    planting.visible=!u.framed.value;
    root.visible=!!c;
    detail(root.visible);
    u.planted.value=+root.visible;
    if(trees)trees.visible=root.visible;
    if(!root.visible){
      if(atlas||published){
        for(const tex of [atlas,published])if(tex){
          tex.dispose();dispose.splice(dispose.indexOf(tex),1);
        }
        published=atlas=null;face=0;recorded=-1;u.bankGI.value=null;
        u.oppositeBank.value=null;u.bankRange.value=null;u.bankReflect.value=0;
      }
      if(probe){
        const target=probe;
        target.dispose();dispose.splice(dispose.indexOf(target),1);
        probe=null;stamp=-Infinity;
      }
      return;
    }
    build();
    if(u.slow===false)ensureRelief();
    if(u.slow===false&&!u.fieldReady.value)ensureGarden();
    transfer(blocks);
    const air=u.airState.value,plan=air.plan;
    const snowy=c.season==='winter'||c.weather==='snow';
    if(snowy&&!figure){
      figure=snowFigure(batch(u,dispose));
      companion=figure.clone();
      companion.scale.setScalar(.62);
      root.add(figure,companion);
    }
    if(figure){
      const z=.62+.45*plan.draw(85);
      figure.visible=snowy&&u.snowBed.value.x>.48;
      figure.position.z=z;
      figure.scale.setScalar(.87+.22*plan.draw(114));
      figure.rotation.y=.54+.49*plan.draw(93);
      companion.position.set(-10.16,GROUND,z-.77);
      companion.rotation.y=1.14;
      companion.visible=figure.visible&&plan.variant%3===1;
    }

    if(!city){
      pads.visible=c.season==='summer'&&c.weather!=='snow';
    }
    docks.visible=u.banks.value.x<.92;
    u.skiff.value.set(0,0,0);
    u.boatForm.value.set(0,0,0,0);
    if(city){
      const angle=railBearing((air.trainTime??t)+plan.trainPhase);
      vessel.visible=u.banks.value.x<.96&&(air.ecology?.train??true);
      if(!vessel.visible)u.coaches.value.fill(9000);
      if(vessel.visible){
        moveRail(angle);
        // Use the exact station of the middle window in each articulated car.
        for(let i=0;i<5;i++){
          const a=angle+5.6*i*.94/36.6,[dr,dy]=rail(a);
          const r=.6*(trackRadius+dr)-.94*.446;
          u.coaches.value[3*i]=-r*Math.sin(a);
          u.coaches.value[3*i+1]=.675*(railHeight+dy)+.94*.55;
          u.coaches.value[3*i+2]=-r*Math.cos(a);
          if(i===2)observe(air.ecology,'train',u.coaches.value[6],u.coaches.value[7],u.coaches.value[8]);
        }
      }
    }else{
      boats.place(c,t,camera);
    }
    u.movingLight.value.w=0;
    if(vessel.visible&&(city||!boats.state.trip.dragon)){
      point.set(city?-11:2.125,city?.46:1.117,city?0:.13);
      vessel.localToWorld(point);
      u.movingLight.value.set(point.x,point.y,point.z,u.uNight.value*(1-.65*u.haze.value));
    }
  }
  const up=new THREE.Vector3(0,1,0);
  // Shoreline reflection omits the vehicle and sky.
  const mirror=new THREE.PerspectiveCamera(),dir=new THREE.Vector3();
  const rt=new THREE.WebGLRenderTarget(512,288,{type:THREE.HalfFloatType,
    generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
  dispose.push(rt);
  u.actorPose={object:vessel,rail:city};
  u.movingLight={value:new THREE.Vector4()};
  u.coaches={value:new Float32Array(15)};
  u.transit={value:null};
  u.skiff={value:new THREE.Vector3()};
  u.course={value:new THREE.Vector2()};
  u.boatForm={value:new THREE.Vector4()};
  u.paddleHits={value:Array.from({length:10},()=>new THREE.Vector4(0,0,-100,0))};
  const boats=city?null:river(vessel,wild,u,dispose);
  if(boats)u.actorPose.river=boats.state;
  let last=-Infinity,quietAfter=0,seenKind='';
  const view=new THREE.Matrix4(),lens=new THREE.Matrix4();
  const drawBank=shoreCache(dispose,root,u,[vessel,pads,wild,city?null:structure]);
  function reflect(renderer,camera,still,economize){
    u.transit.value=null;
    if(!root.visible||u.banks.value.x>=1){last=-Infinity;return}
    const kind=boats?.state.kind;
    if(kind!==seenKind){seenKind=kind;last=-Infinity}
    const now=performance.now();
    // Avoid repeated reallocation in the middle of a drag.
    if(economize)quietAfter=now+950;
    const limit=now<quietAfter?1152:city?1536:1664;
    const width=still?1920:Math.min(limit,Math.max(1024,Math.ceil(renderer.domElement.width/128)*128));
    const height=Math.round(width/Math.max(1,camera.aspect));
    if(rt.width!==width||rt.height!==height){rt.setSize(width,height);last=-Infinity}
    const visibleMotion=vessel.visible&&(city?Math.cos(vessel.rotation.y-Math.atan2(camera.position.x,camera.position.z))>.64:
      point.subVectors(vessel.position,camera.position).normalize().dot(camera.getWorldDirection(dir))>.68);
    const moved=!view.equals(camera.matrixWorld)||!lens.equals(camera.projectionMatrix);
    const illuminated=u.flash.value>.025;
    // The horizon is stationary. Water normals, precipitation and wakes
    // still move every frame. Refresh geometry immediately on lens changes.
    const waterMotion=!city||visibleMotion||pads?.visible;
    const due=now-last>(illuminated?36:visibleMotion?(city?(economize?74:40):economize?62:31):waterMotion?(economize?125:86):185);
    // Limit the animated formation mirror to 15 Hz on the slow dolly.
    if(still||(u.wishTime.value>=0?now-last>=66:moved||due)){
      mirrorView(mirror,camera,dir);
      const prev=renderer.getRenderTarget();
      try{
        u.bankPass.value=1;
        drawBank(renderer,mirror,rt,now,still||moved||!Number.isFinite(last),economize);
      }finally{u.bankPass.value=0;renderer.setRenderTarget(prev)}
      view.copy(camera.matrixWorld);lens.copy(camera.projectionMatrix);
      last=now;
    }
    u.transit.value=rt.texture;
  }
  // Sample the visible subject in the same projection as the rendered scene.
  let soundTime=-Infinity;
  function listen(camera,effects){
    const now=u.uTime.value;
    const cue=boats?.state.contact||0;
    const tea=boats?.state.tea;
    if(tea?.pending){
      tea.pending=false;
      if(root.visible&&u.wishTime.value<0){
        point.copy(tea.at).sub(camera.position);
        const range=point.length(),m=camera.matrixWorld.elements;
        point.normalize();
        if(-(point.x*m[8]+point.y*m[9]+point.z*m[10])>.81)
          effects.onTea?.(point.x*m[0]+point.y*m[1]+point.z*m[2],range);
      }
    }
    if(boats?.state.steps){
      const contact=boats.state.steps;
      boats.state.steps=0;
      if(root.visible&&u.wishTime.value<0){
        const m=camera.matrixWorld.elements;
        for(let j=0;j<4;j++)if(contact&(1<<j)){
          point.copy(u.solePrint.value[j]).sub(camera.position);
          const range=point.length();
          point.normalize();
          const front=-(point.x*m[8]+point.y*m[9]+point.z*m[10]);
          if(front>.73)effects.onStep?.(point.x*m[0]+point.y*m[1]+point.z*m[2],range,j);
        }
      }
    }
    if(!cue&&now>=soundTime&&now-soundTime<.1)return;
    soundTime=now;
    if(!root.visible||!vessel.visible){
      if(city)effects.onTrain?.(-1,0);
      if(!city)effects.onWater?.(.5,0);
      return;
    }
    point.set(city?-11:0,0,0);
    vessel.localToWorld(point);
    const distance=point.distanceTo(camera.position);
    // Use bearing, not the screen edge. Off-camera sound still travels
    // through the air and turns continuously as the lens orbits the car.
    const r=camera.matrixWorld.elements;
    point.sub(camera.position).normalize();
    const pan=point.x*r[0]+point.y*r[1]+point.z*r[2];
    const front=-(point.x*r[8]+point.y*r[9]+point.z*r[10]);
    const elevation=Math.abs(point.y);
    const gain=(.09+.91*THREE.MathUtils.smoothstep(front,-.27,.98))*
      Math.min(1,(city?63:29)/distance)*(1-.21*elevation);
    const x=.5+.5*pan;
    if(city)effects.onTrain?.(x,gain,distance,now);
    else{
      const attention=u.wishTime.value<0?1:.29;
      effects.onWater?.(x,gain*u.skiff.value.z*attention);
      if(cue){
        boats.state.contact=0;
        const trip=boats.state.trip;
        effects.onStroke?.(pan,gain*attention*trip.power,distance,cue,trip.dragon);
      }
    }
  }
  function ensureGarden(){
    if(trees)return field.install(trees,bankObject,()=>{
      recorded=-1;face=0;stamp=last=-Infinity;
    });
  }
  function primeDetail(){
    if(retired||!built||!blocks)return;
    detail(true,true);
    transfer(blocks,true);
  }
  return {stage:root,wild,primeSurveys,primeDetail,prepareGeometry,get assembled(){return assembled},prepareRiver:boats?.prepare,programs,bankObject,build,step,place,listen,reflect,captureGrove,ensureGarden,ensureRelief,get trees(){return trees}};
}
