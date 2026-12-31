// Linear scene light, shared by the shore, terrain and the vehicle rig.
// A small set of presets interpolates even while the weather is changing.
export function outdoorLight(Vector3,Vector4,u){
  const field=(name,C=Vector3)=>{
    const value=new C();
    u[name]={value};
    return value;
  };
  const beam=field('beam'),sky=field('skyFill'),bounce=field('landFill');
  const mist=field('airLight'),optics=field('optics',Vector4);
  // Lake-specific transport. This uniform travels with each world and
  // its mirror cameras. x=lake, y=daylight visibility, z=deciduous rest,
  // w=moisture in the lower valley. Keep the city profile independent.
  const valley=field('valleyAir',Vector4);
  const dir=u.sunDir.value;
  return function update(manager,t,bolt){
    const n=u.uNight.value,s=u.sunset.value,dawn=u.dawn.value;
    const cloud=u.cloud.value,haze=u.haze.value,wet=u.wet.value;
    const city=u.uCity.value,ice=u.snow.value;
    const climate=u.airState?.value,solar=climate?.solar;
    const dusk=Math.max(0,s-.56*dawn);
    const night=solar?n:Math.max(0,n-.52*dusk-.22*dawn);
    const day=Math.max(0,1.-night-dusk-dawn);
    // Avoid a high midday sun during the dawn and dusk presets.
    dir.set(-.51*day-.41*dawn-.722*dusk,
             .735*day+.206*dawn+.129*dusk,
             .447*day-.888*dawn-.679*dusk);
    if(solar){
      // Rotate the meridian into plaza space. Blend in the lunar key at
      // twilight, keeping the beam above the horizon for shadow projection.
      dir.set(.61*solar.west-.7924*solar.south,Math.max(.065,solar.up),
              -.7924*solar.west-.61*solar.south).normalize().multiplyScalar(1-night);
    }
    if(u.lunarAxis)dir.addScaledVector(u.lunarAxis.value,night);
    else dir.addScaledVector(new Vector3(.34,.67,.65),night);
    dir.normalize();
    const warmth=(dusk+.62*dawn)*(1-.72*cloud);
    const diffuse=(1-.27*cloud)*(1-.87*night);
    sky.set(.406-.097*warmth,.533-.161*warmth,.746-.233*warmth).multiplyScalar(diffuse);
    // Desaturate the hemisphere beneath cloud, retain a warmer horizon
    // at low solar elevations. The vehicle, masonry and foliage share it.
    sky.x+=(.074*cloud+.041*warmth)*diffuse;
    sky.y+=.021*cloud*diffuse;
    sky.z+=.104*night-.051*cloud*diffuse;
    bounce.set(.286-.109*city+.081*warmth,.247-.043*city,.206+.083*city-.05*warmth)
      .multiplyScalar(diffuse*(1-.42*wet));
    // Warm limestone and cool concrete receive the same direct beam as
    // the road. Wet paving trades some diffuse return for specular light.
    bounce.addScaledVector(sky,(u.snowBed?.value.x??ice)*.48);
    const altitude=solar?.24+.76*Math.sqrt(Math.max(0,solar.up)):1;
    const scale=altitude*(1-night)*(.999-.96*cloud)*(.99-.12*s);
    beam.set(1.34+.67*warmth,1.144-.279*warmth,.921-.551*warmth).multiplyScalar(scale);
    beam.x+=.025*night;beam.y+=.057*night;beam.z+=.123*night;
    const reflected=dir.y*(1.-.68*wet)*(1.-.64*ice);
    bounce.x+=beam.x*reflected*(.112-.05*city);
    bounce.y+=beam.y*reflected*(.083-.014*city);
    bounce.z+=beam.z*reflected*(.058+.025*city);
    mist.set(.34+.39*warmth+.12*haze,.497-.115*warmth+.088*haze,.686-.454*warmth+.048*haze)
      .multiplyScalar(1-.96*night);
    mist.x+=night*(.005+.021*city);mist.y+=night*.018;mist.z+=night*.069;
    // Rayleigh depth, aerosol depth per metre, low-lying moisture and night fraction.
    optics.set(.00225-.00096*city,.00021+.00151*haze+.00165*haze*haze,
      .00045+.0091*haze*haze+.00072*dawn+.00074*wet,night);
    const passage=.52+.26*Math.sin(.081*t)+.22*Math.cos(.135*t);
    u.daylightGain.value=1.-(.074+.19*cloud)*passage*(1-night);
    if(climate){
      // Blue open shade and the remaining warm band after sunset.
      const blue=night*(1-night)*4;
      sky.z+=.092*blue;sky.y+=.031*blue;
      mist.z+=.075*blue;
      optics.y+=.00017*climate.humidity*climate.drip;
      bounce.multiplyScalar(1-.075*climate.soil);
    }
    const year=u.seasonMix?.value;
    const cool=(year?.w||0)*.128-(year?.z||0)*.099;
    if(year){
      const strength=(1-.74*night)*(1-.57*cloud);
      sky.x*=1.-cool*.72+.034*year.x;
      sky.z*=1.+cool*.47+.071*year.y;
      bounce.y*=1.+.134*year.y-.061*year.z;
      bounce.x*=1.+.087*year.x+.158*year.z;
      beam.y*=1.-strength*.062*year.z;
      beam.z*=1.+strength*cool*1.41;
      mist.x*=1.+.123*year.x+.089*year.z-.119*year.w;
      mist.z*=1.+.066*year.w-.067*year.z;
      optics.y*=1.+year.w*.147-year.y*.127;
    }
    const flakes=u.snowAir?.value?.y||0;
    if(flakes>0){
      // Broad light off the suspended crystals, with a warm horizon in the
      // village and a blue return from the illuminated city underneath.
      const amount=flakes*(.52+.48*ice);
      sky.x+=amount*(.062+.041*night*(1-city));
      sky.y+=amount*(.068+.027*night);
      sky.z+=amount*(.069+.059*night*city);
      bounce.addScaledVector(sky,amount*.19);
      mist.x+=amount*(.093+.057*night*(1-city));
      mist.y+=amount*.087;mist.z+=amount*(.072+.092*night*city);
      optics.y+=.00182*amount;
    }
    // Account for the direct sky that becomes diffuse under overcast,
    // and keep the snow return cool after sunset. Feed both the vehicle
    // rig and the custom foliage/wall shaders before rendering any probes.
    const veil=cloud*(1-night);
    const snowReturn=(u.snowBed?.value?.x??ice);
    // Directional summer contrast and blue-hour fill are shared by the
    // custom materials, vehicle key and low-frequency environment probe.
    const clear=(1-night)*(1-cloud)*(1-haze);
    sky.multiplyScalar(1+.142*veil-.076*clear);
    beam.multiplyScalar(1+.145*clear);
    mist.x*=1+.087*clear;
    bounce.z+=.041*night*city;
    bounce.x+=.036*night*(1-city);
    bounce.addScaledVector(sky,.064*veil+.053*snowReturn);
    mist.lerp(sky,.128*veil);
    const water=Math.min(1,haze*1.16+.13*wet+.08*dawn);
    const lake=1-city;
    const clearLake=lake*(1-.94*night)*(1-.89*water);
    valley.set(lake,clearLake,lake*(year?.w||0)*(1-.89*ice),water);
    // Clouds and reflected water fill the unlit side of the valley.
    // Keep winter shadows neutral enough for lime, slate and wood to separate.
    mist.x*=1+.128*clearLake;
    mist.z*=1-.156*clearLake;
    const {keyLight,hemiLight,rimLight,fillLight}=manager;
    keyLight.position.copy(dir).multiplyScalar(15);
    keyLight.color.setRGB(1.-.51*night,.976-.31*warmth-.31*night,.912-.54*warmth);
    keyLight.color.b*=1+cool*(1-night)*(1-.57*cloud);
    keyLight.intensity=(altitude*(2.21+.24*clear-.33*s)*(1-.86*cloud)*(1-night)+.205*night)*u.daylightGain.value+3*bolt;
    hemiLight.color.setRGB(.29+.92*sky.x+.18*cloud,.41+.8*sky.y+.11*cloud,.65+.41*sky.z);
    keyLight.color.lerp({r:.91,g:.956,b:1},veil*.47);
    hemiLight.groundColor.setRGB(bounce.x,bounce.y,bounce.z);
    hemiLight.intensity=.76-.19*night+.29*cloud+.08*ice;
    rimLight.color.setHex(city?0x65cfff:0xffca92);
    rimLight.intensity=(.68+.48*n)*(.76+.24*Math.max(0,dir.y))*(1.-.68*cloud*(1.-night));
    fillLight.color.setHex(city?0xff589c:0xffa75f);
    fillLight.intensity=2.27+n*(10.73+1.87*city*wet);
    rimLight.intensity+=flakes*(.192+.24*n);
    manager.scene.environmentIntensity=(.72-.11*n)*(1.+.087*cloud);
  };
}

