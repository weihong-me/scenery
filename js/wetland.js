import {airShader} from './daylight.js';
import * as THREE from 'three';

// Shore architecture and plants share the same small mirrored pass as transit.
export function pier(b,city){
  const deck=city?0x455972:0x654631;
  const lamp=city?0x56ddff:0xff973b;
  for(let x=-3;x<=3;x++)for(const z of [-.83,.83]){
    b.box(x,.01,z,.12,.53,.13,deck);
    if(x%2){
      b.box(x,.48,z,.083,.6,.088,deck);
      b.box(x,1.08,z,.116,.084,.12,lamp,2.7);
    }
  }
  b.box(0,.4,0,6.54,.17,2.16,deck);
  b.box(0,.86,.84,6.06,.051,.06,deck);
  // Walkway recedes to the distant bank rather than ending over open water.
  b.box(-2,.39,-11,1.29,.15,21,deck);
  for(const x of [-2.58,-1.42]){
    b.box(x,.87,-11,.06,.055,21,deck);
    for(let j=0;j<11;j++){
      b.box(x,.01,-1-2*j,.09,.95,.09,deck);
      if(j%2===0)b.box(x,.96,-1-2*j,.09,.11,.09,lamp,2.1);
    }
  }
  // Slatted quay fascia and recessed marker lights.
  for(let j=-8;j<=8;j++){
    b.box(j*.38,.41,1.09,.35,.092,.055,city?0x365477:0x875432,.83+.16*Math.cos(j*17));
    if(j%4===0)b.box(j*.38,.51,1.12,.16,.042,.035,lamp,2.28);
  }
  if(city){
    for(const s of [-1,1]){
      b.box(s*1.84,.55,0,.1,1.81,.86,0x526378);
      b.box(s*1.84,.64,.44,.034,1.69,.037,0x6dcfff,2.6);
      for(let j=0;j<7;j++)b.box(s*(2.4+j*.117),2.21-.052*j,0,.079,.12,1.55,0x607387);
    }
    b.box(0,2.31,0,5.36,.12,2.2,0x4a6181);
    for(const side of [-1,1]){
      // Tapered cantilever supports and a luminous underside.
      const x=side*1.84;
      for(const z of [-.37,.37]){
        b.tri([x,1.53,z],[x+side*.62,2.33,z],[x,2.33,z],0x718397);
        b.tri([x,1.86,z],[x-side*.43,2.33,z],[x,2.33,z],0x3e5e78);
      }
      b.box(x,2.26,.7,1.53,.06,.16,0x81d8ff,2.3);
    }
    b.box(0,2.32,1.12,5.42,.048,.039,0x6decff,2.9);
    for(let k=0;k<9;k++){
      b.box(-1.6+.4*k,.61,-.3,.044,1.52,.05,k%2?0x335168:0x243f61);
      b.box(-1.6+.4*k,2.04,-.24,.29,.085,.05,0x53a7ff,2.2);
    }
    b.box(0,.77,-.34,3.36,.26,.33,0x49698b);
    b.box(0,.45,1.09,6.4,.058,.042,0xdd56fe,2.3);
  }else{
    for(const x of [-1.34,1.34])for(const z of [-.94,.94]){
      b.box(x,.55,z,.138,2.08,.138,0x9b3921);
      b.box(x,2.34,z,.29,.17,.29,0x583429);
      // Ribbed silk lanterns with a warmer centre, caps and short tassels.
      const at=x*1.31;
      for(let j=0;j<8;j++){
        const point=(i,h,r)=>[at+r*Math.cos(i*.785398),h,z+r*Math.sin(i*.785398)];
        const ring=(h,k,r,s,color,light)=>b.quad(point(j,h,r),point(j+1,h,r),point(j+1,k,s),point(j,k,s),color,light);
        ring(2.02,2.12,.085,.154,0xff4f13,2.1);
        ring(2.12,2.31,.154,.154,0xff8835,2.66+.29*Math.sin(j*3));
        ring(2.31,2.38,.154,.087,0xff5a0f,2.3);
      }
      b.box(at,1.98,z,.17,.05,.17,0x401c10);
      b.box(at,1.84,z,.039,.14,.039,0xc83915);
      b.box(x*1.31,2.38,z,.27,.06,.27,0x38262a);
    }
    for(const z of [-.95,.95]){
      for(let i=-6;i<=6;i++)b.box(i*.23,2.11,z,.045,.36,.06,0x763d25);
      b.box(0,2.14,z,2.8,.062,.07,0xd88436);
      for(let j=-4;j<=4;j++){
        b.box(j*.3,.95,z,.038,.34,.055,0x702f1c);
      }
      b.box(0,1.26,z,2.8,.068,.08,0x903c1a);
    }
    b.box(0,2.48,0,3.86,.14,2.56,0x722618);
    const pt=(i,t,k)=>{
      const a=Math.PI*(i*.25+.125);
      const r=(2.41+.29*Math.cos(a*2))*(1-t);
      return [r*Math.cos(a),2.53+1.44*t*t+.41*Math.abs(Math.cos(a*2))*Math.pow(1-t,6)+k,r*Math.sin(a)];
    };
    for(let i=0;i<8;i++){
      for(let j=0;j<6;j++){
        const t=j/6,k=(j+1)/6;
        b.quad(pt(i,t,0),pt(i+1,t,0),pt(i+1,k,0),pt(i,k,0),j%2?0x374554:0x495465,.69+.31*Math.cos(i));
      }
      b.quad(pt(i,0,0),pt(i+1,0,0),pt(i+1,0,-.11),pt(i,0,-.11),0xb57439);
    }
    for(let i=0;i<8;i++){
      for(let j=0;j<5;j++){
        const a=j*.18,bend=a+.18;
        b.quad(pt(i,a,.053),pt(i+.051,a,.05),pt(i+.051,bend,.055),pt(i,bend,.056),0xa2845f);
      }
      b.quad(pt(i,0,-.09),pt(i+1,0,-.09),pt(i+1,0,-.13),pt(i,0,-.13),0xff8734,1.89);
    }
    for(let i=0;i<8;i++){
      // Ridge tiles, underside rafters and the projecting corner of each hip.
      for(let j=1;j<=4;j++){
        const a=i+j*.19;
        b.quad(pt(a,0,.016),pt(a+.035,0,.016),pt(a+.035,.76,.022),pt(a,.76,.022),0x677485);
      }
      const [x,y,z]=pt(i,0,0);
      b.tri([x,y,z],[x*.82,y-.16,z*.82],[x*1.09,y+.22,z*1.09],0x64412d);
    }
    b.box(0,3.94,0,.14,.44,.14,0xc28942);
    b.box(0,4.09,0,.28,.084,.28,0x88542a);
  }
  const mesh=b.mesh();
  mesh.scale.set(city?.84:.66,city?.84:.66,1.);
  mesh.rotation.y=.19;
  return mesh;
}

