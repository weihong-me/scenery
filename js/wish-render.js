import * as THREE from 'three';
import { closeFlight, projectors } from './wish-flight.js';
import { wishLens } from './wish-lens.js';
import { icons, typeset } from './wish-theme.js';

import {panelScale} from './quality.js';

function mask(w,h){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  return canvas.getContext('2d',{willReadFrequently:true});
}

function sample(g,step,limit,random){
  const {width:w,height:h}=g.canvas;
  const pixels=g.getImageData(0,0,w,h).data;
  const points=[];
  for(let y=step/2;y<h;y+=step)for(let x=step/2;x<w;x+=step){
    if(pixels[((y|0)*w+(x|0))*4+3]>65)points.push([x/w,y/h]);
  }
  for(let i=points.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [points[i],points[j]]=[points[j],points[i]];
  }
  if(points.length>limit)points.length=limit;
  return points;
}

// Partition both formations along the same axes so nearby lights travel together.
function orderFormation(points,axis=0){
  points.sort((a,b)=>a[axis]-b[axis]);
  if(points.length<=12)return points;
  const half=points.length>>1;
  return orderFormation(points.slice(0,half),1-axis).concat(orderFormation(points.slice(half),1-axis));
}

function layout(theme,title,subtitle,eco,random){
  const aspect=innerWidth/innerHeight;
  const pixels=innerHeight*panelScale(innerWidth,innerHeight,Infinity,null,0,eco);
  const h=Math.max(1,Math.round(pixels)),w=Math.max(1,Math.round(pixels*aspect));
  const {lines,byline}=typeset(title,subtitle,aspect);
  const g=mask(w,h);
  const font=theme.lake?'"STKaiti","KaiTi","Songti SC","SimSun",serif':'"Microsoft YaHei","PingFang SC",sans-serif';
  const narrow=aspect<1.22;
  // Conservative nearest skyline in the locked lens. Leave more room above
  // the pagoda for the lunar disc when a full line passes over its azimuth.
  const roof=theme.studio?.75:theme.city?.325:.445;
  const two=lines.length>1;
  const long=theme.lake&&(title.length>6||theme.event==='moon'&&title.length>4);
  const center=theme.studio?.405:theme.city?(two?.123:.135):long?.148:two?.16:.196;
  const rows=[];
  g.textAlign='center';g.textBaseline='alphabetic';
  function block(text,ratio,y,weight,maxWidth){
    g.font=weight+' 100px '+font;
    const widest=Math.max(1,...text.map(s=>g.measureText(s).width));
    const size=Math.min(h*ratio,w*maxWidth*100/widest);
    g.font=weight+' '+size+'px '+font;
    const lineHeight=size*1.13;
    for(const [i,row] of text.entries()){
      if(!row)continue;
      const m=g.measureText(row),Y=y*h+lineHeight*(i-(text.length-1)*.5);
      const up=m.actualBoundingBoxAscent??size*.85,down=m.actualBoundingBoxDescent??size*.15;
      g.fillText(row,w*.5,Y+(up-down)/2);
      const half=Math.max(m.actualBoundingBoxLeft||0,m.actualBoundingBoxRight||0,m.width/2)/w;
      rows.push({left:.5-half,right:.5+half,top:(Y-(up+down)*.5)/h,bottom:(Y+(up+down)*.5)/h});
    }
    return size;
  }
  g.fillStyle='white';
  const size=block(lines,theme.studio?.161:two?(theme.city?.078:.099):theme.city?.132:long?.122:.148,
    center,theme.city?700:600,narrow?.85:.775);
  const step=Math.max(1.25,size/(theme.city?26:39));
  const points=sample(g,step,eco?3800:9600,random);
  const glyphCount=points.length;
  if(glyphCount)for(let i=glyphCount;i<950;i++)points.push(points[i%glyphCount]);

  g.globalCompositeOperation='source-in';
  g.fillStyle='#f00';g.fillRect(0,0,w,h);
  g.globalCompositeOperation='source-over';
  const titleMask=new THREE.CanvasTexture(g.canvas);
  titleMask.minFilter=THREE.LinearMipmapLinearFilter;
  const reserve=byline.length>1?.049:.027;
  const subtitleY=Math.min(roof-reserve-.023,center+size/h*(two?1.15:.59)+(byline.length>1?.066:.047));
  g.fillStyle='#0f0';
  block(byline,byline.length>1?.033:.041,subtitleY,500,theme.lake&&theme.night?(theme.event==='moon'?.35:.448):.655);
  g.globalCompositeOperation='destination-over';
  g.fillStyle='#000';g.fillRect(0,0,w,h);
  const icon=mask(384,384);
  icon.scale(3.84,3.84);icon.lineWidth=2.1;icon.lineJoin='round';icon.lineCap='round';
  icon.strokeStyle='#00f';
  // Paired aerial ribbons over the bridge. Ordinary days follow eddies from
  // the water, while personal occasions have a brief recognisable silhouette.
  const nature=theme.lake&&['flower','star','snow','lotus','leaf'].includes(theme.motif);
  const ribbon=(theme.city&&theme.close)||nature||(!theme.lake&&['star','flower','snow','leaf','lotus'].includes(theme.motif));
  if(nature){
    // Trace two receding ridges and ripples. The town and city use
    // different groupings even when the dedication has no occasion.
    icon.lineWidth=.92;
    for(const path of ['M4 59Q14 57 19 49L23 46L29 49L34 46Q41 35 46 33L52 42L56 43Q65 55 76 57',
      'M30 55L35 53L42 44L47 41L49 38 M55 51Q61 48 67 42L73 45L77 50L81 49L87 55L96 57',
      'M13 62Q38 60 51 62T86 62 M36 66H69 M42 70H56 M60 35Q58 31 55 31Q60 31 60 35Q61 31 65 31'])
      icon.stroke(new Path2D(path));
    icon.beginPath();icon.arc(73,34,5,0,2*Math.PI);icon.stroke();
  }else if(ribbon){
    for(const sign of [-1,1])for(let j=0;j<3;j++){
      icon.beginPath();
      icon.lineWidth=.88-j*.14;
      for(let i=0;i<=180;i++){
        const t=i/180;
        const y=50+sign*(21-j*3)*Math.sin(2*Math.PI*t)*Math.sin(Math.PI*t);
        icon.lineTo(4+t*92,y);
      }
      icon.stroke();
    }
  }else icon.stroke(new Path2D(icons[theme.motif]));
  const scale=Math.min(ribbon?.485:theme.city?.281:.32,aspect*.72);
  const extent=h*scale;
  g.globalCompositeOperation='lighter';
  g.drawImage(icon.canvas,(w-extent)/2,h*(center+.04)-extent/2,extent,extent);
  const shape=sample(icon,1.5,5800,random);
  const symbol=Array.from({length:points.length},(_,i)=>shape[i%shape.length]);
  return {points:orderFormation(points),symbol:orderFormation(symbol),
    center,aspect,titleMask,step:step/h,scale,rows};
}
export function createShow(app,theme,title,subtitle){
  const eco=app.settings.p.eco||app.limited;
  let state=theme.seed;
  const random=()=>(state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
  const {points,symbol,center,aspect,titleMask,step,scale,rows}=layout(theme,title,subtitle,eco,random);
  const scene=new THREE.Scene(),camera=new THREE.Camera();
  const {renderer,yu7}=app;
  const n=points.length,extra=theme.medium==='butterfly'?(eco?18:32):(eco?42:100);
  const pos=[],dest=[],form=[];
  const v=new THREE.Vector3();
  if(theme.studio&&!yu7.particleGeo){
    yu7.buildStardustParticles();
    yu7.applyPalette(yu7.currentPalette,yu7.sceneId);
    yu7.syncVisibility();
  }
  const model=yu7.particleGeo?.attributes.position;
  app.camera.updateMatrixWorld();yu7.carPivot.updateWorldMatrix(true,false);
  for(let i=0;i<n+extra;i++){
    const a=random(),b=random(),seed=random();
    if(theme.studio&&model){
      v.fromBufferAttribute(model,Math.floor(a*model.count)).applyMatrix4(yu7.carPivot.matrixWorld).project(app.camera);
      pos.push(.5+v.x*.5,.5-v.y*.5,seed);
    }else if(theme.medium==='drones'){
      const u=i/Math.max(1,n+extra-1);
      const rank=Math.floor(u*10);
      // Staggered rows follow a shallow wave above the skyline.
      const row=i%13,lane=Math.floor(i/13)%11;
      pos.push(.052+rank*.09+.0071*lane+.002*a,
        .49-.053*Math.cos(rank*.82)+.012*(row-6)+.002*b,seed);
    }else pos.push(a,theme.weather==='snow'||theme.weather==='rain'||theme.weather==='storm'?-b*.4:.4+.45*b,seed);
    const [x,y]=symbol[i%symbol.length]||[.5,.5];

    form.push(.5+(x-.5)*scale/aspect,center+.04+(y-.5)*scale);
    if(i<n)dest.push(...points[i],0);
    else if(theme.medium==='drones'){
      const side=i%2?1:-1;
      const u=(i-n)/extra;
      dest.push(.5+side*(.19+.25*u),.435-.26*u*u+.02*Math.sin(u*12),1);
    }else if(theme.medium==='butterfly'){
      const side=i%2?1:-1;
      dest.push(.5+side*(.11+.36*a),.77-.26*a+.096*(b-.5),1);
    }else dest.push(a,.08+b*.75,1);
  }
  const geo=new THREE.BufferGeometry();
  for(const [key,data,k] of [['position',pos,3],['targetPos',dest,3],['iconPos',form,2]])
    geo.setAttribute(key,new THREE.Float32BufferAttribute(data,k));
  const uniforms={};
  const stage=!theme.studio&&app.worldManager.activeWorld.stage;
  // A separate lens leaves the parked car orbit untouched. The final camera
  // defines a readable formation plane. The live lens moves independently.
  const lens=stage?new THREE.PerspectiveCamera(app.camera.fov,aspect,.1,220):null;
  const anchor=new THREE.Matrix4(),aim=new THREE.Vector3();
  const shot={},reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function pose(r,pan,lift,zoom=1,tilt=0){
    if(lens.zoom!==zoom){lens.zoom=zoom;lens.updateProjectionMatrix()}
    lens.position.set(.799*r+.601*pan,lift,.601*r-.799*pan);
    aim.set(theme.city?-27.2:-25.4,(theme.city?7.21:5.19)+tilt,theme.city?-20.4:-22.6);
    lens.lookAt(aim);
    lens.updateMatrixWorld();
  }
  if(stage){
    pose(-6.6,0,1.78);
    anchor.multiplyMatrices(lens.matrixWorld,lens.projectionMatrixInverse);
  }
  const vars={anchor,clock:0,aspect,center,grid:step,px:1,letters:titleMask,
    tint:new THREE.Vector3(...new THREE.Color(theme.base).convertLinearToSRGB().toArray()),
    lightTint:new THREE.Vector3(...new THREE.Color(theme.light).convertLinearToSRGB().toArray())};
  for(const [key,value] of Object.entries(vars))uniforms[key]={value};
  uniforms.greetingWind=app.worldManager.activeWorld.lighting?.flow||{value:new THREE.Vector4()};
  const defines={[theme.medium.toUpperCase()]:1};
  if(stage)defines.SPATIAL=1;
  if(theme.city)defines.CITY=1;
  if(theme.lake)defines.LAKE=1;
  if(theme.night)defines.NIGHT=1;
  if(theme.weather==='storm')defines.STORM=1;
  const lamps=projectors(stage,theme,uniforms.clock,anchor);
  const flight=closeFlight(stage,theme,uniforms.clock,eco);
  const common={transparent:true,depthWrite:false,depthTest:false,uniforms,defines};
  const veil=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({...common,
    vertexShader:`varying vec2 coord;
    void main(){coord=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 coord;
    uniform sampler2D letters;
    uniform vec3 tint,lightTint;
    uniform float clock,center,aspect;
    void main(){
      vec2 p=coord;
      float reveal=smoothstep(11.08,13.03,clock-1.12*(p.x-.5));
      float emblem=smoothstep(4.75,6.22,clock)*(1.-smoothstep(7.91,9.36,clock));
      // Let the caption settle before the two personal blooms reach full size.
      float sub=smoothstep(11.91,13.67,clock);
      float dist=(p.y-center-.026)*4.25;
      float haze=exp(-dist*dist)*smoothstep(0.,2.,clock);
      #ifdef NIGHT
        float opacity=.18+.33*haze;
      #else
        float opacity=.18+.62*haze;
      #endif
      #ifdef SPATIAL
        opacity*=.66;
        // Ease off the contrast veil while the points travel between shapes.
        float crossing=smoothstep(8.1,9.7,clock)*(1.-smoothstep(11.7,13.32,clock));
        opacity*=1.-.39*crossing;
      #endif
      vec3 bg=vec3(.014,.034,.098);
      #ifdef HOLOGRAM
        float cone=smoothstep(.0,.14,.48-abs(p.x-.5)-.24*p.y)*(1.-smoothstep(15.,20.,clock));
        float beam=max(0.,1.-abs(p.y-.53)*2.6);
        float fan=abs(p.x-.5)/max(.04,.61-p.y);
        float projection=pow(.5+.5*sin(35.*fan+clock*.6),9.);
        bg+=tint*beam*cone*max(0.,1.-fan*.55)*(.16+.11*projection)*smoothstep(.6,.9,1.-p.y+.4);
        bg+=tint*cone*(.07+.032*cos(p.y*530.+clock*4.));
      #endif
      vec2 letterUV=vec2(p.x,1.-p.y);
      vec3 strokes=texture2D(letters,letterUV).rgb;
      vec2 ink=strokes.rg;
      #ifdef SPATIAL
        opacity*=1.-.77*max(strokes.b*emblem,ink.r*reveal);
      #endif
      ink.g=smoothstep(.035,.78,ink.g);
      vec3 aura=textureLod(letters,letterUV,3.6).rgb;
      float halo=emblem*(.41*aura.b+.14*strokes.b);
      float sweep=exp(-125.*pow(abs(p.x-.5-.13*sin((clock-6.)*1.73)),2.));
      bg+=mix(tint,lightTint,sweep)*halo;
      float outer=textureLod(letters,letterUV,5.35).r;
      float pulse=.78+.14*cos(clock*1.37)+.35*exp(-100.*pow(abs(p.x-(clock-12.)*.31),2.));
      bg+=tint*reveal*pulse*(aura.r*.46+outer*.38);
      bg*=1.-min(.88,aura.g*sub*1.9);
      #ifdef DRONES
        float a=ink.r*reveal*.28+ink.g*sub;
      #else
        float a=ink.r*reveal*.69+ink.g*sub;
      #endif
      vec3 color=mix(tint,lightTint,.58+.31*sin(min(clock,20.)*.8+p.x*9.));
      color=mix(color,vec3(1.),ink.g*.78);
      #ifdef LAKE
        color=mix(color,mix(lightTint,vec3(1.),.63),ink.r*.72);
      #endif
      float wave=smoothstep(13.1,14.7,clock)*(1.-smoothstep(15.1,17.,clock));
      float shine=exp(-193.*pow(abs(p.x-(clock-12.85)*.28),2.))*wave;
      color+=vec3(.27,.21,.13)*shine;
      bg+=lightTint*(shine*aura.r*.62+emblem*aura.b*.24);
      gl_FragColor=vec4(mix(bg,color,a),mix(opacity,1.,a)*smoothstep(0.,1.8,clock));
    }`}));
  const swarm=new THREE.Points(geo,new THREE.ShaderMaterial({...common,
    vertexShader:`attribute vec3 targetPos;
    attribute vec2 iconPos;
    uniform mat4 anchor;
    uniform float clock,aspect,grid,px,center;
    uniform vec4 greetingWind;
    varying float seed,drifter,alpha,planeX;
    void main(){
      seed=position.z;drifter=targetPos.z;
      float t=clock;
      float q=seed*628.;
      float rise=smoothstep(1.+seed*1.4,5.48+seed*1.05,t);
      float settle=smoothstep(7.93+1.2*targetPos.x+.55*seed,11.37+targetPos.x*1.34+.26*seed,t);
      vec2 p=position.xy;
      vec2 unit=vec2(1./aspect,1.);
      #ifdef STARS
        vec2 orbit=vec2(.5,center)+unit*vec2(cos(q+t*1.7),sin(q+t*1.7)*.54)*(.13+.39*seed);
        p=mix(p,orbit,smoothstep(.65,4.,t));
      #endif
      #ifdef DRONES
        float column=clamp(floor((p.x-.051)/.09),0.,9.);
        float delay=.097*column+.36*seed;
        rise=smoothstep(.8+delay,5.32+delay,t);
        settle=smoothstep(8.+targetPos.x*1.24,11.58+targetPos.x*1.33+.22*seed,t);
      #endif
      vec2 target=mix(iconPos,targetPos.xy,settle);
      p=mix(p,target,rise);
      float spread=sin(rise*3.14159)+.75*sin(settle*3.14159);
      #ifdef DRONES
        float arc=sin(3.14159*rise);
        float turn=sin(3.14159*settle);
        p+=unit*vec2(arc*.038*sin(column*1.73)+turn*(targetPos.x-.5)*.19,
          -arc*(.11+.015*cos(column))-.065*turn*cos(targetPos.x*8.));
      #elif defined(CITY)
        p+=unit*spread*vec2(.12*sin(q),-.11*seed);
      #else
        float bank=6.28318*(.5+.5*sign(sin(q*3.)))*.25;
        float a=t*.92+targetPos.x*7.+bank+seed*.46;
        p+=unit*spread*(vec2(.094*sin(a),.052*cos(a))+.029*vec2(sin(q+1.39*t),cos(q+t)));
      #endif
      float pulse=.5+.5*sin(t*2.4+q);
      #ifdef DRONES
        p+=unit*vec2(cos(q+t),sin(t*1.3+q))*.0003;
      #else
        p+=unit*vec2(cos(q+t),sin(t*1.3+q))*mix(.0011,.00031,smoothstep(12.,17.,t));
      #endif
      // Two counter-rotating streams, then a slow orbit clear of the subtitle.
      float arrival=smoothstep(1.2,5.94,t);
      float departure=smoothstep(8.,12.95,t);
      float size=max(.0038,grid*1.15);
      if(drifter>.5){
        #ifdef DRONES
          float signX=targetPos.x<.5?-1.:1.;
          float order=clamp((abs(targetPos.x-.5)-.19)*4.,0.,1.);
          float phase=1.87*(1.-order)+.52*t;
          vec2 orbit=vec2(.5,center+.04)+unit*vec2(.246*signX*cos(phase),.169*sin(phase));
          vec2 led=targetPos.xy+vec2(0.,.008*sin(18.*targetPos.x+t));
          p=mix(position.xy,mix(orbit,led,departure),arrival);
        #elif defined(BUTTERFLY)
          float beat=t*(.55+seed*.45)+q;
          vec2 drift=vec2(.086*sin(beat)+.024*cos(beat*1.8),.052*cos(beat*1.36)+.012*sin(beat*3.));
          vec2 arc=vec2(.5,center+.04)+unit*vec2(.24*cos(beat),.17*sin(beat));
          p=mix(position.xy,mix(arc,targetPos.xy+unit*drift,departure),arrival);
          p.y-=.14*sin(rise*3.14159);
        #elif defined(SNOW) || defined(LEAF)
          p=vec2(targetPos.x+.036*sin(q+t),fract(targetPos.y+t*(.027+.042*seed)));
        #else
          p=mix(p,targetPos.xy+unit*vec2(.06*sin(t*.34+q),.055*cos(t*.56+q)),rise);
        #endif
        size=.004+.009*seed;
        #ifdef DRONES
          size=.005;
        #endif
        #ifdef BUTTERFLY
          size=.016+.026*seed*seed;
        #elif defined(LEAF)
          size*=1.63;
        #elif defined(SNOW)
          size*=.88;
        #endif
        #ifdef BUTTERFLY
          size*=.64;
        #endif
      }
      // Wind affects free flight only. Stop deflecting the calligraphy
      // before it resolves. Keep a clear, steady centre for the portrait.
      #if defined(SPATIAL) && !defined(DRONES) && !defined(HOLOGRAM)
        float forcing=greetingWind.z*mix(1.-settle,1.,drifter);
        vec2 gust=vec2(dot(greetingWind.xy,vec2(.601,-.799)),.12*sin(1.53*t+q));
        p+=unit*gust*forcing*(.021+.017*sin(t*.93+q))*(.6+.8*seed);
      #endif
      alpha=smoothstep(.12,1.65,t)*mix(.74+.26*pulse,.94+.06*pulse,smoothstep(12.,15.,t));
      #ifdef DRONES
        alpha*=smoothstep(.8+delay,1.31+delay,t);
      #endif
      if(drifter>.5){
        float clearText=max(smoothstep(.16,.23,abs(p.y-center)),smoothstep(.41,.47,abs(p.x-.5)));
        alpha*=mix(.92,.85*clearText,departure);
      }else{
        size*=mix(.74,.9,smoothstep(11.2,15.,t));
        alpha*=.67+.33*smoothstep(9.3,13.,t);
        float wave=exp(-165.*pow(abs(targetPos.x-(clock-12.85)*.28),2.));
        size*=1.+.23*wave+.14*exp(-6.*(t-6.)*(t-6.));
      }
      #ifdef DRONES
        gl_PointSize=max(3.,size*px*1.95);
      #else
        gl_PointSize=max(3.,size*px*2.35);
      #endif
      planeX=p.x;
      vec4 ndc=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);
      #ifdef SPATIAL
        // Unproject through the final lens at varying eye depths. Free
        // particles keep moving in depth after the main formation settles.
        float depth=mix(5.+seed*3.,28.4,rise)+spread*5.*sin(q+t);
        // Stagger the crossing paths front-to-back, clear the title by lock.
        depth+=(targetPos.x-.5)*12.*sin(settle*3.14159);
        depth=mix(depth,17.+10.*sin(t*.48+q),drifter*arrival);
        vec4 ray=anchor*vec4(ndc.xy,-1.,1.);
        vec4 farRay=anchor*vec4(ndc.xy,1.,1.);
        vec3 point=ray.xyz/ray.w+(farRay.xyz/farRay.w-ray.xyz/ray.w)*((depth-.1)/219.9);
        // Lift the first wave from actual points over the water. Keep
        // the final strokes in the locked lens for readability.
        float launch=1.-smoothstep(.0,.78,rise);
        float lane=mod(floor(seed*997.),3.)-1.;
        float side=lane*7.94+1.52*sin(q*1.23);
        float range=20.7+4.1*abs(lane)+1.81*cos(q);
        #ifdef CITY
          float height=2.88+1.41*abs(lane)+.43*seed+3.8*rise;
          range+=6.9+2.8*lane;
          side*=1.32;
          side+=.46*sin(q+t*2.);
        #else
          float height=.18+.54*seed+.37*sin(q+t)*rise;
          side+=sin(1.8*t+q)*1.07;
        #endif
        vec3 origin=vec3(-.799*range+.601*side,height,-.601*range-.799*side);
        point=mix(point,origin,launch*(1.-drifter));
        // Banks of drones bank in opposite directions. In the town
        // stagger the smaller flights as they float above the water.
        float route=4.*rise*(1.-rise)*(1.-drifter);
        #ifdef CITY
          point.xz+=vec2(.601,-.799)*lane*route*(1.73+.48*cos(t*1.54+q));
          point.y+=route*.63*abs(lane);
          float braid=sin(3.1415926*settle)*(1.-drifter);
          vec2 guide=vec2(cos(3.1415926*settle),sin(3.1415926*settle));
          point.xz+=braid*lane*guide*1.19;
          point.y+=braid*(.51*lane+.36*guide.y);
        #else
          point.xz+=route*vec2(cos(q+t*1.23),sin(q+t*1.07))*.93;
          point.y+=route*.39*sin(t*2.93+q);
          // Broad rising eddies carry small flights along the waterfront.
          float current=sin(3.1415926*settle)*(1.-drifter);
          float ripple=targetPos.x*8.7+settle*5.9+lane*.46;
          point.xz+=current*vec2(.601,-.799)*.94*cos(ripple);
          point.y+=current*(.27+.46*sin(ripple));
        #endif
        point.y+=sin(3.14159*rise)*(1.27+.95*seed)*(1.-drifter);
        point.y=max(.18,point.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
        float focus=clamp(abs(gl_Position.w-28.4)/21.,0.,1.)*drifter;
        gl_PointSize*=mix(clamp(28.4/gl_Position.w,.65,1.6),clamp(10./gl_Position.w,.43,.88),drifter);
        gl_PointSize*=1.+.42*focus;
        alpha*=1.-.38*focus;
        float crossing=sin(settle*3.14159)*(1.-drifter);
        #ifdef DRONES
          gl_PointSize*=.48+.52*smoothstep(.18,.91,rise);
          float ignition=exp(-18.*(rise-.29)*(rise-.29));
          alpha*=.68+.32*smoothstep(.0,.36,rise)+.26*ignition;
        #else
          gl_PointSize*=1.+.74*crossing;
        #endif
        alpha=min(1.,alpha*(1.+.56*crossing));
        alpha*=smoothstep(.0,.34,rise)+drifter*(1.-smoothstep(.0,.34,rise));
        
      #else
        gl_Position=ndc;
      #endif
    }`,
    fragmentShader:`varying float seed,drifter,alpha,planeX;
    uniform float clock;
    uniform vec3 tint,lightTint;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float r=length(p),phase=clock*5.+seed*67.;
      float core=1.-smoothstep(.18,.39,r);
      float glow=exp(-4.5*r*r);
      float vein=0.,rim=0.;
      if(drifter>.5){
        float a=sin(phase*.21)*1.2;
        p=mat2(cos(a),-sin(a),sin(a),cos(a))*p;
        #if defined(BUTTERFLY)
          float flap=.22+.78*abs(sin(phase*(1.25+.38*seed)));
          vec2 w=vec2(abs(p.x)/flap,p.y);
          vec2 fore=w-vec2(.36,-.22);
          vec2 hind=w-vec2(.245,.205);
          float upper=length(vec2(fore.x+fore.y*.78,fore.y*1.04))/.32;
          float lower=length(vec2(hind.x-hind.y*.3,hind.y*.82))/.224;
          float edge=min(upper,lower);
          float wing=1.-smoothstep(.89,1.04,edge);
          float body=1.-smoothstep(.025,.054,length(p*vec2(1.,.16)));
          core=max(wing,body);
          rim=wing*smoothstep(.62,.94,edge);
          vein=.37*wing*pow(abs(cos(atan(w.y,w.x+.001)*8.)),12.)+body*.78;
          glow*=.55;
        #elif defined(LEAF)
          core=1.-smoothstep(.41,.47,abs(p.y)*1.8+p.x*p.x);
        #elif defined(SNOW)
          core=(1.-smoothstep(.025,.29,r))*.46;glow*=.42;
        #elif defined(WATER)
          core=1.-smoothstep(.18,.28,length(p*vec2(2.,.65)));
        #elif defined(MIST)
          core=0.;glow*=1.7;
        #endif
      }
      vec3 hue=mix(tint,lightTint,.5+.48*sin(min(clock,20.)*.84+planeX*8.+seed*1.8));
      #ifdef DRONES
        float scan=sin(min(clock,20.)*.83+planeX*6.5);
        hue=mix(hue,vec3(.34,.83,1.),drifter*.57+(.99-drifter)*smoothstep(.2,1.,scan)*.48);
      #endif
      #ifdef BUTTERFLY
        hue=mix(hue,vec3(1.,.62,.72),drifter*seed);
        hue=mix(hue,vec3(.42,.135,.29),rim*.9);
        hue*=1.-vein;
      #endif
      // Rolling glint travels across the assembled glyphs, never across
        // the drifting foreground. No abrupt luminance step at the hold.
        float reveal=smoothstep(8.,12.,clock)*(1.-drifter);
        float sweep=fract(clock*.093+.13);
        float path=planeX*.29+.5+.014*sin(seed*16.);
        float glint=exp(-pow(abs(path-sweep)*10.,2.))*reveal;
        hue=mix(hue,lightTint,.22*glint);
        // Resolve the circular light in pixel space. A soft skirt keeps
        // distant drones and petals from popping on a one-pixel crossing.
        float edgeAA=clamp(fwidth(r),.04,.34);
        float feather=1.-smoothstep(.74-.48*edgeAA,1.,r);
        gl_FragColor=vec4(mix(hue,vec3(1.),core*(.31+.14*glint)),min(1.,alpha*(core+(.33+.17*glint)*glow)*feather));
      #ifdef SPATIAL
        gl_FragColor.rgb*=gl_FragColor.rgb*mix(1.9+2.4*core,.86+.57*core,drifter);
      #endif
    }`}));
  veil.frustumCulled=swarm.frustumCulled=false;
  swarm.renderOrder=1;
  scene.add(veil);
  if(stage){
    swarm.material.depthTest=true;
    stage.add(swarm);
  }else scene.add(swarm);
  return {
    titleMask,center,camera:lens,rows,
    size(height){uniforms.px.value=height},
    salute(cue){
      if(!stage||!theme.fireworks)return [];
      const u=app.worldManager.activeWorld.lighting;
      const moon=u.lunarAxis.value.clone().multiplyScalar(120).add(lens.position).project(lens);
      const mx=.5+.5*moon.x,my=.5-.5*moon.y;
      if(cue.name==='fountain'){
        // End the fans below the text box even on a narrow screen. The
        // projected footprint covers the curled tips and their side spray.
        const left=cue.side<0;
        const lane=(cue.inner?.342:.139)+.038*Math.sin(cue.tone);
        const x=left?lane:1.-lane;
        const y=(theme.city?.392:.495)-(cue.inner?.013:.0);
        let room=Math.min(.142,aspect*lane);
        for(const row of rows){
          const horizontal=aspect*Math.max(0,row.left-x,x-row.right);
          if(horizontal<.155)room=Math.min(room,y-row.bottom-.04);
        }
        room=Math.min(room,Math.hypot((mx-x)*aspect,my-y)-u.moonSize.value*1.53-.03);
        if(room<.053)return [];
        return [[x,1-y,Math.min(.664,room*4.67)*cue.gain]];
      }
      const reach=theme.city?.325:.405;
      // Find the clearest patch around the actual typeset lines. A vertical
      // fan needs more headroom; a gold curtain needs more space below it.
      const falling=['jelly','brocade','silk','palm','cascade','phoenix','helix','swarm'].includes(cue.name);
      const high=['lotus','comet','blossom','tree','peacock','helix','phoenix'].includes(cue.name);
      const spread=['cascade','eclipse','peacock','phoenix','saturn','senrin'].includes(cue.name)?1.22:1;
      const desired=(cue.outer?.069:.212)+.062*Math.sin(cue.tone);
      let best=-1,site;
      for(let i=0;i<13;i++)for(let k=0;k<10;k++){
        const lane=.049+i*.018;
        const x=cue.side>0?.5+(.5-lane):lane;
        const y=.071+k*.022;
        let room=Math.min(lane*aspect/spread,y/(high?1.17:1), (reach-y)/(falling?1.35:1),
          Math.hypot((mx-x)*aspect,my-y)-u.moonSize.value*2.35-.035);
        for(const r of rows){
          const gap=Math.hypot(aspect*Math.max(0,r.left-x,x-r.right)/spread,Math.max(0,r.top-y,y-r.bottom));
          room=Math.min(room,gap-(cue.at<5?.068:.038));
        }
        if(room<.043)continue;
        const score=Math.min(.183,room)-.56*Math.abs(lane-desired)-.36*Math.abs(y-(falling?.145:.169+.05*Math.sin(cue.tone*3.2)));
        if(score>best){
          best=score;
          site=[x,1-y,Math.min(.99,room*5.43)*cue.gain];
        }
      }
      return site?[site]:[];
    },
    place(t){
      lamps?.set(t);flight?.set(t);
      const s=wishLens(shot,t,theme.city,reduced.matches);
      // A slightly higher approach in precipitation and a lower track
      // across fireflies. The endpoint and reduced-motion pose are shared.
      const drift=Math.sin(Math.PI*Math.min(1,t/5.64))**2;
      const lift=reduced.matches?0:drift*(theme.medium==='firefly'?-.13:
        theme.medium==='hologram'||theme.medium==='mist'?.38:.084);
      pose(s.radius,s.pan,s.height+lift,s.zoom,s.tilt);
      uniforms.clock.value=t;uniforms.px.value=app.canvas.height;
    },
    draw(t,height=app.canvas.height){
      uniforms.clock.value=t;uniforms.px.value=height;
      const clear=renderer.autoClear;
      renderer.autoClear=false;
      try{renderer.render(scene,camera)}finally{renderer.autoClear=clear}
    },
    dispose(){
      lamps?.dispose();flight?.dispose();
      swarm.removeFromParent();
      for(const m of [swarm,veil]){m.geometry.dispose();m.material.dispose()}
      titleMask.dispose();
    }
  };
}
