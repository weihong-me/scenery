import * as T from 'three';

// A small periodic height field in the local plane of the glass. Rain beads
// share a collision grid and leave a thinning wake when they slide. One
// texture per active car, no extra scene render and no per-drop draw calls.
export function windowRain(){
  const N=512,S=32,grid=new Int16Array(S*S),drops=[];
  const tex={value:null},weather={value:new T.Vector4()};
  let field,phase=0,prior=null,seed=94301,carry=0;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function add(first){
    const q=random(),large=q>.88;
    drops.push({x:random()*N,y:random()*N,r:large?1.89+1.96*random():.58+1.61*q*q,
      vy:0,life:first?random()*6:0,pin:1.9+.9*random(),phase:random()*6.28});
  }
  function stamp(x,y,r,h){
    const a=Math.floor(x-r),b=Math.ceil(x+r),c=Math.floor(y-h),d=Math.ceil(y+h);
    for(let j=c;j<=d;j++)for(let i=a;i<=b;i++){
      const t=1-((i-x)/r)**2-((j-y)/h)**2;
      if(t<=0)continue;
      const index=((j&511)<<9)+(i&511);
      field[index]=Math.max(field[index],Math.round(255*Math.sqrt(t)));
    }
  }
  function step(t,dt,world,wet){
    const u=world?.air,rain=u?.rain||0;
    const runoff=Math.max(0,(u?.drip||0)-rain*.62)*Math.min(1,wet*2);
    weather.value.set(rain,u?.dx||0,u?.dz||0,u?.wind||0);
    if(!u||wet<.008){
      if(prior){
        prior=null;phase=carry=0;drops.length=0;
        if(field){field.fill(0);tex.value.needsUpdate=true}
      }
      return;
    }
    phase+=dt;
    const tick=world.lighting?.slow?1/12:1/20;
    if(prior===world&&phase<tick)return;
    const delta=Math.min(.15,phase);phase%=tick;
    if(!field){
      field=new Uint8Array(N*N);
      const m=tex.value=new T.DataTexture(field,N,N,T.RedFormat);
      m.wrapS=m.wrapT=T.RepeatWrapping;
      m.generateMipmaps=true;m.minFilter=T.LinearMipmapLinearFilter;m.magFilter=T.LinearFilter;
    }
    if(prior!==world){
      prior=world;drops.length=0;carry=0;
      for(let i=0;i<Math.floor(1840*wet);i++)add(true);
    }
    carry+=delta*(rain*535+runoff*59);
    while(carry>=1){if(drops.length<3160)add(false);carry--}
    field.fill(0);grid.fill(-1);
    let n=0;
    for(let i=0;i<drops.length;i++){
      const b=drops[i];b.life+=delta;
      b.r+=delta*(rain*(.06+.045*Math.sin(b.phase))-.026-.19*(1-wet)-.012*b.life-.0026*Math.max(0,(u.temp||0)-16)*(1-rain));
      if(b.r<.38||b.life>9+2*b.pin)continue;
      const fast=Math.max(0,b.r-b.pin);
      b.vy+=(Math.min(67,fast*38)-b.vy)*Math.min(1,delta*5);
      if(b.vy>.1){
        b.x=(N+b.x+delta*(weather.value.w*weather.value.y*7+Math.sin(t*2.7+b.phase)*2.8))%N;
        b.y-=delta*b.vy;b.r-=delta*b.vy*.009;
        if(b.y<0)continue;
      }
      const col=b.x>>4,row=b.y>>4,cell=row*S+col;
      let merged=false;
      // Check neighbouring cells too. Coalescing carries both mass and momentum.
      for(let y=Math.max(0,row-1);y<=Math.min(S-1,row+1)&&!merged;y++)for(let j=-1;j<=1;j++){
        const k=grid[y*S+((col+j+S)%S)];
        if(k<0)continue;
        const a=drops[k],dx=Math.abs(a.x-b.x);
        if(Math.min(dx,N-dx)**2+(a.y-b.y)**2<(a.r+b.r)**2){
          const v=a.r**3,w=b.r**3;
          a.r=Math.min(4.1,Math.cbrt(v+w));
          a.vy=(a.vy*v+b.vy*w)/(v+w);
          a.life=Math.min(a.life,b.life);merged=true;break;
        }
      }
      if(merged)continue;
      drops[n]=b;grid[cell]=n++;
    }
    drops.length=n;
    for(const b of drops){
      const r=b.r*Math.min(1,b.life*4),stretch=b.vy*.016;
      if(stretch>.13){
        const len=stretch*23;
        stamp(b.x,b.y+len,.84,len+.8);
      }
      stamp(b.x,b.y,r,r+stretch);
    }
    tex.value.needsUpdate=true;
  }
  return {step,tex,weather,get count(){return drops.length},dispose(){tex.value?.dispose()}};
}

