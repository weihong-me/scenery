import * as THREE from 'three';

// Colonise only upward-facing ledges on the fitted mesh. Each clump has a
// leaning trunk line and two or three joined lobes in different planes.
// Reuse the hillside shader, sky visibility and the seasonal crown atlas.
export function ledgeGrowth(rock,material,resources){
  const a=rock.geometry.attributes;
  const pos=[],normal=[],zone=[],light=[],tile=[],ix=[];
  const {sin,cos}=Math;
  let seed=91;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const p=a.position.array,n=a.normal.array,e=a.radiance.array;
  for(let k=0;k<a.position.count;k+=7){
    const j=k*3,x=p[j],y=p[j+1],z=p[j+2];
    if(y<2.3||n[j+1]>-37)continue;
    const patch=.47+.27*cos(x*1.67+y*.87)+.29*sin(z*1.43-y*.36)+.1*sin(y*3.7-x*.91);
    if(patch<.49||rand()>.184+.54*(patch-.51))continue;
    const angle=Math.atan2(-x,-z);
    const size=(.214+1.09*rand()**2)*(.43+.77*patch);
    const lean=rand()-.5;
    const count=2+(rand()>.66);
    for(let q=0;q<count;q++){
      const yaw=angle+(q?1.1+q*.49:.61*lean),C=cos(yaw),S=sin(yaw);
      const reach=size*(q?.46:.71)*(.73+.47*rand());
      const high=size*(q?.39+.63*rand():1.06);
      const tip=lean+q*.21;
      const start=pos.length/3,cell=Math.floor(rand()*16);
      for(let t=0;t<=1;t++)for(let side=-1;side<=1;side++){
        const w=(side+tip*t)*reach;
        const d=reach*(side===0?.68:.29);
        pos.push(x+C*w+S*d,y+high*(-.28+t*(1.16+.24*side*tip)),z-S*w+C*d);
        normal.push(-n[j]/127+.39*C*side,.29+.67*t,-n[j+2]/127-.39*S*side);
        tile.push(.5+.5*side,t,cell);
        zone.push(e[4*k]/255*(t?.99:.54),patch);
        light.push(e[4*k+1],e[4*k+2],e[4*k+3]);
      }
      for(let i=start;i<start+2;i++)ix.push(i,i+1,i+3,i+3,i+1,i+4);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setIndex(ix);
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
  g.setAttribute('crown',new THREE.Float32BufferAttribute(tile,3));
  g.setAttribute('zone',new THREE.Float32BufferAttribute(zone,2));
  g.setAttribute('direct',new THREE.Uint8BufferAttribute(light,3,true));
  resources.push(g);
  const mesh=new THREE.Mesh(g,material);
  mesh.name=rock.name+' · ledge growth';
  return mesh;
}
