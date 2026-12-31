import * as THREE from 'three';

// Fit a small cubic arc between measured tangent planes. Never displace
// source vertices, unpaired boundaries, creases or material splits. The
// midpoint index is shared by both adjacent triangles, including the AO.
export function curvedPanel(g){
  const {position:p,normal:n,carAccess}=g.attributes,ix=g.index;
  if(!p||!n||!ix||g.groups.length>1||g.morphAttributes.position||Object.keys(g.attributes).some(k=>!['position','normal','carAccess'].includes(k)))return;
  const count=p.count;
  const key=(a,b)=>a<b?a*count+b:b*count+a;
  const edges=new Map(),pts=[],normals=[],access=[];
  const a=new THREE.Vector3(),b=a.clone(),ab=a.clone(),na=a.clone(),nb=a.clone();
  const mid=a.clone(),normal=a.clone(),shift=a.clone(),ac=a.clone(),cross=a.clone();
  let peak=0,invalid=false;
  function add(i,j,k){
    const id=key(i,j),peer=edges.get(id);
    if(peer==null){edges.set(id,-k-1);return}
    // A third face must not inherit the midpoint of the first two.
    if(peer>0){invalid=true;return}
    if(peer===0)return;
    edges.set(id,0);
    a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,j);
    ab.subVectors(b,a);
    const length=ab.length();
    if(length<.013||length>.37)return;
    na.fromBufferAttribute(n,i).normalize();nb.fromBufferAttribute(n,j).normalize();
    const cosine=na.dot(nb);
    if(cosine<.872||cosine>.999997)return;
    const da=ab.dot(na),db=ab.dot(nb);
    if(da*db>0||Math.max(Math.abs(da),Math.abs(db))>.263*length)return;
    // Restrict the displacement by both neighbouring triangle altitudes.
    const altitude=other=>cross.crossVectors(ab,ac.fromBufferAttribute(p,other).sub(a)).length()/length;
    const h=Math.min(altitude(k),altitude(-peer-1));
    shift.copy(nb).multiplyScalar(db).addScaledVector(na,-da).multiplyScalar(.125);
    const d=shift.length();
    if(d<.000066||h<.0012)return;
    const allowed=Math.min(.00119,.057*h,.033*length);
    shift.multiplyScalar(Math.min(1,allowed/d));
    peak=Math.max(peak,shift.length());
    mid.lerpVectors(a,b,.5).add(shift);
    // Bound the correction to suppress interpolation kinks over tapered panels.
    normal.addVectors(na,nb).normalize();
    normal.addScaledVector(ab,-.43*normal.dot(ab)/(length*length)).normalize();
    edges.set(id,count+pts.length/3);
    pts.push(mid.x,mid.y,mid.z);
    normals.push(normal.x,normal.y,normal.z);
    if(carAccess)for(let t=0;t<4;t++){
      const bytes=carAccess.array;
      access.push((bytes[4*i+t]+bytes[4*j+t]+1)>>1);
    }
  }
  for(let t=0;t<ix.count;t+=3){
    const i=ix.getX(t),j=ix.getX(t+1),k=ix.getX(t+2);
    add(i,j,k);add(j,k,i);add(k,i,j);
  }
  if(invalid||!pts.length)return;
  const size=count+pts.length/3;
  const indices=new (size>65535?Uint32Array:Uint16Array)(ix.count+2*pts.length);
  let next=0;
  function tri(i,j,k){indices[next++]=i;indices[next++]=j;indices[next++]=k}
  function two(i,j,k,x,y){
    // x = ij, y = jk. The remaining quad keeps its old outer edge.
    tri(x,j,y);tri(i,x,y);tri(i,y,k);
  }
  for(let t=0;t<ix.count;t+=3){
    const i=ix.getX(t),j=ix.getX(t+1),k=ix.getX(t+2);
    const x=edges.get(key(i,j)),y=edges.get(key(j,k)),z=edges.get(key(k,i));
    switch((x>0?1:0)|(y>0?2:0)|(z>0?4:0)){
      case 0:tri(i,j,k);break;
      case 1:tri(i,x,k);tri(x,j,k);break;
      case 2:tri(j,y,i);tri(y,k,i);break;
      case 4:tri(k,z,j);tri(z,i,j);break;
      case 3:two(i,j,k,x,y);break;
      case 6:two(j,k,i,y,z);break;
      case 5:two(k,i,j,z,x);break;
      case 7:tri(i,x,z);tri(x,j,y);tri(y,k,z);tri(x,y,z);break;
    }
  }
  if(next!==indices.length)throw Error('Non-manifold vehicle surface');
  const out=new THREE.BufferGeometry();
  const pos=new Float32Array(size*3),nor=new Float32Array(size*3);
  for(let i=0;i<count;i++){
    a.fromBufferAttribute(p,i).toArray(pos,i*3);
    a.fromBufferAttribute(n,i).toArray(nor,i*3);
  }
  pos.set(pts,3*count);nor.set(normals,3*count);
  out.setAttribute('position',new THREE.BufferAttribute(pos,3));
  out.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  if(carAccess){
    const ao=new Uint8Array(size*4);ao.set(carAccess.array);ao.set(access,count*4);
    out.setAttribute('carAccess',new THREE.BufferAttribute(ao,4,true));
  }
  out.setIndex(new THREE.BufferAttribute(indices,1));
  out.computeBoundingSphere();out.userData.peak=peak;
  return out;
}

export async function finishPanels(car,frozen){
  const panels=new Map();
  car.snowBody.traverseVisible(o=>{
    if(!o.isMesh||!(/^(CarPaint_YU7|WheelArch_SatinBlack|YU7_Glass_)/.test(o.material.name)))return;
    if(!panels.has(o.geometry))panels.set(o.geometry,[]);
    panels.get(o.geometry).push(o);
  });
  const stats={count:0,added:0,maxMM:0};
  let since=performance.now();
  for(const [source,list] of panels){
    if(performance.now()-since>4){
      await new Promise(resolve=>requestAnimationFrame(resolve));since=performance.now();
    }
    while(frozen()||document.hidden)await new Promise(resolve=>setTimeout(resolve,125));
    const next=curvedPanel(source);
    if(!next)continue;
    for(const o of list)o.geometry=next;
    stats.count+=list.length;
    stats.maxMM=Math.max(stats.maxMM,next.userData.peak*1000);
    stats.added+=list.length*(next.index.count-source.index.count)/3;
    source.dispose();
  }
  car.coachStats=stats;
  performance.mark('yu7-coachwork');
}