export const filmUniforms=`
  uniform sampler2D paneHeight;
  uniform vec4 paneWind;
  uniform float paneAxis;`;

// Choose coordinates per pane. Combined sedan glazing uses the position
// and local surface normal to choose an axis, independent of the camera.
export const glassRain=`
  if(conditions.y>.01){
    vec3 n=surfaceN;
    // The two SU7 sedans store all panes in the same front-window mesh.
    // A raked windshield may point almost straight up near its upper seal.
    // Locate the roof by the pillars before choosing a projection plane.
    bool merged=joinedGlass>.5;
    bool side=merged?(abs(wp.x)>.59&&abs(n.x)>.61):paneAxis<.5;
    bool top=merged?(!side&&wp.z<.31&&wp.z> -1.05&&wp.y>1.23):paneAxis>1.5;
    vec2 glassUV=side?vec2(wp.z,wp.y):vec2(wp.x,wp.y);
    if(!side)glassUV.y-=.62*abs(wp.z);
    if(top)glassUV=wp.xz;
    glassUV+=vec2(n.x<0.?.44:0.,wp.z<0.?.32:0.);
    glassUV*=vec2(.52,.68);
    float level=clamp(log2(max(.001,512.*max(length(dFdx(glassUV)),length(dFdy(glassUV)))))-.63,0.,2.35);
    vec2 dx=vec2(exp2(level)/512.,0.);
    float h=textureLod(paneHeight,glassUV,level).r;
    vec2 slope=vec2(textureLod(paneHeight,glassUV+dx,level).r-textureLod(paneHeight,glassUV-dx,level).r,
                    textureLod(paneHeight,glassUV+dx.yx,level).r-textureLod(paneHeight,glassUV-dx.yx,level).r);
    float facing=clamp(.91+.22*n.y-.47*dot(n.xz,paneWind.yz)*paneWind.w,.53,1.);
    float moisture=outside*conditions.y*facing;
    vec3 tangent=side?vec3(0.,0.,1.):vec3(1.,0.,0.);
    vec3 up=top?vec3(0.,0.,1.):vec3(0.,1.,0.);
    vec3 bend=tangent*slope.x+up*slope.y;
    float strength=smoothstep(.026,.58,h);
    float rimLight=clamp(-slope.y*.91+.46*slope.x+.23*h,0.,1.);
    float glint=pow(clamp(slope.y+.23*h-.28*slope.x,0.,1.),3.);
    // Distort only the external reflection, preserving the privacy tint.
    if(moisture>.01&&strength>.024){
      vec3 curve=normalize(n-.42*(bend-n*dot(bend,n)));
      vec3 tilt=(viewMatrix*vec4(curve,0.)).xyz;
      vec3 returned=reflectedView(reflect(-eye,tilt),1.35+.33*level,vViewPosition);
      vec3 color=vec3(.76,.86,1.)+.12*normalize(.01+environment);
      float lift=mix(1.05,.73,conditions.x)*(.66+.36*edge);
      outgoingLight*=1.-.46*strength*moisture;
      outgoingLight+=moisture*strength*(.12*returned+lift*color*(.044+.52*glint+.28*rimLight*rimLight))/max(.32,diffuseColor.a);
    }
  }`;

