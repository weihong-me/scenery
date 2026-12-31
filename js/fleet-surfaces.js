import * as T from 'three';
import {hides,designs} from './fleet-catalog.js';

// Embossed marks on the Max, in axle-local coordinates. The source
// material is shared between left/right and front/rear tyres.
function sidewallMark(id){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const c=canvas.getContext('2d');
  c.fillStyle='#808080';c.fillRect(0,0,1024,1024);c.translate(512,512);
  const wide=id==='diamond';
  const type=wide?'BRIDGESTONE':id==='plum'?'MICHELIN':'RADIAL';
  c.textAlign='center';
  for(const r of [397,403,449,456]){
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);
    c.lineWidth=2;c.strokeStyle=r%2?'#a2a2a2':'#646464';c.stroke();
  }
  for(let side=0;side<2;side++){
    c.save();c.rotate(side*Math.PI);
    for(const [label,start,px] of [[type,wide?-.53:-.28,31],['EV',.24,24],['RADIAL',1.7,19]]){
      if(label==='RADIAL'&&type===label&&px<30)continue;
      c.save();c.rotate(start);
      c.font='italic 900 '+px+'px Arial';
      for(const letter of label){
        c.fillStyle='#e5e5e5';c.fillText(letter,.6,-418);
        c.fillStyle='#363636';c.fillText(letter,0,-415.7);
        c.rotate((c.measureText(letter).width+1.7)/426);
      }
      c.restore();
    }
    for(const angle of [.57,2.16]){
      c.save();c.rotate(angle);
      for(let j=0;j<48;j++){
        c.fillStyle=j%2?'#b6b6b6':'#555';
        c.fillRect(0,-443,1.8,32-Math.sin(j*Math.PI/48)*9);
        c.rotate(.0068);
      }
      c.restore();
    }
    c.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.anisotropy=4;return map;
}

