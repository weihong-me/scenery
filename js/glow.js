import * as THREE from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

// Extract once from the resolved scene. The display pass adds the two
// radiance bands before tone mapping, never writing into the MSAA target.
export class LensGlow {
  constructor(size,strength,radius,threshold) {
    Object.assign(this,{strength,radius,threshold,enabled:true,needsSwap:false});
    const target=()=>new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false});
    this.levels=[target(),target(),target()];
    const uniforms=this.uniforms={inputMap:{value:null},stride:{value:new THREE.Vector2()},cut:{value:0}};
    this.pass=new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms,depthTest:false,depthWrite:false,toneMapped:false,
      vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`
        varying vec2 v;
        uniform sampler2D inputMap;
        uniform vec2 stride;
        uniform float cut;
        vec3 sampleHDR(vec2 d){
          vec3 c=max(vec3(0.),texture2D(inputMap,v+d*stride).rgb);
          if(cut<=0.)return c;
          float l=dot(c,vec3(.24,.64,.12));
          float knee=max(.001,l-cut+.26);
          return c*min(1.,knee/(l+.15))*smoothstep(0.,.5,knee)/(1.+.035*l);
        }
        void main(){
          vec3 c=4.*sampleHDR(vec2(0.));
          c+=sampleHDR(vec2(1.,1.))+sampleHDR(vec2(-1.,1.))
            +sampleHDR(vec2(-1.,-1.))+sampleHDR(vec2(1.,-1.));
          gl_FragColor=vec4(.125*c,1.);
        }`
    }));
    this.setSize(size.x,size.y);
  }
  setSize(w,h){
    this.levels.forEach((rt,i)=>rt.setSize(Math.max(1,Math.round(w/(2<<i))),Math.max(1,Math.round(h/(2<<i)))));
  }
  render(renderer,write,read){
    let src=read;
    for(const [i,rt] of this.levels.entries()){
      this.uniforms.inputMap.value=src.texture;
      this.uniforms.cut.value=i===0?this.threshold:0;
      const span=i?1.06+.42*this.radius:.91;
      this.uniforms.stride.value.set(span/src.width,span/src.height);
      renderer.setRenderTarget(rt);this.pass.render(renderer);
      src=rt;
    }
  }
  dispose(){this.pass.material.dispose();this.pass.dispose();this.levels.forEach(rt=>rt.dispose())}
}
