import {twigUV} from './sprays.js';
import * as THREE from 'three';
import {GROUND,SHORE} from './site.js';

// Cache parallel projections of the planted trees in world XZ. Reuse the
// leaf cutouts, including on the tree behind the camera. The red channel is
// fractional cover in the filtered levels, sampled by paving and clear coat.
export function canopyShadow(u,dispose){
  const scene=new THREE.Scene(),camera=new THREE.Camera();
  const direction=new THREE.Vector3(),clear=new THREE.Color();
  let map,material,last=-Infinity;
  function allocate(){
    map=new THREE.WebGLRenderTarget(1024,1024,{format:THREE.RedFormat,depthBuffer:false,
      generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
    material=new THREE.ShaderMaterial({
      uniforms:{sprays:u.sprays,sunDir:u.sunDir},
      side:THREE.DoubleSide,depthWrite:false,depthTest:false,
      vertexShader:`
        attribute vec2 blade,sprig;
        uniform vec3 sunDir;
        varying vec3 leaf;
        void main(){
          vec3 p=(modelMatrix*vec4(position,1.)).xyz;
          vec2 shadow=p.xz-max(.0,p.y-${GROUND})*sunDir.xz/max(.12,sunDir.y);
          gl_Position=vec4(shadow/${SHORE}.0,0.,1.);
          leaf=vec3(blade,sprig.y);
        }`,
      fragmentShader:`
        uniform sampler2D sprays;
        ${twigUV}
        varying vec3 leaf;
        void main(){
          if(leaf.z>0.&&leaf.z<.96){
            float cutoff=mix(.19,leaf.z>.79?.30:.43,smoothstep(.0,.26,leaf.y));
            if(texture2D(sprays,twigUV(leaf.xy,leaf.z),-.48).a<cutoff)discard;
          }
          gl_FragColor=vec4(1.);
        }`
    });
    dispose.push(map,material);
  }
  return (renderer,trees,car,still)=>{
    const wind=u.canopyWind.value,dir=u.sunDir.value,now=performance.now();
    wind.set(0,0,0);
    car.sunPatch.value.set(0,0,0);
    const strength=(1-u.optics.value.w)*(1-u.cloud.value)*u.daylightGain.value;
    if(!trees?.visible||strength<.05)return;
    if(!map)allocate();
    const changed=trees.children.some((o,i)=>o.geometry!==scene.children[i]?.geometry);
    if(changed||direction.distanceToSquared(dir)>.000016&&(still||now-last>240)){
      trees.children.forEach((o,i)=>{
        let caster=scene.children[i];
        if(!caster){
          if(o.maskMaterial){
            caster=o.clone(false);
            caster.material=o.maskMaterial;
            dispose.push(caster);
          }else caster=new THREE.Mesh(o.geometry,material);
          caster.frustumCulled=false;
          scene.add(caster);
        }
        caster.geometry=o.geometry;
        caster.position.copy(o.position);caster.scale.copy(o.scale);caster.quaternion.copy(o.quaternion);
      });
      const prev=renderer.getRenderTarget(),level=renderer.getActiveMipmapLevel(),slice=renderer.getActiveCubeFace();
      const alpha=renderer.getClearAlpha();
      renderer.getClearColor(clear);
      try{
        renderer.setClearColor(0,0);
        renderer.setRenderTarget(map);
        if(!renderer.autoClear||!renderer.autoClearColor)renderer.clear(true,false,false);
        renderer.render(scene,camera);
        direction.copy(dir);last=now;
      }finally{
        renderer.setRenderTarget(prev,slice,level);
        renderer.setClearColor(clear,alpha);
      }
    }
    const t=u.uTime.value;
    const fade=1-THREE.MathUtils.smoothstep(direction.distanceToSquared(dir),.0001,.005);
    wind.set(.00085*Math.sin(1.03*t),.00062*Math.sin(.81*t),strength*fade);
    u.shadowLeaves.value=car.canopy.value=map.texture;
    car.sunPatch.value.copy(wind);
  };
}
