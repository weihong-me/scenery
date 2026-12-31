import * as T from 'three';

// Radiance is displayed only after all six faces agree. Keep the old cube
// bound while the next one is being drawn. Direct flash light is separate.
export function localProbe(size=384){
  const make=()=>new T.WebGLCubeRenderTarget(size,{type:T.HalfFloatType,
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const rig=new T.CubeCamera(.3,13,make());
  rig.position.y=.98;
  let front=make(),face=0,valid=false,version=null,history=false;
  return {
    get texture(){return valid?front.texture:null},
    get working(){return face>0},
    get previous(){return history&&face===0?rig.renderTarget.texture:null},
    capture(renderer,scene,key,immediate){
      if(!valid||immediate){
        rig.update(renderer,scene);face=6;version=key;
      }else{
        if(version!==key){face=0;version=key}
        const old=renderer.getRenderTarget(),i=renderer.getActiveCubeFace(),m=renderer.getActiveMipmapLevel();
        const dst=rig.renderTarget;
        try{
          // The first full update initialized the WebGL camera convention.
          dst.texture.generateMipmaps=face===5;
          renderer.setRenderTarget(dst,face);
          renderer.render(scene,rig.children[face]);
          face++;
        }finally{
          dst.texture.generateMipmaps=true;
          renderer.setRenderTarget(old,i,m);
        }
      }
      if(face!==6)return false;
      history=valid&&!immediate;
      [front,rig.renderTarget]=[rig.renderTarget,front];
      face=0;valid=true;return true;
    },
    dispose(){front.dispose();rig.renderTarget.dispose()}
  };
}

// A depth-preserving cache. A passing train must stay behind a nearer
// bridge pier, even when the two are updated at different frequencies.
export function shoreCache(resources,root,u,moving){
  const bed=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1)});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthTest:true,depthWrite:true,depthFunc:T.AlwaysDepth,blending:T.NoBlending,
    uniforms:{image:{value:bed.texture},depthMap:{value:bed.depthTexture}},
    vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'varying vec2 at;uniform sampler2D image,depthMap;void main(){gl_FragDepth=texture2D(depthMap,at).r;gl_FragColor=texture2D(image,at);}'
  }));
  quad.frustumCulled=false;
  resources.push(bed,quad.geometry,quad.material);
  const actors=new Set(moving.filter(Boolean));
  let at=-Infinity,tag='';
  return (renderer,mirror,rt,now,force,lean)=>{
    const key=[u.propVersion.value,u.fieldReady.value,u.survey.value,u.quarryReady.value,
      u.gardenReady?.value,root.children.length,...[u.uNight,u.sunset,u.wet,u.spring,u.autumn,
      u.snow,u.cloud,u.haze,u.daylightGain].map(v=>Math.round(v.value*14)),
      Math.round(u.snowBed.value.y*9)].join('/');
    const refresh=force||tag!==key||rt.width!==bed.width||rt.height!==bed.height||now-at>(lean?1340:825);
    const restore=[],substitutions=[];
    const flash=u.flash.value,clear=renderer.autoClear;
    try{
      if(refresh){
        bed.setSize(rt.width,rt.height);
        for(const o of actors)if(o.visible){restore.push(o);o.visible=false}
        for(const o of root.children){
          if(!o.visible)continue;
          if(o.userData.omitBank){restore.push(o);o.visible=false}
          else if(o.bankGeometry){substitutions.push([o,o.geometry]);o.geometry=o.bankGeometry}
        }
        u.flash.value=0;
        renderer.setRenderTarget(bed);
        renderer.render(root,mirror);
        tag=key;at=now;
        for(const [o,g] of substitutions)o.geometry=g;
        for(const o of restore)o.visible=true;
        restore.length=0;
        u.flash.value=flash;
      }
      renderer.setRenderTarget(rt);
      renderer.render(quad,mirror);
      for(const o of root.children)if(o.visible&&!actors.has(o)){
        o.visible=false;restore.push(o);
      }
      renderer.autoClear=false;
      renderer.render(root,mirror);
    }finally{
      u.flash.value=flash;renderer.autoClear=clear;
      for(const [o,g] of substitutions)o.geometry=g;
      for(const o of restore)o.visible=true;
    }
  };
}