// Source models use different semantic names, origins, wheel groups and
// glass partitions. Classify in metres after the offline basis conversion.
export function prepare(car,root){
  const id=car.vehicleId;
  car.stockRims=[];car.darkPack=[];car.alloyPanels=[];car.hubs=[];
  if(id==='max')car.mould={map:{value:null},span:{value:.74}};
  const box=new T.Vector3();
  for(const [i,o] of root.children.entries()){
    const g=o.geometry,b=g.boundingBox,m=o.material,k=m.name.toLowerCase();
    const {x,y,z}=b.getCenter(box),height=b.max.y-b.min.y;
    const tag=o.userData;
    tag.source=m.name;
    if(/^(carpaint$|car_body$|untitledmat_carpaint_su7|carbody_mt_|carpaint_samecolor)/.test(k)){
      tag.body=true;
    }
    if(k.startsWith('carbumperversatiletrim')){
      car.alloyPanels.push(o);o.userData.alloy=m;
    }
    if(/^(carwindowtrim|carlogofont|carxiaomi|carfendersidecover|carlogobase)/.test(k)&&y>.5)car.darkPack.push(o);
    if(id==='yu7-gt'&&k==='plastic_sh'&&b.min.y<.37&&b.max.y<.95){
      tag.arch=true;
      if(i===9||i===54){
        // Probe authored normals to handle inverted winding on the mirrored cladding.
        const p=g.attributes.position,n=g.attributes.normal,idx=g.index.array;
        const a=new T.Vector3(),u=a.clone(),v=a.clone(),face=a.clone();
        let alignment=0;
        for(let j=0;j<idx.length;j+=3){
          a.fromBufferAttribute(p,idx[j]);u.fromBufferAttribute(p,idx[j+1]).sub(a);v.fromBufferAttribute(p,idx[j+2]).sub(a);
          alignment+=u.cross(v).dot(face.fromBufferAttribute(n,idx[j]));
        }
        if(alignment<0)for(let j=0;j<idx.length;j+=3){const tmp=idx[j];idx[j]=idx[j+2];idx[j+2]=tmp}
      }
    }
    if(id==='yu7-gt'&&k==='car_l'&&b.min.z< -2.3&&b.max.z>2.3&&height<.22)tag.plate=true;
    if(id==='ultra'&&k==='details'){
      // Plate, reflectors and light guides share an atlas. Only the light
      // guides have a useful emissive mask. Keep the plate out of the sweep.
      if(i===87)tag.plate=true;
      if(i===87||i===88||i===90||i===91)tag.lamp=true;
    }
    if(/carinternal_passengerseat(?!safety)|^int_seat|seat_texture|details_int_/.test(k)||id==='su7'&&i===14){
      // The standard SU7 shares a material with the chassis.
      o.material=m.clone();o.material.name='INT_Seat_'+i;
      tag.soft=true;
    }
    if(/carinternal_|details_int_|^int_|seat_texture/.test(k))car.mirrorOmit.push(o);
    const glass=/^(windows$|car_window|untitledmat_glass|carglass_|carroofglass_|roof_glass)/.test(k)||id==='yu7-gt'&&k==='d_glass';
    if(glass){
      if(k.startsWith('carroofglass_'))tag.pane='roof';
      else if(y<.935)tag.lens=true;
      else if(id==='max'||id==='su7')tag.pane='front';
      else if(b.min.y>1.31&&Math.abs(x)<.35&&!k.startsWith('carglass_'))tag.pane='roof';
      else if(/carglass_back_1/.test(k)||z< -1.54&&Math.abs(x)<.45)tag.pane='backlight';
      else if(/carglass_back_2/.test(k)||z<-.34)tag.pane='rear';
      else tag.pane=Math.abs(x)<.2&&b.min.x<-.45?'windshield':'front';
    }
    if(/light_glass|lightglass|^d_glass$/.test(k)&&!tag.pane)tag.lens=true;
    if(/^(car_l$|car_ight|carlight_bulb|untitledmat_lights)/.test(k))tag.lamp=true;
    if(/^(gt_wheel|gt_forged_wheel|carwheel|untitledmat_tire_hub|rim_1|color_rim|xiaomilambert261)/.test(k)
      ||k.startsWith('carlogo')&&Math.abs(x)>.78&&y<.54)car.stockRims.push(o);
    if(/^(m_wheel|tire$|tyre_3|carTyre_|mermercedes)/i.test(k)&&height>.55){
      const combined=k==='m_wheel';
      const sides=combined?[-1,1]:[Math.sign(x)];
      for(const side of sides){
        const edge=side>0?b.max.x:b.min.x;
        car.hubs.push({centerX:combined?edge-side*.127:x,x:edge-side*.009,y,z,side,radius:height/2,width:combined?.25:b.max.x-b.min.x});
      }
      if(combined)car.stockRims.push(o);
      else{
        if(car.mould){
          const p=g.attributes.position,coords=new Float32Array(p.count*2);
          for(let j=0;j<p.count;j++){
            coords[2*j]=(z-p.getZ(j))*Math.sign(x);
            coords[2*j+1]=p.getY(j)-y;
          }
          g.setAttribute('casingXY',new T.BufferAttribute(coords,2));
        }
        m.roughness=.65;m.envMapIntensity=.39;m.metalness=.025;
        if(!m.map)m.color.setHex(0x15161b);
        else if(!m.userData.sidewall){m.color.multiplyScalar(.75);m.userData.sidewall=true}
        m.onBeforeCompile=shader=>{
          if(car.mould){
            shader.uniforms.lettering=car.mould.map;
            shader.uniforms.stampWidth=car.mould.span;
            shader.vertexShader='attribute vec2 casingXY; varying vec2 tyreXY;\n'+shader.vertexShader
              .replace('#include <begin_vertex>','#include <begin_vertex>\n tyreXY=casingXY;');
            shader.fragmentShader='uniform sampler2D lettering; uniform float stampWidth; varying vec2 tyreXY;\n'+shader.fragmentShader
              .replace('#include <opaque_fragment>',`
                vec2 uvStamp=tyreXY/stampWidth;
                float t=texture2D(lettering,uvStamp+.5).r-.502;
                float rr=length(uvStamp);
                float mask=smoothstep(.374,.39,rr)*(1.-smoothstep(.445,.459,rr));
                outgoingLight=outgoingLight*(1.+1.65*t*mask)+vec3(max(0.,.009+.045*t)*mask);
                #include <opaque_fragment>`);
          }
          shader.uniforms.casingWeather=car.conditions;
          shader.fragmentShader='uniform vec3 casingWeather;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
            vec3 dir=normalize(vViewPosition);
            vec3 refl=(vec4(reflect(-dir,normal),0.)*viewMatrix).xyz;
            float sheen=exp(-19.*pow(abs(refl.y-.41),2.));
            float contact=smoothstep(.007,.22,cameraPosition.y-(vec4(vViewPosition,0.)*viewMatrix).y);
            float rim=pow(max(.0,1.-abs(dot(normal,dir))),3.);
            outgoingLight=outgoingLight*(.47+.36*contact)+vec3(.016,.017,.02)
              *(.12+.83*sheen+.52*rim)*contact*(1.-.62*casingWeather.x)*(1.+.31*casingWeather.y);
            #include <opaque_fragment>`);
        };
        m.customProgramCacheKey=()=>car.mould?'fleet-casing-emboss':'fleet-casing';
        tag.rubber=true;
      }
    }
    if((id==='max'&&/^(untitledmat_details_mat|untitledmat_carpaint_base_black|untitledmat_details_chassis)/.test(k))||
       (id==='yu7-gt'&&k==='black_mat')){
      // The lining and bright bumper insets occupy a single atlas. Restrict
      // the felt finish to the wheel wells in metres, including mirror views.
      m.onBeforeCompile=shader=>{
        shader.uniforms.axleHeight={value:id==='yu7-gt'?.382:.364};
        shader.fragmentShader='uniform float axleHeight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 at=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
          float r=length(vec2(at.y-axleHeight,abs(at.z-.016)-1.5))-(axleHeight-.364);
          float lining=(1.-smoothstep(.404,.451,r))*smoothstep(.61,.72,abs(at.x));
          outgoingLight=mix(outgoingLight,outgoingLight*.042+vec3(.0016,.0018,.0022),lining);
          #include <opaque_fragment>`);
      };
    }
    if(/caliper|tire_brake/.test(k)){
      if(id==='max'&&k.includes('tire_brake')){
        // Preserve the etched lettering and shading of the original texture.
        m.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
            #include <map_fragment>
            float pigment=smoothstep(.02,.22,diffuseColor.r-diffuseColor.b);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.018,.01)*diffuseColor.r,pigment);`);
        };
      }
    }
    if(/wheelrim|wheel_machined|^rim_1/.test(k)){m.metalness=.77;m.roughness=.248;m.envMapIntensity=.93}
    if(/disc|disk/.test(k)){
      m.roughness=.47;m.metalness=.55;m.envMapIntensity=.48;
      if(!m.userData.rotor){
        m.userData.rotor=true;
        m.color.multiplyScalar(id==='max'?.29:.68);
      }
    }
    if(/plastic_mt_matte|chassis|chaassis/.test(k))m.roughness=.65;
    if(/carbon|bonnetc|spoiler_metal/.test(k)){
      m.roughness=.236;m.metalness=.43;
      m.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          vec3 p=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
          vec2 uv=mat2(.707,-.707,.707,.707)*vec2(p.x,p.z+.64*p.y)*282.;
          float visible=1.-smoothstep(.25,.8,length(fwidth(uv)));
          float warp=sin(3.14159*uv.x)*sin(3.14159*uv.y);
          roughnessFactor+=.046*warp*visible;
          diffuseColor.rgb*=1.+.14*warp*visible;`);
      };
    }
    if(/gt_glossblack/.test(k))m.roughness=.205;
  }
  if(car.hubs.length!==4)throw Error('车轮定位失败');
}

