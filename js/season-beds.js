import * as THREE from 'three';
import {GROUND} from './site.js';
import {hash} from './almanac.js';
import {airShader} from './daylight.js';

// One indexed mesh for the current planting. All blades, petals and stems
// are curved in 3D. The roots never move when another lens is selected.
const TAU=2*Math.PI,{cos,sin,sqrt}=Math;
const garden={
  spring:[0x54773e,0x8ea34d,0xe892a3,0xffdbcb,0xfff3e1],
  summer:[0x345831,0x758c3a,0xa693ea,0xe1bfff,0xe5f0ff],
  autumn:[0xb98341,0x817439,0xeb932a,0xffca4e,0xf5e2b0],
  winter:[0x244630,0x617349,0xaa2519,0xd84921,0xffda86]
};
function plantMesh(plan,season,city){
  const pos=[],color=[],param=[],indices=[];
  const cold=season==='winter',summer=season==='summer',autumn=season==='autumn';
  const paint=new THREE.Color(),tones=garden[season];
  function vertex(p,c,shade,flex,kind){
    paint.setHex(c);
    color.push(paint.r*shade,paint.g*shade,paint.b*shade);
    pos.push(...p);param.push(flex,kind);
  }
  function patch(rows,cols,fn){
    const first=pos.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      fn(j/rows,i/cols);
      if(i&&j){
        const k=first+j*(cols+1)+i;
        indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1);
      }
    }
  }
  for(const plot of plan.plots){
    const {x,z,scale,angle,type,id}=plot;
    let stream=plan.seed+311*id;
    const r=()=>hash(++stream);
    const pot=city?.34+.11*scale:.043;
    const soilAngle=angle+id*2.39996;
    const rad=(city?.372:.495)*scale;
    // Cast stone containers in town, low mossy beds by the water.
    const profile=city?[[0,.78],[.068,.78],[.1,.89],[.89,1],[.92,1],[1,.974],[1,.868],[.89,.86],[.89,0]]:
      [[0,1.12],[.52,1],[.92,.67],[1,0]];
    for(let j=1;j<profile.length;j++){
      const [y0,r0]=profile[j-1],[y1,r1]=profile[j];
      patch(1,city?26:22,(v,s)=>{
        const a=TAU*s+angle;
        const rr=rad*(r0+v*(r1-r0))*(city?1:.92+.126*sin(a*5+id)+.106*cos(a*3+angle)+.053*sin(9*a));
        const soil=j===profile.length-1;
        vertex([x+cos(a)*rr,GROUND+pot*(y0+v*(y1-y0)),z+sin(a)*rr],
          city&&!soil?(j===4?0xb69253:0x545e68):cold?0x807054:0x686548,.71+.18*(y0+v*(y1-y0))+.12*cos(a*7+soilAngle),0,city&&j===4?3:0);
      });
    }
    // Break up the rim with low rosettes. Their roots stay in the mound
    // even where wind presses the outer blades against the paving.
    if(!city)for(let j=0;j<29;j++){
      const a=soilAngle+j*2.39996,spread=.52+.36*hash(id*973+j+81);
      const X=x+rad*spread*cos(a),Z=z+rad*spread*sin(a);
      const size=scale*(.55+.56*hash(id*357+j))*(cold?.69:1.);
      for(let k=0;k<5;k++){
        const dir=a+2.39996*k,dl=size*(.105+.042*cos(11*j+k*6.7)),width=dl*.26;
        patch(3,2,(t,s)=>{
          const w=(s*2-1)*width*(.013+sin(t*3.08)**.77);
          const y=dl*t*(1.18-.94*t+.2*sin(dir))+.43*Math.abs(w);
          vertex([X+cos(dir)*dl*t-w*sin(dir),GROUND+.019+y,Z+sin(dir)*dl*t+w*cos(dir)],
            tones[k===1?1:0],.41+.61*t,Math.max(0,y),1);
        });
      }
    }
    for(let n=0;n<(city?15:16);n++){
      const az=TAU*r(),d=rad*.76*sqrt(r()),height=(.114+r()**1.8*.53)*scale*(city?.74:1);
      const X=x+cos(az)*d,Y=GROUND+pot*(city?.886:.6),Z=z+sin(az)*d;
      const lean=.09+.28*r(),tilt=r()*6.28;
      const path=f=>[X+height*lean*f*f*cos(tilt),Y+f*height,Z+height*lean*f*f*sin(tilt)];
      const stem=cold?0x56402b:tones[0];
      patch(4,4,(f,s)=>{
        const [a,b,c]=path(f),w=(.0057-.003*f)*scale;
        vertex([a+cos(TAU*s)*w,b,c+sin(TAU*s)*w],stem,.61+.47*f,f*height,1);
      });
      // Folded midrib and a drooping tip. Root and petiole use the same
      // pressure field as the flower, without quad silhouettes.
      for(let blade=0;blade<(summer?7:5);blade++){
        const dir=az+2.4*blade+.32*r(),base=.15+blade*.082;
        const [a,b,c]=path(base);
        const L=(.13+.167*r())*scale*(cold?.66:1),W=L*(summer?.213:cold?.167:.112);
        const hue=tones[r()<.33?1:0],sag=.18+r()*.46;
        patch(5,2,(f,s)=>{
          const edge=2*s-1,span=sin(f*Math.PI)**.82*W,dl=f*L;
          const y=b+dl*(.61-f*sag)+.32*span*Math.abs(edge);
          vertex([a+cos(dir)*dl+sin(dir)*span*edge,y,c+sin(dir)*dl-cos(dir)*span*edge],
            hue,(.58+.5*f)*(1-.14*Math.abs(edge)),y-Y,1);
        });
      }
      if(r()>.37+.52*plan.peakFlowers)continue;
      const [a,b,c]=path(1);
      const petal=tones[2+((type+Math.floor(r()*2))%3)];
      const size=(.026+.019*r())*scale;
      const count=cold?0:autumn?13:summer?6:5;
      for(let i=0;i<count;i++){
        const dir=tilt+TAU*(i+.08*r())/count,L=size*(.78+r()*.55);
        const incline=.11+.57*r(),roll=r()-.5;
        patch(4,2,(f,s)=>{
          const e=2*s-1,w=L*(autumn?.164:.43)*sin(f*2.91)**.58*e;
          const dl=L*f;
          vertex([a+cos(dir)*dl+sin(dir)*w,b+dl*(incline-.42*f*f)+.37*Math.abs(w)+w*roll,c+sin(dir)*dl-cos(dir)*w],
            petal,.55+f*.77,height,2);
        });
      }
      const ball=size*(cold?.47:.284);
      patch(4,7,(f,s)=>{
        const h=3.14*(f-.5),w=ball*cos(h);
        vertex([a+w*cos(TAU*s),b+ball*(.45+sin(h)),c+w*sin(TAU*s)],cold?tones[2+n%2]:0xffb72e,.67+.53*f,height,2);
      });
    }
  }
  const geo=new THREE.BufferGeometry();
  for(const [key,data,size] of [['position',pos,3],['albedo',color,3],['shoot',param,2]])
    geo.setAttribute(key,new THREE.Float32BufferAttribute(data,size));
  geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();
  return geo;
}