// Mix linear RGB in the existing fill light. The burst tint is a uniform,
// its value is the Color. Passing the wrapper here poisons the HDR chain.
export function burstLight(fill,u,effects,position){
  fill.position.set(-5.5,2.2,5.5);
  if(!(effects.flash>0))return;
  const pulse=effects.flash*27;
  const fraction=pulse/(fill.intensity+pulse);
  if(effects.origin3D)position.copy(effects.origin3D).normalize().multiplyScalar(6.2);
  else position.set((effects.origin-.5)*10,3.4,-2.1);
  fill.position.lerp(position,1.-(1.-fraction)**2);
  fill.color.lerp(u.burstColor.value,fraction);
  fill.intensity+=pulse;
}

// Six lobes fitted to actual shoots. The solid angle varies across the
// terrace, unlike the 32-direction horizon capture at the centre.
export const crownShader=`
  uniform vec4 snowBed;
  // Static, anisotropic wind streaks in metres. Filter at distance so
  // individual grains do not shimmer during a move or in the lake probe.
  float snowGrain(vec3 p){
    vec2 x=mat2(1.72,-.52,.31,3.91)*p.xz+p.y*vec2(.44,2.76);
    vec2 a=fract(x),cell=floor(x);
    a=a*a*(3.-2.*a);
    vec4 h=fract((cell.x+vec4(0.,1.,0.,1.))*.1031+(cell.y+vec4(0.,0.,1.,1.))*.11369);
    h=fract((h*23.73+.37)*h);
    return mix(mix(mix(h.x,h.y,a.x),mix(h.z,h.w,a.x),a.y),.5,smoothstep(28.,93.,distance(cameraPosition,p)));
  }
  float snowCatch(vec3 p,float up,float load,float textureBias){
    if(load<=.001||up<=.075)return 0.;
    float drift=.49*snowGrain(p)+.51*clamp(textureBias,0.,1.);
    float facing=smoothstep(.08,.59,up);
    float mass=load*(.56+.44*clamp(up,0.,1.))+.76*(drift-.5);
    return facing*smoothstep(.015,.27,load)*smoothstep(.025,.68,mass);
  }
  uniform vec4 crownMass[6];
  float crownCover(vec3 p,vec3 n){
    float cover=0.;
    for(int i=0;i<6;i++){
      vec3 toLeaf=crownMass[i].xyz-p;
      float d2=dot(toLeaf,toLeaf)+.36;
      float facing=clamp(dot(n,toLeaf)*inversesqrt(d2),0.,1.);
      float area=crownMass[i].w;
      cover+=area/(area+d2)*(.14+.86*facing);
    }
    return 1.-1./(1.+cover);
  }
  vec3 leafBounce(float cover,float autumn,float snow){
    vec3 albedo=mix(vec3(.24,.51,.14),vec3(.81,.32,.085),autumn);
    return mix(vec3(1.),mix(albedo,vec3(.81,.88,.96),snow*.86),cover*.86);
  }
`;