export function trimFleet(car,id){
  const [name,center,edge]=hides[id];car.trimId=id;
  car.seatEdge.value.setHex(edge);
  for(const [material,part] of car.trimMaterials){
    material.color.setHex(part===0?center:edge);
    if(material.name.startsWith('Seat '))material.color.multiplyScalar(.45);
  }
  if(car.particleGeo)car.applyPalette(car.currentPalette,car.sceneId);
  return name;
}

export function trimKit(car,kit){
  if(!car.fleet||car.fleet.group!=='sky')return;
  car.kit=kit;
  for(const o of car.alloyPanels){
    if(kit==='silver')o.material=o.userData.alloy;
    else if(kit==='black')o.material=car.darkPanel??=new T.MeshStandardMaterial({color:0x121416,metalness:.56,roughness:.23});
    else o.material=car.paintMaterial;
  }
  for(const o of car.darkPack){
    const m=o.material;
    m.userData.baseTone??=m.color.clone();
    if(kit==='black')m.color.setHex(0x121416);else if(/^carXiaoMi_1_MT_Black/.test(m.name))m.color.setHex(0xc4c9d0);else m.color.copy(m.userData.baseTone);
  }
}

function brakes(car){
  // The base SU7 stores each complete axle in a single texture atlas.
  // Keep an independent vented rotor and rubber casing under every rim.
  const tire=new T.MeshStandardMaterial({name:'Tyre',color:0x15161b,roughness:.69});
  const iron=new T.MeshStandardMaterial({color:0x696971,roughness:.44,metalness:.62});
  const pad=new T.MeshStandardMaterial({color:0x98999d,metalness:.43,roughness:.36});
  const disc=new T.CylinderGeometry(.186,.186,.036,84);
  disc.rotateZ(Math.PI/2);
  const shoe=new T.CapsuleGeometry(.037,.115,7,12);
  for(const h of car.hubs){
    const x=h.centerX+h.side*.075;
    const rot=new T.Mesh(disc,iron);rot.position.set(x,h.y,h.z);
    const cal=new T.Mesh(shoe,pad);cal.position.set(x+h.side*.014,h.y+.016,h.z-.156);
    car.modelGroup.add(rot,cal);
    car.carMeshes.push(rot,cal);
  }
  car.tread=tire;
}
function sidewall(radius,width,bead){
  const section=[[bead,-.107],[bead+.008,-.119],[radius-.043,-.124],[radius-.022,-.123],[radius-.009,-.117],[radius-.002,-.104]];
  for(let j=-2;j<=2;j++){
    const t=.038*j;
    section.push([radius,t-.009],[radius,t-.004],[radius-.006,t-.002],[radius-.006,t+.002],[radius,t+.004],[radius,t+.009]);
  }
  section.push(...section.slice(0,6).reverse().map(([r,z])=>[r,-z]));
  const g=new T.LatheGeometry(section.map(([r,z])=>new T.Vector2(r,z*width/.25)),120);
  g.rotateZ(Math.PI/2);return g;
}

