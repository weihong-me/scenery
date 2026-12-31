import * as T from 'three';

// Partition each mature crown once. Share vertices with the intact shadow
// caster. Cameras, including cube faces, cull their own branch clusters.
export function partitionCrown(tree,resources,q=1.36){
  const g=tree.geometry,idx=g.index.array,p=g.attributes.position.array;
  // Sort only faces which the fragment shader always rejects for this
  // season. Keep textured twigs and mixed triangles in the permanent range.
  // The parent (shadow caster) and the vertex attributes stay untouched.
  const sprig=g.attributes.sprig,plant=g.attributes.plant;
  const u=tree.material.uniforms;
  const dormant=sprig&&u?.seasonMix?()=>u.seasonMix.value.w>.5:
    plant&&u?.spring?()=>u.spring.value<.08:null;
  const seasonal=!dormant?null:sprig?i=>sprig.getY(i)>.961:
    i=>{const k=plant.getX(i);return k===3||k>5.5};
  const cells=new Map();
  for(let i=0;i<idx.length;i+=3){
    const j=3*idx[i];
    const key=Math.floor(p[j]/q)+64*Math.floor(p[j+1]/q)+4096*Math.floor(p[j+2]/q);
    let faces=cells.get(key);
    if(!faces)cells.set(key,faces={always:[],buds:[]});
    const a=idx[i],b=idx[i+1],c=idx[i+2];
    const omit=seasonal&&seasonal(a)&&seasonal(b)&&seasonal(c)&&
      (!plant||plant.getX(a)===plant.getX(b)&&plant.getX(a)===plant.getX(c));
    (omit?faces.buds:faces.always).push(a,b,c);
  }
  const v=new T.Vector3(),box=new T.Box3();
  for(const {always,buds} of cells.values()){
    const faces=buds.length?always.concat(buds):always;
    const chunk=new T.BufferGeometry();
    for(const [name,attr] of Object.entries(g.attributes))chunk.setAttribute(name,attr);
    chunk.setIndex(faces);
    box.makeEmpty();
    for(const i of faces)box.expandByPoint(v.fromArray(p,i*3));
    chunk.boundingSphere=box.getBoundingSphere(new T.Sphere());
    chunk.boundingSphere.radius+=.39;
    const branch=new T.Mesh(chunk,tree.material);
    if(buds.length){
      const short=always.length,full=faces.length;
      branch.userData.winterCount=short;
      branch.onBeforeRender=()=>{chunk.drawRange.count=dormant()?short:full};
    }
    branch.name=tree.name+' · branch';
    tree.add(branch);resources.push(chunk);
  }
  // canopyShadow projects the original geometry with an independent shader.
  tree.layers.set(28);
}

// Opaque, distant architecture and relief only. The cache is valid for one
// exact projection. The water, tree canopies, actors and sky stay live.
export function shoreView(pass,worldOf){
  const raw=pass.render.bind(pass),eye=new T.Matrix4(),proj=new T.Matrix4();
  let rt,lastWorld,version='',published=-Infinity;
  const color=new T.Color();
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{image:{value:null},zMap:{value:null},illum:{value:1},flash:{value:new T.Color()}},
    depthWrite:true,depthTest:true,toneMapped:false,blending:T.NoBlending,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D image,zMap;
      uniform float illum;
      uniform vec3 flash;
      void main(){
        ivec2 px=ivec2(gl_FragCoord.xy);
        float z=texelFetch(zMap,px,0).r;
        if(z>=1.)discard;
        vec3 c=texelFetch(image,px,0).rgb;
        gl_FragColor=vec4(c*illum+flash*(.037+.28*c),1.);
        gl_FragDepth=z;
      }`
  }));
  quad.frustumCulled=false;quad.renderOrder=-996;quad.name='Distant bank with depth';
  let day=0;
  const reset=()=>{rt?.dispose();rt=null;lastWorld=null;version='';quad.material.uniforms.image.value=quad.material.uniforms.zMap.value=null};
  pass.render=function(renderer,write,read,...rest){
    const w=worldOf(),u=w?.lighting,cam=pass.camera,scene=pass.scene;
    if(!w?.stage||u.uCity.value||u.wishTime.value>=0||!u.survey?.value){
      if(rt)reset();
      return raw(renderer,write,read,...rest);
    }
    if(w.moving||!cam.matrixWorld.equals(eye)||!cam.projectionMatrix.equals(proj)){
      eye.copy(cam.matrixWorld);proj.copy(cam.projectionMatrix);version='';
      return raw(renderer,write,read,...rest);
    }
    const list=w.stage.children.filter(m=>m.userData.bankShell&&m.visible);
    if(!list.length)return raw(renderer,write,read,...rest);
    const {width,height}=read;
    if(!rt){
      rt=new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(width,height),
        minFilter:T.NearestFilter,magFilter:T.NearestFilter});
    }
    if(rt.width!==width||rt.height!==height){rt.setSize(width,height);version=''}
    const time=performance.now(),sun=u.daylightGain.value;
    const key=[list.length,u.propVersion.value,u.quarryReady.value,u.fieldReady.value,u.gardenReady?.value,
      u.skyMode.value,u.cyclesGain.value===1,...[u.uNight,u.sunset,u.wet,u.haze,u.cover,u.snow,u.autumn,u.spring]
        .map(k=>Math.round(12*k.value))].join('/');
    const masks=list.map(m=>m.layers.mask);
    try{
      // Invalidate on season, assets and sky changes. Never cache lightning.
      if(lastWorld!==w||!version||key!==version||time-published>1600){
        const target=renderer.getRenderTarget(),layer=cam.layers.mask,flash=u.flash.value;
        const alpha=renderer.getClearAlpha(),auto=renderer.autoClear;
        renderer.getClearColor(color);
        try{
          for(const m of list)m.layers.set(27);
          cam.layers.set(27);u.flash.value=0;
          renderer.setClearColor(0,0);renderer.setRenderTarget(rt);renderer.autoClear=true;
          renderer.render(scene,cam);
          published=time;version=key;lastWorld=w;day=sun;
        }finally{
          renderer.setRenderTarget(target);renderer.setClearColor(color,alpha);renderer.autoClear=auto;
          cam.layers.mask=layer;u.flash.value=flash;
        }
      }
      for(const m of list)m.layers.mask=0;
      const s=quad.material.uniforms;
      s.image.value=rt.texture;s.zMap.value=rt.depthTexture;
      s.illum.value=T.MathUtils.clamp((.68+sun)/(.68+day),.83,1.2);
      s.flash.value.copy(u.burstColor.value).multiplyScalar(u.flash.value);
      scene.add(quad);
      return raw(renderer,write,read,...rest);
    }finally{
      quad.removeFromParent();
      list.forEach((m,i)=>m.layers.mask=masks[i]);
    }
  };
  return reset;
}

