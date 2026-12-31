import * as T from 'three';
import {leafWorld} from './leaf-world.js';
import {GROUND} from './site.js';
import {blades} from './lamina-data.js';
import {rawSurvey} from './valley.js';
import {measure} from './snowpack.js';

const names=Object.keys(blades),maps=new Map();
function readSurface(id){
 if(!maps.has(id)){
   const promise=rawSurvey('garden/contact-'+id+'-150.dat').then(buf=>{
     if(buf.byteLength!==116480)throw Error('Contact surface size');
     return new Uint16Array(buf);
   }).catch(err=>{maps.delete(id);throw err});
   maps.set(id,promise);
 }
 return maps.get(id);
}
// One indexed draw, including the soft contact shadow under each specimen.
// Positions are the four curved Blender laminae, with corresponding vertices.
function batch(u,group,dispose){
 const mesh=new T.InstancedBufferGeometry(),indices=[],coords=[];
 const capacity=800;
 for(let i=0;i<=12;i++)for(let j=0;j<=6;j++){
    coords.push(i/12,j/3-1);
    const k=7*i+j;
    if(i*j)indices.push(k-8,k-7,k,k-8,k,k-1);
 }
 indices.push(91,92,93,92,93,94);
 mesh.setIndex(indices);coords.push(2,-1,4,-1,2,1,4,1);
 mesh.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
 names.forEach((key,j)=>{
    const v=blades[key].map(t=>t*.00001);
    for(let k=0;k<12;k++)v.push(0);
    mesh.setAttribute(j?'shape'+j:'position',new T.Float32BufferAttribute(v,3));
 });
 const pack=key=>{
    const slot=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
    slot.setUsage(T.DynamicDrawUsage);mesh.setAttribute(key,slot);return slot;
 };
 const locus=pack('locus'),foil=pack('foil'),social=pack('social'),contact=pack('contactData');
 const mat=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,transparent:true,depthWrite:false,
   forceSinglePass:true,vertexShader:`
    attribute vec3 shape1,shape2,shape3;
    attribute vec4 locus,foil,social,contactData;
    varying vec3 pos;varying vec2 leafUV;varying vec4 variety;varying float dew;
    void main(){
      float kind=locus.w;
      vec3 p=kind<.5?position:kind<1.5?shape1:kind<2.5?shape2:shape3;
      vec2 ramp=contactData.xy;
      vec3 n=normalize(vec3(-ramp.x,1.,-ramp.y));
      vec3 tangent=normalize(vec3(1.,ramp.x,0.)),b=cross(tangent,n);
      float az=foil.x,turn=foil.y;
      vec3 along=tangent*cos(az)+b*sin(az),side=b*cos(az)-tangent*sin(az);
      leafUV=uv;dew=social.w;variety=vec4(kind,social.xyz);
      if(uv.x>1.){
        float span=kind<.5?.033:kind<1.5?.042:kind<2.5?.077:.06;
        p=vec3((uv.x-3.)*span,-.00052,uv.y*span*(kind<.5?.56:.36));
        variety.a*=contactData.z;
      }else{
        p.y*=1.-.78*contactData.w-.17*social.y;
        p.y+=foil.w*uv.y*uv.y*uv.x;
        p.yz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.yz;
      }
      pos=locus.xyz+(along*p.x+n*p.y+side*p.z)*foil.z;
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
    }`,fragmentShader:`
    varying vec3 pos;varying vec2 leafUV;varying vec4 variety;varying float dew;
    uniform float uNight,uCity,daylightGain,flash;
    uniform vec3 sunDir,landFill,beam,skyFill,burstColor;
    void main(){
      vec2 v=leafUV;float a=variety.w;
      if(v.x>1.){
        v.x-=3.;gl_FragColor=vec4(.006,.004,.008,.59*a*exp(-3.6*dot(v,v)));return;
      }
      vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
      if(!gl_FrontFacing)n=-n;
      float k=variety.x,g=variety.y,w=variety.z,s=abs(v.y);
      float ridge=1.-smoothstep(.01,.089+fwidth(v.y),s);
      float vein=fract(6.5*v.x-.62*s+.22*v.y*v.y);
      float spread=.16*exp(-78.*(vein-.5)*(vein-.5))*(1.-smoothstep(.04,.24,fwidth(vein)));
      vec3 albedo=mix(vec3(.92,.17,.27),vec3(1.,.83,.82),clamp(.63*v.x+.36*g+.15*s,0.,1.));
      if(dew<0.)albedo=mix(vec3(.64,.018,.069),vec3(1.,.42,.53),clamp(.55*v.x+.41*s,0.,1.));
      if(k>.5)albedo=k<1.5?mix(vec3(.28,.144,.026),vec3(.74,.53,.17),v.x):
        k<2.5?mix(vec3(.395,.038,.009),vec3(.95,.44,.036),g):mix(vec3(.08,.14,.036),vec3(.41,.52,.086),g);
      albedo*=.95+.146*ridge+spread-.17*s*s+.057*sin(13.*v.y+22.*v.x+7.*g);
      vec3 viewDir=normalize(cameraPosition-pos);
      vec3 light=skyFill*(.71+.14*n.y)+landFill*.18+
        beam*daylightGain*(.23+.78*abs(dot(n,sunDir)))+uNight*mix(vec3(.31,.16,.068),vec3(.13,.23,.38),uCity);
      float lightGlint=pow(abs(dot(n,normalize(viewDir+sunDir))),24.+44.*w);
      // Small meniscus and specular beads along the wet screen contact.
      if(dew>.02){
        float rad=length((vec2(v.x,s)-vec2(.29+.4*g,.74))*vec2(1.,.31));
        float blur=max(.008,fwidth(rad));
        float bead=1.-smoothstep(.033,.042+blur,rad);
        lightGlint+=dew*bead*(1.-smoothstep(.03,.15,blur))*(1.6-.66*s);
      }
      gl_FragColor=vec4(albedo*light*(1.-.24*w)+beam*lightGlint*(.046+.23*w)+flash*burstColor*.5,a);
    }`});
 const draw=new T.Mesh(mesh,mat);draw.name='Living leaf litter';draw.frustumCulled=false;draw.renderOrder=16;
 group.add(draw);dispose.push(mesh,mat);
 const vp=new T.Matrix4(),pt=new T.Vector3(),slots=[locus,foil,social,contact];
 return (e,view)=>{
   const f=e.leaves,cat=e.cat,d=cat?.discovery;
   vp.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse);
   let n=0;
   for(const p of f.list){
      if(n>=capacity||!p.visible||e.quiet&&(p.leased||p.state==='back'||p.state==='car'||p.state==='cord'))continue;
      const y=GROUND+p.y;
      pt.set(p.x,y,p.z).applyMatrix4(vp);
      if(Math.abs(pt.x)>1.3||Math.abs(pt.y)>1.37||pt.z>1.012||pt.z< -1.1)continue;
      p.seenFrame=f.stamp;
      const gather=d?.object===p?d.gather:0;
      const sharp=p.state==='car'||p.state==='ledge'||p.state==='back'||p.state==='mat';
      const flutter=sharp?.0011*Math.sin(f.time*5+p.seed)*u.flow.value.z:0;
      locus.setXYZW(n,p.x,y,p.z,names.indexOf(p.kind));foil.setXYZW(n,p.spin,p.roll,p.scale,flutter);
      social.setXYZW(n,p.life,p.wet,p.fade,p.special==='bonnet'?-1:p.mat===2?p.wet:0);
      contact.setXYZW(n,p.sx,p.sz,sharp?1:Math.max(0,1-p.y*31),gather);
      n++;
   }
   for(const attr of slots){attr.clearUpdateRanges();attr.addUpdateRange(0,4*n);attr.needsUpdate=true}
   mesh.instanceCount=n;draw.visible=n>0;
 };
}
export function leafLight(group,u,dispose){
 const e=u.airState.value.ecology,field=e.leaves=leafWorld(e),display=batch(u,group,dispose);
 let last='',dead=false;
 dispose.push({dispose(){dead=true}});
 return (car,camera)=>{
   const id=car.vehicleId||'yu7';
   if(id!==last){
     last=id;field.bind(id,null);
     readSurface(id).then(map=>{if(!dead&&id===last)field.bind(id,map)}).catch(()=>{
        if(dead||last!==id||!car.snowBody)return;
        const heights=measure(car.snowBody);
        field.bind(id,Uint16Array.from(heights,h=>h?4096+Math.round(h*1000):0));
     });
   }
   display(e,camera);
 };
}

