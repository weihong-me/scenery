import * as THREE from 'three';
import {partitionCrown} from './shore-view.js';
import {GROUND} from './site.js';

// Geometry for the flowering bough over the terrace and the low bank.
// Every opening in a flower or blade is real, including in reflection passes.
export function lakesideGarden(root,u,dispose){
  const {sin,cos,PI}=Math, V=THREE.Vector3, up=new V(0,1,0);
  const polar=(q,d,h=0)=>new V(cos(q)*d,h,sin(q)*d);
  let seed=47115;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const xyz=[],code=[],indices=[];
  function point(p,kind,t,gain,flex){
    xyz.push(p.x,p.y,p.z);
    code.push(kind,t,gain,flex);
    return xyz.length/3-1;
  }
  function quad(a,b,c,d){indices.push(a,b,d,b,c,d)}
  function stalk(A,B,r,s,kind,flex,shade=1){
    const n=B.clone().sub(A).normalize(),ref=Math.abs(n.y)<.88?up:new V(0,0,1);
    const x=new V().crossVectors(n,ref).normalize(),z=new V().crossVectors(n,x);
    const sides=r>.024?8:4;
    const start=xyz.length/3;
    for(let k=0;k<sides;k++){
      const a=k*2*PI/sides;
      const v=x.clone().multiplyScalar(cos(a)).addScaledVector(z,sin(a));
      point(A.clone().addScaledVector(v,r),kind,0,shade,flex*.91);
      point(B.clone().addScaledVector(v,s),kind,1,shade,flex);
      const i=start+k*2,j=start+(k+1)%sides*2;
      quad(i,j,j+1,i+1);
    }
  }
  function blade(base,angle,l,w,reach,rise,curve,shade,kind){
    const right=polar(angle+PI*.5,w),dir=polar(angle,l*reach);
    const roll=(rand()-.5)*1.44;
    right.y=w*roll;
    let prev;
    const sections=kind===1?8:5;
    for(let i=0;i<=sections;i++){
      const t=i/sections;
      const spine=base.clone().addScaledVector(dir,t*(.37+.63*t));
      spine.y+=l*(t*rise+t*(1.-t)*curve);
      const tip=Math.max(.017,Math.pow(sin(PI*t),.64));
      const side=right.clone().multiplyScalar(tip*(1.+.11*sin(11.*t+angle)));
      spine.addScaledVector(right,.31*sin(angle*3.)*t*t);
      side.y+=tip*w*.54*cos(3.14*t+angle);
      const flex=kind===2?t*l*.13:.012*t;
      const k=point(spine.clone().sub(side),kind,t,shade*.84,flex);
      spine.y+=w*.33*tip;
      point(spine,kind,t,shade*1.14,flex);
      spine.y-=w*.33*tip;
      point(spine.add(side),kind,t,shade,flex);
      if(i){
        quad(prev,prev+1,k+1,k);
        quad(prev+1,prev+2,k+2,k+1);
      }
      prev=k;
    }
  }
  function bloom(at,r,tint){
    const face=polar(rand()*6.28,1,rand()*1.82-.81).normalize();
    const x=new V().crossVectors(face,up).normalize(),z=new V().crossVectors(x,face);
    const center=point(at.clone().addScaledVector(face,-.06*r),3,0,tint,0);
    // Rounded lobes with a shallow scallop, a folded cup and a fine filament.
    for(let j=0;j<5;j++){
      const twist=rand()-.5;
      const a=PI*.4*j+tint*7.+.22*twist;
      const v=x.clone().multiplyScalar(cos(a)).addScaledVector(z,sin(a));
      const span=new V().crossVectors(v,face);
      const size=r*(1.03+.29*twist);
      const grid=xyz.length/3;
      for(let row=1;row<=3;row++){
        const t=row/3;
        for(let k=-2;k<=2;k++){
          const s=k/2;
          const rim=.051*(1.-Math.abs(s))+.189*s*s;
          const reach=t*(1.-rim*t*t);
          const dx=s*size*(.096+.423*sin(t*1.97));
          const bend=size*((.38+.38*twist)*t*t+.154*s*s+.06*s+.055*t);
          const p=at.clone().addScaledVector(v,size*reach).addScaledVector(span,dx).addScaledVector(face,bend);
          const i=point(p,3,t,tint*(1.+.11*twist),0);
          if(k>-2){
            if(row===1)indices.push(center,i-1,i);
            else quad(i-6,i-5,i,i-1);
          }
        }
      }
      const stamen=at.clone().addScaledVector(face,r*(.38+twist*.28)).addScaledVector(v,.18*r);
      const mid=point(stamen,6,.6,tint,0);
      point(stamen.clone().addScaledVector(span,.059*r),6,.98,tint,0);
      indices.push(center,mid,mid+1,mid,grid+2,mid+1);
    }
  }
  const basis=(x,y,z)=>new V(x,y,z).applyAxisAngle(up,.926);
  function branch(A,B,w,j){
    const bend=basis((rand()-.5)*.19,(rand()-.5)*.28,(rand()-.5)*.26);
    let a=A;
    for(let step=1;step<=5;step++){
      const t=step*.2,b=A.clone().lerp(B,t).addScaledVector(bend,sin(t*PI));
      const r=w*(1.02-.68*t);
      const middle=A.clone().lerp(B,t-.1).addScaledVector(bend,sin((t-.1)*PI));
      middle.y+=w*.39*sin(21*t+A.x*6);
      stalk(a,middle,r+w*.16,r+w*.074,0,0);
      stalk(middle,b,r+w*.08,r,0,0);
      if(j<2&&step>1){
        const side=step%2?1:-1;
        const dx=j?.16+rand()*.41:.33+rand()*.6;
        const end=b.clone().add(basis(-dx,rand()*(j?.66:1.16)-(j?.21:.34),side*(rand()*.56+.19)));
        branch(b,end,r*.55,j+1);
      }else if(j===2){
        const az=rand()*6.28;
        blade(b,az,.11+rand()*.12,.018+rand()*.019,.9,rand()-.42,.92,.74+rand()*.45,1);
        if(step%2===0)blade(b,az+2.7,.19,.028,.88,.27,.65,.81,1);
        for(let k=0;k<2;k++){
          const p=b.clone().add(polar(az+k*2.68,.028+rand()*.028,.057*rand()));
          stalk(b,p,.002,.0008,0,0);
          bloom(p,.023+rand()*.019,.61+.52*rand());
        }
      }
      a=b;
    }
  }
  const main=[basis(6.81,.04,-2.15),basis(6.78,1.66,-2.19),basis(6.43,2.31,-2.16),
    basis(5.93,2.75,-2.21),basis(5.43,3.47,-2.31),basis(4.84,3.78,-2.38),basis(4.27,4.17,-2.51)];
  const mainSpine=new THREE.CatmullRomCurve3(main);
  for(let i=1;i<main.length;i++){
    const r=.132-.017*i;
    const branchPoint=t=>mainSpine.getPoint((i-1+t)/(main.length-1));
    for(let j=0;j<6;j++)stalk(branchPoint(j/6),branchPoint((j+1)/6),
      r+.019*(1-j/6),r+.019*(1-(j+1)/6),0,0);
    if(i>=3)for(const side of [-1,1]){
      const end=main[i].clone().add(basis(-.5-rand()*.52,.48+rand()*.84,.82*side));
      branch(main[i],end,.34*r,0);
    }
  }
  // Rhizome groups and terminal seed panicles, with different heights and
  // density breaks around the landing. The foot and tip never share a bend.
  const beds=[[1.405,9.69,.164],[.405,10.1,.179],[3.68,10.2,.29],[5.69,10.43,.18],
    [1.721,6.64,.095],[.116,6.71,.093],[4.52,10.49,.13],[2.58,10.78,.19]];
  for(const [heading,R,extent] of beds){
    for(let j=0;j<35;j++){
      const q=heading+extent*(rand()+rand()-1);
      const r=R+(rand()-.5)*.76;
      const length=.1+rand()**1.5*.46;
      const base=new V(-r*sin(q),GROUND-.019,-r*cos(q));
      const gain=.63+rand()*.71;
      for(let k=0;k<11;k++){
        const a=rand()*6.28;
        const size=length*(.53+.64*rand());
        blade(base.clone().add(polar(a,rand()*.071)),a,size,.003+rand()*.011,.22+rand()*.67,.22+rand()*.74,1.18,gain,2);
      }
      if(j%3===1){
        const a=q+rand()*3.1;
        const tip=base.clone().add(polar(a,.113,.23+length));
        stalk(base,tip,.003,.0018,4,0,gain);
        if(j%2===0){
          bloom(tip,.021+rand()*.015,.97+rand()*.37);
        }else{
          for(let k=0;k<11;k++){
            const ht=k/11;
            const b=tip.clone().add(polar(a,.055*ht,.158*ht));
            stalk(b,b.clone().add(polar(a+.54*k,.035*(1.-ht),.044)),.0073-.003*ht,.0009,5,0,gain);
            if(k)stalk(tip,b,.0014,.0009,4,0,gain);
          }
        }
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('plant',new THREE.Float32BufferAttribute(code,4));g.setIndex(indices);
  const m=new THREE.ShaderMaterial({uniforms:u,side:THREE.DoubleSide,alphaToCoverage:true,
    vertexShader:`
      attribute vec4 plant;
      varying vec4 kind;
      varying vec3 world;
      uniform float uTime,wet,snow;uniform vec4 snowBed,flow;
      void main(){
        vec3 p=position;
        float branch=smoothstep(.68,2.89,p.y);
        float wind=.53+.27*sin(.71*uTime+.41*p.z)+.2*sin(1.87*uTime-.53*p.x);
        float freeTip=plant.w+.027*branch;
        float swing=wind*(.69+1.37*flow.z)*(1.-.49*snow)*(.046*smoothstep(.02,.64,p.y)+freeTip);
        p.x+=swing*sin(.93*uTime+p.y+.66*p.z);
        p.z+=.53*swing*sin(.8*uTime+p.x*.81);
        if(plant.x>=2.&&position.y<1.)p.y*=1.-snowBed.y*.63;
        kind=plant;world=p;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec4 kind;
      varying vec3 world;
      uniform vec3 sunDir,skyFill,landFill,beam,burstColor,lanternHue;
      uniform vec4 lanternLight[4];
      uniform sampler2D grain;
      uniform float spring,autumn,uNight,snow,wet,flash;uniform vec4 snowBed,seasonMix;
      void main(){
        vec3 n=cross(dFdx(world),dFdy(world));n*=inversesqrt(max(.0000000000000001,dot(n,n)));
        vec3 eye=normalize(cameraPosition-world);
        float nearLens=smoothstep(.48,1.72,length(cameraPosition-world));
        if(nearLens<1.&&fract(dot(floor(gl_FragCoord.xy),vec2(.381966,.75488)))>nearLens)discard;
        float age=kind.y;
        float wood=1.-step(.5,kind.x);
        float petal=1.-step(.4,abs(kind.x-3.));
        float noise=texture2D(grain,world.xz*.029+world.y*.031).g;
        float veins=texture2D(grain,world.xz*.273+world.y*.36).g;
        if((petal>.5||kind.x>5.5)&&spring<.08)discard;
        float heat=smoothstep(.13,.92,.65*noise+.42*kind.z);
        vec3 leaf=mix(vec3(.017,.049,.008),vec3(.139,.198,.028),.61*age+.32*noise);
        leaf=mix(leaf,mix(vec3(.29,.057,.008),vec3(.68,.288,.029),heat),autumn*.94);
        if(kind.x>4.5)leaf=mix(vec3(.29,.213,.09),vec3(.86,.61,.26),age);
        vec3 flower=mix(vec3(.38,.038,.046),vec3(1.,.654,.584),age);
        flower+=vec3(.094,.224,.26)*smoothstep(.8,1.17,kind.z)*age;
        if(world.y<1.)flower=mix(vec3(.86,.43,.076),vec3(.96,.87,.61),age);
        leaf=mix(leaf,vec3(.103,.058,.026)*(.55+age),seasonMix.w*(.62+.3*noise));
        leaf*=mix(vec3(1.),vec3(.68,1.13,.86),seasonMix.y);
        float flowering=spring*(1.-snow);
        vec3 base=mix(leaf,flower,flowering*petal);
        base*=.68+.44*veins+.15*noise;
        if(kind.x>5.5)base=vec3(.77,.367,.032);
        base=mix(base,vec3(.073,.047,.032)*(.39+noise*.67+.58*veins),wood);
        if(kind.x>.5&&kind.x<1.5)base*=vec3(.71,.87,1.07)*(.85+.24*heat);
        float frost=smoothstep(.07,.92,snowBed.y+.28*(noise-.5))*smoothstep(.14,.81,n.y*.64+.29*noise+.24*(1.-wood));
        base=mix(base,vec3(.79,.87,.96),frost);
        float open=mix(.28,1.,smoothstep(.016,.378,world.y))*(.62+.38*kind.z);
        float wrap=max(.0,dot(n,sunDir));
        float transmit=max(.0,-dot(n,sunDir))*(1.-wood);
        vec3 diffuse=mix(landFill,skyFill,.53+.46*n.y);
        diffuse+=beam*(.87*wrap+transmit*vec3(.89,.87,.48))*(.51+.48*heat);
        diffuse+=vec3(.079,.063,.072)*uNight;
        diffuse+=burstColor*flash*.36;
        for(int i=0;i<4;i++){
          vec3 d=lanternLight[i].xyz-world;
          diffuse+=lanternHue*lanternLight[i].w/(.79+dot(d,d))*(.39+max(.0,dot(n,normalize(d))));
        }
        float lobe=pow(max(0.,dot(n,normalize(eye+sunDir))),23.+43.*wet);
        vec3 light=diffuse*base*open+beam*lobe*wrap*(.052+.12*wet);
        gl_FragColor=vec4(light,1.);
      }`});
  const mesh=new THREE.Mesh(g,m);
  mesh.name='Plum bough and sedges';
  partitionCrown(mesh,dispose,2.25);
  root.add(mesh);dispose.push(g,m);
}
