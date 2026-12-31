import * as THREE from 'three';

// Never attach a bake to the temporary shell, a new revision with reordered
// vertices, or a different wheel. The wheel kits are separate from this tree.
export function surfaceHash(o){
  const g=o.geometry,p=g.attributes.position;
  const id=o.name+'|'+p.count+'|'+g.index.count;
  let h=2166136261;
  for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619)>>>0;
  for(let i=0;i<p.count;i+=Math.max(1,Math.floor(p.count/31)))
    h=Math.imul(h^Math.round(p.getX(i)*1e5),16777619)>>>0;
  return h;
}

export function unpackVehicle(data,parts){
  const head=new DataView(data);
  const w=head.getUint32(8,true),h=head.getUint32(12,true);
  if(head.getUint32(0)!==0x59563031||head.getUint32(4,true)!==parts.length||w!==224||h!==388)
    throw Error('Vehicle visibility version');
  let at=16;
  const layers=parts.map(o=>{
    const size=o.geometry.attributes.position.count;
    if(head.getUint32(at,true)!==surfaceHash(o)||head.getUint32(at+4,true)!==size)
      throw Error('Vehicle layout mismatch '+o.name);
    at+=8;
    const field=new Uint8Array(data,at,size*4);
    at+=field.length;
    return field;
  });
  if(at+w*h!==data.byteLength)throw Error('Vehicle receiver size');
  return {layers,foot:new Uint8Array(data,at),w,h};
}

// Bake channels are cosine-weighted accessibility plus three directional
// samples. Shadow only the direct lobe for a blocked sun. The sky and
// reflected surroundings still illuminate a surface in the shade.
function shade(mat,weights){
  const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'/visibility1';
  mat.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    shader.uniforms.incidentWeights=weights;
    shader.vertexShader='attribute vec4 carAccess; varying vec4 incident;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      incident=carAccess;
    `);
    shader.fragmentShader='varying vec4 incident;uniform vec4 incidentWeights;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      float occluded=dot(1.-incident.yzw,incidentWeights.xyz);
      float access=clamp(incident.x,0.,1.);
      float sunVis=1.-.81*occluded;
      reflectedLight.directDiffuse*=sunVis;
      reflectedLight.directSpecular*=sunVis;
      reflectedLight.indirectDiffuse*=mix(vec3(.26,.285,.32),vec3(1.),access);
      reflectedLight.indirectSpecular*=.31+.69*access;
      #ifdef USE_CLEARCOAT
        clearcoatSpecularDirect*=sunVis;
        clearcoatSpecularIndirect*=.46+.54*access;
      #endif
    `).replace('#include <opaque_fragment>',`
      outgoingLight*=1.-incidentWeights.w*(1.-access)*.23;
      #include <opaque_fragment>
    `);
  };
  mat.needsUpdate=true;
}

export async function vehicleTransfer(car,frozen){
  try{
    const r=await fetch('./assets/models/yu7-visibility-v1.dat');
    if(!r.ok)throw Error('Visibility HTTP '+r.status);
    const raw=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const parts=[];
    car.modelGroup.children[0].traverse(o=>{
      if(o.isMesh&&o.visible&&o.geometry.index&&o.geometry.attributes.normal)parts.push(o);
    });
    const {layers,foot,w,h}=unpackVehicle(raw,parts);
    while(frozen())await new Promise(resolve=>setTimeout(resolve,90));
    applyTransport(car,parts,layers,foot,w,h);
  }catch(e){console.warn('Keeping analytical vehicle shade',e)}
}

export function applyTransport(car,parts,layers,foot,w=224,h=388){
    const weights={value:new THREE.Vector4(0,0,0,1)};
    const materials=new Set();
    for(let i=0;i<parts.length;i++){
      const o=parts[i];
      if(o.material.transparent||!o.material.isMeshStandardMaterial)continue;
      if(layers)o.geometry.setAttribute('carAccess',new THREE.BufferAttribute(layers[i],4,true));
      if(!o.geometry.attributes.carAccess)continue;
      materials.add(o.material);
    }
    for(const mat of materials)shade(mat,weights);
    const map=new THREE.DataTexture(foot,w,h,THREE.RedFormat);
    map.flipY=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
    map.generateMipmaps=true;map.needsUpdate=true;
    car.trayTexture=map;
    const contact=car.shadowMesh.material;
    contact.onBeforeCompile=s=>{
      s.uniforms.tray={value:map};
      s.fragmentShader='uniform sampler2D tray;\n'+s.fragmentShader.replace('#include <map_fragment>',`
        float shade=texture2D(tray,vMapUv).r;
        // The ray-integrated footprint includes undertray and bumper overhang.
        // Keep the selected tyre's pressure patch and soften only the wider pool.
        float rubber=texture2D(map,vMapUv).a;
        float occlusion=1.-(1.-.96*shade)*(1.-.71*pow(rubber,3.1));
        diffuseColor.rgb=vec3(.0017,.002,.0028);
        diffuseColor.a*=clamp(occlusion,.0,1.);
      `);
    };
    contact.needsUpdate=true;
    car.visibilityLight=weights;
    performance.mark('yu7-vehicle-light');
}
