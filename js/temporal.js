import {photography} from './optics.js';
import * as THREE from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

// Reuse the HDR frame after bloom, before exposure and tone mapping.
// Keep the projection identical for geometry, picking and reflections. Thin
// alpha cutouts must keep their coverage even when camera motion is zero.
export function temporalResolve(composer,output){
  for(const rt of [composer.renderTarget1,composer.renderTarget2]){
    rt.depthTexture=new THREE.DepthTexture(rt.width,rt.height,THREE.UnsignedIntType);
  }
  const optics=photography();
  let subject,focus;
  let sample;
  const vp=new THREE.Matrix4(),prior=new THREE.Matrix4(),toLast=new THREE.Matrix4();
  const inv=new THREE.Vector2();
  // Project within a moving vehicle's local bounds. Only a small part of
  // the screen uses this reprojection; the rest retains exact camera history.
  const actorLast=new THREE.Matrix4(),local=new THREE.Matrix4(),actorToLast=new THREE.Matrix4();
  let prevActor=null;
  const uniforms={local:{value:local},actorToLast:{value:actorToLast},actor:{value:0},leaves:{value:0},current:{value:null},zBuffer:{value:null},history:{value:null},
    delta:{value:inv},motion:{value:toLast},stability:{value:0}};
  const material=new THREE.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 at;
      void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D current,zBuffer,history;
      uniform vec2 delta;
      uniform mat4 motion,local,actorToLast;
      uniform float actor,leaves;
      uniform float stability;
      varying vec2 at;
      vec3 encode(vec3 c){
        float Y=dot(c,vec3(.25,.5,.25));
        return vec3(Y,c.r-c.b,c.g-Y)/(1.+Y);
      }
      vec3 decode(vec3 t){
        return vec3(t.x-t.z+.5*t.y,t.x+t.z,t.x-t.z-.5*t.y)/max(.0001,1.-t.x);
      }
      float depthCode(float z){return -log2(max(.000001,1.-z+.000455));}
      void main(){
        vec3 c=texture2D(current,at).rgb;
        float z=texture2D(zBuffer,at).x;
        vec4 clip=vec4(2.*vec3(at,z)-1.,1.);
        vec4 q=motion*clip;
        if(actor>0. && z>.992){
          vec4 obj=local*clip;
          vec3 pos=obj.xyz/max(.000001,obj.w);
          // A curved rail car recedes from the tangent along the track.
          bool train=abs(pos.x+10.)<14.5&&abs(pos.y-.58)<.65&&abs(pos.z-.0128*pos.x*pos.x)<.57;
          bool boat=abs(pos.x)<(actor>2.5?5.31:3.96)&&abs(pos.y-.93)<1.08&&abs(pos.z)<1.21;
          if(actor==2.?train:boat)q=actorToLast*obj;
        }
        vec3 p=.5+.5*q.xyz/max(q.w,.00001);
        vec2 velocity=(p.xy-at)/delta;
        float speed=length(velocity);
        float k=stability*(1.-smoothstep(2.,36.,speed));
        if(k>.0&&q.w>.0&&all(greaterThan(p,vec3(.0)))&&all(lessThan(p,vec3(1.,1.,1.000001)))){
          // With no motion use the exact texel centre. Reprojection is
          // bilinear only during an actual camera or actor displacement.
          vec4 h=speed<.0001?texelFetch(history,ivec2(gl_FragCoord.xy),0):texture2D(history,p.xy);
          vec3 center=encode(c);
          vec3 lo=center,hi=center,sum=vec3(0.);
          vec2 lumaSlope=vec2(0.);
          for(int i=0;i<4;i++){
            vec2 axis=i<2?vec2(delta.x,0.):vec2(.0,delta.y);
            vec3 v=encode(texture2D(current,at+((i==1||i==3)?-axis:axis)).rgb);
            hi=max(hi,v);lo=min(lo,v);sum+=v;
            lumaSlope[i/2]+=v.x*(i==1||i==3?-.5:.5);
          }
          // Reject newly revealed surfaces and clip luminance/chroma
          // independently to suppress trails on sparks and chrome edges.
          k*=1.-smoothstep(.021,.125,abs(h.a-depthCode(p.z)));
          vec3 earlier=encode(h.rgb);
          // Subpixel optical flow along an edge normal. Confine to the
          // canopy, reject colour changes and disocclusions. A flat area
          // has no measurable flow, so it keeps the identity projection.
          float canopy=leaves*smoothstep(.41,.69,at.y+.24*abs(at.x-.5));
          float span=hi.x-lo.x;
          float contrast=smoothstep(.07,.43,span);
          // Resolve coverage BEFORE testing the history. Testing the original
          // sample against a previously filtered edge creates a feedback loop.
          // Average unresolved fine stems in their current footprint, with
          // no contribution from history on moving camera reveals.
          float thinAxis=1.-smoothstep(.022,.14,length(lumaSlope));
          float twig=canopy*contrast*(.25+.75*thinAxis);
          // Do not amplify the on/off pixels of a bright spoke or thin twig.
          // Use a small symmetric footprint on isolated, high-contrast lines.
          vec3 mean=.25*sum;
          float thin=smoothstep(.29,.71,abs(center.x-mean.x)/max(.018,span));
          center=clamp(center+(mix(.023,-.215,thin*contrast)-.175*twig)*(center-mean),lo,hi);
          if(canopy>.02&&abs(center.x-earlier.x)>.048&&speed<.48&&dot(lumaSlope,lumaSlope)>.0016){
            vec2 flow=lumaSlope*(center.x-earlier.x)/(.003+dot(lumaSlope,lumaSlope));
            vec4 adv=texture2D(history,p.xy+delta*clamp(flow,vec2(-.61),vec2(.61)));
            vec3 ref=encode(adv.rgb);
            float agrees=1.-smoothstep(.024,.132,length(ref.yz-center.yz));
            if(abs(ref.x-center.x)<abs(earlier.x-center.x))
              earlier=mix(earlier,ref,.28*agrees*canopy*smoothstep(.04,.12,abs(center.x-earlier.x)));
          }
          // A single subsample of a bright wheel spoke can move from one
          // side of the local range to the other. Reject isolated bursts
          // strongly but preserve reprojected coverage at stable silhouettes.
          float residual=abs(center.x-earlier.x);
          float changed=abs(earlier.x-clamp(earlier.x,lo.x,hi.x));
          float transient=max(smoothstep(.015,.115,changed),
            smoothstep(.032,.21,residual-.68*span));
          k*=1.-.98*transient;
          k*=1.-.73*smoothstep(.74,.96,max(center.x,earlier.x))*smoothstep(.03,.23,residual);
          vec3 margin=(hi-lo)*.038+vec3(.0024);
          // Thin spokes, branches and chrome benefit from a wider temporal
          // footprint. Withhold the local boost while a moving edge resolves.
          float moving=smoothstep(.65,4.7,speed);
          float chroma=length(center.yz-earlier.yz);
          // Reject coloured launch trails and high-contrast leaf reveals.
          k*=1.-.83*smoothstep(.056,.196,chroma)*smoothstep(.016,.11,residual);
          k*=1.-moving*contrast*.38;
          // A thin silhouette crossing a sky pixel changes its depth by
          // metres. Keep only a fraction of the previous coverage while
          // both luminances are still present on adjacent pixels. No
          // carry-over across camera motion, cuts or a departing spark.
          float crossing=smoothstep(.13,.6,abs(h.a-depthCode(p.z)));
          float match=1.-smoothstep(.004,.045,changed);
          float hold=contrast*crossing*match*(1.-smoothstep(.04,.58,speed));
          k=max(k,(.54+.35*canopy)*stability*hold*(1.-smoothstep(.69,.93,hi.x)));
          vec3 previous=clamp(earlier,lo-margin,hi+margin);
          vec3 resolved=mix(center,previous,k);
          // A fixed response is contractive at rest. Narrow sky gaps can
          // collapse to one texel so release coverage over two frames, not
          // as an abrupt on/off sample. Motion and burst guards stay live.
          // Do not retain a departed wing in open sky. Only extend
          // coverage where the current footprint still contains an edge.
          float branch=canopy*(1.-smoothstep(.16,1.06,speed))*
            (1.-smoothstep(.75,.97,hi.x))*smoothstep(.003,.034,span);
          if(branch>.0){
            vec3 limit=vec3(.135,.029,.022);
            vec3 old=clamp(encode(h.rgb),lo-limit,hi+limit);
            vec3 canopyColor=mix(center,mix(old,previous,.095),.92*stability);
            resolved=mix(resolved,canopyColor,branch);
          }
          c=max(vec3(0.),decode(resolved));
        }
        gl_FragColor=vec4(c,depthCode(z));
      }`});
  const fs=new FullScreenQuad(material),frames=[];
  let serial=0,frame=0,active=false,tag,when=-Infinity,ceiling=.83,skipLens=false;
  const render=output.render.bind(output);
  output.render=(renderer,write,read,...args)=>{
    if(output.uniforms?.pixelDepth&&sample){
      output.uniforms.pixelDepth.value=read.depthTexture;
      output.uniforms.lensPlane.value.set([sample.near,sample.far,focus]);
    }
    if(!active)return render(renderer,write,read,...args);
    const dst=frames[frame],src=frames[1-frame];
    uniforms.current.value=skipLens?read.texture:optics.render(renderer,read,sample,subject,focus).texture;uniforms.zBuffer.value=read.depthTexture;
    uniforms.history.value=src.texture;
    uniforms.stability.value=serial?Math.min(ceiling,serial/(1+serial)):0;
    renderer.setRenderTarget(dst);
    fs.render(renderer);
    render(renderer,write,dst,...args);
    prior.copy(vp);frame=1-frame;serial++;
  };
  return {
    get samples(){return serial},
    lens(camera,key,enabled,reactive,world,distance,lean=false){
      sample=camera;focus=distance;
      if(lean&&!skipLens)optics.release();
      skipLens=lean;
      subject=world;focus=distance;
      active=enabled;
      if(!active){
        serial=0;
        if(frames.length){optics.release();for(const rt of frames)rt.dispose();frames.length=0}
        return camera;
      }
      const {width:w,height:h}=composer.readBuffer,now=performance.now();
      if(tag!==key||now-when>310){tag=key;serial=0}
      when=now;
      if(frames.length===0){
        for(let i=0;i<2;i++)frames.push(new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,depthBuffer:false}));
      }
      if(frames[0].width!==w||frames[0].height!==h){
        frames.forEach(rt=>rt.setSize(w,h));serial=0;
      }
      ceiling=reactive?.56:.79;
      inv.set(1/w,1/h);
      sample=camera;
      camera.updateMatrixWorld();
      vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      // The identity path avoids a round trip through two inverse matrices
      // and prevents accumulated subpixel drift while the car is parked.
      if(!serial||vp.equals(prior))toLast.identity();
      else toLast.copy(vp).invert().premultiply(prior);
      const u=world?.lighting,actor=u?.actorPose,object=actor?.object;
      uniforms.leaves.value=world?.grove?.visible&&!u?.uCity?.value?1:0;
      uniforms.actor.value=0;
      if(object?.visible){
        object.updateWorldMatrix(true,false);
        if(serial&&object===prevActor&&!actorLast.equals(object.matrixWorld)){
          local.multiplyMatrices(vp,object.matrixWorld).invert();
          actorToLast.multiplyMatrices(prior,actorLast);
          uniforms.actor.value=actor.rail?2:actor.river?.trip?.dragon?3:1;
        }
        actorLast.copy(object.matrixWorld);
      }
      prevActor=object?.visible?object:null;
      return sample;
    }
  };
}
