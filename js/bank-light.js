import * as THREE from 'three';

// Diffuse return in 32 directions at the quay, on facades and near the
// skyline. One projection after all four views finish, no GPU readback.
// Alpha represents sky coverage by solid objects in the sampled lobe.
export function bankLight(u,dispose){
  u.bankGI={value:null};
  const camera=new THREE.Camera();
  const target=new THREE.WebGLRenderTarget(32,3,{
    depthBuffer:false,wrapS:THREE.RepeatWrapping,minFilter:THREE.LinearFilter
  });
  const material=new THREE.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{source:{value:null}},
    vertexShader:`void main(){gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D source;
      void main(){
        float axis=gl_FragCoord.x*.19634954;
        float row=floor(gl_FragCoord.y);
        vec4 sum=vec4(0.);
        float norm=.0;
        // Sample a fixed, staggered set of world directions. Four adjacent
        // texels of the output integrate overlapping rays rather than
        // resampling isolated bright windows as the normal turns.
        for(int i=0;i<32;i++){
          float az=floor(gl_FragCoord.x)*2.+float(i)-15.;
          float angle=az*.09817477;
          float face=floor(.5+angle*.63661977);
          float local=angle-face*1.57079633;
          float x=(mod(face,4.)+.5+.5*tan(local))*.25;
          float weight=max(.0,cos(axis-angle));
          weight*=mix(.69+weight*.31,weight*weight,step(row,.5)*.68);
          // Convert elevation to the same perspective projection as the
          // 768 x 320 captures. The horizon stays level through corner rays.
          float scale=1.2/cos(local);
          for(int j=0;j<6;j++){
            float t=(float(j)+fract(mod(az,64.)*.618034+.5))/6.;
            float rise=row<.5?-.013+.045*t:row<1.5?.001+.103*t:.045+.19*t;
            vec4 sampleColor=textureLod(source,vec2(x,.5+rise*scale),0.);
            float k=weight*(1.-.38*t)/(1.+rise*rise);
            sum+=vec4(sampleColor.rgb*sampleColor.a,sampleColor.a)*k;
            norm+=k;
          }
        }
        gl_FragColor=sum/max(.01,norm);
      }`
  });
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
  quad.frustumCulled=false;
  dispose.push(quad.geometry,material,target);
  return (renderer,source)=>{
    material.uniforms.source.value=source;
    renderer.setRenderTarget(target);
    renderer.render(quad,camera);
    u.bankGI.value=target.texture;
  };
}