export function lotus(b){
  for(let j=0;j<38;j++){
    const x=-10.3+1.6*Math.sin(j*7.3)+.72*Math.cos(j*2.13);
    const z=-15.2+1.74*Math.sin(j*13.03),r=.17+.11*Math.cos(j*2.31);
    const rim=i=>[x+r*Math.cos(i),.054+.023*Math.sin(3*i+j),z+r*Math.sin(i)];
    for(let i=0;i<11;i++)b.tri([x,.048,z],rim(i*.51+j),rim((i+1)*.51+j),0x538959,.68+.25*Math.cos(i+j),-1);
    if(j%6===0){
      b.box(x,.02,z,.017,.26,.017,0x64833a);
      for(let i=0;i<9;i++){
        const tip=a=>[x+.113*Math.cos(a),.35+.062*Math.sin(i*7),z+.113*Math.sin(a)];
        b.tri([x,.23,z],tip(i*.69),tip(i*.69+.84),i%2?0xffc2c8:0xed7e9c,1,-1);
      }
    }
  }
  // Emergent reeds with slightly different heights and wind response.
  for(let i=0;i<48;i++){
    const x=-11.4+Math.sin(i*2.4)*1.23,z=-14.2+Math.cos(i*1.21)*.64;
    const y=.25+.41*(.5+.5*Math.cos(i*2.23));
    const tip=[x+.15*Math.sin(i),y,z+.09];
    b.tri([x-.017,.016,z],[x+.017,.016,z],tip,i%3?0x769344:0x97a446,.75,1);
    if(i%5===0)b.tri(tip,[tip[0]+.037,y,z],[tip[0]+.018,y+.115,z],0xa66d35,.9,1);
  }
  return b.mesh();
}

