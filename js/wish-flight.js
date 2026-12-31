import * as THREE from 'three';

// A thin slice of the procession comes close enough for a solid silhouette.
// All motion is in bank coordinates, also visible to the reflected camera.
export function closeFlight(stage,plan,clock,eco){
  const wings=plan.medium==='butterfly',drone=plan.medium==='drones';
  if(!stage||(!wings&&!drone))return;
  const positions=[],data=[],index=[];
  function patch(n,m,kind,point){
    const base=positions.length/3;
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const u=i/n,v=j/m,k=base+i*(m+1)+j;
      positions.push(...point(u,v));data.push(u,v,kind);
      if(i<n&&j<m)index.push(k,k+m+1,k+1,k+1,k+m+1,k+m+2);
    }
  }
  const turn=Math.PI*2;
  function oval(x,y,z,a,b,c,kind){
    patch(7,10,kind,(u,v)=>{
      const r=Math.sin(u*Math.PI);
      return [x+r*a*Math.cos(turn*v),y+b*Math.cos(u*Math.PI),z+c*r*Math.sin(turn*v)];
    });
  }
  if(wings){
    for(const side of [-1,1]){
      for(const fore of [false,true])patch(10,16,fore?1:2,(u,v)=>{
        const a=fore?-.31+1.25*v:-1.45+1.38*v;
        const radius=u*(fore?.81+.24*Math.sin(v*2.75):.63+.08*Math.sin(v*4.4)+.042*Math.sin(v*29.));
        return [side*(.024+Math.cos(a)*radius),Math.sin(a)*radius+(fore?.04:-.063),
          .12*Math.sin(u*Math.PI)*Math.sin(v*Math.PI)+.026*u*u];
      });
      patch(8,2,0,(u,v)=>[side*(u*u*.18+v*.012),.25+.39*u,-.1*u]);
    }
    oval(0,0,0,.062,.45,.058,0);
    oval(0,.33,0,.082,.089,.072,0);
  }else{
    oval(0,0,0,.36,.17,.26,0);
    oval(0,-.136,0,.265,.156,.23,3);
    for(const s of [-1,1])for(const k of [-1,1]){
      const x=.59*s,z=.44*k;
      patch(1,8,0,(u,v)=>[u*x,.061*u+.046*Math.cos(turn*v),u*z+.048*Math.sin(turn*v)]);
      oval(x,.1,z,.09,.105,.09,0);
      oval(x,.207,z,.36,.013,.36,4);
      oval(x,.022,z,.066,.058,.064,s<0?3:5);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('param',new THREE.Float32BufferAttribute(data,3));
  geometry.setIndex(index);
  const material=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    defines:wings?{WINGS:1}:{},uniforms:{clock,light:{value:new THREE.Color(plan.light)},hue:{value:new THREE.Color(plan.base)}},
    vertexShader:`
      uniform float clock;
      attribute vec3 param;
      varying vec3 tile;
      varying float alpha,phase;
      void main(){
        float i=float(gl_InstanceID),side=mod(i,2.)*2.-1.;
        float seed=fract(.33+i*.61803399);
        float t=clock-(.31+.23*seed)*i;
        vec3 p=position;
        float u=smoothstep(.49,9.6,t);
        phase=seed+clock*.24;
        tile=param;
        alpha=smoothstep(.91,2.42,t)*(1.-smoothstep(8.14,10.23,t))*(1.-smoothstep(11.15,12.93,clock));
        float x=side*mix(8.1,1.68,u);
        float z=11.7+seed*3.67+14.*u;
        float y=.58+u*7.49;
        #ifdef WINGS
          float angle=.49+.86*sin(t*(26.+seed*14.)+seed*95.);
          p.z+=abs(p.x)*sin(angle);p.x*=cos(angle);
          float roll=side*.82+.42*cos(t*2.83+seed*87.);
          p.xy=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*p.xy;
          p*=.055+.051*seed;
          x+=.4*sin(1.8*t+seed*32.)+.16*sin(4.4*t);
          y+=.21*cos(t*2.1+i)+.12*sin(4.27*t+seed*19.);
          z-=4.9*sin(3.14159*u);
        #else
          p*=.193;
          p.y-=p.x*.19*side*cos(u*3.14159);
          x+=side*(1.63*seed+.39*cos(4.*u));y+=1.07+seed*.49;
          z+=3.5*seed;
        #endif
        vec3 world=vec3(.601*(x+p.x)-.799*(z-p.z),y+p.y,-.799*(x+p.x)-.601*(z-p.z));
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 tile;
      varying float alpha,phase;
      uniform vec3 light,hue;
      void main(){
        float a=alpha;
        vec3 c=vec3(.011,.016,.027);
        #ifdef WINGS
          if(tile.z>.5){
            float u=tile.x,v=tile.y;
            float rim=smoothstep(.81,.95,u);
            float veins=pow(.5+.5*cos(59.*(v+.04*sin(4.*u))),14.);
            c=mix(hue,light,.32+.59*v)*(1.31+.59*u);
            c*=1.-.68*veins;
            c=mix(c,vec3(.12,.036,.045),rim);
            c+=light*smoothstep(.7,1.,sin(43.*v))*exp(-620.*(u-.89)*(u-.89));
          }
        #else
          if(tile.z==4.)a*=.21;
          if(tile.z==3.)c=mix(hue,light,.5+.5*sin(phase*4.))*5.;
          if(tile.z==5.)c=vec3(.28,1.7,3.6);
        #endif
        gl_FragColor=vec4(c,a);
      }`
  });
  const mesh=new THREE.InstancedMesh(geometry,material,eco?6:12);
  mesh.frustumCulled=false;
  mesh.name=wings?'Lakeside butterflies':'Bridge flight';
  stage.add(mesh);
  return {
    set(t){mesh.visible=t>.85&&t<13},
    dispose(){mesh.removeFromParent();mesh.dispose();geometry.dispose();material.dispose()}
  };
}

