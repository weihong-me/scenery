import {mirrorView} from './site.js';
import * as THREE from 'three';

// Reflect only the vehicle. The sky, lanterns, particles and contact shadows
// already have their own shading. A stationary camera needs just one capture.
export function makeReflection(uniforms, disposables, sun) {
  // A cached orthographic silhouette of the real car. No shadow map on the
  // sky, water or thousands of moving leaves. Reuse the mirror visibility mask.
  // Orthographic blocker height in G and coverage in R. Use a real depth
  // attachment so the blocker nearest the key is independent of draw order.
  const shade=new THREE.WebGLRenderTarget(1536,1536,{
    generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,depthBuffer:true,
  });
  const mask=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    vertexShader:`
      varying float height;
      void main(){
        vec4 p=vec4(position,1.);
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
        #endif
        p=modelMatrix*p;
        height=p.y;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying float height;
      void main(){
        if(height<.025)discard;
        gl_FragColor=vec4(1.,height/6.,0.,1.);
      }`});
  const casters=new THREE.Scene();
  casters.overrideMaterial=mask;
  const lightCamera=new THREE.OrthographicCamera(-12.4,12.4,12.4,-12.4,.1,36);
  const projection=new THREE.Matrix4();
  uniforms.parked={value:0};
  uniforms.sunMask={value:null};
  uniforms.sunProjection={value:projection};
  uniforms.sunStrength={value:0};
  uniforms.shadeSpread={value:0};
  disposables.push(shade,mask);
  let sunKey;

  const target = new THREE.WebGLRenderTarget(512, 320, {
    type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });
  disposables.push(target);
  const mirror = new THREE.PerspectiveCamera();
  const direction = new THREE.Vector3();
  const lastView = new THREE.Matrix4();
  const lastLens = new THREE.Matrix4();
  let paint, trim, wheel, lighting, landscape, lastCapture=-Infinity,recoverAt=0;
  return (renderer, scene, camera, car, world, still=false, lean=false, economize=false) => {
    uniforms.sunStrength.value=0;
    uniforms.uReflection.value = null;
    uniforms.parked.value=0;
    if (!car.root.visible || !car.modelGroup.visible || camera.position.y <= .03) return;
    uniforms.parked.value=1;
    const full=still||uniforms.filming===true;
    camera.updateMatrixWorld();
    // Capture each camera change, but budget light-only changes separately.
    const now=performance.now();
    const key=(car.vehicleId||'yu7')+'/'+(car.kit||'')+'/'+[+!!car.refined,car.accessoryDetail||0,uniforms.snowBed?.value.w||0,...car.conditions.value.toArray(),car.welcome.value,uniforms.cloud?.value||0,uniforms.haze?.value||0,uniforms.deep?.value||0,
      uniforms.sunset?.value||0,uniforms.snow?.value||0,uniforms.flash?.value||0,uniforms.daylightGain?.value||1].map(v=>Math.round(v*24)).join('/');
    const strength=(!sun||lean)?0:uniforms.daylightGain.value*(1-uniforms.uNight.value)*(1-.83*uniforms.cloud.value);
    const grove=world.grove?.visible?world.grove:null;
    // Store the actual light vector: a change of direction can end in
    // the same rounded time bucket as the previous transitional frame.
    const shadowKey=[car.vehicleId||'yu7',car.refined,car.wheelId,!!grove,uniforms.propVersion?.value].join('/');
    const redraw=strength>.04&&(shadowKey!==sunKey||lightCamera.position.distanceToSquared(sun.position)>.0036);
    const changed=!lastView.equals(camera.matrixWorld)||!lastLens.equals(camera.projectionMatrix)
      ||trim!==car.trimId||wheel!==car.wheelId||paint!==car.currentPaint||landscape!==car.landscape.value;
    // The grove moves even when the vehicle and camera are stationary.
    const breeze=grove&&(uniforms.wet.value>.08||uniforms.uNight.value>.2)&&now-lastCapture>(lean?650:economize?354:219);
    const light=uniforms.movingLight?.value;
    const passing=light?.w>.01&&!lean&&now-lastCapture>(economize?151:88);
    // Hold the lighter mirror across short pauses between touch gestures.
    if(world.moving)recoverAt=now+650;
    const fast=now<recoverAt||economize;
    const w=Math.min(full?1920:Math.min(fast?1152:1792,Math.max(896,renderer.domElement.width)),Math.round((fast?720:1152)*camera.aspect));
    if(redraw || uniforms.filming===true || still || changed || w!==target.width || breeze || passing || (key!==lighting && now-lastCapture>135)){
      target.setSize(w, Math.round(w / camera.aspect));
      mirrorView(mirror,camera,direction);
      const old = renderer.getRenderTarget();
      const skip=grove?world.group.children.filter(c=>c!==world.grove):[world.group];
      const hidden = [...skip, ...car.root.children.filter(c => c !== car.carPivot), car.particlePoints]
        .filter(c => c?.visible);
      const override=scene.overrideMaterial;
      try {
        hidden.forEach(c => c.visible = false);
        if(redraw){
          lightCamera.position.copy(sun.position);
          lightCamera.lookAt(0,0,0);
          lightCamera.updateMatrixWorld();
          projection.multiplyMatrices(lightCamera.projectionMatrix,lightCamera.matrixWorldInverse);
          scene.overrideMaterial=mask;
          renderer.setRenderTarget(shade);
          // The canopy uses cutouts. The opaque silhouette pass must only see
          // the car, otherwise every transparent leaf card casts a solid quad.
          if(grove)grove.visible=false;
          try{
            // Include lantern poles, flowers, gifts and rocks without inserting
            // a second copy in the visible scene or rendering their flat decals.
            casters.children.push(car.carPivot);
            if(world.festival)casters.children.push(world.festival.near);
            renderer.render(casters,lightCamera);
          }finally{
            casters.children.length=0;
            if(grove)grove.visible=true;
          }
          scene.overrideMaterial=override;
          sunKey=shadowKey;
        }
        if(grove&&!full&&uniforms.uNight.value<.08&&uniforms.wet.value<.05){
          grove.visible=false;
          hidden.push(grove);
        }
        // Keep the silhouette and wheel faces in the moving floor pass.
        if(!full)for(const mesh of car.mirrorOmit||[]){
          if(mesh.visible){hidden.push(mesh);mesh.visible=false}
        }
        renderer.setRenderTarget(target);
        renderer.render(scene, mirror);
      } finally {
        scene.overrideMaterial=override;
        renderer.setRenderTarget(old);
        hidden.forEach(c => c.visible = true);
      }
      lastView.copy(camera.matrixWorld);
      lastLens.copy(camera.projectionMatrix);
      trim=car.trimId;
      wheel=car.wheelId;
      paint = car.currentPaint;
      lighting=key;
      landscape=car.landscape.value;
      lastCapture=now;
    }
    uniforms.shadeSpread.value=1/Math.max(.18,sun?.position.y/15||1);
    uniforms.sunMask.value=shade.texture;
    uniforms.sunStrength.value=strength>.04?strength:0;
    uniforms.uReflection.value = target.texture;
  };
}

