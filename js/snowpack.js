import * as THREE from 'three';

// Orthographic upper envelope in the vehicle's metre coordinates. Keep only
// the topmost surface at each sample, including mirrors, glass and spoilers.
// Refit once after the progressive model swap; repaint and camera moves reuse it.
const stride=160,rows=364,step=.015,x0=-.5*(stride-1)*step,z0=-.5*(rows-1)*step;
export function measure(body){
  const height=new Float32Array(stride*rows);
  body.updateWorldMatrix(true,true);
  const local=new THREE.Matrix4().copy(body.parent.matrixWorld).invert();
  const m=new THREE.Matrix4(),p=new THREE.Vector3();
  body.traverseVisible(o=>{
    if(!o.isMesh||/^(int_|caliper|disk|tyre_)/i.test(o.material?.name||''))return;
    const {index,attributes}=o.geometry,pos=attributes.position;
    if(!pos)return;
    const pts=new Float32Array(pos.count*3);
    m.multiplyMatrices(local,o.matrixWorld);
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(m);
      pts[3*i]=(p.x-x0)/step;pts[3*i+1]=p.y;pts[3*i+2]=(p.z-z0)/step;
    }
    const elements=index?.array;
    for(let i=0;i<(elements?elements.length:pos.count);i+=3){
      const a=3*(elements?elements[i]:i),b=3*(elements?elements[i+1]:i+1),c=3*(elements?elements[i+2]:i+2);
      const ax=pts[a],az=pts[a+2],ay=pts[a+1],bx=pts[b],bz=pts[b+2],by=pts[b+1],cx=pts[c],cz=pts[c+2],cy=pts[c+1];
      if(Math.max(ay,by,cy)<.39)continue;
      const l=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),r=Math.min(stride-1,Math.floor(Math.max(ax,bx,cx)));
      const t=Math.max(0,Math.ceil(Math.min(az,bz,cz))),d=Math.min(rows-1,Math.floor(Math.max(az,bz,cz)));
      if(l>r||t>d)continue;
      const det=(bx-ax)*(cz-az)-(bz-az)*(cx-ax);
      if(Math.abs(det)<.00001)continue;
      for(let z=t;z<=d;z++)for(let x=l;x<=r;x++){
        const u=((x-ax)*(cz-az)-(z-az)*(cx-ax))/det;
        const v=((z-az)*(bx-ax)-(x-ax)*(bz-az))/det;
        if(u>=-.0001&&v>=-.0001&&u+v<=1.0001){
          const id=z*stride+x;
          height[id]=Math.max(height[id],ay+(by-ay)*u+(cy-ay)*v);
        }
      }
    }
  });
  return height;
}