export function fleetWheels(car,id){
  if(car.wheelId===id)return;
  const native=car.fleet.native===id||id==='warrior'||car.vehicleId==='ultra'&&id==='u';
  const inch=designs[id][0];
  if(car.mould){
    const key=id==='diamond'||id==='plum'?id:'radial';
    if(!car.sidewalls.has(key))car.sidewalls.set(key,sidewallMark(key));
    car.mould.map.value=car.sidewalls.get(key);
    car.mould.span.value=inch===19?.749:inch===20?.77:.782;
  }
  if(car.vehicleId==='su7'&&!car.tread)brakes(car);
  if(car.wheelId)car.rims.get(car.wheelId)?.group.removeFromParent();
  for(const o of car.stockRims){
    o.visible=native;
    const m=o.material;
    m.userData.orig??=m.color.clone();m.color.copy(m.userData.orig);
    if(id==='warrior'&&/rim/i.test(m.name))m.color.setHex(0x16181d);
    if(car.vehicleId==='ultra'){
      // The forged finishes use the actual U-shaped wheel, with the same
      // set-back centre cap and separate outer stripe on each of the hubs.
      const finish=id==='alloy'?0xa6947b:id==='graphite'?0x343539:0x26282e;
      if(/^rim_1/i.test(m.name)){
        m.color.setHex(finish);m.roughness=id==='graphite'?.32:.26;
        m.envMapIntensity=1.14;
      }
      if(/^color_rim/i.test(m.name))m.color.setHex(id==='goldU'?0xe7b321:finish);
    }
  }
  if(!native){
    if(!car.rims.has(id)){
      const kit=car.buildRims(id,inch);
      const rings=new Map();
      for(const h of car.hubs){
        const base=inch*.0127+.013;
        const tyre=!!car.tread;
        const size=tyre?h.radius:Math.min(h.radius-.014,.301);
        if(!tyre&&inch===21)continue;
        const key=[size,h.width].join();
        if(!rings.has(key))rings.set(key,sidewall(size,tyre?h.width:h.width-.007,base));
        const tyreMat=car.tread??(car.collar??=new T.MeshStandardMaterial({name:'Tyre casing',color:0x14151a,roughness:.72}));
        const rubber=new T.Mesh(rings.get(key),tyreMat);
        rubber.position.set(h.centerX,h.y,h.z);kit.group.add(rubber);kit.parts.push(rubber);
      }
      car.rims.set(id,kit);
    }
    const kit=car.rims.get(id);
    car.modelGroup.add(kit.group);kit.group.visible=true;
    kit.inlay.color.copy(car.paintMaterial.color);
  }
  car.nativeRim=native;
  car.wheelId=id;
  car.carMeshes=car.snowBody.children.filter(o=>o.visible).concat(car.workshop?.children||[],car.rims.get(id)?.parts||[]);
  if(car.particleGeo){
    car.particlePoints.removeFromParent();car.particleGeo.dispose();car.particleMat.dispose();
    car.particleGeo=car.particleMat=car.particlePoints=null;
    for(const indices of Object.values(car.partIndices))indices.length=0;
    if(car.mode==='particles')car.setMode('particles',true);
  }
}

