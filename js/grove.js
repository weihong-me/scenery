import {sprigs} from './craft-data.js';
import {partitionCrown} from './shore-view.js';
import {airShader} from './daylight.js';
import {twigAtlas,twigUV} from './sprays.js';
import * as THREE from 'three';

// Estimate the path through the actual crown at build time. Three bytes
// per vertex store sky, noon and low-sun transmission. No per-frame bake.
function crownLight(xyz,shoots){
  const n=32,n2=n*n,density=new Float32Array(n2*n);
  const cell=(x,y,z)=>Math.abs(x)>=4||Math.abs(z)>=4||y<0||y>=8?-1:
    (16+Math.floor(x*4))+(Math.floor(y*4)*n)+(16+Math.floor(z*4))*n2;
  for(const [p,area] of shoots){
    const k=cell(p.x,p.y,p.z);
    if(k>=0&&k<density.length)density[k]+=area;
  }
  // Compact tent filter, so a twig shades more than a single point.
  const tmp=new Float32Array(density.length);
  for(const s of [1,n,n2]){
    for(let i=0;i<density.length;i++){
      const v=Math.floor(i/s)%n;
      tmp[i]=density[i]*.5+((v?density[i-s]:0)+(v<n-1?density[i+s]:0))*.25;
    }
    density.set(tmp);
  }
  const rays=[[0,1,0],[-.58,1,.5],[-1,.44,-.36]];
  const field=new Uint8Array(3*density.length);
  for(let channel=0;channel<3;channel++){
    const [x,y,z]=rays[channel];
    const steps=Array.from({length:14},(_,j)=>Math.round(x*j)+n*Math.round(y*j)+n2*Math.round(z*j));
    for(let i=0;i<density.length;i++){
      const X=i%n,Y=Math.floor(i/n)%n,Z=Math.floor(i/n2);
      let sum=0;
      for(let j=0;j<14;j++){
        if(X+j*x<0||Y+j*y>=31||Z+j*z<0||Z+j*z>=31)break;
        sum+=density[i+steps[j]]*(j?.94:.25);
      }
      field[3*i+channel]=Math.round(255*Math.exp(-sum*2.05));
    }
  }
  // The field is cell-centred. Interpolate instead of stamping the same
  // rectangular patch of shade on every blade in a voxel.
  const data=new Uint8Array(xyz.length);
  for(let i=0;i<xyz.length;i+=3){
    const x=Math.min(30.999,Math.max(0,15.5+4*xyz[i]));
    const y=Math.min(30.999,Math.max(0,4*xyz[i+1]-.5));
    const z=Math.min(30.999,Math.max(0,15.5+4*xyz[i+2]));
    const a=x|0,b=y|0,c=z|0,u=x-a,v=y-b,w=z-c;
    let j=3*(a+n*b+n2*c);
    for(let k=0;k<3;k++,j++){
      const lo=(1-v)*((1-u)*field[j]+u*field[j+3])+v*((1-u)*field[j+96]+u*field[j+99]);
      const h=j+3*n2;
      const hi=(1-v)*((1-u)*field[h]+u*field[h+3])+v*((1-u)*field[h+96]+u*field[h+99]);
      data[i+k]=Math.round(lo+w*(hi-lo));
    }
  }
  shoots.length=0;
  return new THREE.Uint8BufferAttribute(data,3,true);
}

// Separate the conserved properties of a blade from the wind field. XYZ is
// the smooth lamina normal, W selects a single specimen for the whole leaf.
// Both LODs use one centre vein and duplicate neither its tip nor its root.
export function lamina(g,shade){
  const {position,blade,sprig,access}=g.attributes;
  const p=position.array,uv=blade.array,code=sprig.array;
  const out=new Int8Array(position.count*4),nodes=[];
  const u=new THREE.Vector3(),v=new THREE.Vector3(),n=new THREE.Vector3();
  const delta=(q,a,b)=>q.set(p[b*3]-p[a*3],p[b*3+1]-p[a*3+1],p[b*3+2]-p[a*3+2]);
  for(let i=0;i<position.count;i++){
    if(code[i*2+1]!==255||uv[i*2+1]!==0)continue;
    // Short blades store the midrib first. Rolled leaves have a variable
    // number of left/mid/right rows, with a single terminal tip. A fixed
    // first UV distance misclassifies all three mature leaf lengths.
    const long=uv[i*2+2]===0;
    let rows=2;
    if(long){
      rows=0;
      while(rows<8&&i+1+3*rows<position.count&&uv[(i+1+3*rows)*2]===0)rows++;
      if(!rows||i+1+3*rows>=position.count)continue;
    }
    const end=i+(long?1+3*rows:7);
    const sample=Math.round(125*Math.sin(p[3*i]*101.3+p[3*i+1]*34.13+p[3*i+2]*60.4+13.77*i));
    const write=k=>{
      const j=k*4;
      out[j]=Math.round(127*n.x);out[j+1]=Math.round(127*n.y);
      out[j+2]=Math.round(127*n.z);out[j+3]=sample;
    };
    for(let j=0;j<rows;j++){
      const left=i+(long?1+3*j:4+j),right=left+2,centre=long?left+1:i+j+1;
      const a=j===0?i:centre-(long?3:1),b=j===rows-1?(long?end:i+3):centre+(long?3:1);
      n.crossVectors(delta(u,a,b),delta(v,left,right)).normalize();
      write(centre);write(left);write(right);
      if(!j)write(i);
      if(j===rows-1)write(b);
    }
    nodes.push(i,end-i+1);
    i=end;
  }
  g.setAttribute('lamina',new THREE.Int8BufferAttribute(out,4,true));
  if(!shade||!nodes.length)return;

  // Project the actual leaf ribs, each with two shoulder samples, into
  // orthographic depth maps for the two daylight keys. Query with a soft
  // footprint in rest space, then discard the maps. The broad voxel field
  // still accounts for diffuse occlusion from the inner sprays.
  const dim=448,depth=new Float32Array(dim*dim),density=access.array;
  const axis=new THREE.Vector3(),across=new THREE.Vector3(),above=new THREE.Vector3();
  for(const [x,y,z,channel] of [[-.51,.735,.447,1],[-.722,.129,-.679,2]]){
    axis.set(x,y,z).normalize();
    across.set(-z,0,x).normalize().multiplyScalar(dim/8);
    above.crossVectors(axis,across);
    depth.fill(-12);
    for(let pass=0;pass<2;pass++){
      for(let off=0;off<nodes.length;off+=2){
        const i=nodes[off],count=nodes[off+1];
        for(let j=0;j<count;j++){
          const k=3*(i+j),X=p[k],Y=p[k+1]-2.7,Z=p[k+2];
          const sx=dim*.5+across.x*X+across.z*Z,sy=dim*.5+above.x*X+above.y*Y+above.z*Z;
          if(sx<2||sx>=dim-2||sy<2||sy>=dim-2)continue;
          const d=axis.x*X+axis.y*Y+axis.z*Z;
          const slot=Math.round(sx)+dim*Math.round(sy);
          if(!pass){
            if(d>depth[slot])depth[slot]=d;
            continue;
          }
          let shadeSum=0;
          for(let t=slot-dim;t<=slot+dim;t+=dim){
            for(let m=t-1;m<=t+1;m++){
              const gap=depth[m]-d;
              if(gap>.049)shadeSum+=Math.min(1,(gap-.049)*9)*(m===slot?2:1);
            }
          }
          const l=k+channel;
          density[l]=Math.round(Math.min(255,density[l]*(1.095-.073*shadeSum)));
        }
      }
    }
  }
}