export function seasonalBeds(near,u,city,dispose){
  const material=new THREE.ShaderMaterial({uniforms:u,side:THREE.DoubleSide,
    vertexShader:`
      attribute vec3 albedo;
      attribute vec2 shoot;
      uniform float uTime;
      uniform vec4 flow,snowBed;
      varying vec3 p,N,ink;
      varying float part;
      void main(){
        p=position;ink=albedo;part=shoot.y;
        float wave=uTime*1.45-dot(p.xz,flow.xy)*1.34;
        float force=flow.z*(.41+.21*sin(wave)+.13*cos(2.36*wave));
        p.xz+=flow.xy*shoot.x*shoot.x*force;
        p.y-=shoot.x*shoot.x*(.104*snowBed.y+.23*force*force);
        N=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 p,N,ink;
      varying float part;
      uniform vec3 sunDir,burstColor;
      uniform float daylightGain,uNight,flash,wet;
      ${airShader}
      void main(){
        vec3 n=normalize(N+vec3(.0001));
        if(dot(n,cameraPosition-p)<0.)n=-n;
        float thin=step(.5,part)*(1.-step(2.5,part));
        float dotL=dot(n,sunDir);
        float back=max(0.,-dotL)*thin*.57;
        float catchment=pow(max(.0,n.y),1.4);
        float snow=smoothstep(.022,.71,catchment*mix(snowBed.w,snowBed.y,thin));
        vec3 surface=mix(ink*(1.-wet*.19),vec3(.69,.78,.88),snow);
        float ao=.56+.44*smoothstep(.02,.46,p.y);
        vec3 light=diffuseSky(n)+skyFill*(.13+.22*thin);
        light+=beam*cloudGap(p)*mountainSun(p,n)*daylightGain*(max(.0,dotL)+back);
        light+=uNight*vec3(.19,.128,.081)+flash*burstColor*.72;
        vec3 col=surface*light*ao;
        if(part>2.5)col+=uNight*vec3(1.,.58,.24);
        gl_FragColor=vec4(airPath(col,p,0.),1.);
      }`});
  let set,previous,currentSeason;
  dispose.push(material,{dispose(){set?.geometry.dispose()}});
  return (plan,season)=>{
    if(previous===plan&&season===currentSeason)return;
    previous=plan;currentSeason=season;
    const geo=plantMesh(plan,season,city);
    if(!set){
      set=new THREE.Mesh(geo,material);
      set.name='Seasonal planting';
      near.add(set);
    }else{set.geometry.dispose();set.geometry=geo}
  };
}
