import * as T from 'three';
import {sectorView} from './district.js';
import {grove} from './grove.js';

// Buffer ownership moves once. No scene objects, textures or shader state
// cross threads. The worker imports the same local waterfront module.
export function packDistrict(meshes,u){
  const transfers=new Set();
  const send=a=>{transfers.add(a.buffer);return a};
  function pack(mesh){
    const g=mesh.geometry;
    g.computeBoundingSphere();
    const attrs={};
    for(const [key,a] of Object.entries(g.attributes))attrs[key]=[send(a.array),a.itemSize,a.normalized];
    return {attrs,index:g.index&&send(g.index.array),sphere:[...g.boundingSphere.center,g.boundingSphere.radius],meta:mesh.userData};
  }
  const objects=meshes.map(pack);
  const profile=u.roofProfile?send(u.roofProfile.value.image.data):null;
  return [{objects,profile},[...transfers]];
}
function restore(packet,g=new T.BufferGeometry()){
  for(const [key,args] of Object.entries(packet.attrs))g.setAttribute(key,new T.BufferAttribute(...args));
  if(packet.index)g.setIndex(new T.BufferAttribute(packet.index,1));
  g.boundingSphere=new T.Sphere(new T.Vector3().fromArray(packet.sphere),packet.sphere[3]);
  return g;
}
export function unpackDistrict(data,u,dispose,walls,frame,pane){
  const [bank,detail,glass]=data.objects;
  if(data.profile){
    const map=new T.DataTexture(data.profile,2048,1);
    map.wrapS=T.RepeatWrapping;
    map.magFilter=map.minFilter=T.LinearFilter;
    map.needsUpdate=true;dispose.push(map);
    u.roofProfile={value:map};
  }
  const g=restore(bank);
  const blocks=sectorView(g,walls,bank.meta.starts);
  blocks.userData=bank.meta;
  dispose.push(g,walls);
  for(const [obj,p] of [[frame,detail],[pane,glass]]){
    restore(p,obj.geometry);
    obj.userData=p.meta;
  }
  return blocks;
}
export function growOffscreen(city,wood){
  const u={treeA:{value:new T.Vector2()},treeB:{value:new T.Vector2()},
    seasonMix:{value:new T.Vector4()},twigTips:{value:[]}};
  const trees=grove(city,u,[],false,true);
  if(wood)trees.upgrade(wood);
  const [pair,transfer]=packDistrict(trees.children,u);
  pair.mass=u.crownMass.value;
  pair.tips=u.twigTips.value.map(list=>list.map(v=>v.toArray()));
  for(const [i,tree] of trees.children.entries()){
    const p=pair.objects[i];
    p.name=tree.name;p.position=tree.position.toArray();p.scale=tree.scale.x;
    p.cells=tree.children.map(c=>{
      const g=c.geometry;
      transfer.push(g.index.array.buffer);
      return [g.index.array,[...g.boundingSphere.center,g.boundingSphere.radius],c.userData.winterCount];
    });
  }
  return [pair,transfer];
}
export function receiveGrove(pair,container,u,dispose){
  u.crownMass.value.set(pair.mass);
  if(u.twigTips)u.twigTips.value=pair.tips.map(list=>list.map(v=>new T.Vector3().fromArray(v)));
  for(const [i,p] of pair.objects.entries()){
    const g=restore(p),tree=new T.Mesh(g,container.leafMaterial);
    tree.name=p.name;tree.position.fromArray(p.position);tree.scale.setScalar(p.scale);
    u[i?'treeB':'treeA'].value.set(tree.position.x,tree.position.z);
    for(const [index,bounds,count] of p.cells){
      const part=new T.BufferGeometry();
      for(const [k,a] of Object.entries(g.attributes))part.setAttribute(k,a);
      part.setIndex(new T.BufferAttribute(index,1));
      part.boundingSphere=new T.Sphere(new T.Vector3().fromArray(bounds),bounds[3]);
      const child=new T.Mesh(part,tree.material);
      if(count!=null)child.onBeforeRender=()=>{part.drawRange.count=u.seasonMix.value.w>.5?count:index.length};
      child.name=tree.name+' · branch';tree.add(child);dispose.push(part);
    }
    if(p.cells.length)tree.layers.set(28);
    container.add(tree);dispose.push(g);
  }
}

// A failed worker leaves the local builder intact. Pass a copy of the
// scan, since the second world shares that decoded trunk and leaf set.
export function assemble(url,city,source,receive){
  source.catch(()=>{}); // A worker constructor may fail before its handler is attached.
  // A module worker cannot resolve the page's import map in the unbundled demo.
  // Use the local builder there. The production bundle includes the worker's dependencies.
  if(typeof __YU7_STATIC__==='undefined'||typeof Worker==='undefined')return Promise.resolve();
  return new Promise(resolve=>{
    let worker,finished=false;
    function end(){
      if(finished)return;
      finished=true;clearTimeout(timer);worker?.terminate();resolve();
    }
    const timer=setTimeout(end,14000);
    try{
      worker=new Worker(url,{type:'module',name:city?'skyline':'canal'});
      worker.onmessage=({data})=>{
        if(data.error)console.warn('Incomplete shore worker',data.error);
        if(data.district)receive.district=data.district;
        if(data.done){receive.trees=data.trees;end()}
      };
      worker.onerror=e=>{e.preventDefault();console.warn('Using local shore builder',e.message);end()};
      worker.onmessageerror=end;
      worker.postMessage({city});
      source.then(wood=>{
        if(!finished)worker.postMessage({wood});
      }).catch(()=>{if(!finished)worker.postMessage({wood:null})});
    }catch{end()}
  });
}