// Pose in lake coordinates. The velocity, bank and pitch all come from
// the same continuous path. Followers alternately tighten and open the turn.
export function flightPose(t,i,origin,attitude){
  const {sin,cos,atan2,hypot}=Math;
  if(i<3){
    const turn=t*.152-.49-i*.109+.028*sin(.47*t+i);
    const speed=.152+.01316*cos(.47*t+i);
    const s=sin(turn),c=cos(turn),offset=i===1?-2.38:i===2?1.86:0;
    const r=27.3+offset+1.32*sin(3*turn+.8*i);
    const dr=3.96*cos(3*turn+.8*i);
    const x=(r+5.3)*s,z=-r*c;
    const vx=((r+5.3)*c+dr*s)*speed,vz=(r*s-dr*c)*speed;
    const low=turn*2.0+.37*i;
    const y=6.18+.52*i+1.39*cos(low)+.49*sin(.83*t+i);
    const vy=-2.78*sin(low)*speed+.4067*cos(.83*t+i);
    const effort=THREE.MathUtils.smoothstep(.61*sin(1.14*t-.82*i)+.81*vy,-.4,.51);
    origin.set(x,y,z,atan2(vz,vx));
    // Roll into the turn from the signed curvature of this flight path.
    const ddr=-11.88*sin(3*turn+.8*i);
    const ax=((ddr-r-5.3)*s+2*dr*c)*speed*speed;
    const az=((r-ddr)*c+2*dr*s)*speed*speed;
    const roll=atan2(vx*az-vz*ax,9.81*hypot(vx,vz));
    attitude.set(atan2(vy,hypot(vx,vz)),roll+.02*sin(1.53*t+i),
      (10.1+.38*i)*t+1.34*i+.47*sin(1.3*t),effort);
  }else{
    // The two drifts of flowers are fixed on opposite sides of the landing.
    const a=t*(.89+.067*i)+i*3.5,b=.63*t+4.18*i;
    const side=i%2?1:-1;
    const lift=THREE.MathUtils.smoothstep(sin(b)+.35*sin(a),-.84,.75);
    const dx=.69*cos(a)+.17*cos(2.17*a),dz=.48*sin(a)+.19*sin(1.83*a);
    const dy=.42+.103*sin(2.36*a)+lift*(.58+.19*sin(a*.65));
    origin.set(side*(5.17+.37*(i-4.5))+dx,dy,-3.95+dz,atan2(.48*cos(a)+.348*cos(1.83*a),-.69*sin(a)-.369*sin(2.17*a)));
    attitude.set(.22+.24*cos(a*2.36),.32*cos(a*1.53),t*(31.+1.13*i)+i,.41+.58*lift);
  }
}

