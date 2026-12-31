import * as THREE from 'three';

// A separate light volume covers the three ridges without sacrificing
// texel density on the much smaller window reveals and bridge railings.
export function ridgeShadow(city,u,dispose){
  const lens=new THREE.Matrix4();
  u.ridgeLens={value:lens};u.ridgeDepth={value:null};u.ridgeStrength={value:0};
  if(city)return ()=>{};
  const light=new THREE.OrthographicCamera(-178,178,178,-178,1,415);
  const previous=new THREE.Vector3(),pass=new THREE.Scene();
  const depth=new THREE.ShaderMaterial({
    colorWrite:false,side:THREE.DoubleSide,
    vertexShader:`
      attribute vec2 zone;
      void main(){
        // Keep alpha-tested trees out of the opaque rock depth pass.
        gl_Position=zone.x>1.5?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:'void main(){gl_FragColor=vec4(1.);}'
  });
  depth.defaultAttributeValues.zone=[0,0];
  dispose.push(depth);
  let rt,stamp=-Infinity;
  return (renderer,terrain,crags,still,exposures=[])=>{
    const dir=u.sunDir.value,now=performance.now();
    const strength=(1-u.cloud.value)*(1-u.uNight.value);
    u.ridgeStrength.value=0;
    if(!terrain||strength<.035)return;
    const detailed=crags&&u.cragGain.value>=.8;
    const wrapped=detailed?2:1;
    const dirty=pass.children[0]?.geometry!==terrain.geometry||pass.children.length!==wrapped+exposures.length||
      detailed&&pass.children[1]?.geometry!==crags.geometry;
    if(!rt){
      const size=1536;
      rt=new THREE.WebGLRenderTarget(size,size,{format:THREE.RedFormat,
        depthTexture:new THREE.DepthTexture(size,size,THREE.UnsignedShortType)});
      dispose.push(rt);
    }
    if(dirty||previous.distanceToSquared(dir)>.000016&&(still||now-stamp>275)){
      if(dirty){
        pass.clear();
        pass.add(new THREE.Mesh(terrain.geometry,depth));
        if(detailed)pass.add(new THREE.Mesh(crags.geometry,depth));
        for(const shell of exposures)pass.add(new THREE.Mesh(shell.geometry,depth));
      }
      light.position.copy(dir).multiplyScalar(196);
      light.lookAt(0,0,0);light.updateMatrixWorld();
      const old=renderer.getRenderTarget(),slice=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
      const ranges=pass.children.map(o=>({...o.geometry.drawRange}));
      try{
        // Only the wrapped polar terrain contains a duplicated index list.
        for(const o of pass.children.slice(0,wrapped))o.geometry.setDrawRange(0,o.geometry.index.count/2);
        renderer.setRenderTarget(rt);renderer.render(pass,light);
        lens.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse);
        u.ridgeDepth.value=rt.depthTexture;
        previous.copy(dir);stamp=now;
      }finally{
        pass.children.forEach((o,i)=>o.geometry.setDrawRange(ranges[i].start,ranges[i].count));
        renderer.setRenderTarget(old,slice,level);
      }
    }
    u.ridgeStrength.value=strength*(1-THREE.MathUtils.smoothstep(previous.distanceToSquared(dir),.0001,.007));
  };
}

// Static facades, not the orbit camera, define this light-space cache.
// One depth pass when the sun changes. No update for traffic or fireworks.
export function bankShadow(city,u,dispose){
  const reach=city?115:74,size=2048;
  const camera=new THREE.OrthographicCamera(-reach,reach,reach,-reach,1,300);
  const direction=new THREE.Vector3();
  const map=new THREE.WebGLRenderTarget(size,size,{
    format:THREE.RedFormat,depthTexture:new THREE.DepthTexture(size,size,THREE.UnsignedShortType)
  });
  const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,colorWrite:false});
  const scene=new THREE.Scene();
  const lens=new THREE.Matrix4();
  u.bankDepth={value:null};u.bankLens={value:lens};u.bankShadow={value:0};
  dispose.push(material,map);
  let last=-Infinity;
  return (renderer,buildings,structure,still,extensions=[])=>{
    const dir=u.sunDir.value,now=performance.now();
    const strength=(1-u.uNight.value)*(1-u.cloud.value);
    if(!buildings||strength<.025){u.bankShadow.value=0;return}
    if(!scene.children.length){
      for(const source of [buildings,structure,...extensions]){
        if(!source)continue;
        const mesh=new THREE.Mesh(source.geometry,material);
        mesh.position.copy(source.position);mesh.quaternion.copy(source.quaternion);
        mesh.scale.copy(source.scale);scene.add(mesh);
      }
    }
    const delta=direction.distanceToSquared(dir);
    if(delta>.000016&&(still||now-last>240)){
      camera.position.copy(dir).multiplyScalar(146);
      camera.lookAt(0,0,0);camera.updateMatrixWorld();
      const g=buildings.geometry,{start,count}=g.drawRange;
      const prev=renderer.getRenderTarget(),level=renderer.getActiveMipmapLevel(),slice=renderer.getActiveCubeFace();
      try{
        // The wrapped draw list contains two identical copies.
        g.setDrawRange(0,g.index.count/2);
        renderer.setRenderTarget(map);
        renderer.render(scene,camera);
        lens.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
        u.bankDepth.value=map.depthTexture;
        direction.copy(dir);last=now;
      }finally{
        g.setDrawRange(start,count);
        renderer.setRenderTarget(prev,slice,level);
      }
    }
    u.bankShadow.value=strength*(1-THREE.MathUtils.smoothstep(direction.distanceToSquared(dir),.0001,.005));
  };
}