// Optical depth is integrated along the view ray through an exponential
// moisture layer. Reflect a submerged camera to keep the mirror consistent.
export const airShader=crownShader+`
  uniform mat4 ridgeLens;
  uniform sampler2D ridgeDepth;
  uniform float ridgeStrength;
  float mountainSun(vec3 p,vec3 normal){
    if(ridgeStrength<.001)return 1.;
    vec3 uv=(ridgeLens*vec4(p+.112*normal,1.)).xyz*.5+.5;
    float dim=float(textureSize(ridgeDepth,0).x);
    vec2 grid=uv.xy*dim-.5;
    vec2 st=(floor(grid)+.5)/dim,stepUV=vec2(1./dim,0.);
    vec4 depths=vec4(textureLod(ridgeDepth,st,0.).r,textureLod(ridgeDepth,st+stepUV.xy,0.).r,
      textureLod(ridgeDepth,st+stepUV.yx,0.).r,textureLod(ridgeDepth,st+stepUV.xx,0.).r);
    vec4 mask=smoothstep(vec4(uv.z-.0014),vec4(uv.z-.00032),depths);
    vec2 f=fract(grid);
    float sun=mix(mix(mask.x,mask.y,f.x),mix(mask.z,mask.w,f.x),f.y);
    return mix(1.,sun,.86*ridgeStrength);
  }
  uniform sampler2D bankGI;
  vec3 bankLightAt(vec3 n){
    // Bilinear interpolation between the three cached elevations.
    float h=.5+clamp(n.y*1.37,-1.,1.)/3.;
    return textureLod(bankGI,vec2(atan(n.x+1.e-6,-n.z)*.15915494,h),.0).rgb;
  }
  uniform vec3 beam,skyFill,landFill,airLight;
  uniform vec4 optics,valleyAir;
  uniform sampler2D skyField;
  float cloudGap(vec3 p){
    vec2 q=p.xz-p.y*sunDir.xz/max(.12,sunDir.y);
    return textureLod(skyField,clamp(.5+q/330.,.005,.995),1.).a;
  }
  vec3 diffuseSky(vec3 n){
    return mix(landFill,skyFill,clamp(.52+.48*n.y,0.,1.));
  }
  vec3 airPath(vec3 radiance,vec3 point,float extra){
    vec3 delta=point-cameraPosition;
    float range=max(.001,length(delta));
    float y=abs(cameraPosition.y);
    float dy=(max(.0,point.y)-y)*.216;
    float path=exp(-.216*y)*(abs(dy)<.002?1.-dy*.5:(1.-exp(-dy))/dy);
    float travel=max(0.,range-8.);
    float farAir=smoothstep(50.,110.,range);
    vec3 rayleigh=vec3(.69,.94,1.26)*optics.x*(.14+1.24*farAir);
    // The inversion layer is denser in open shade and in basins.
    // Sample halfway to the receiver, keeping the horizontal ray finite.
    float shadow=1.-cloudGap(mix(vec3(cameraPosition.x,y,cameraPosition.z),point,.56));
    // A thin layer of suspended moisture softens only the valley bottoms.
    float lowMist=exp(-.16*max(0.,point.y))*(.33+.67*shadow);
    float basin=lowMist*smoothstep(17.,56.,range);
    float aerosol=optics.y+path*optics.z*(.87+.52*shadow)+.00216*basin;
    // View-dependent only through the physical length of the ray.
    // Keep the darkening at the foot of a ridge clear of the near terrace.
    vec3 depth=(rayleigh+aerosol)*travel+max(0.,extra);
    if(valleyAir.x>.5){
      // Metres along the same air column for masonry, forest and stone.
      // High ridges emerge above low vapour. There is no special exemption
      // for rock and no second layer of city haze on lakeside buildings.
      float moisture=valleyAir.w;
      float low=path*optics.z*(.79+.33*shadow)+basin*(.00043+.00134*moisture);
      float distant=smoothstep(81.,166.,range);
      vec3 dry=vec3(.81,.97,1.12)*optics.x*(.103+.314*distant);
      // Long rays pick up suspended light between successive ridges.
      // Only the lower layer follows local relief above the lakeshore.
      float dust=optics.y*(.72+.28*moisture)+distant*(.00036+.00041*path);
      depth=(dry+dust+low)*travel+max(0.,extra)*(.31+.64*moisture);
    }else{
      depth+=vec3(.13,.157,.19)*smoothstep(71.,113.,range)*(.42+.58*path);
      depth+=vec3(.087,.067,.046)*smoothstep(36.,94.,range)*(.32+.68*path);
    }
    vec3 transmission=exp(-depth*(1.-.24*optics.w));
    float mu=clamp(dot(delta/range,sunDir),-1.,1.);
    // Henyey-Greenstein forward scattering, with a broad molecular component.
    float d=1.4356-1.32*mu;
    float mie=.5644/(d*sqrt(d));
    float forward=.043*mie+.022*(1.+mu*mu);
    float direct=(1.-.67*shadow)*(.28+.72*farAir);
    vec3 hazeColor=airLight*(.76+.14*mu*mu+.09*path)+beam*forward*direct;
    // Cool recesses contrast with sunlit low mist. Scale the warm return
    // by the integrated path so a high summit stays clear of valley fog.
    hazeColor+=beam*vec3(.11,.069,.032)*path*direct*(1.-optics.w);
    float depthLayer=smoothstep(45.,139.,range);
    hazeColor=mix(hazeColor,vec3(.41,.52,.66)*(.97-.83*optics.w),depthLayer*.27);
    hazeColor=mix(hazeColor,hazeColor*vec3(.97,.91,.838),valleyAir.y);
    return radiance*transmission+hazeColor*(1.-transmission);
  }
`;