// One dynamic mesh for the flock and butterflies, no per-frame allocations.
export function wildlife(u,dispose){
  const positions=[],tones=[],motion=[],parts=[];
  function tri(a,b,c,color,id,wing=0){
    for(const p of [a,b,c]){
      positions.push(...p);motion.push(id);parts.push(wing);
      tones.push(...new THREE.Color(color).toArray());
    }
  }
  for(let j=0;j<3;j++){
    // Continuous breast, neck and head, with a tapered bill.
    const sections=[[-.53,.012,.009],[-.32,.01,.081],[-.11,0,.122],[.108,.008,.116],
      [.22,.026,.077],[.29,.097,.048],[.411,.132,.033],[.536,.12,.03],
      [.60,.122,.05],[.662,.115,.037],[.842,.087,.001]];
    const skin=(k,i)=>{
      const [x,y,r]=sections[k],a=i*Math.PI*.25;
      return [x,y+r*Math.sin(a),r*Math.cos(a)];
    };
    for(let k=0;k<sections.length-1;k++)for(let i=0;i<8;i++){
      const color=k===9?0xbb7e2d:k===8&&i%4===0?0x353332:i>3?0xc5c7c5:0xf5f3e8;
      tri(skin(k,i),skin(k+1,i),skin(k+1,i+1),color,j);
      tri(skin(k,i),skin(k+1,i+1),skin(k,i+1),color,j);
    }
    for(const s of [-1,1]){
      // Separate trailing feathers overlap the cambered forewing. The
      // outer primaries spread beyond the wrist, leaving slits at the tips.
      const wing=(t,f)=>{
        const chord=.424+.107*Math.sin(t*3.14)-.414*t**3;
        return [.15+.135*Math.sin(t*4.24)-.347*t*t-f*chord,
          .061+.066*Math.sin(t*3.91)-.063*f*f,s*(.037+1.07*t)];
      };
      const flight=(a,b,c,col)=>tri(a,b,c,col,j,1);
      for(let k=0;k<18;k++){
        const a=k/18,b=(k+1)/18;
        for(const q of [0,.331]){
          const p=q+.331,ink=q?0xcad0d1:0xf9f8f2;
          flight(wing(a,q),wing(b,q),wing(a,p),ink);
          flight(wing(a,p),wing(b,q),wing(b,p),ink);
        }
        const primary=k>=11;
        const color=primary?k%2?0x343942:0x242931:k%3?0xc2c5c2:0xd7d9d1;
        const tip=wing((a+b)*.5,1.025+.063*Math.sin(k*3.63));
        tip[2]+=s*Math.max(0,a-.59)*.35;
        const l=wing(a,.93),r=wing(b,.94);
        if(primary){
          l[2]+=s*.51*(tip[2]*s-.037-1.07*a);
          r[2]+=s*.51*(tip[2]*s-.037-1.07*b);
          tip[0]-=.13-.09*a;
        }
        flight(wing(a,.54),l,wing(b,.54),color);
        flight(wing(b,.54),l,r,color);
        flight(l,tip,r,color);
      }
      // A fan of tail coverts separates from the two trailing legs.
      for(let k=0;k<5;k++){
        const tail=i=>[-.61+i*i*.004,.017-.003*i,s*(.034*i)];
        tri([-.28,.03,0],tail(k),tail(k+1),k%2?0xe4e6de:0xbfc7c5,j);
      }
      tri([-.24,-.014,.027*s],[-.84,-.052,.056*s],[-.23,-.054,.042*s],0x354356,j);
    }
  }
  // Independent fore and hind wings. Coloured cells sit inside a dark
  // margin with small white spots, and the thorax stays still at each beat.
  for(let j=3;j<7;j++)for(const s of [-1,1]){
    const color=j%2?0xffc95d:0x88c9dd;
    const outer=[[.015,.004],[.04,.046],[.044,.071],[.041,.083],[.032,.084],
      [.019,.076],[.006,.063],[-.009,.048],[-.018,.063],[-.033,.063],
      [-.042,.055],[-.043,.043],[-.036,.038],[-.04,.025],[-.026,.012]];
    for(let i=0;i<outer.length-1;i++){
      const point=(index,r)=>{
        const [x,z]=outer[index];
        return [x*r,.008*r*r+.0015*Math.sin(i*3.4)*r,s*z*r];
      };
      const a=point(i,.8),b=point(i+1,.8),m=point(i,1),n=point(i+1,1);
      tri([0,0,0],a,b,i%5?color:0xe4aa66,j,1);
      tri(a,b,n,0x313437,j,1);
      tri(a,m,n,i===3||i===8||i===10?0xfff6e3:0x322f2a,j,1);
    }
    tri([-.035,0,0],[.019,.005,.006*s],[.025,0,0],0x312f19,j);
    tri([.023,0,0],[.018,0,0],[.049,.013,.016*s],0x3c3226,j);
  }
  const geo=new THREE.BufferGeometry();
  for(const [k,arr,size] of [['position',positions,3],['tint',tones,3],['actor',motion,1],['wing',parts,1]])
    geo.setAttribute(k,new THREE.Float32BufferAttribute(arr,size));
  u.butterflies={value:false};
  const origins=Array.from({length:7},()=>new THREE.Vector4());
  const angles=origins.map(()=>new THREE.Vector4());
  const mat=new THREE.ShaderMaterial({uniforms:{...u,origin:{value:origins},attitude:{value:angles}},side:THREE.DoubleSide,
    vertexShader:`
      attribute float actor,wing;
      attribute vec3 tint;
      uniform vec4 origin[7],attitude[7];
      uniform bool butterflies;
      varying vec3 rgb,world;
      mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
      void main(){
        int i=int(actor);
        vec4 pose=attitude[i],path=origin[i];
        float phase=pose.z,effort=pose.w;
        vec3 p=position;
        if(i<3){
          if(wing>.5){
            float span=abs(p.z)-.037;
            float arm=min(.485,span),hand=max(0.,span-.485);
            float beat=sin(phase);
            float trim=pose.y*sign(p.z)*(1.-.69*effort);
            float inner=.162+trim*.39+effort*(.68*beat+.083*sin(phase*2.));
            float outer=-.074-trim*.63+effort*(.94*sin(phase-1.02)-.16*cos(phase));
            // Joint rotations preserve span when the arm sweeps up.
            p.z=sign(p.z)*(.037+arm*cos(inner)+hand*cos(outer));
            p.y+=arm*sin(inner)+hand*sin(outer);
            p.x-=hand*effort*.32*(.5+.5*cos(phase-.8));
            p.y+=p.x*span*.26*effort*cos(phase);
            p.y+=hand*hand*(.16+.078*sin(phase*.47+p.x*6.3));
          }
          p.y-=.033*effort*sin(phase-.42)*(1.-smoothstep(.19,.71,p.x));
          p*=.655-.032*actor;
        }else{
          if(!butterflies){gl_Position=vec4(2.,2.,2.,1.);return;}
          float tilt=.43+(.39+.51*effort)*sin(phase+4.*p.x);
          if(wing>.5){
            p.y+=abs(p.z)*sin(tilt);
            p.z*=cos(tilt);
          }
        }
        p.yz=rot(pose.y)*p.yz;
        p.xy=rot(pose.x)*p.xy;
        p.xz=rot(path.w)*p.xz;
        world=(modelMatrix*vec4(path.xyz+p,1.)).xyz;
        rgb=tint;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 rgb,world;
      uniform vec3 sunDir;
      uniform float daylightGain;
      ${airShader}
      void main(){
        vec3 n=normalize(cross(dFdx(world),dFdy(world)));
        float direct=daylightGain*cloudGap(world);
        float key=max(0.,dot(n,sunDir));
        float transmit=max(0.,-dot(n,sunDir));
        vec3 c=rgb*(diffuseSky(n)+(.79*key+.23*transmit)*direct*beam+skyFill*.13);
        gl_FragColor=vec4(airPath(c,world,0.),1.);
      }`});
  const mesh=new THREE.Mesh(geo,mat);
  mesh.name='Lake flight';
  mesh.updateFlight=(t,plan,wind=0,gust=0)=>{
    for(let i=0;i<7;i++){
      const origin=origins[i],pose=angles[i];
      flightPose(t,i,origin,pose);
      if(!plan)continue;
      if(i<3){
        // Vary spacing and altitude, with a soft cross-wind correction.
        origin.y+=.82*Math.sin(.19*t+plan.route*6)+.52*plan.draw(i+225);
        origin.z+=1.62*(plan.draw(i+263)-.5);
        const turn=Math.sin(.36*t+plan.route*6.28-.26*i);
        origin.y+=gust*(.5+.51*turn);
        origin.x+=gust*.97*turn;
        pose.y+=.059*wind*Math.sin(.82*t+i)+.19*gust*turn;
        pose.z+=gust*.145*turn;
        pose.w=Math.min(1,pose.w+.14*wind);
        if(i>plan.variant%3)origin.y=-24;
      }else{
        origin.x+=.33*wind*Math.sin(t*1.52+i);
        if(i>4+plan.variant%3)origin.y=-24;
      }
    }
  };
  mesh.updateFlight(0);
  mesh.frustumCulled=false;
  dispose.push(geo,mat);
  return mesh;
}
