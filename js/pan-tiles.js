import * as THREE from 'three';
import {airShader} from './daylight.js';

// The old roof is retained as a continuous weatherboard and a light-bake
// receiver. Every run of ceramic is fitted to its original supporting grid.
export function clayRoofs(u,dispose){
  const xyz=[],clay=[],form=[],index=[];
  let tiles=0,courses=0;
  function slope(cx,cz,co,si,gridX,gridY,surface,hero=false){
    const angle=Math.atan2(-cx,-cz);
    if(angle<.365||angle>2.71)return;
    if(!hero&&![.58,.78,.98,1.42,1.56,1.71,2.17,2.37].some(t=>Math.abs(t-angle)<.104))return;
    const base=surface(0,0),top=surface(0,1);
    const width=Math.abs(surface(1,0)[0]-surface(-1,0)[0]);
    const pitch=Math.hypot(top[1]-base[1],top[2]-base[2]);
    const seed=Math.round((cx+2*cz)*117+base[1]*59);
    const rnd=(i,j)=>{const h=Math.sin(i*19.184+j*78.491+seed)*43758.545312;return h-Math.floor(h)};
    const count=Math.max(10,Math.round(width/(.141+.037*rnd(2,7))));
    const rows=Math.max(3,Math.round(pitch/(.205+.045*rnd(3,4))));
    const table=Array.from({length:gridY+1},(_,j)=>
      Array.from({length:gridX+1},(_,i)=>surface(2*i/gridX-1,j/gridY)));
    // Evaluate the same diagonal as the underlying indexed quadrilaterals.
    function point(s,t,lift,lip,tint,ao,moss,edge){
      const x=s*gridX,y=t*gridY,i=Math.max(0,Math.min(gridX-1,Math.floor(x)));
      const j=Math.max(0,Math.min(gridY-1,Math.floor(y))),a=x-i,b=y-j;
      const p=table[j][i],q=table[j][i+1],r=table[j+1][i+1],d=table[j+1][i];
      const at=n=>p[n]+a*(q[n]-p[n])+b*(d[n]-p[n])+Math.min(a,b)*(r[n]+p[n]-q[n]-d[n]);
      const X=at(0),Z=at(2)+lip;
      xyz.push(cx+co*X+si*Z,at(1)+lift,cz-si*X+co*Z);
      clay.push(tint,ao,moss,edge);
    }
    // Irregular spacing accumulates across the run, with two nailed edges.
    const spacing=Array.from({length:count},(_,i)=>.911+.179*rnd(i,8));
    const sum=spacing.reduce((a,b)=>a+b);
    const marks=[0];
    for(const w of spacing)marks.push(marks.at(-1)+w/sum);
    const rail=(i,t)=>marks[i]+Math.sin(Math.PI*marks[i])*(.086*Math.sin(7*t+i*.78+seed)+.059*(rnd(i,4)-.5))/count;
    const pan=[[0,.013,.58],[.48,.003,.68],[1,.014,.69]];
    const roll=[[-1,.017,.48],[-.67,.042,.79],[-.16,.055,1.04],[.49,.049,.94],[1,.013,.56]];
    for(let i=0;i<=count;i++){
      const soak=.4*rnd(i,1)+.6*rnd(Math.floor(i/4),92);
      const capWidth=(.187+.071*rnd(i,28))/count;
      const drift=.104*(rnd(i,23)-.5);
      const eave=.053+.028*rnd(i,29);
      const tone=.79+.36*rnd(i,6);
      // A replaced section runs downhill as a contiguous patch. Moss
      // survives beside the older damp joint under the lee of the ridge.
      const seam=.17+.65*rnd(31,96);
      const gutter=Math.exp(-((i/count-seam)**2)*196);
      for(let row=0;row<rows;row++){
        const batch=rnd(Math.floor(i/3),Math.floor(row/2));
        const warp=(rnd(i,row+66)-.5)*.009;
        const height=(row?.006:.012)+warp;
        const patch=(i/count-.67+.081*Math.sin(seed+row*.41))/.118;
        const repair=patch*patch+((row/rows-.54)/.36)**2<.88+batch*.31;
        const fired=tone*(.79+.39*rnd(i,row+9))*(repair?.66:1);
        const age=repair?.07:Math.min(1,soak*(.48+.52*rnd(i,row+31))+.39*gutter*(1-row/rows));
        const T=j=>j===0?0:j===rows?1:(j+drift+.072*(rnd(i,j+87)-.5))/rows;
        // A pan drains at the centre. The smaller convex caps straddle
        // the joins and have a separate projecting nose and dark underside.
        for(const cap of [false,true]){
          if(!cap&&i===count)continue;
          const section=cap?roll:pan,cols=section.length;
          const start=xyz.length/3;
          const t0=T(row),t1=T(row+1);
          const over=row?.014/pitch:0;
          const slices=[[t0-over,-.011,.45],[t0-over,.009,1],[t1,.0,.77]];
          for(const [t,up,dark] of slices){
            const center=rail(i,t);
            for(const [dx,dy,shade] of section){
              const s=cap?center+dx*capWidth:center+dx*(rail(i+1,t)-center);
              const lip=row===0&&t<=0?(cap?eave:eave*.68):0;
              const bend=cap?warp*dx:.0;
              point(s,t,.009+dy+up+height*(1-t)+bend,lip,fired*(cap?1.06:.84)*(1-.26*gutter),
                shade*dark,age,up>0?1:0);
              // Local coordinates follow the clay through the curved roof.
              form.push(dx,t===t1?1:0,cap?1:0);
            }
          }
          for(let j=0;j<cols*2;j++)if(j%cols!==cols-1){
            const a=start+j;
            index.push(a,a+1,a+cols+1,a,a+cols+1,a+cols);
          }
          tiles++;
        }
      }
      if(hero){
        // Round end discs and recessed bosses on the visible drip edge.
        const n=24,start=xyz.length/3;
        point(marks[i],0,.019,eave+.009,tone,.68,soak,0);
        form.push(0,0,-1);
        for(let j=0;j<n;j++){
          const a=j*2*Math.PI/n,dx=.042*Math.cos(a),dy=.042*Math.sin(a);
          point(marks[i]+dx/width,0,.021+dy,eave+.016,tone,.84+.14*Math.sin(a),soak,.64);
          form.push(dx/.042,dy/.042,-1);
          index.push(start,start+j+1,start+(j+1)%n+1);
        }
      }
    }
    courses++;
  }
  function finish(){
    const g=new THREE.BufferGeometry();
    g.setIndex(index);
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('ceramic',new THREE.Float32BufferAttribute(clay,4));
    g.setAttribute('kilnForm',new THREE.Float32BufferAttribute(form,3));
    const m=new THREE.ShaderMaterial({uniforms:u,side:THREE.DoubleSide,
      vertexShader:`
        attribute vec4 ceramic;
        attribute vec3 kilnForm;
        varying vec4 batch;
        varying vec3 fired;
        varying vec3 p;
        void main(){
          p=position;batch=ceramic;fired=kilnForm;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec4 batch;
        varying vec3 fired;
        varying vec3 p;
        uniform float uNight,daylightGain,wet,snow;
        uniform vec3 sunDir;
        uniform sampler2D grain;
        ${airShader}
        void main(){
          vec3 dx=dFdx(p),dy=dFdy(p);
          vec3 N=normalize(cross(dx,dy));
          vec2 du=dFdx(fired.xy),dv=dFdy(fired.xy);
          vec3 U=dx*dv.y-dy*du.y,V=dy*du.x-dx*dv.x;
          float orient=sign(du.x*dv.y-du.y*dv.x);
          U*=orient*inversesqrt(max(1.e-20,dot(U,U)));
          V*=orient*inversesqrt(max(1.e-20,dot(V,V)));
          vec3 eye=normalize(cameraPosition-p);
          vec2 uv=vec2(p.x-p.z,p.z*.79+p.x*.36+p.y);
          vec2 kiln=texture2D(grain,uv*.317).rg;
          float soak=texture2D(grain,uv*.039).r;
          float lip=batch.w;
          float glaze=.39+.57*batch.z;
          float moss=smoothstep(.56,.863,.45*soak+.18*kiln.y+.44*batch.z);
          vec3 pigment=mix(vec3(.035,.046,.062),vec3(.126,.122,.109),clamp(.46*kiln.r+.53*soak,0.,1.));
          pigment*=batch.x*(.74+.54*kiln.g+.13*lip);
          pigment=mix(pigment,vec3(.051,.087,.038)*(.53+kiln.r),moss*.76);
          // Fine aggregate and staining extend through one tile, while the
          // broad damp patch can cross more than one firing batch.
          vec2 local=fired.xy,px=fwidth(local);
          vec2 grit=texture2D(grain,uv*1.37+batch.x*.14).rg;
          float wear=clamp(.25+.57*soak+.24*grit.r-.32*batch.z,0.,1.);
          float film=1.-smoothstep(.19,.65,max(px.x,px.y));
          if(fired.z<-.5){
            // Relief moulded into the circular eave tile. The profile is
            // inscribed in its support fan. Fade the fine pattern before
            // a petal becomes a subpixel on a wide camera.
            vec2 q=local+vec2(.043,-.051)*(batch.z-.5);
            float r=length(q);
            float width=max(.006,fwidth(r));
            float ring=1.-smoothstep(.029,.064+width,abs(r-.786));
            float stamp=1.-smoothstep(.116,.209,max(px.x,px.y));
            float angle=atan(q.y,q.x+.00001)+batch.z*.39;
            float lobes=cos(angle*mix(6.,8.,step(1.013,batch.x)));
            float bead=1.-smoothstep(.113,.186+width*.55,r);
            float petals=(1.-smoothstep(.089,.147+width*.44,abs(r-.427)))*(.5+.5*lobes);
            float relief=(bead*.84+petals*.74+ring)*stamp;
            vec2 grad=vec2(dFdx(relief),dFdy(relief))/width;
            vec3 slope=grad.x*dx*inversesqrt(max(1.e-14,dot(dx,dx)))+
                       grad.y*dy*inversesqrt(max(1.e-14,dot(dy,dy)));
            N=normalize(N-.16*slope+.52*smoothstep(.79,.967,r)*(U*q.x+V*q.y));
            pigment*=.61+.27*wear+.56*relief+.21*ring+.09*q.y;
            if(r>.94-.017*wear)discard;
          }else{
            // Smooth the barrel section, leaving the cut edge below each
            // overlap crisp. Streaks follow the run of water in each pan.
            float x=local.x;
            float face=smoothstep(.025,.33,length(vec2(du.y,dv.y))/max(.001,px.y))*step(.0001,px.y);
            if(fired.z>.5){
              float contour=x<-.67?-.835:x<-.16?-.415:x<.49?.165:.745;
              N=normalize(N+U*((x-contour)*1.03*face));
            }
            float m=fired.z>.5?abs(x):1.-abs(2.*x-1.);
            float trough=smoothstep(.47,.97,m+.13*kiln.g);
            float deposit=smoothstep(.34,.89,grit.g*.27+kiln.r*.41+trough*.48+batch.z*.19);
            float scale=film*(.5+.5*wear);
            float toe=(1.-smoothstep(.0,.064+px.y,.97-local.y))*film;
            pigment*=.93+.17*grit.r-.33*deposit-.26*toe;
            pigment=mix(pigment,vec3(.087,.093,.042)*(.51+.57*grit.r),deposit*moss*.53);
            N=normalize(N+scale*((grit.g-.5)*U*.24+(grit.r-.5)*V*.31));
          }
          float frost=snowCatch(p,N.y+.16*soak-.09*lip,snowBed.w,.29+.4*soak+.23*lip);
          pigment=mix(pigment*(1.-.33*wet),vec3(.74,.84,.91),frost);
          float ao=batch.y*(.63+.37*max(.0,N.y));
          float sun=max(0.,dot(N,sunDir))*cloudGap(p);
          float sheen=pow(max(.0,dot(N,normalize(eye+sunDir))),22.+wet*41.);
          float rim=pow(clamp(1.-abs(dot(N,eye)),0.,1.),3.);
          // The unglazed toe shelters the tile below it. Streaking follows
          // the overlap of successive courses even at oblique incidence.
          float shelter=clamp(.16*soak+.17*lip+.19*wet*soak,0.,.48);
          vec3 irradiance=diffuseSky(N)*(1.-shelter)+beam*sun*mountainSun(p,N)+skyFill*.14;
          irradiance+=landFill*(1.-max(.0,N.y))*(.22+.18*wet);
          float dry=valleyAir.y*(1.-frost)*(1.-wet);
          vec3 reflection=skyFill*(.019+.038*rim)*glaze*ao;
          reflection*=mix(vec3(1.),vec3(.9,.79,.68),dry);
          vec3 radiance=pigment*irradiance*ao+reflection;
          radiance+=beam*sun*sheen*(.042+.19*wet)*(1.-moss)*glaze;
          radiance+=vec3(.033,.01,.002)*uNight*(1.-max(.0,N.y))*ao;
          gl_FragColor=vec4(airPath(radiance*daylightGain,p,.0),1.);
        }`});
    dispose.push(g,m);
    const roof=new THREE.Mesh(g,m);
    roof.name='Canal · fired pans and cover tiles';
    roof.userData={tiles,courses};
    return roof;
  }
  return {slope,finish};
}