// Growth is seeded. The trunk and free ends respond at different frequencies.
export function grove(city,u,dispose,lazy=false,offline=false){
  const grove=new THREE.Group();
  u.crownMass??={value:new Float32Array(24)};
  u.sprays={value:offline?null:twigAtlas()};
  const V=THREE.Vector3,{sin,cos,PI}=Math;
  let seed=city?302:120;
  const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const mat=new THREE.ShaderMaterial({uniforms:u,side:THREE.DoubleSide,alphaToCoverage:true,
    vertexShader:`
      attribute vec3 pigment,access;
      attribute vec2 sprig;
      attribute vec2 blade;
      attribute vec4 lamina;
      varying vec4 specimen;
      uniform sampler2D grain;
      varying vec4 leaf;
      varying vec2 gap;
      uniform vec4 shotCue;
      uniform float uTime,wet,sunset,spring,autumn,snow;uniform vec4 snowBed,flow;
      varying vec3 tint,bark,restBranch;
      varying float wood,fade;
      void main(){
        vec3 p=position;
        restBranch=position;
        specimen=vec4(mat3(modelMatrix)*lamina.xyz,lamina.w);
        vec2 cam=cameraPosition.xz;
        float front=dot(cam,modelMatrix[3].xz)/max(1.,length(cam));
        fade=1.-smoothstep(3.8,5.35,front);
        vec3 site=p+modelMatrix[3].xyz;
        float pulse=sin(uTime*.46+site.x*.64-site.z*.57);
        // Wind carries the mass of the hanging spray slowly. Flutter lives
        // at the tips and loses amplitude in light winds.
        float windPower=smoothstep(.12,.61,flow.z);
        float tipMotion=mix(.23,.68,windPower);
        float wave=uTime*.76+.69*site.z+.56*site.x+.21*pulse-.32*p.y;
        float gust=(.65+.26*sin(.41*uTime+site.z*.51)+.11*sin(wave*1.43))*(1.-.58*snow);
        // Slow displacement follows the entire branch. Higher-frequency
        // flutter is concentrated at individual free tips.
        gust*=(.69+.52*shotCue.z)*(.24+1.08*flow.z);
        p.xz+=flow.xy*flow.z*.036*smoothstep(.3,3.8,p.y);
        // A gust reaches the leading crown first and loses momentum
        // on the leeward side. All leaves sharing a node sample the
        // same travelling field before the small secondary oscillations.
        float weatherFront=sin(.74*uTime-dot(site.xz,flow.xy*.68)-.22*site.y);
        float pressure=smoothstep(.31,.98,weatherFront+.21*sin(uTime*.39-site.z*.28));
        gust*=.78+.48*pressure;
        float swing=smoothstep(.87,4.45,p.y)*gust;
        p.xz+=swing*vec2(.046,.016)*pressure;
        p.x+=swing*(.029+.025*wet)*sin(wave*.58);
        p.z+=swing*.026*sin(wave*.82-.6);
        p.x+=gust*sprig.x*(.049+.038*wet)*pulse*sin(wave-.87*p.y);
        float flex=sprig.x;
        p.y-=flex*(.089*snowBed.y+.022*wet);
        float ripple=tipMotion*sin(2.36*uTime+site.x*3.52+site.y*2.61+site.z*2.52);
        float eddy=sin(1.06*wave+site.z*1.76+.66*site.x-.59*p.y);
        p.z+=flex*flex*gust*(.036+.021*wet)*eddy;
        p.y+=flex*flex*gust*.013*eddy*pulse;
        // Petioles remain attached. Only the unsupported part twists,
        // with the two margins displaced in opposite directions.
        if(sprig.y>.96){
          float flutter=tipMotion*sin(2.63*uTime+3.1*site.x+2.16*site.z+4.7*lamina.w);
          float torque=blade.y*(blade.x-.5)*.011+blade.y*blade.y*.004;
          p+=lamina.xyz*flutter*torque*gust*(1.-.61*snow);
        }
        float lag=flex*(.44+.28*sin(site.z*2.7+site.x*1.6));
        p.x+=flex*gust*(.043+.059*wet)*(sin(wave+.43*p.y-lag)+.104*ripple);
        p.z+=flex*gust*(.032*sin(wave*1.37)+.01*ripple);
        gap=vec2(access.x,mix(access.y,access.z,sunset));
        bark=p;
        wood=step(.00001,pigment.r-pigment.g)*step(.004,p.y);
        leaf=vec4(blade,0.,0.);
        vec3 c=pigment;
        if(sprig.y>0.){
          float seasonPatch=texture2D(grain,position.xz*.0047+position.y*.0032).r;
          float rust=smoothstep(.19,.66,seasonPatch+sprig.y*.14);
          float turn=smoothstep(.66,.94,sprig.y)*(1.-step(.96,sprig.y));
          c=mix(c,c.g*mix(vec3(1.43,1.12,.24),vec3(2.04,.62,.103),rust),autumn*(.56+.44*rust)*(1.-.39*turn));
          float cover=smoothstep(.4,1.85,length(vec3(p.x,.78*(p.y-2.92),p.z)));
          c*=.69+.31*cover;
          leaf.z=sprig.y;
          leaf.w=spring;
        }
        tint=c;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 tint,bark,restBranch;
      varying vec4 specimen;
      varying float wood,fade;
      uniform sampler2D grain,sprays,barkMap,leafSurvey,leafRelief;
      uniform float fieldReady;
      uniform vec4 seasonMix;
      uniform float surfaceGain,coveragePhase,scanDetail;
      uniform sampler2D barkNormal,barkAlbedo;
      uniform mat4 modelMatrix;
      uniform vec3 sunDir;
      ${airShader}
      ${twigUV}
      uniform float uNight,snow,wet,flash,daylightGain,uCity,autumn;
      uniform vec3 burstColor,lanternHue;
      uniform vec4 lanternLight[4];
      varying vec4 leaf;
      varying vec2 gap;
      void main(){
        vec3 world=(modelMatrix*vec4(bark,1.)).xyz;
        vec3 dx=dFdx(world),dy=dFdy(world);
        vec2 ux=dFdx(leaf.xy),uy=dFdy(leaf.xy);
        vec3 n=normalize(cross(dx,dy));
        vec3 V=normalize(cameraPosition-world);
        vec3 c=tint;
        float coverage=1.,thin=0.,gloss=0.,membrane=1.;
        if(leaf.z>.96){
          // Round the two sides of the fold and turn the tip down. The
          // tangent frame follows the deformed blade as it moves in wind.
          vec3 axis=dy*ux.x-dx*uy.x;
          axis*=sign(ux.x*uy.y-ux.y*uy.x)*inversesqrt(max(dot(axis,axis),1.e-18));
          float edge=abs(leaf.x-.5),width=fwidth(leaf.x);
          // Match a curved margin to the piecewise-linear folded blade.
          // Derivatives turn it off when a leaf shrinks to just a few pixels.
          float chord=min(1.,min(leaf.y,1.-leaf.y)*3.13);
          float radius=sin(3.141593*leaf.y);
          float serration=sin(leaf.y*(76.+16.*specimen.w)+restBranch.y*13.)*(1.-smoothstep(.004,.034,fwidth(leaf.y)));
          serration+=.92*sin(leaf.y*14.6+leaf.x*2.1+specimen.w*15.);
          serration+=.57*sin(leaf.y*8.2+specimen.w*19.1);
          float margin=(.48+.014*serration)*min(1.,pow(max(.035,radius),.87+.12*specimen.w)/max(.035,chord));
          float notch=(1.-smoothstep(.013,.052,abs(leaf.y-.53-.18*specimen.w)));
          margin-=.102*notch*step(.74,specimen.w)*step(.5,leaf.x);
          float trim=(1.-smoothstep(.061,.23,width))*smoothstep(.045,.23,chord);
          coverage=1.-trim*smoothstep(margin-.012-width*.45,margin+.015+width*.45,edge);
          if(coverage<(coveragePhase>.0?coveragePhase:.17))discard;
          // Bend the rest normal with the moving midrib, preserving the
          // distinct light response of each half while smoothing the ribs.
          vec3 bent=specimen.xyz-axis*dot(specimen.xyz,axis);
          bent*=inversesqrt(max(1.e-8,dot(bent,bent)));
          n=normalize(.38*n+.62*bent*sign(dot(n,bent))+.16*(leaf.x-.5)*cross(axis,n));
          float leafAge=specimen.w*.5+.5;
          float copper=smoothstep(.76,.98,leafAge)*smoothstep(.71,.94,leaf.y+.16*edge);
          c*=mix(vec3(.83,.94,1.03),vec3(1.15,1.06,.89),leafAge);
          c=mix(c,c.g*vec3(1.29,.67,.26),copper*.5);
          float vein=(1.-smoothstep(.013,.049+width*.41,edge))*(1.-smoothstep(.18,.63,width));
          float taper=sin(clamp(leaf.y,.001,.999)*3.14159);
          float line=leaf.y*(7.9+1.2*leaf.y+1.87*specimen.w)-edge*(1.61+edge)+.16*taper*leaf.x;
          float rib=1.-smoothstep(.02,.16,abs(fract(line)-.5));
          rib*=1.-smoothstep(.24,.86,fwidth(line));
          float pores=texture2D(grain,leaf.xy*vec2(.047,.183)+bark.xz*.032).g;
          float rim=smoothstep(.34,.49,edge);
          c*=(.76+.28*pores+.19*vein+.09*rib)*(.77+.31*leaf.y);
          c*=.51+.49*smoothstep(.04,.73,bark.y);
          // The centre vein catches a broad satin highlight. Roll the
          // edges away from the camera rather than brightening a flat strip.
          n=normalize(n+.23*(leaf.x-.5)*taper*cross(axis,n)-.08*axis*vein);
          c+=c.g*vec3(.14,.101,.022)*(rim+.67*vein);
          c*=mix(vec3(.81,.96,.87),vec3(1.12,1.04,.87),pores);
          thin=.85-.33*vein-.11*rib+.12*rim;
          gloss=.47+.31*pores;
          // A curved midrib and secondary veins absorb the warm backlight.
          // Keep pale juvenile shoots distinct from the brown older tips.
          if(uCity<.5){
            float fadeVeins=1.-smoothstep(.053,.24,width);
            float veinBed=1.-smoothstep(.019,.118+.24*width,edge);
            float ageBand=smoothstep(.23,.93,leafAge+.19*(pores-.5));
            float stain=smoothstep(.64,.87,pores*.61+edge*.41+ageBand*.27);
            membrane=mix(1.,clamp(.58+.49*pores+.16*leaf.y-.16*ageBand-
              .46*veinBed-.21*rib-.27*stain,.27,1.15),fadeVeins);
            c*=mix(vec3(.91,1.,.84),vec3(1.16,.93,.75),stain);
            c*=1.-fadeVeins*(.11*veinBed+.094*rib);
          }
          if(fieldReady>.5){
            // Two lanceolate leaves from the shrub survey. Keep the midrib
            // and narrowing tip in register with the folded blade geometry.
            float choice=step(.0,specimen.w);
            float v=clamp(leaf.y,.0,1.);
            float girth=pow(max(.0,sin(3.14159*v)),.69);
            // Four distinct scanned specimens. The leaf ID and midrib
            // orientation stay constant as the blade rotates in the gust.
            vec2 mid=mix(vec2(.57,.815-.482*v),vec2(.264-.04*v,.817-.505*v),choice);
            float span=.087+.016*choice;
            if(abs(specimen.w)>.72){
              mid=mix(vec2(.775-.092*v,.801-.399*v),vec2(.925-.093*v,.797-.406*v),choice);
              span=.048;
            }
            float hand=sign(sin(38.4*specimen.w+.5));
            vec2 uvLeaf=mid+vec2((leaf.x-.5)*hand*span*girth,.0);
            vec3 flecks=texture2D(leafSurvey,uvLeaf).rgb;
            vec2 ridge=texture2D(leafRelief,uvLeaf).rg*2.-1.;
            c*=mix(vec3(1.),clamp(flecks*vec3(2.69,2.51,3.51),.39,1.42),.64);
            c=mix(c,c.g*vec3(.62,.92,.51),.11+.16*choice);
            n=normalize(n+.48*(hand*ridge.x*cross(axis,n)+ridge.y*axis));
            float edgeWear=smoothstep(.27,.5,edge)*smoothstep(.34,.89,pores+specimen.w*.28);
            c=mix(c,c.g*vec3(1.39,.79,.19),edgeWear*.57);
            c*=.84+.27*smoothstep(.19,.49,flecks.g);
            thin*=.71+.59*flecks.g;
          }
        }else if(leaf.z>0.){
          vec2 tile=twigUV(leaf.xy,leaf.z);
          float lodScale=1.0+.18*smoothstep(.003,.055,max(length(ux),length(uy)));
          vec4 blade=textureGrad(sprays,tile,dFdx(tile)*lodScale,dFdy(tile)*lodScale);
          float cutoff=mix(.19,leaf.z>.79?.30:.43,smoothstep(.0,.26,leaf.y));
          float band=clamp(fwidth(blade.a)*.98,.10,.46);
          coverage=smoothstep(cutoff-band,cutoff+band,blade.a);
          float patchLight=texture2D(grain,restBranch.xz*.007+restBranch.y*.003).r;
          if(coverage<(coveragePhase>.0?coveragePhase:.22))discard;
          float branch=smoothstep(.54,.72,blade.b);
          float petal=leaf.w*smoothstep(.57,.93,blade.g)*(.57+.43*blade.r);
          // Rotate each blade's local tilt into the branch's tangent frame.
          // Attenuate subpixel normals before they can shimmer in motion.
          vec3 T=dx*uy.y-dy*ux.y;
          T*=inversesqrt(max(1.e-18,dot(T,T)));
          float detail=1.-smoothstep(.009,.081,max(length(ux),length(uy)));
          // Compensate for black transparent texels in the filtered mip.
          vec3 signal=clamp(blade.rgb/mix(1.,max(.37,blade.a),.68*(1.-detail)),0.,1.);
          vec2 tilt=clamp((signal.bg-.216)*5.,-1.,1.)*(1.-branch)*(1.-petal);
          // The atlas stores a signed tilt relative to the midrib.
          n=normalize(n+detail*.72*(T*tilt.x+cross(n,T)*tilt.y));
          c*=(.47+.74*signal.r)*(.73+.49*patchLight)*(.69+.48*smoothstep(.1,.76,leaf.y));
          c=mix(c,mix(vec3(.74,.23,.32),vec3(1.,.78,.81),blade.r),petal);
          c=mix(c,vec3(.091,.058,.036),branch);
          thin=(.48+.47*blade.r)*(1.-branch);
          gloss=(.21+.79*detail)*thin;
        }else if(wood>.5){
          vec2 p=vec2(bark.x+bark.z*.83,bark.y);
          float warp=texture2D(grain,p*vec2(.053,.021)).r;
          float grainy=texture2D(grain,p*vec2(.43,.095)+warp*.026).r;
          float split=texture2D(grain,p*vec2(.23,.024)+warp*.012).r;
          n=normalize(n+vec3(.57,.08,-.52)*(split-.5));
          c=mix(c,c.g*vec3(1.32,1.12,1.03),.58);
          c*=(.38+.54*grainy+.48*warp)*(.46+.87*split);
          if(surfaceGain>.001){
            // Two vertical projections avoid stretching around forks.
            vec2 uvA=bark.xy*vec2(.81,.57),uvB=bark.zy*vec2(.81,.57);
            vec3 a=texture2D(barkMap,uvA).rgb,b=texture2D(barkMap,uvB).rgb;
            float w=smoothstep(.11,.89,abs(n.x));
            vec3 data=mix(a,b,w);
            vec2 tilt=(data.rb-data.gg)*1.86;
            if(scanDetail>.0){
              vec3 fiber=mix(texture2D(barkAlbedo,uvA).rgb,texture2D(barkAlbedo,uvB).rgb,w);
              vec2 relief=mix(texture2D(barkNormal,uvA).rg,texture2D(barkNormal,uvB).rg,w)-.5;
              c=mix(c,pow(fiber,vec3(2.2))*.71,.59);
              tilt=.41*tilt+1.86*relief;
            }
            vec3 tangent=normalize(vec3(1.-w,.0,w));
            vec3 bend=tangent*tilt.x+vec3(.0,tilt.y,.0);
            n=normalize(n+surfaceGain*(bend-n*dot(n,bend)));
            c*=1.+surfaceGain*(data.g-.5)*1.63;
          }
          c*=.37+.63*smoothstep(.04,.47,bark.y);
          c=mix(c,c.g*vec3(.63,1.,.43),smoothstep(.62,.9,warp)*(1.-smoothstep(.5,1.65,bark.y)));
          gloss=.18;
        }
        // Thin the near canopy by shoot, anchored to the undeformed branch.
        // A screen-door mask here left isolated dark pixels across the sky
        // during an orbit and changed pattern between wallpaper tiles.
        if(fade<.999){
          if(fade<.04)discard;
          float groupOrder=texture2D(grain,restBranch.xz*.019+restBranch.y*vec2(.014,-.017)).g;
          float gate=clamp(.5+.78*(groupOrder-.5),.16,.84);
          float show=smoothstep(gate-.111,gate+.111,fade);
          if(show<(coveragePhase>0.?coveragePhase:.48))discard;
          coverage*=show;
        }
        if(thin>.01){
          if(seasonMix.w>.5 && (leaf.z>.96||thin>.39))discard;
          // Sun-exposed tips age sooner. Pigment varies in clusters,
          // fixed to the rest pose so branch motion never changes the hues.
          float crown=sin(dot(restBranch,vec3(2.37,1.19,.71))+.74*sin(2.46*restBranch.z));
          float tint=clamp(.36+.22*specimen.w+.23*gap.x+.19*crown,0.,1.);
          c*=mix(vec3(.86,.92,.96),vec3(1.10,1.04,.90),tint);
          c*=mix(vec3(1.),vec3(1.39,1.25,.76),seasonMix.x*tint);
          c*=mix(vec3(1.),vec3(.62,.93,.83),seasonMix.y*thin);
          c=mix(c,mix(vec3(.54,.245,.035),vec3(.44,.069,.021),smoothstep(.36,.83,tint))*(.47+.71*tint),seasonMix.z*thin*smoothstep(.1,.84,tint));
          c=mix(c,vec3(.112,.081,.051),seasonMix.w*.82);
        }
        float frost=snowCatch(restBranch,mix(n.y,abs(n.y),thin)+.24*thin,snowBed.y*(.49+.51*gap.x),.21+.58*gap.x);
        c=mix(c,vec3(.183,.205,.203),snow*thin*.31);
        c=mix(c*(1.-.29*wet),vec3(.73,.81,.9),frost);
        float NL=dot(n,sunDir);
        vec3 direct=beam*cloudGap(world)*daylightGain*(.087+.913*gap.y);
        vec3 fill=diffuseSky(n)*(.38+.62*gap.x);
        // A near lantern lights the underside of the actual canopy.
        for(int j=0;j<4;j++){
          vec3 lamp=lanternLight[j].xyz-world;
          float power=lanternLight[j].w/(1.4+dot(lamp,lamp));
          fill+=lanternHue*power*(.23+.64*max(0.,dot(n,normalize(lamp)))+.28*thin);
        }
        vec3 bank=bankLightAt(n);
        fill+=bank*(.21+.51*gap.x)*(1.-.54*abs(n.y));
        // Secondary green return inside a partially lit crown.
        vec3 scatter=mix(vec3(.17,.25,.056),vec3(.38,.134,.021),autumn);
        fill+=scatter*(skyFill+.41*direct+bank)*(1.-gap.x)*(.38+.42*thin)*(1.-frost);
        fill+=vec3(.56,.22,.05)*exp(-1.28*bark.y)*uNight+flash*burstColor*.57;
        // Green light from nearby leaves and diffuse transmission from
        // the opposite sky soften the underside without lighting the bark.
        float leafFilm=thin*(1.-frost);
        fill+=leafFilm*(.15+.29*gap.x)*diffuseSky(-n)*vec3(.69,.94,.46);
        vec2 projectedLeaf=bark.xz-bark.y*sunDir.xz/max(.27,sunDir.y);
        vec2 caustic=texture2D(grain,projectedLeaf*.017).rg;
        float dapple=texture2D(grain,projectedLeaf*.048+.036*caustic).g;
        float opening=smoothstep(.15,.84,.45*caustic.x+.55*dapple+.23*gap.y);
        direct*=mix(1.,.47+.77*opening,leafFilm);
        fill*=mix(1.,.67+.51*dapple+.13*gap.x,leafFilm);
        fill+=leafFilm*gap.x*vec3(.044,.086,.118)*skyFill*(1.-dapple);
        float wrap=mix(max(.0,NL),max(.0,(NL+.22)*.82),thin);
        // Illuminate the crown edge facing open sky and suppress pinpoints
        // behind stacked leaves. Pigment changes across the length of a shoot.
        float tips=gap.x*thin*(.37+.63*leaf.y);
        c*=mix(vec3(.85,.91,.85),vec3(1.19,1.07,.82),tips);
        // The pigment patch is stationary on a limb. Only light and
        // normal direction change during a wind gust.
        vec2 habitat=texture2D(grain,restBranch.xz*vec2(.008,.014)+restBranch.y*vec2(.006,-.005)).rg;
        float flush=smoothstep(.25,.72,.66*habitat.x+.34*gap.x);
        vec3 aging=mix(vec3(.64,.76,.94),vec3(1.28,1.11,.83),flush);
        c*=mix(vec3(1.),aging,leafFilm*(1.-.75*autumn));
        direct*=mix(1.,.67+.53*gap.y+.21*habitat.y,leafFilm);
        fill*=mix(1.,.76+.32*gap.x+.13*habitat.y,leafFilm);
        // Blue-green backscatter comes from the thin waxy undersides.
        float silver=leafFilm*(.5-.5*NL)*smoothstep(.74,1.75,bark.y);
        c=mix(c,vec3(.82,1.01,.88)*c.g,.43*silver);
        // Smooth skylight across clusters while preserving each blade's
        // transmission. A small part of the warm bounce reaches dark stems.
        vec3 ambient=diffuseSky(vec3(0.,1.,0.));
        fill+=ambient*mix(vec3(.047,.038,.025),vec3(.095,.146,.066),leafFilm)*(.27+.73*gap.x);
        // A shoot in open sun is lighter than its inner, waxier leaves.
        // Keep pigmentation attached to the branch as the tip sways.
        float branchAge=texture2D(grain,restBranch.xy*.013+restBranch.z*vec2(.007,-.015)).r;
        float bud=smoothstep(.32,.87,branchAge*.49+.33*opening+.31*gap.x);
        c*=mix(vec3(1.),mix(vec3(.55,.78,.81),vec3(1.19,1.11,.86),bud),leafFilm*(1.-.76*autumn));
        // Catkins and new leaves grow on the same branch, with the oldest
        // waxy leaves inside each fan. Green transmission also in sunset.
        float groupTone=smoothstep(-.68,.87,sin(dot(restBranch,vec3(2.82,3.3,-4.17)))+
          .63*cos(dot(restBranch,vec3(-7.4,1.97,1.92))));
        float tender=leafFilm*(1.-autumn)*(1.-uCity);
        c*=mix(vec3(1.),mix(vec3(.42,.71,1.1),vec3(.92,1.08,.91),groupTone),tender);
        vec3 lit=c*(fill*(1.-.17*leafFilm*(1.-gap.x))+direct*wrap);
        lit+=vec3(.008,.021,.017)*thin*gap.x*(.32+.68*opening)*optics.w*uCity;
        lit+=vec3(.051,.042,.014)*wood*gap.x*skyFill*(.22+.78*opening);
        lit+=thin*bank*(.073+.13*gap.x)*optics.w;
        // Waxy upper surface, paler underside in transmitted light.
        float grazing=1.-clamp(dot(n,V),.0,1.);
        // Cool light from the river picks up wax on the outer leaves.
        lit+=leafFilm*bank*(.081+.29*grazing)*gap.x*optics.w;
        lit+=leafFilm*vec3(.011,.016,.022)*optics.w*gap.x*max(.0,n.y)*(.38+.62*wet);
        lit+=fill*thin*grazing*grazing*(.021+.037*wet)*(1.-frost)*gap.x;
        float forward=pow(max(0.,dot(-V,sunDir)),5.);
        vec3 transmit=c*vec3(1.04,1.07,.61)+vec3(.014,.033,.007);
        lit+=transmit*direct*thin*(1.-frost)*(.64*max(0.,-NL)+.57*forward)*(.52+.72*bud);
        lit+=ambient*vec3(.038,.034,.012)*forward*leafFilm*gap.x;
        float glint=smoothstep(.39,.87,opening)*thin*gap.x;
        lit+=direct*glint*forward*vec3(.098,.116,.034)*(1.-frost);
        float nh=max(.0,dot(n,normalize(V+sunDir)));
        gloss*=1.-.75*smoothstep(.071,.42,fwidth(nh));
        lit+=direct*gloss*pow(nh,25.+34.*wet)*(.044+.19*wet)*smoothstep(.0,.28,NL);
        // Low lanterns or neon reflected from the shoreline pick out the lower leaves.
        vec3 lamp=mix(vec3(.91,.29,.067),vec3(.073,.56,.93),uCity);
        float under=smoothstep(-.9,.53,-n.y)*gap.x/(1.+.67*bark.y*bark.y);
        lit+=lamp*optics.w*under*(.69*c+.081*thin);
        float neon=uCity*optics.w*gap.x*(.2+.8*grazing*grazing);
        lit+=neon*mix(vec3(.011,.026,.036),vec3(.027,.059,.077),groupTone)
          *(.24+.76*opening)*(.26+.74*thin);
        float silk=pow(max(.0,dot(-V,sunDir)),5.);
        vec3 backlit=vec3(.23,.187,.045)*silk*thin*gap.x*(1.-frost);
        lit=lit*(.83+.16*gap.y)+beam*backlit*(.43+.48*groupTone);
        lit*=mix(1.,membrane,clamp(.31+.52*silk+.26*max(.0,-NL),0.,1.)*(1.-frost));
        gl_FragColor=vec4(airPath(lit,world,0.),coverage);
      }`});
  dispose.push(mat);
  function grow(side){
    const willow=!city&&side<0;
    let mature=false;
    const xyz=[],color=[],sprig=[],blade=[],shoots=[],index=[];
    const col=new THREE.Color(),up=new V(0,1,0);
    const polar=(a,r,h)=>new V(cos(a)*r,h,sin(a)*r);
    function vertex(p,x,y,flex,code){
      xyz.push(p.x,p.y,p.z);
      color.push(col.r,col.g,col.b);
      sprig.push(flex,code);
      blade.push(x,y);
    }
    function tri(a,b,c,hex,f,flex=0,season=0,uv=null){
      const i=xyz.length/3;
      index.push(i,i+1,i+2);
      if(uv)blade.push(...uv);else blade.push(0,0,0,0,0,0);
      col.setHex(hex).multiplyScalar(f);
      for(const p of [a,b,c]){
        xyz.push(p.x,p.y,p.z);
        color.push(col.r,col.g,col.b);
        sprig.push(typeof flex==="number"?flex:flex[p===a?0:p===b?1:2],season);
      }
    }
    function limb(a,b,r,s,n=6,hex=0x674635,centers=null){
      const steps=n===16?1:r>.07?6:3;
      const dir=b.clone().sub(a),axis=dir.clone().normalize();
      const e=new V().crossVectors(axis,Math.abs(axis.y)>.95?new V(1,0,0):up).normalize();
      const h=new V().crossVectors(axis,e);
      const sway=steps===1?0:Math.min(.17,dir.length()*.126);
      const arc=random()*6.28;
      let ring;
      for(let j=0;j<=steps;j++){
        const f=j/steps;
        const p=a.clone().lerp(b,f).addScaledVector(e,sway*sin(f*PI)*cos(arc+f*2))
               .addScaledVector(h,sway*sin(f*PI)*sin(arc-f));
        if(steps>1)p.addScaledVector(axis,(f-.5)*Math.min(.072,r*.47));
        if(centers)centers.push(p);
        const radius=r*(1-f)+s*f;
        const prev=ring;
        ring=[];
        for(let i=0;i<n;i++){
          const t=i*2*PI/n;
          const rr=radius*(steps===1?1:.9+.16*random()+.064*sin(t*5+.29*j));
          ring.push(p.clone().addScaledVector(e,rr*cos(t)).addScaledVector(h,rr*sin(t)));
        }
        if(!prev)continue;
        for(let i=0;i<n;i++){
          const k=(i+1)%n;
          const light=(.54+.34*cos(i*2*PI/n+1.36))*(.83+random()*.28);
          tri(prev[i],prev[k],ring[k],hex,light);tri(prev[i],ring[k],ring[i],hex,light);
        }
      }
    }
    // Two curved sections share a midrib. The cross section rolls toward
    // the tip, so the two halves have different normals even in profile.
    function leaflet(root,az,len,width,rise,reach,roll,tint,shade,flex){
      const d=polar(az,1,0),across=polar(az+1.5708,1,0);
      const bow=polar(az,-rise,reach).normalize();
      const vein=sin(3.8*az+17*root.y-4.3*root.x+7.1*root.z);
      const satin=sin(roll*2.71+.83*az+root.x*61+root.z*27);
      // Each leaf keeps an inherited growth habit along its shoot. A
      // second, shorter wavelength controls the roll of the free margin.
      const age=sin(4.4*root.x-3.23*root.z+6.73*root.y+az*.23);
      const bias=sin(az*6.03-root.x*13.49+root.y*7.31);
      len*=1+.077*vein+.114*age;
      width*=1+.157*satin-.093*age;
      roll+=.41*bias-.17*age;
      const mid=t=>root.clone().addScaledVector(d,len*t*reach)
        .addScaledVector(up,len*t*rise).addScaledVector(bow,len*t*(1-t)*(.54+.32*age+.16*bias))
        .addScaledVector(across,len*t*t*(.162*roll+.074*vein+.067*bias));
      const a=mid(.32),b=mid(.68),tip=mid(1);
      // Gravity curls old tips more strongly than fresh, high growth.
      const curl=len*(.046+.065*vein+.044*satin+.074*age);
      b.y-=curl*.17;
      tip.y-=curl;
      tip.addScaledVector(across,width*(.28*vein-.32*satin));
      const edge=(p,w,s,twist)=>p.clone().addScaledVector(across,w*s*cos(twist))
        .addScaledVector(bow,w*(s*sin(twist+.31*satin)-.29-.12*vein));
      const f=Math.min(1,flex+.023),g=Math.min(1,flex+.064),h=Math.min(1,flex+.146);
      // Share a single eight-vertex blade across all eight triangles.
      col.setHex(tint).multiplyScalar(shade*(.949+.088*satin));
      col.r*=1+.147*vein;
      col.b*=1-.122*vein;
      // Long, exposed leaves are modelled to the rolled tip. Four to seven
      // sections share the centre vein. The narrow petiole and the far
      // end flex less and more respectively, in the twig's wind field.
      if(mature&&root.y>1.13&&len>(willow?.074:.062)){
        const i=xyz.length/3,old=col.clone();
        vertex(root,128,0,flex,1);
        const long=willow?.073+.21*vein:-.236+.227*satin+.099*bias;
        // Extra sections at the shoulders and curled tips share the
        // original midrib. Strip length depends on maturity and reach.
        const knots=willow&&len>.113?[.117,.253,.415,.587,.743,.875,.955]:
          len>.103?[.157,.338,.537,.746,.913]:[.172,.38,.616,.859];
        for(let j=1;j<=knots.length;j++){
          const t=knots[j-1],center=mid(t);
          center.y-=curl*t*t*t;
          center.addScaledVector(across,width*(.28*vein-.32*satin)*t*t*t);
          const radius=width*Math.pow(sin(t*PI),.83+long)*(1.053+(.5-t)*(.47*satin+(willow?-.19:.56)));
          const twist=roll*t*(.93+.31*vein)+.31*satin*sin(PI*t)+.36*vein*t*t;
          const flank=sin(5.42*t+2.86*age+1.54*bias);
          center.addScaledVector(across,width*.17*flank*sin(PI*t));
          const k=i+1+(j-1)*3,weight=Math.min(1,flex+.141*t*t);
          const uv=Math.round(t*255);
          col.copy(old).multiplyScalar(.71+t*.34+.08*vein);
          vertex(edge(center,radius*(1-.116*vein-.137*flank),-1,twist+.201*flank),0,uv,weight,1);
          col.copy(old).multiplyScalar(.89+.24*t);
          vertex(center,128,uv,weight,1);
          col.copy(old).multiplyScalar(.85+.2*t-.094*vein);
          vertex(edge(center,radius*(1+.104*vein+.129*flank),1,twist-.102*flank),255,uv,weight,1);
          if(j===1)index.push(i,k,k+1,i,k+1,k+2);
          else for(let l=k;l<k+2;l++)index.push(l-3,l,l+1,l-3,l+1,l-2);
        }
        col.copy(old).multiplyScalar(1.12);
        vertex(tip,128,255,h,1);
        const last=i+1+3*(knots.length-1);
        index.push(last,last+3,last+1,last+1,last+3,last+2);
        return;
      }

      const start=xyz.length/3;
      vertex(root,128,0,flex,1);
      vertex(a,128,82,f,1);
      vertex(b,128,173,g,1);
      vertex(tip,128,255,h,1);
      for(const s of [-1,1]){
        const l=xyz.length/3,r=l+1,x=s<0?0:255;
        vertex(edge(a,width*(.91+.08*s+.08*vein),s,.19*roll),x,82,f,1);
        vertex(edge(b,width*(.77-.07*s-.105*vein),s,.67*roll),x,173,g,1);
        index.push(start,l,start+1,start+1,l,r,start+1,r,start+2,start+2,r,start+3);
      }
    }
    // A short terminal branch with an alternating spiral of individual
    // leaf blades. The same joint anchors both the blade and its shadow.
    function petiole(a,b,low,high,r){
      // A tapered stem keeps a visible width even when viewed edge-on.
      const vec=b.clone().sub(a).normalize();
      const axis=new V().crossVectors(vec,Math.abs(vec.y)>.9?new V(1,0,0):up).normalize();
      const normal=new V().crossVectors(vec,axis);
      const start=xyz.length/3;
      col.setHex(willow?0x988648:0x805e33).multiplyScalar(.74+.19*high);
      for(let j=0;j<3;j++){
        const t=2*PI*j/3,dr=axis.clone().multiplyScalar(cos(t)*r).addScaledVector(normal,sin(t)*r);
        vertex(a.clone().add(dr),0,0,low,0);
        vertex(b.clone().addScaledVector(dr,.79),0,0,high,0);
        const l=start+2*j,k=start+2*((j+1)%3);
        index.push(l,k,l+1,l+1,k,k+1);
      }
    }
    function twig(a,b,dir,j,low,high,narrow,tint,shade,seed,path){
      const length=a.distanceTo(b);
      // A branch, all its leaf joints and its forks use the same
      // subdivided arc. The last segment tapers into the next bud.
      let root=t=>a.clone().lerp(b,t);
      const radius=(narrow?.00138:.00224)*(1.11-.31*high);
      if(mature&&length>.083){
        const pole=polar(dir+seed*.63,length*.086*sin(1.49*j+dir+seed),length*(narrow?.15:.11));
        const at=t=>path?path(t):a.clone().lerp(b,t).addScaledVector(pole,4*t*(1.-t));
        const first=at(1/3),second=at(2/3);
        const c=(2*low+high)/3,e=(low+2*high)/3;
        petiole(a,first,low,c,radius);
        petiole(first,second,c,e,radius*.94);
        petiole(second,b,e,high,radius*.89);
        root=t=>t<1/3?a.clone().lerp(first,3*t):t<2/3?first.clone().lerp(second,3*t-1):second.clone().lerp(b,3*t-2);
      }else petiole(a,b,low,high,radius);
      const vigour=.5+.5*sin(4.89*a.x+3.41*a.z+5.29*a.y+.67*seed);
      const count=Math.min(8,Math.max(3,Math.round(length/(narrow?.039+.029*(1-vigour):.047))));
      for(let h=0;h<count;h++){
        const v=(h+.45+.27*sin(j+h*3.82+dir))/count;
        // The terminal internodes are shorter, lighter and less regularly
        // spaced. Keep each petiole rooted on the same moving stem.
        const age=v*(1.-.21*(1.-v)*sin(seed*23.+j*9.));
        const phyllotaxis=narrow?2.388+.18*seed:2.59+.48*seed;
        const at=root(age),phase=dir+(j*3+h)*phyllotaxis+seed+.57*sin(7.3*v+dir*12.);
        const lean=cos(phase*.39+b.z*5.7-a.y*3.11);
        const flex=low+(high-low)*age;
        const tilt=sin(phase*2.36+seed*7);
        const taper=1.09-.31*age+.144*sin(phase*3.7+high*9.);
        const bloom=.5+.5*sin(seed*32.4+a.y*5.32+2.59*b.z);
        const curl=sin(3.34*a.y-2.76*a.x+3.11*b.z+7.1*seed);
        const s=(narrow?.108+.034*tilt+.017*curl:.084+.025*tilt+.019*lean)*taper*(.81+.39*bloom);
        const w=narrow?.0083+.0022*sin(phase+.3)+.0014*curl:.022+.005*cos(phase*2)-.0028*lean;
        const rise=narrow?-.46-.42*high+.39*cos(phase)-.17*vigour+.23*curl:-.21+.61*cos(phase)+.33*vigour+.17*lean;
        const reach=narrow?.67-.23*high+.34*tilt+.16*bloom+.112*curl:.84+.23*bloom;
        if(h>0&&h<count-1&&sin(phase*6.19+18.2*seed)>.93)continue;
        const leafSize=.79+.28*vigour+.13*sin(2*j+phase);
        // A woody petiole sets the blade clear of the branch. At the end
        // of a shoot the smaller, paler leaves curl towards the light.
        const terminal=high>.79&&age>.57;
        let start=at,load=flex;
        if(mature&&(s>.101||!narrow)){
          const arm=s*(narrow?.097:.193)*(.79+.34*bloom);
          start=at.clone().add(polar(phase,arm,arm*(narrow?-.37:.52)));
          load=Math.min(1,flex+.009);
          petiole(at,start,flex,load,narrow?.00084:.00119);
        }
        leaflet(start,phase,s*leafSize*(terminal?.81:1),w*Math.sqrt(taper)*(.71+.39*vigour),
          rise+(terminal?.19:0),reach,1.41*sin(phase+2*dir+.93*curl),narrow&&curl<-.28?0x628344:tint,
          shade*(.73+.121*tilt+.14*high+.21*vigour+(terminal?.18:0)),load);
      }
      return root;
    }
    function spray(base,angle,drop=willow,size=1){
      // Neighbouring shoots share a growth direction. Pockets of short
      // secondary growth open up the long outer drapes.
      const seed=sin(base.x*32.1+base.y*11.6+base.z*43.4+angle*8.);
      const pocket=drop?.5+.29*sin(3.7*base.x+base.z*2.1)+.21*cos(base.z*4.1-base.y*2.3):0;
      const len=drop?Math.min(Math.max(.22,base.y-.61),size*(.39+.84*pocket+random()*(.75+.24*seed))):size*(.32+random()*.37);
      const shade=.31+.62*random(),roll=(random()-.5)*2.65;
      const fall=drop?.89+.12*cos(angle*3.2+base.z):1;
      const type=willow?Math.min(5,Math.floor((roll/2.65+.5)*6)):0;
      const variant=willow?(204+7*type)/255:(.5+Math.floor(random()*3))*.25;
      const pitch=willow&&!drop?random()*.69-.32:random()*1.45-.51;
      const half=drop?(.135+random()*.132)*Math.min(1.23,.41+.64*len):len*(.38+.19*random());
      const span=polar(angle+1.57,half*cos(roll),half*sin(roll));
      if(drop)span.set(cos(angle)*half,.14*half*roll,sin(angle)*half);
      const tint=drop?(seed>.51?0x91a766:pocket>.49?0x557849:0x799650):willow?
        (roll>.37?0x809951:0x416840):city?(roll>.48?0x7b984c:0x35654c):
        (roll>.43?0x90a34b:0x51793f);
      let prev,previousRow;
      const steps=drop?(len>1.38?7:len>.78?5:4):3;
      // The initial sapling has fewer supporting forks. Leave more
      // of its core intact until the surveyed branches are available.
      const outside=base.x*base.x+base.z*base.z>(mature?1.28:1.62)||base.y>(mature?3.2:3.42);
      // Keep alpha foliage in the sheltered core. Replace exposed fans
      // with physical folded leaves and smaller shoots for oblique views.
      const edge=Math.hypot(base.x,base.z);
      const exposed=outside&&(mature?
        (drop?seed>-.67||edge>1.91:seed>(willow?-.22:-.29)||edge>1.78):
        (drop?seed>-.39||edge>2.17:seed>(willow?.12:.23)||edge>2.01));
      const accent=!exposed&&drop&&len>.73&&seed>.23&&cos(angle*4.+seed)>.06;
      const fold=!exposed&&(willow||(outside&&seed>-.77)||(!drop&&seed<-.57));
      const arc=.156+.24*(1.-pocket)+.104*roll;
      const habit=sin(3.51*base.x+2.2*base.y+5.13*base.z);
      const bend=polar(angle+1.57,len*(.086*habit+.071*roll),len*(.047*seed+.074*habit));
      const axis=polar(angle+.83,.0018,0);
      const curl=drop?polar(angle+1.57,len*(.066+.058*seed),0):null;
      const centerAt=t=>{
        const shoulder=t*(2.-t);
        const center=base.clone().add(polar(angle,len*(drop?arc*shoulder:t),
          len*(drop?-fall*t+arc*.49*sin(PI*t):pitch*t-.21*t*t+.12*sin(PI*t))));
        if(drop){
          center.addScaledVector(span,.54*t*t*roll+.37*sin(4.2*t+angle)*t);
          center.addScaledVector(curl,sin(3.79*t+seed)*t+.21*sin(7.3*t)*t);
          center.x+=len*t*t*(.052+.039*sin(base.z*2.1));
          center.y-=len*.053*seed*t*t;
        }
        // Each pendant stem follows gravity at the tip. Secondary shoots
        // bend under their own weight instead of copying a broadleaf fan.
        center.addScaledVector(bend,(drop?.58:1)*sin(PI*t)*t*1.8);
        if(willow&&!drop)center.y-=len*(.14+.16*seed)*t*t;
        return center;
      };
      for(let j=0;j<=steps;j++){
        const t=j/steps,center=centerAt(t);
        const w=span.clone().multiplyScalar(.53+.54*sin(3.04*t)-.15*t*t);
        if(!drop)w.applyAxisAngle(up,.54*roll*t);
        if(drop)w.applyAxisAngle(up,1.46+seed*t*1.18).multiplyScalar(1.-.19*t);
        // Arch opposite sides away from the stem, with a changing roll.
        // Inner shoots stay compact. Outer silhouettes survive edge-on views.
        const bow=fold?polar(drop?angle+seed*t:angle,
          w.length()*(drop?.49:.09),w.length()*(drop?-.17:-.46-.12*seed)):up;
        const a=center.clone().sub(w),b=center.clone().add(w);
        if(fold){a.addScaledVector(bow,.77+.21*roll);b.addScaledVector(bow,1.03-.29*roll)}
        if(j){
          shoots.push([center,len*half*.69/steps]);
          const low=((j-1)/steps)**1.7,high=t**1.7;
          // Folded lanceolate leaves alternate along gravity-bent shoots.
          // Concentrate geometry on a subset of longer exposed tassels.
          if(accent){
            const root=prev.clone().lerp(center,.34),flex=.66*low+.34*high;
            const stem=center.clone().addScaledVector(axis,1.-.6*t);
            tri(prev,prev.clone().add(axis),stem,0x6b6132,.62,[low,low,high]);
            tri(prev,stem,center,0x6b6132,.62,[low,high,high]);
            const a=angle+j*2.39+seed;
            const length=(.14+.041*sin(a*3.7))*(1.-.22*t);
            leaflet(root,a,length,.011+.0025*seed,-.88,.63-.23*t,roll,tint,shade,flex);
          }
          if(exposed){
            const stem=twig(prev,center,angle,j,low,high,willow,tint,shade,seed,v=>centerAt((j-1+v)/steps));
            // Unequal lateral shoots fork on older sections. Leaf and twig
            // positions deform from the very same point on the parent stem.
            if(j>1&&j<steps&&sin(4.18*j+seed+angle)>.09){
              const t=.37+.13*cos(angle*7+j),dir=angle+j*2.4-.91*roll;
              const fork=stem(t);
              const end=fork.clone().add(polar(dir,drop?.061+.076*t:.14,drop?-.141-.072*pocket:.048-.096*t));
              twig(fork,end,dir,j+2,low*(1.-t)+high*t,Math.min(1,high+.08),willow,tint,.93*shade,seed);
            }
            if(mature&&j===steps&&habit>.39&&seed<.55){
              const dir=angle+habit*2.2+roll;
              const growth=drop?.045+.057*habit:.102+.034*seed;
              const end=center.clone().add(polar(dir,growth,drop?-.147-.124*habit:.05+.137*habit));
              twig(center,end,dir,1,high,1,willow,tint,shade*(.86+.36*habit),-seed);
            }
            if(drop&&j===2&&seed>.67&&len>.9){
              const root=stem(.63),a=angle+1.8*roll;
              const end=root.clone().add(polar(a,.084+.07*seed,-.14-.1*pocket));
              twig(root,end,a,1,low*.37+high*.63,high+.11,true,tint,.86*shade,seed);
            }
          }
        }
        // Free tips and secondary branchlets break past the silhouette of
        // the folded sprays. Alternate growth along the stem, never in pairs.
        if(j===steps&&!exposed&&outside&&seed<-.29){
          const end=center.clone().add(polar(angle+.76*roll,len*.095,drop?-.12:.037));
          twig(center,end,angle+roll,j,.99,1,willow,tint,shade*.94,seed);
        }
        if(!exposed){
          const row=xyz.length/3,y=Math.round(255*t),flex=t**1.7;
          col.setHex(tint).multiplyScalar(shade);
          vertex(a,0,y,flex,variant);
          if(fold)vertex(center,128,y,flex,variant);
          vertex(b,255,y,flex,variant);
          const stride=fold?3:2;
          // Extra blades and their stalk can sit between two rows.
          if(j)for(let i=0;i<stride-1;i++){
            const q=previousRow+i,k=row+i;
            index.push(q,q+1,k,k,q+1,k+1);
          }
          previousRow=row;
        }
        prev=center;
      }
    }
    // Slender terminal leaves on arched stems fill the gaps between the
    // larger fern crowns. Persists through the optional canopy upgrade.
    function grass(at,phi,length){
      const tone=sin(4.1*phi)>.54?0x889436:0x447033;
      const reach=.49+.17*cos(2.7*phi);
      leaflet(at,phi,length,.008+.005*cos(phi*2.36),.39+.21*sin(4*phi),reach,
        1.06*sin(phi*1.51),tone,.67+.29*sin(phi),.012);
    }
    // Give exposed distal forks the curved geometry. Preserve the triangle
    // count on less visible ground shoots by emitting three blades there.
    let terminals=0;
    function tips(tip,angle,index){
      const high=tip.y>1.2;
      // Appendix shoots are selected on exposed forks in tree space.
      // Their stem and blade roots use the very same attachment point.
      if(mature&&high&&terminals<56&&Math.abs(tip.x)+Math.abs(tip.z)>.98&&cos(index*9.51+tip.y*4.2)>.031){
        const sample=sprigs[(willow?'salix':'prunus')+(terminals++%2?'A':'B')];
        let prev=tip,f0=0;
        const scale=.67+.24*sin(5*angle+index);
        for(const [x,y,z,az,l,w,r,b] of sample){
          const p=tip.clone().addScaledVector(new V(x*cos(angle)-z*sin(angle),y,z*cos(angle)+x*sin(angle)),scale*.0001);
          const f1=f0+(willow?.047:.024);
          petiole(prev,p,f0,f1,.0031-f0*.004);
          leaflet(p,angle+az*.001,l*.0001*scale,w*.0001*scale,r*.001,willow?.59:1,b*.001,willow?0x738840:0x648743,
            .59+.172*cos(index+f0*11),f1);
          prev=p;f0=f1;
        }
        return;
      }
      for(let i=0;i<(high?4:3);i++){
        const a=angle+2.4*i+.64*sin(index+i);
        const slender=willow&&high;
        const length=(slender?.151:.102)+.033*cos(a+index);
        const width=slender?.012:.028+.007*sin(index+a);
        const tilt=slender?-.87:.62*sin(a*3.4)-.19;
        leaflet(tip,a,length,width,tilt,slender?.67:1,1.13*sin(i*1.7+angle),
          i%3===1?0x9ba562:0x587b41,.64+.08*sin(a),0);
      }
    }
    const scale=city?.8:1;
    const foot=new V(0,.014,0);
    const joints=[foot],ends=[];
    let joint=foot;
    for(let j=1;j<=5;j++){
      const p=new V(.107*sin(j*1.4)+side*.013*j*j,j*.49,.065*j);
      limb(joint,p,.26-.033*j,.235-.033*j,12);
      joints.push(p);joint=p;
    }
    for(let j=0;j<11;j++){
      const a=j*2.4+.4*random(),tip=polar(a,.78+random()*.74,2.49+j*.119+random()*.65);
      tip.x+=side*.33;
      if(willow){
        tip.x*=1.14;
        tip.y-=.22*Math.cos(a*1.33)+.24;
      }
      const start=joints[2+Math.floor(j/3)];
      limb(start,tip,.066,.031);
      ends.push(tip.clone());
      for(let k=0;k<5;k++){
        const angle=a+random()*1.72-.86;
        const end=tip.clone().add(polar(angle,.33+.72*random(),random()*.86-(willow?.39:.29)));
        if(willow)end.y=Math.max(2.18,end.y);
        const centers=[];
        limb(tip,end,.035,.007,5,0x674635,centers);
        tips(centers[centers.length-1],angle,j*5+k);
        for(let l=0;l<(willow?8:10);l++){
          const f=l===0||l===2?1:.06+.91*random();
          const at=f*(centers.length-1),idx=Math.min(centers.length-2,Math.floor(at));
          spray(centers[idx].clone().lerp(centers[idx+1],at-idx),angle+2.9*random()-1.45,willow&&l>1);
        }
      }
    }
    const origin=new V(side*(side===1?6.81:6.59),0,-2.15).applyAxisAngle(up,.926);
    // Keep the street tree clear of the bonnet in the full side elevation.
    if(city&&side<0){origin.x-=.31;origin.z+=1.26}
    // Set the mature canopy left of the roofline from the rear mark.
    // The tree, its planter, sun occlusion and paint probe move together.
    if(side<0)origin.applyAxisAngle(up,city?.642:.526);
    const bank=side>0?-1.64:2.926;
    // A complete planting bed even when the optional rock model is skipped.
    // This part is replaced together with the procedural trunk on upgrade.
    if(!city){
      for(let j=0;j<15;j++){
        const a=bank+.019*(j-7),r=6.54+.105*sin(j*5.1);
        const center=polar(a,r,0).sub(origin);
        const size=(.28+.073*cos(j*4.2))*(1.-.047*Math.abs(j-7));
        const top=center.clone().addScaledVector(up,size*(.38+.16*sin(j*8.3)));
        const rim=(i,upper)=>{
          const q=i*PI/4+.8*j;
          const w=size*(.97+.17*sin(q*3+j))*(upper?.68:1.23);
          return center.clone().add(polar(q,w,upper?top.y*(.72+.15*sin(q*2+j)):.006));
        };
        for(let i=0;i<8;i++){
          const a=rim(i,false),b=rim(i+1,false),c=rim(i,true),e=rim(i+1,true);
          const color=j%3===0?0x77716a:0x5e563e;
          const f=.58+.22*cos(i*1.7+j);
          tri(a,b,c,color,f);tri(c,b,e,color,f*1.18);
          tri(c,e,top,j%3===0?color:0x58633b,f*1.29);
        }
        for(let i=0;i<5;i++){
          const q=j*4+i*2.4;
          tips(center.clone().add(polar(q,.73*size,.71*top.y)),q,i+j);
        }
      }
    }
    // Build true folded leaflets around curved rachises. These vertices are
    // retained on both the procedural and the downloaded trunk.
    const baseIndex=xyz.length/3,baseElement=index.length;
    function frond(at,a,len,reach,arching,shade){
      const dir=polar(a,1,0),sideways=polar(a+PI/2,1,0);
      const point=t=>at.clone().addScaledVector(dir,len*reach*(.34*t+.66*t*t))
        .addScaledVector(up,len*(t-arching*t*t))
        .addScaledVector(sideways,.074*len*t*sin(a*4+t*3.6));
      let start=at;
      for(let k=1;k<=10;k++){
        const t=k*.1,p=point(t),base=point(t-.065);
        const width=len*(.009-.006*t);
        const edge=start.clone().addScaledVector(sideways,width);
        const tip=p.clone().addScaledVector(sideways,width*.84);
        const flex=.29*t*t,prev=.29*(t-.1)**2;
        tri(start,edge,p,0x79833a,shade,[prev,prev,flex]);
        tri(edge,tip,p,0x79833a,shade,[prev,flex,flex]);
        start=p;
        if(k<3)continue;
        const span=len*(.023+.121*sin(PI*(t-.04)))*(.85+.29*cos(a*7+k));
        for(const sign of [-1,1]){
          const root=sign>0?p:base;
          const phase=sin(a*5.06+k*9.031+sign);
          const wind=sign>0?flex:prev*.65+flex*.35;
          leaflet(root,a+sign*(1.13+.27*phase),span*(1.19+.23*phase),span*(.138+.043*phase),
            -.28+.31*phase,.92,.76*cos(phase*3.3+k),
            willow?0x849c43:city?0x78a780:0x84a64c,shade*(.54+.49*t+.06*phase),wind);
        }
      }
    }
    for(let j=0;j<32;j++){
      const a=j*2.4;
      const spot=city?polar(a,.23+.28*sin(j*1.47),.426):
        polar(bank+.137*cos(a),6.53+.18*sin(2.2*j),.019).sub(origin);
      for(let k=0;k<7;k++){
        const tilt=a+k*2.4;
        grass(spot,tilt,(.27+.15*sin(tilt*4.2))*(.88+.25*sin(j*.68)));
      }
    }
    for(let j=0;j<(city?5:7);j++){
      const a=j*2.4+side*.47;
      // Place the tallest crown of each drift behind the exposed rocks.
      const shore=!city&&j>2;
      const bearing=bank+(j-4.5)*.064;
      const root=shore?polar(bearing,6.51+.16*sin(j*3.6),.021).sub(origin):
        polar(a,city?.35:.52+.17*cos(j*3.1),city?.428:.024);
      for(let k=0;k<5;k++){
        const angle=a-1.4+.72*k+.26*sin(5*j+k);
        const len=(city?.57:shore?1.06:.78)*(.81+.23*cos(a*3+k*2.2));
        frond(root,angle,len,.56+.14*sin(a+k),.58+.24*cos(angle*3),.87+.19*sin(j*3+k));
      }
    }
    if(city){
      limb(foot,new V(0,.4,0),.55,.62,16,0x465771);
      limb(new V(0,.39,0),new V(0,.43,0),.63,.63,16,0x91a9b6);
      for(let j=0;j<16;j++)tri(new V(0,.43,0),polar(j*PI/8,.63,.43),polar((j+1)*PI/8,.63,.43),0x372921,.8);
      // Short understory sprays hide the hard junction between pot and trunk.
      for(let j=0;j<33;j++){
        const a=j*2.4,r=.29+.25*random(),base=polar(a,r,.426);
        const tip=polar(a,r+.11+.11*random(),.5+.19*random());
        const span=polar(a+1.57,.15,0);
        const left=base.clone().sub(span),right=base.clone().add(span);
        const top=tip.clone().sub(span),end=tip.clone().add(span);
        tri(left,right,top,0x758c40,.73,[0,0,.22],.125,[0,0,255,0,0,255]);
        tri(top,right,end,0x758c40,.73,[.22,0,.22],.125,[0,255,255,0,255,255]);
      }
    }else{
      for(let j=0;j<8;j++)limb(new V(0,.21,0),polar(j*.785,.32+random()*.39,.018),.15,.016);
      for(let j=0;j<84;j++){
        const a=j*2.4,r=.18+.56*random(),v=polar(a,r,.024);
        const h=.055+.29*random()**2;
        // Curled lanceolate ground cover grows in staggered tufts.
        for(let k=0;k<5;k++){
          const axis=a+2.4*k,phase=sin(a*3.7+k);
          const height=h*(.72+.31*phase+.16*cos(k*4.1));
          leaflet(v,axis,height,.013+.004*phase,.77+.18*phase,.62-.21*phase,
            cos(axis+.27),phase>.21?0x88a348:0x456735,.61+.26*phase,.012);
        }
      }
    }
    function fitCrown(){
      // Angular sectors follow the growth of each tree, including the
      // replacement asset. Store centroid and projected area in metres.
      const data=u.crownMass.value,start=side<0?0:12;
      data.fill(0,start,start+12);
      for(const [p,area] of shoots){
        if(p.y<.98)continue;
        const sector=Math.floor((Math.atan2(p.z,p.x)+PI)*1.5/PI)%3;
        const k=start+4*sector;
        data[k]+=p.x*area;data[k+1]+=p.y*area;data[k+2]+=p.z*area;data[k+3]+=area;
      }
      for(let k=start;k<start+12;k+=4){
        const a=data[k+3];
        if(!a)continue;
        data[k]=origin.x+scale*data[k]/a;
        data[k+1]*=scale/a;
        data[k+2]=origin.z+scale*data[k+2]/a;
        data[k+3]=2.32*scale*scale*(1-Math.exp(-a/8));
      }
    }
    function geometry(){
      fitCrown();
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
      g.setAttribute('access',crownLight(xyz,shoots));
      g.setAttribute('blade',new THREE.Uint8BufferAttribute(blade,2,true));
      g.setAttribute('pigment',new THREE.Uint8BufferAttribute(Uint8Array.from(color,x=>Math.min(255,Math.round(255*x))),3,true));
      g.setAttribute('sprig',new THREE.Uint8BufferAttribute(Uint8Array.from(sprig,x=>Math.min(255,Math.round(255*x))),2,true));
      dispose.push(g);
      g.setIndex(index);
      lamina(g,mature);
      xyz.length=color.length=sprig.length=blade.length=index.length=0;
      return g;
    }
    const g=geometry();
    const tree=new THREE.Mesh(g,mat);
    tree.name=willow?'Salix':'Prunus';
    tree.scale.setScalar(scale);
    tree.position.copy(origin);
    if(u.twigTips)u.twigTips.value[side<0?0:1]=ends.map(p=>p.multiplyScalar(scale).add(origin));
    tree.upgrade=({wood,leaves})=>{
      mature=true;
      // Keep ground cover and the planter. Both trees share the source data,
      // with different orientation, aspect ratio and droop.
      const yaw=willow?-1.05:side<0?-1.8:.09;
      const stretch=willow?1.19:1.09;
      // Fail-safe root point is replaced by the nearest vertex on the mature
      // stem. Follow the actual scan so each additional fork touches wood.
      let graft,closest=Infinity;
      // Warp the wood and its attached shoots together. A leeward
      // extension and several unequal crown heights break up the outline.
      const point=(x,y,z)=>{
        const t=THREE.MathUtils.smoothstep(y,.94,3.2);
        const u=x*cos(yaw)-z*sin(yaw),v=x*sin(yaw)+z*cos(yaw);
        const push=.11*Math.sin(2.14*u+side)+.074*Math.sin(2.7*v-1.4*u);
        // The lakeside cherry has been pruned high over the pedestrian
        // approach. Remap the measured wood and its leaves together so
        // the arch stays visible through the fork, also in reflections.
        const clear=!city&&!willow?THREE.MathUtils.smoothstep(y,.74,2.54)*
          (.315+.71*THREE.MathUtils.smoothstep(v,-.64,1.07)):0;
        return new V(stretch*u+t*((willow?.29:-.144)+.082*v),
          y+.02+t*(push+.089*u-.071*v)+clear,stretch*v*(1-.108*t)+t*push-.17*clear);
      };
      for(const {points,indices} of wood){
        const v=Array.from({length:points.length/4},(_,i)=>
          point(points[4*i]/4096,points[4*i+1]/4096,points[4*i+2]/4096));
        if(willow)for(const p of v){
          const err=Math.abs(p.y-1.5)*2+Math.hypot(p.x-.19,p.z+.24);
          if(err<closest){graft=p;closest=err}
        }
        for(let i=0;i<indices.length;i+=3){
          const a=v[indices[i]],b=v[indices[i+1]],c=v[indices[i+2]];
          tri(a,b,c,0x684b36,.65+.21*Math.min(1,a.y));
        }
      }
      for(let i=0;i<leaves.length;i+=4){
        const pos=point((leaves[i]-96)/53,leaves[i+1]/53,(leaves[i+2]-80)/53);
        const mass=leaves[i+3]/255;
        // Group the outer growth into lobes instead of inflating an even ball.
        const angle=Math.atan2(pos.z,pos.x)+random()*1.9-.95;
        const lift=.5+.5*sin(3.6*pos.x+2.1*pos.z+1.8*pos.y+side);
        // Older pendants hang in small fans from a single support.
        // Their tips do not all stop at the same height or follow the
        // trunk's axis. Use the surveyed stem as an anchor even in wind.
        const azimuth=Math.atan2(pos.z,pos.x);
        const sweep=.5+.5*sin(azimuth*4.11+1.32*pos.y+side);
        const pocket=.5+.28*cos(2.76*pos.z+.92*pos.y)+.22*sin(2.1*pos.x-.57*pos.z);
        const rim=Math.min(1,(pos.x*pos.x+pos.z*pos.z)*.52);
        const spread=.69+.41*sweep+.27*mass;
        const size=(.46+.31*mass+.19*lift)*(.7+.53*pocket);
        const fork=pos.clone().add(polar(angle,(.077+.41*lift)*mass*spread,
          (willow?-.177:.36*lift-.137)*mass));
        if(pos.y<=1.52)fork.copy(pos);
        else{
          petiole(pos,fork,0,0,.0034);
          if(pocket>.2||mass>.64)spray(fork,angle+.61,false,size*.91);
        }
        spray(pos,angle,false,size);
        if(willow&&pos.y>1.89&&random()<.18+.36*mass+.33*rim){
          const length=(.36+.52*mass+.34*lift+.18*rim)*(.55+.71*pocket+.42*sweep);
          spray(fork,angle+.46,true,length);
          if(rim>.53&&sweep>.52&&lift>.49&&i%12!==0){
            const dir=angle+.94*cos(i+pos.x);
            const end=fork.clone().add(polar(dir,.12+.24*sweep,-.105-.34*mass));
            limb(fork,end,.0048,.0017,4,0x605134);
            spray(end,dir+.43,true,length*(.46+.38*lift));
            tips(end,dir,i+7);
          }
        }else if(!willow&&rim>.47&&pocket>.46&&sweep>.44){
          // Broadleaf terminal fans spread away from the crowded crown.
          const distal=fork.clone().add(polar(azimuth+.25,.185+.283*lift,.23*sweep-.16*mass));
          limb(fork,distal,.0056,.0024,4,0x554130);
          spray(distal,angle-.44,false,size*(.62+.19*mass));
          tips(distal,azimuth,i+17);
        }else if(random()<mass*.57)spray(pos,angle+1.66,false,.57+.32*mass);
        // Spend the folded-leaf budget at exposed forks, not inside the crown.
        if(i%8===0&&(pos.y>3.06||pos.x*pos.x+pos.z*pos.z>1.64))tips(fork,angle,i);
      }
      if(willow&&graft){
        const forks=[graft];
        // A low old arm over the lake, with hanging tips in separated clusters.
        for(const [x,y,z,r,s] of [[.52,.71,-.51,.097,.068],[.53,.39,-.69,.072,.05],
             [.74,.26,-.51,.051,.038],[.53,-.11,-.48,.038,.019]]){
          const a=forks.at(-1),b=a.clone().add(new V(x,y,z));
          limb(a,b,r,s,9,0x584130);forks.push(b);
        }
        for(let i=1;i<forks.length;i++){
          for(let j=0;j<3;j++){
            const angle=-.91+(j-1)*.96+.34*sin(i*3);
            const end=forks[i].clone().add(polar(angle,.31+random()*.58,.83*random()-.27));
            const sites=[];
            limb(forks[i],end,.024,.005,6,0x584330,sites);
            for(let k=0;k<sites.length;k++){
              const shoot=sites[k],a=angle+1.54*random()-.77;
              tips(shoot,a,j+k);
              spray(shoot,a,false,.57+.21*random());
              if(k>0){
                for(let q=0;q<4;q++){
                  const stem=shoot.clone().add(polar(a+q*1.61,.075+.17*random(),.1*random()));
                  limb(shoot,stem,.005,.002,4);
                  spray(stem,a+q*.71,true,.67+.79*random());
                  if(q%2===0)spray(stem,a-q*.31,false,.84+.21*random());
                }
              }
            }
          }
        }
      }
      const shift=xyz.length/3-baseIndex;
      for(let i=baseElement;i<g.index.count;i++)index.push(g.index.array[i]+shift);
      for(const [key,out] of [['position',xyz],['blade',blade],['sprig',sprig],['pigment',color]]){
        const attr=g.attributes[key],buf=attr.array;
        for(let i=baseIndex*attr.itemSize;i<buf.length;i++)
          out.push(key==='sprig'||key==='pigment'?buf[i]/255:buf[i]);
      }
      tree.geometry=geometry();
      partitionCrown(tree,dispose);
      dispose.splice(dispose.indexOf(g),1);
      g.dispose();
      delete tree.upgrade;
    };
    grove.add(tree);
    u[side<0?'treeA':'treeB'].value.set(tree.position.x,tree.position.z);
  }
  // Yield between the two trees when preparing the outdoor scene on idle.
  // Both paths use the original seed and identical branch order.
  grove.leafMaterial=mat;
  grove.grow=()=>{if(grove.children.length<2)grow(grove.children.length?1:-1)};
  if(!lazy){grove.grow();grove.grow()}
  grove.upgrade=data=>grove.children.forEach(tree=>tree.upgrade?.(data));
  return grove;
}
