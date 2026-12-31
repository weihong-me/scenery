// The GLB shares "Windows" across the entire greenhouse. Resolve roles from
// stable source nodes before material deduplication, never from camera position.
// The coefficients below are effective throughputs for the exterior renderer.
// They include the cabin's missing occlusion and are not a film specification.
export const panes = {
  windshield: {through:.59, tint:0x12181f, roughness:.053},
  front:      {through:.53, tint:0x10171b, roughness:.058},
  rear:       {through:.068,tint:0x090e10, roughness:.058},
  backlight:  {through:.068,tint:0x0a0f12, roughness:.056},
  roof:       {through:.003,tint:0x080d13, roughness:.061},
};

export function paneFor(node,material) {
  if(material==='d_glass')return 'roof';
  if(material!=='windows')return null;
  if(node.includes('carglass_back_2_side'))return 'rear'; // rear doors + two fixed quarters
  if(node.includes('carglass_back_1'))return 'backlight';
  if(node.includes('carglass_front_1'))return 'windshield';
  return 'front';
}

// Apply the tint to transmitted radiance only. Three's ordinary alpha blend
// also scales the specular lobe, so compensate it before compositing in HDR.
export const glassOptics = `
  vec3 eye=normalize(vViewPosition);
  vec3 ray=reflect(-eye,normal);
  float mu=clamp(abs(dot(normal,eye)),.0,1.);
  float grazing=1.-mu;
  float fresnel=pow(grazing,5.);
  // Refracted path through the interlayer at IOR 1.52.
  float path=inversesqrt(1.-(1.-mu*mu)*.43283);
  float transmission=pow(max(1.-diffuseColor.a,.001),path)*(1.-fresnel);
  // In the turntable set the bright panorama is otherwise visible straight
  // through both sheets. Account for the unlit cabin and black flags.
  transmission*=mix(1.,mix(.76,.9,smoothstep(.096,.39,1.-diffuseColor.a)),studio);
  vec3 wp=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
  if(joinedGlass>.5){
    float split=joinedGlass>1.5?-.299:-.34;
    float rear=1.-smoothstep(split-.027,split+.027,wp.z);
    float sky=smoothstep(1.21,1.36,wp.y)*(1.-smoothstep(.48,.7,abs(wp.x)));
    float wind=smoothstep(.58,1.,wp.z)*(1.-smoothstep(.53,.76,abs(wp.x)));
    transmission*=mix(.83,.946,wind)*(1.-max(.79*rear,.965*sky));
  }
  diffuseColor.a=1.-transmission;
  vec3 surfaceN=normalize((vec4(normal,0.)*viewMatrix).xyz);
  // The reverse face of the opposite pane reflects the cabin, not the sky.
  float outside=smoothstep(-.08,.13,dot(surfaceN,wp-vec3(0.,1.17,-.44)));
  vec3 worldRay=(vec4(ray,0.)*viewMatrix).xyz;
  float rayCone=smoothstep(.0015,.15,length(fwidth(worldRay)));
  vec3 environment=reflectedView(ray,1.57+rayCone*1.16+.18*conditions.y,vViewPosition);
  vec3 flash=textureLod(glowMap,worldRay,.84+1.25*rayCone).rgb+.38*textureLod(glowMap,worldRay,2.7).rgb;
  flash/=1.+.14*max(flash.r,max(flash.g,flash.b));
  if(conditions.x>.02)flash+=fireworksFill(worldRay,surfaceN);
  float edge=pow(grazing,2.);
  vec3 reflected=environment*(.054+.065*edge+.27*fresnel)+flash*(.34+.31*edge);
  if(studio<.5&&skyTint.z>.5)reflected+=relay(wp,surfaceN)*(.16+.18*edge);
  // Keep bright broad studio sources legible across the curved surface.
  // Absorption affects the secondary return through the laminate. Keep
  // the reflection of the outer air/glass boundary neutral.
  vec3 laminate=exp(-vec3(.16,.047,.078)*path*(1.-transmission));
  vec3 finish=outgoingLight*(.71+.15*edge)*laminate+reflected;
  float highlight=max(finish.r,max(finish.g,finish.b));
  float studioExposure=mix(1.,(.42+.28*edge)/(1.+highlight*1.6),studio);
  vec3 paneLight=finish*studioExposure;
  if(studio>.5){
    vec3 bank=studioBanks(wp,worldRay);
    paneLight+=bank*(.027+.063*edge+.061*fresnel);
    paneLight+=vec3(.003,.004,.005)*smoothstep(.11,.54,worldRay.y);
  }
  if(heatedGlass>.5){
    float wire=(wp.y-.45*wp.z)*17.;
    float span=max(.001,fwidth(wire));
    float track=1.-smoothstep(.0,.011+.51*span,abs(fract(wire)-.5));
    paneLight+=vec3(.076,.036,.019)*track*(.011/(.011+span))*(1.-smoothstep(.23,.57,span));
  }
  outgoingLight=paneLight*mix(.055,1.,outside)/max(.12,diffuseColor.a);
`;


// Both quarter windows are packed into one closed mesh. Object sorting alone
// lets triangles on the far inner face paint over the near exterior. Draw
// inside faces first for either view. Local Z is the width axis of yu7.glb.
export function orderQuarters(geometry) {
  const {position,normal}=geometry.attributes;
  const index=geometry.index;
  const inner=[],outer=[];
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    const direction=normal.getZ(a)+normal.getZ(b)+normal.getZ(c);
    const side=position.getZ(a)+position.getZ(b)+position.getZ(c);
    (side*direction<0?inner:outer).push(a,b,c);
  }
  index.array.set(inner);
  index.array.set(outer,inner.length);
  index.needsUpdate=true;
}
