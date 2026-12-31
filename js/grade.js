import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Live display grade in linear light after ACES.
export function gradedOutput(glow){
  const pass=new OutputPass();
  // Always the last pass, writing straight to the display. A swap here
  // alternates two draw targets with different sample counts every frame.
  pass.needsSwap=false;
  // Measure the actual input buffer after a resolution change.

  pass.uniforms.lensPlane={value:new Float32Array([.1,220,8])};
  pass.uniforms.pixelDepth={value:null};
  const halo=pass.uniforms.halo={value:0};
  pass.uniforms.softLight={value:null};pass.uniforms.wideLight={value:null};
  const draw=pass.render.bind(pass);
  pass.render=(renderer,write,read,...args)=>{
    halo.value=glow?.enabled?glow.strength:0;
    if(halo.value){
      pass.uniforms.softLight.value=glow.levels[1].texture;
      pass.uniforms.wideLight.value=glow.levels[2].texture;
    }

    return draw(renderer,write,read,...args);
  };
  const season=pass.uniforms.printStock={value:new Float32Array(4)};
  const look=pass.uniforms.sceneLook={value:new Float32Array(4)};
  const texel=pass.uniforms.edgeStep={value:new Float32Array([0,0])};
  pass.antialias=(w,h)=>texel.value.set(w&&h?[1/w,1/h]:[0,0]);
  // Distribution strips shader comments. Hook the preprocessor guards instead.
  pass.material.fragmentShader='uniform highp vec3 lensPlane; uniform highp sampler2D pixelDepth; uniform highp sampler2D softLight,wideLight; uniform highp float halo; uniform highp vec4 sceneLook,printStock; uniform highp vec2 edgeStep;\n'+pass.material.fragmentShader.replace('#ifdef LINEAR_TONE_MAPPING',`
    // MSAA only covers triangle boundaries. Window trim, specular streaks
    // and reflected lines also need a resolve, including while the lens moves.
    vec3 Yedge=vec3(.24,.64,.12);
    vec2 sx=vec2(edgeStep.x,0.),sy=vec2(0.,edgeStep.y);
    vec3 west=texture2D(tDiffuse,vUv-sx).rgb;
    vec3 east=texture2D(tDiffuse,vUv+sx).rgb;
    vec3 north=texture2D(tDiffuse,vUv+sy).rgb;
    vec3 south=texture2D(tDiffuse,vUv-sy).rgb;
    vec4 e=max(vec4(0.),vec4(dot(west,Yedge),dot(east,Yedge),dot(south,Yedge),dot(north,Yedge)));
    e=sqrt(e/(1.+e));
    vec3 src=max(gl_FragColor.rgb,vec3(0.));
    float yc=dot(src,Yedge);
    float y0=sqrt(yc/(1.+yc));
    float low=min(y0,min(min(e.r,e.g),min(e.b,e.a)));
    float high=max(y0,max(max(e.r,e.g),max(e.b,e.a)));
    float span=high-low;
    float floorL=max(.021,.092*high);
    if(span>floorL){
      // Sobel normal over a 3x3 footprint. The two taps on the tangent
      // cover staircase corners but leave a straight fender line intact.
      vec3 sw=texture2D(tDiffuse,vUv-sx-sy).rgb;
      vec3 se=texture2D(tDiffuse,vUv+sx-sy).rgb;
      vec3 nw=texture2D(tDiffuse,vUv-sx+sy).rgb;
      vec3 ne=texture2D(tDiffuse,vUv+sx+sy).rgb;
      vec4 d=max(vec4(0.),vec4(dot(sw,Yedge),dot(se,Yedge),dot(nw,Yedge),dot(ne,Yedge)));
      d=sqrt(d/(1.+d));
      vec2 grad=vec2(2.*(e.y-e.x)+d.y-d.x+d.w-d.z,2.*(e.w-e.z)+d.z-d.x+d.w-d.y);
      vec2 axis=grad/max(.0001,max(abs(grad.x),abs(grad.y)));
      vec2 march=vec2(-axis.y,axis.x)*edgeStep;
      float diagonal=min(abs(axis.x),abs(axis.y));
      float edge=smoothstep(floorL,floorL+.078,span);
      float mid=(dot(e,vec4(2.))+dot(d,vec4(1.)))/12.;
      float line=abs(y0-mid)/span;
      vec3 aligned=.5*(texture2D(tDiffuse,vUv-march*.89).rgb+texture2D(tDiffuse,vUv+march*.89).rgb);
      // A shallow LED strip can cross one pixel row over many columns.
      // Extend only its tangent footprint, bounded by the local colours.
      // Avoid crossing the gap between two spokes or sampling another lamp.
      if(span>.26&&diagonal<.47&&length(grad)>span*1.68){
        vec3 longer=.5*(texture2D(tDiffuse,vUv-march*2.48).rgb+texture2D(tDiffuse,vUv+march*2.48).rgb);
        vec3 lightMax=max(src,max(max(east,west),max(north,south)));
        vec3 lightMin=min(src,min(min(east,west),min(north,south)));
        aligned=mix(aligned,clamp(longer,lightMin,lightMax),.42*(1.-smoothstep(.28,.47,diagonal)));
      }
      vec3 area=.25*(east+west+north+south);
      // Bound coverage in compressed light. Unbounded averaging lets
      // the sun and LED strips turn black trim into a white dotted line.
      float yA=max(0.,dot(aligned,Yedge)),yB=max(0.,dot(area,Yedge));
      float t=edge*(.24+.39*sqrt(diagonal))*smoothstep(.12,.89,length(grad)/span);
      float a=edge*(.035+.24*smoothstep(.14,.61,line));
      // Read the actual scene depth. Apply subpixel coverage only around
      // the vehicle, never soften the skyline and bark as a side effect.
      float z=texture2D(pixelDepth,vUv).x;
      float metres=lensPlane.x*lensPlane.y/(lensPlane.y-z*(lensPlane.y-lensPlane.x));
      float subject=1.-smoothstep(2.4,3.25,abs(metres-lensPlane.z));
      float crossing=smoothstep(.055,.37,span)*subject;
      float thinLine=smoothstep(.162,.55,line);
      float ridge=1.-smoothstep(.16,.8,diagonal);
      float corners=clamp(length(grad)/max(.04,span),0.,1.);
      float resolve=crossing*(.594*thinLine+.406*corners);
      // Opposite pixels along the true edge normal. Weight the support
      // by the isolated-line response so panel gradients remain intact.
      if(resolve>.04){
        vec2 stepN=axis*edgeStep;
        vec3 across=.5*(texture2D(tDiffuse,vUv-stepN*.91).rgb+texture2D(tDiffuse,vUv+stepN*.91).rgb);
        area=mix(area,across,.64*corners);
        yB=max(0.,dot(area,Yedge));
        a+=resolve*(.166+.095*ridge);
        t=min(.91-a,t+resolve*.123);
      }
      float keep=(1.-t-a)/(1.+yc);
      float wa=t/(1.+yA),wb=a/(1.+yB);
      gl_FragColor.rgb=(src*keep+aligned*wa+area*wb)/max(.00001,keep+wa+wb);
    }
    // ACES operates in scene-linear colour. Mildly compress extreme neon
    // before applying it, keeping saturated primaries below the gamut edge.
    if(halo>0.){
      vec3 glow=texture2D(softLight,vUv).rgb*.56+texture2D(wideLight,vUv).rgb*.86;
      gl_FragColor.rgb+=halo*glow;
    }
    if(sceneLook.z>.5){
      vec3 ink=max(vec3(0.),gl_FragColor.rgb);
      float headroom=max(ink.r,max(ink.g,ink.b));
      float key=dot(ink,vec3(.2126,.7152,.0722));
      ink=mix(ink,vec3(key),.118*smoothstep(1.6,6.,headroom));
      // Local contrast in log light. The filter is bounded at silhouettes
      // and specular highlights so the sky never acquires a dark halo.
      // Reuse the four edge samples. A second diagonal footprint both
      // costs bandwidth and sharpens the alias we just removed.
      vec4 surround=vec4(dot(west,Yedge),dot(east,Yedge),dot(north,Yedge),dot(south,Yedge));
      vec4 residual=log2((key+.012)/max(vec4(.012),surround+.012));
      vec4 mask=1.-smoothstep(vec4(.26),vec4(1.36),abs(residual));
      float micro=dot(residual,mask)*.25;
      // Resolve texture contrast without putting a halo back on chrome.
      float discontinuity=max(max(abs(residual.x),abs(residual.y)),max(abs(residual.z),abs(residual.w)));
      float crisp=mix(.098,.051,sceneLook.w)*(1.-smoothstep(.29,.91,discontinuity));
      ink*=exp2(micro*crisp);
      gl_FragColor.rgb=ink;
    }
  #ifdef LINEAR_TONE_MAPPING
  `).replace('#ifdef SRGB_TRANSFER',`
    vec3 rgb=max(vec3(0.),gl_FragColor.rgb);
    float night=sceneLook.x, sunset=sceneLook.y;
    float l=dot(rgb,vec3(.2126,.7152,.0722));
    vec2 whole=vUv;
    if(halo>0.){
      vec3 glow=texture2D(softLight,vUv).rgb*.56+texture2D(wideLight,vUv).rgb*.86;
      gl_FragColor.rgb+=halo*glow;
    }
    if(sceneLook.z>.5){
      // A single curve in luminance. Keep the chrome neutral under a
      // warm key. Open the first few stops of the tyre and cabin at night.
      float shadows=1.-smoothstep(.031,.33,l);
      float lights=smoothstep(.34,.94,l);
      float black=1.-smoothstep(.0,.074,l);
      float density=(.86+.08*night)*(1.-.7*sceneLook.w);
      float mid=smoothstep(.06,.43,l)*(1.-smoothstep(.58,.97,l));
      float printGain=1.+density*(.159*mid-.064*shadows-.069*lights);
      // Protect the sunlit sky and pearl paint without flattening dark foliage.
      float shoulder=smoothstep(.54,1.,l);
      rgb*=1.-.031*shoulder*(1.-night);
      rgb=mix(rgb,vec3(l),.045*shadows*(1.-night)+.033*shoulder);
      // A cool toe against a restrained warm shoulder, without clipping
      // the colour channels independently on pearl and metallic paint.
      float separation=(1.-night)*sunset*(1.-.6*sceneLook.w);
      rgb=mix(rgb,rgb*vec3(.86,.963,1.19),separation*(.75*shadows+.44*mid));
      rgb=mix(rgb,rgb*vec3(.925,.990,1.095),separation*lights);
      rgb*=1.-.102*separation*(1.-smoothstep(.12,.33,l));
      rgb*=printGain;
      vec3 toeColor=printStock.w*vec3(-.081,-.019,.057)+printStock.y*vec3(-.057,.033,.014);
      vec3 body=printStock.x*vec3(.043,.016,.008)+printStock.z*vec3(.099,.011,-.076);
      rgb*=1.+(.85-.39*night)*(toeColor*shadows+body*mid)*(1.-lights);
      // Maintain blue-hour chroma while rolling the display shoulder
      // gently towards neutral on glass, moonlight and wet highlights.
      float twilight=4.*night*(1.-night);
      rgb*=vec3(1.-.052*twilight*shadows,1.,1.+.075*twilight*mid);
      rgb=mix(rgb,vec3(dot(rgb,vec3(.2126,.7152,.0722))),.089*smoothstep(.64,.99,l));
      vec3 toe=mix(vec3(.0019,.0029,.0043),vec3(.0019,.0026,.0039),night);
      rgb+=toe*black+min(rgb*.31,vec3(.0083))*(.73+.52*night)*shadows;
      vec3 shade=mix(vec3(.862,1.027,1.146),vec3(.868,1.055,1.096),night);
      // Separate the broad pearl/sky reflection from the darker cabin.
      // The toe lifts wheel spokes without turning night tarmac grey.
      float latitude=smoothstep(.045,.66,l);
      float darkMid=smoothstep(.012,.085,l)*(1.-smoothstep(.12,.36,l));
      rgb*=1.+darkMid*(.025+.048*night);
      rgb*=mix(vec3(.935,.974,1.028),vec3(1.037,1.02,.952),latitude);
      rgb*=mix(1.,.83,shadows*.68);
      rgb+=vec3(.0019,.0031,.0051)*shadows;
      rgb*=mix(vec3(1.),shade,.79*shadows);
      rgb*=mix(vec3(1.),vec3(1.039,1.007,.951),sunset*(.45*lights+.68*mid));
      float printY=dot(rgb,vec3(.2126,.7152,.0722));
      float saturation=1.013+.066*mid-.102*lights-.044*night-.082*sunset;
      rgb=mix(vec3(printY),rgb,saturation);
      float peak=max(rgb.r,max(rgb.g,rgb.b));
      float excess=max(0.,peak-.79);
      rgb*=1.-(excess-excess/(1.+.85*excess))/max(.8,peak);
      vec2 lens=(whole-vec2(.5,.48))*vec2(1.064,.94);
      rgb*=1.-(.149+.043*night)*smoothstep(.063,.52,dot(lens,lens));
    }else{
      float shadow=1.-smoothstep(.015,.23,l);
      rgb*=1.+.066*(smoothstep(.065,.56,l)-.37);
      rgb+=shadow*min(.0027,l*.34)*vec3(.83,.96,1.1);
      vec3 excess=max(rgb-.81,vec3(0.));
      rgb=rgb-excess+excess/(1.+.82*excess);
    }
    // Dither in screen coordinates.
    float dither=fract(52.982*fract(dot(whole,vec2(221.83,37.93))))-.5;
    rgb+=dither*.0041*min(1.,l*12.);
    gl_FragColor=vec4(clamp(rgb,0.,1.),1.);
  #ifdef SRGB_TRANSFER
  `);
  if(!pass.material.fragmentShader.includes('float micro=')||
     !pass.material.fragmentShader.includes('float dither='))throw Error('Missing display shader stage');
  pass.setScene=world=>{
    const u=world?.lighting,v=look.value;
    if(u?.seasonMix)u.seasonMix.value.toArray(season.value);else season.value.fill(0);
    v[0]=u?.uNight.value||0;v[1]=u?.sunset.value||0;
    v[2]=u?1:0;v[3]=u?.haze.value||0;
  };
  return pass;
}