const clamp=x=>Math.min(1,Math.max(0,x));
function capGeometry(map,hubs){
  const xyz=[],retention=[],index=[],ids=new Int32Array(map.length).fill(-1);
  // Feather the exposed edge without bridging cavities. Don't seal the
  // negative space between the rear spoiler and the glass.
  for(let j=1;j<rows-1;j++)for(let i=1;i<stride-1;i++){
    const k=i+j*stride,y=map[k];
    if(y<.53)continue;
    const x=x0+i*step,z=z0+j*step;
    let margin=1,sum=0,weight=0;
    for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
      const h=map[k+dz*stride+dx]||0,w=1/(1+dx*dx+dz*dz);
      if(Math.abs(h-y)<.078){sum+=h*w;weight+=w}
      else margin=Math.min(margin,(Math.abs(dx)+Math.abs(dz)-1)*.44);
    }
    const slope=Math.hypot(map[k-1]-map[k+1],map[k-stride]-map[k+stride])/(step*2);
    const exposure=1/Math.sqrt(1+slope*slope);
    const drift=.85+.094*Math.sin(z*8.3+x*5.8)+.036*Math.cos(x*28.3-z*17)+.11*x;
    const retentionFactor=clamp((exposure-.53)*2.27)*clamp((y-.49)*3.9)*margin;
    ids[k]=xyz.length/3;
    xyz.push(x,y,z);
    retention.push(retentionFactor*drift,exposure,Math.max(-.025,Math.min(.018,sum/weight-y)));
  }
  function face(a,b,c){
    if(ids[a]<0||ids[b]<0||ids[c]<0)return;
    if(Math.max(map[a],map[b],map[c])-Math.min(map[a],map[b],map[c])>.052)return;
    index.push(ids[a],ids[b],ids[c]);
  }
  for(let j=1;j<rows-2;j++)for(let i=1;i<stride-2;i++){
    const k=i+j*stride;
    face(k,k+stride,k+1);face(k+1,k+stride,k+stride+1);
  }
  // Small drifts curl around each contact patch, with the inner snow
  // compressed under the tyre. Keep the centre and outer boundary buried.
  const firstBank=index.length;
  for(const hub of hubs||[]){
    const base=xyz.length/3,cols=37;
    for(let j=0;j<53;j++)for(let i=0;i<cols;i++){
      const x=(i-18)*.016,z=(j-26)*.017;
      const patch=Math.hypot(Math.max(0,Math.abs(x)-.68*(hub.halfWidth??.1225)),Math.max(0,Math.abs(z)-.108));
      const dune=Math.exp(-((patch-.077)**2)/.0051);
      const scatter=.91+.11*Math.sin(38*z+17*x)+.08*Math.sin(45*x+41*z);
      xyz.push(hub.centerX+x,-.006,hub.z+z);
      retention.push(dune*scatter*(.63+.38*Math.abs(z)*3.2),-1-patch,0);
      if(i&&j){
        const k=base+j*cols+i;
        index.push(k-cols-1,k-1,k-cols,k-cols,k-1,k);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setIndex(index);
  g.addGroup(0,firstBank,0);
  if(firstBank<index.length)g.addGroup(firstBank,index.length-firstBank,1);
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('deposit',new THREE.Float32BufferAttribute(retention,3));
  g.computeVertexNormals();
  return g;
}

const uniforms=['cover','uNight','uCity','sunDir','skyFill','beam','landFill','daylightGain','holidayLight','sunset'];
function build(car){
  const map=measure(car.snowBody);
  const receiver=new THREE.DataTexture(map,stride,rows,THREE.RedFormat,THREE.FloatType);
  receiver.needsUpdate=true;
  const material=new THREE.ShaderMaterial({
    vertexShader:`
      attribute vec3 deposit;
      uniform float cover;
      varying vec3 N,world;
      varying vec2 layer;
      void main(){
        vec3 p=position;
        float lip=1.-smoothstep(.0,.11,deposit.x);
        float amount=cover*deposit.x;
        float drift=sin(p.z*13.2+p.x*4.)+.56*cos(p.x*21.4-p.z*18.9);
        float thickness=(.057+.003*drift)*amount;
        if(deposit.y<0.)thickness*=.97;
        p.y+=thickness+deposit.z*min(1.,2.*amount)-.006*lip;
        N=normalize(mat3(modelMatrix)*normal);
        world=(modelMatrix*vec4(p,1.)).xyz;
        layer=vec2(amount,deposit.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 N,world;
      varying vec2 layer;
      uniform vec3 sunDir,skyFill,beam,landFill,holidayLight;
      uniform float cover,uNight,uCity,daylightGain,sunset;
      float hash(vec2 q){
        vec3 a=fract(q.xyx*vec3(.1031,.11369,.13787));
        a+=dot(a,a.yzx+19.19);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
      }
      void main(){
        vec2 uv=world.xz;
        float clump=.48*noise(uv*9.7)+.32*noise(uv*34.6)+.2*noise(uv*117.);
        float amount=layer.x;
        bool bank=layer.y<0.;
        float exposure=bank?1.:layer.y;
        float edge=amount+.57*clump-.525-.61*(1.-exposure)*(1.-.69*cover);
        if(bank)edge=amount-.027;
        if(edge<0.||amount<.019)discard;
        float grain=noise(uv*236.);
        float hollow=.52*noise(uv*3.84)+.28*noise(uv*19.3)+.2*grain;
        vec3 V=normalize(cameraPosition-world);
        vec3 face=normalize(cross(dFdx(world),dFdy(world)));
        vec3 n=normalize(mix(N,face,bank?.83:.38)+.145*vec3(noise(uv*67.)-.5,0.,grain-.5));
        float sun=max(.0,dot(n,sunDir));
        float rim=pow(1.-clamp(dot(V,n),0.,1.),3.);
        float sky=smoothstep(-.36,1.,n.y);
        vec3 light=mix(landFill,skyFill,sky)*1.13+beam*daylightGain*(.18+.83*sun);
        vec3 warm=mix(vec3(1.,.47,.19),vec3(.21,.58,1.),uCity);
        light+=(warm*(.039+.126*rim)+holidayLight*.12)*uNight;
        vec3 powder=light*vec3(.83,.91,1.)*(.62+.19*clump+.12*grain+.18*hollow);
        powder*=.69+.31*exposure;
        powder+=vec3(.057,.069,.078)*hollow*rim;
        powder+=vec3(.113,.163,.24)*(.32+.62*uNight)*(.56+.65*sky);
        powder*=.74+.26*smoothstep(0.,.103,edge);
        powder+=.11*rim*vec3(.73,.84,1.);
        float glint=pow(max(0.,dot(n,normalize(V+sunDir))),14.);
        powder+=smoothstep(.82,.99,grain)*(.045+.61*glint)*(.54+.46*sun);
        float alpha=1.;
        if(bank){
          float outside=smoothstep(.798,1.15,abs(world.x));
          float contact=smoothstep(.023,.164,-layer.y-1.);
          float occlusion=(.036+.27*outside+.27*contact)*(.67+.29*max(0.,n.y));
          powder*=occlusion*(1.-.46*uNight);
          alpha=smoothstep(.105,.54,amount)*(.32+.53*outside);
        }
        gl_FragColor=vec4(powder,alpha);
      }`
  });
  const banks=material.clone();
  banks.uniforms=material.uniforms;
  banks.transparent=true;banks.depthWrite=false;
  const mesh=new THREE.Mesh(capGeometry(map,car.hubs),[material,banks]);
  mesh.renderOrder=2;
  mesh.name='YU7 settled snow';
  mesh.frustumCulled=false;
  car.carPivot.add(mesh);
  return {mesh,receiver,refined:car.refined,contacts:car.hubs?.map(h=>h.halfWidth)};
}

export function snowpack(car,u,falling){
  if(!car.snowBody)return;
  let pack=car.snowpack;
  if((falling||u.cover.value>.007)&&(!pack||pack.refined!==car.refined||car.hubs?.some((h,i)=>pack.contacts?.[i]!==h.halfWidth))){
    if(pack){
      pack.mesh.removeFromParent();pack.mesh.geometry.dispose();
      for(const m of pack.mesh.material)m.dispose();pack.receiver.dispose();
    }
    car.snowpack=pack=build(car);
  }
  u.snowRoof.value=pack?.receiver||null;
  if(!pack)return;
  for(const name of uniforms)pack.mesh.material[0].uniforms[name]=u[name];
  pack.mesh.visible=car.modelGroup.visible&&u.cover.value>.019;
}