// Shafts in moist air rise from fixed positions on the city quay. The same
// bounded geometry is drawn in the river pass and occluded by the bridge.
export function projectors(stage,theme,clock,anchor){
  if(!stage||theme.medium!=='hologram')return;
  const geo=new THREE.PlaneGeometry(2,1,1,26);
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthTest:true,depthWrite:false,side:THREE.DoubleSide,
    blending:THREE.AdditiveBlending,forceSinglePass:true,
    uniforms:{clock,anchor:{value:anchor},tint:{value:new THREE.Color(theme.base)}},
    vertexShader:`
      uniform float clock;
      uniform mat4 anchor;
      varying vec3 air;
      void main(){
        float s=mod(float(gl_InstanceID),2.)*2.-1.;
        float k=floor(float(gl_InstanceID)*.5);
        float v=uv.y;
        float transition=smoothstep(2.,6.8,clock);
        float spread=mix(.54,.16,transition);
        float span=5.78*s,range=22.8;
        vec3 source=vec3(.601*span-.799*range,1.22,-.799*span-.601*range);
        float xi=s*(spread+.17*(k-1.))+.024*sin(clock*.74+k);
        vec4 front=anchor*vec4(xi,.88,-1.,1.);
        vec4 back=anchor*vec4(xi,.88,1.,1.);
        vec3 target=mix(front.xyz/front.w,back.xyz/back.w,28.3/219.9);
        vec3 pos=mix(source,target,v);
        vec3 right=normalize(cross(pos-cameraPosition,target-source));
        pos+=right*position.x*(.028+(.87+.46*k)*v);
        air=vec3(position.x,v,s*(k+1.));
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      varying vec3 air;
      uniform vec3 tint;
      uniform float clock;
      void main(){
        float v=air.y;
        float fading=smoothstep(.98,3.3,clock)*(1.-smoothstep(14.6,19.92,clock));
        float falloff=exp(-4.36*air.x*air.x)*(1.-smoothstep(.54,1.,v))/(1.+3.7*v);
        float dust=.74+.26*sin(11.*air.x+5.*v+air.z+.37*clock);
        float pulse=exp(-12.*pow(abs(clock-12.42-v*.9),2.));
        vec3 hue=mix(vec3(.18,.52,1.),tint,.46+.31*sign(air.z));
        gl_FragColor=vec4(hue,falloff*dust*fading*(.43+.31*pulse));
      }`
  });
  const lamps=new THREE.InstancedMesh(geo,mat,6);
  lamps.name='Quay projection';
  lamps.frustumCulled=false;
  stage.add(lamps);
  return {
    set(t){lamps.visible=t>.98&&t<20},
    dispose(){lamps.removeFromParent();lamps.dispose();geo.dispose();mat.dispose()}
  };
}
