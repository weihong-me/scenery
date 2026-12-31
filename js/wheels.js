import * as THREE from 'three';

export const ricePaints=['champagnePink','pearlWhite','sunsetViolet'];
const hankook='小米 × 韩泰定制';
export const wheelTypes={
  diamond:{inch:19,tyre:hankook,front:'245/55 R19'},
  plum:{inch:20,tyre:hankook,front:'245/50 R20'},
  rice:{inch:20,tyre:hankook,front:'245/50 R20'},
  blade:{inch:21,tyre:'米其林 Primacy 5 Energy',front:'245/45 R21',rear:'275/40 R21'}
};

// Model one spoke in millimetres, then instance each finish across the four hubs.
function section(points,front,depth){
  const path=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
  const g=new THREE.ExtrudeGeometry(path,{depth,steps:1,bevelSegments:4,bevelThickness:.65,bevelSize:.72});
  g.translate(0,0,front-depth);
  return g.scale(.001,.001,.001);
}
// Section the long cap triangles and their bevels at the same stations.
// The hub is recessed, the shoulder rolls into the lip, and only the
// asymmetric blade has twist. z(x,y) shears the normals by inverse transpose.
function pressFace(g,rake,blade){
  const {position:p,normal:n}=g.attributes;
  const verts=[],normals=[];
  const profile=(x,y)=>{
    const t=Math.min(1,Math.max(0,(x-.042)/.21));
    const roll=Math.sin(Math.PI*t)**2;
    const crown=blade?.0013*(1.-Math.min(1,Math.abs(y/.038))**2):0;
    return crown+rake*(Math.hypot(x,y)-.07)-.0028*(1-t*t*(3-2*t))
      +roll*(.0026+(blade?.076*y:0));
  };
  function emit([x,y,z,nx,ny,nz]){
    const h=.0001;
    nx-=nz*(profile(x+h,y)-profile(x-h,y))/(2*h);
    ny-=nz*(profile(x,y+h)-profile(x,y-h))/(2*h);
    const length=Math.hypot(nx,ny,nz)||1;
    verts.push(x,y,z+profile(x,y));
    normals.push(nx/length,ny/length,nz/length);
  }
  function face(poly){
    for(let j=1;j+1<poly.length;j++){
      emit(poly[0]);emit(poly[j]);emit(poly[j+1]);
    }
  }
  const row=i=>[p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i)];
  const cuts=[.059,.086,.115,.145,.174,.204,.23];
  for(let i=0;i<p.count;i+=3){
    let poly=[row(i),row(i+1),row(i+2)];
    for(const x of cuts){
      if(poly.every(v=>v[0]>=x))continue;
      if(poly.every(v=>v[0]<=x))break;
      const left=[],right=[];
      let a=poly[poly.length-1];
      for(const b of poly){
        if((a[0]-x)*(b[0]-x)<0){
          const t=(x-a[0])/(b[0]-a[0]);
          const hit=a.map((f,j)=>f+(b[j]-f)*t);
          hit[0]=x;left.push(hit);right.push(hit);
        }
        if(b[0]<=x)left.push(b);
        if(b[0]>=x)right.push(b);
        a=b;
      }
      face(left);poly=right;
    }
    face(poly);
  }
  // The machined materials all use local position for their finish.
  g.clearGroups();g.deleteAttribute('uv');
  g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
}
// Dimensions in the plane of one wheel before scaling to its bead diameter.
// Positive local y points left on a spoke at twelve o'clock.
function arc(radius,a,b,n=48){
  return Array.from({length:n+1},(_,i)=>{
    const t=a+(b-a)*i/n;
    return [radius*Math.cos(t),radius*Math.sin(t)];
  });
}

export function spokeSet(id,alloy,inlay,aero){
  const graphite=new THREE.MeshStandardMaterial({name:'Cast graphite',color:0x1a1c20,metalness:.5,roughness:.33,envMapIntensity:.49});
  const dark=new THREE.MeshStandardMaterial({name:'Pocket satin',color:0x0c0e13,metalness:.32,roughness:.51,envMapIntensity:.3});
  const layers=[];
  function layer(p,m,z,d=2,rake=0){
    const g=section(p,z,d);
    if(rake)pressFace(g,rake,id==='blade'||id==='lowDrag');
    g.computeBoundingBox();
    layers.push([g,m]);
  }
  if(id==='lowDrag'){
    // The GT disc has a swept pocket behind each bright machined facet.
    layer([[29,-18],[93,-51],[175,-87],...arc(248,-.44,.15,21),
      [151,34],[67,36],[33,20]],graphite,1,37,.038);
    layer([[80,-23],[130,-48],[228,-97],...arc(246,-.39,-.08,14),
      [129,-6]],dark,4,8,.039);
    layer([[44,13],[57,-2],[91,-12],[243,-31],...arc(249,-.122,.124,12),
      [84,31],[54,24]],alloy,8,5,.042);
    layer([...arc(249,.155,.807,27),...arc(243,.807,.155,27)],alloy,6,3);
    layer([[87,-21],[237,-49],[242,-39],[110,-16]],aero,5,3,.04);
  }else if(id==='leaf'){
    // Eight tapered leaves: a groove through each machined strip
    // and a recessed swept vane. The throat does not meet the hub.
    layer([[43,-25],[126,-53],...arc(248,-.34,.268,14),
      [92,37],[43,25]],graphite,0,29,.023);
    layer([[85,-3],[217,-65],[239,-47],[104,6]],dark,3,5,.024);
    layer([[78,-12],[87,-19],...arc(248,-.136,.11,14),
      [88,12],[78,8]],alloy,6,5,.032);
    layer([[96,-10],[247,-19],[247,-13],[96,-5]],dark,8,3,.032);
    layer([...arc(248,.12,.647,15),...arc(242,.647,.12,15)],alloy,6,3,.032);
  }else if(id==='prism'){
    // Four full prism pockets alternate with four shorter diagonal
    // pockets. The two outlines cross at different depths at the root.
    layer([[32,24],[141,68],...arc(247,.25,-.25,14),[141,-68],[32,-24]],dark,0,34,.024);
    layer([[83,6],[142,60],...arc(249,.242,-.242,16),[142,-60],[83,-6]],alloy,6,4,.026);
    layer([[92,5],[146,53],...arc(242,.219,-.219,14),[146,-53],[92,-5]],dark,9,4,.026);
    layer([[107,4],[152,42],...arc(229,.18,-.18,10),[152,-42],[107,-4]],aero,12,3,.026);
    layer([...arc(246,.27,.515,9),...arc(241,.515,.27,9)],alloy,3,3);
    const first=layers.length;
    layer([[31,20],[84,61],...arc(248,.241,-.241,16),[84,-61],[31,-20]],dark,-5,30,.024);
    layer([[72,21],[83,44],[93,58],...arc(248,.24,-.24,16),[93,-58],[83,-44],[72,-21]],alloy,1,4,.025);
    layer([[78,20],[92,49],...arc(241,.207,-.207,14),[92,-49],[78,-20]],dark,3,3,.025);
    layer([[96,19],[112,39],...arc(229,.172,-.172,12),[112,-39],[96,-19]],aero,6,3,.025);
    for(const [g] of layers.slice(first)){g.rotateZ(Math.PI/4);g.computeBoundingBox()}
  }else if(id==='ray'){
    layer([[38,-6],[92,-10],[230,-25],[246,-19],[246,19],[229,25],[93,10],[38,6]],graphite,1,23,.023);
    layer([[65,-3],[224,-10],[245,-7],[245,7],[224,10],[65,3]],alloy,5,3,.032);
    layer([[103,6],[224,13],[224,20],[171,15]],dark,6,3,.021);
  }else if(id==='dual'||id==='sport'){
    const metal=new THREE.MeshStandardMaterial({color:id==='dual'?0x9ea1a8:0x434549,metalness:.76,roughness:.236});
    for(const s of [-1,1]){
      const fork=(id==='dual'?97:53)*s;
      layer([[36,-15*s],[95,s],[219,fork-18*s],[235,fork],[225,fork+14*s],[135,46*s],[46,26*s]],graphite,1,23,.046);
      layer([[42,9*s],[100,12*s],[222,fork-11*s],[225,fork+8*s],[118,35*s],[51,25*s]],metal,6,4,.05);
      if(id==='dual')layer([[46,14*s],[113,30*s],[216,112*s],[198,124*s],[94,50*s],[59,33*s]],aero,-3,9,.044);
    }
  }else if(id==='five'||id==='mirror'){
    const face=id==='mirror'?alloy:graphite;
    layer([[29,-19],[151,-31],[234,-52],[246,-44],[242,50],[125,26],[41,26]],dark,-5,28,.062);
    layer([[44,-14],[196,-22],[245,-34],[246,34],[177,19],[49,18]],face,6,9,.056);
    layer([[81,-4],[244,-9],[244,11],[105,8]],aero,7,3,.059);
  }else if(id==='diamond'){
    // The bright cut terminates at the outer shoulder. The open trailing
    // edge exposes the brake disc. A lower black fin sits behind each cut.
    layer([[35,23],[151,112],[162,116],...arc(248,.36,-.36),
      [177,-118],[170,-107],[215,-77],[112,-21],[62,-9],[36,7]],dark,1,28,.018);
    layer([[35,25],[149,111],[157,115],[164,115],...arc(249,.36,-.357),
      [176,-118],[175,-106],...arc(243,-.319,.314),
      [162,104],[156,104],[39,19]],alloy,7,5,.016);
    layer([[39,22],[155,103],[162,103],...arc(241,.312,-.316),
      [215,-81],[107,-35],[79,-19],[58,-7]],aero,5,8,.014);
    layer([[183,-145],[196,-150],[199,-134],[185,-136]],alloy,3,3);
  }else if(id==='plum'){
    // Five deep openings. Each opening has a fork at the hub and a
    // machined shoulder, with graphite on its sidewalls.
    layer([[27,11],[36,20],[49,21],[61,16],[166,96],[225,67],
      ...arc(245,.266,-.266),[225,-67],[166,-96],[61,-16],[49,-21],
      [36,-20],[27,-11],[32,-29],[62,-44],[173,-120],
      ...arc(251,-.38,.38),[173,120],[62,44],[32,29]],graphite,3,36,.026);
    layer([[29,10],[42,21],[59,17],[166,97],[228,71],
      ...arc(244,.277,-.277),[228,-71],[166,-97],[59,-17],[42,-21],[29,-10],
      [32,-26],[55,-28],[63,-24],[167,-114],[174,-113],...arc(249,-.354,.354),
      [174,113],[167,114],[63,24],[55,28],[32,26]],alloy,7,4,.025);
    layer([[47,-30],[59,-49],[168,-121],[197,-138],[202,-124],[178,-108],[80,-46]],dark,.5,21);
    layer([[186,-143],[198,-145],[201,-132],[189,-132]],alloy,5,3);
  }else if(id==='rice'){
    // The eight dark spokes stand proud of a dished body-coloured ring.
    // A recessed vent interrupts every painted segment.
    function band(inner,outer,a,b,m,z,depth){
      layer([...arc(outer,a,b,18),...arc(inner,b,a,18)],m,z,depth);
    }
    const lo=.093,hi=Math.PI/4-.093;
    band(163,249,lo-.032,hi+.027,graphite,-4,28);
    band(162,244,lo,hi,inlay,0,6);
    band(207,232,lo+.026,hi-.026,dark,2,2);
    band(216,231,lo+.049,hi-.049,inlay,3.5,2);
    layer([[29,-20],[81,-25],[248,-24],[248,24],[81,25],[29,20]],graphite,7,39);
    layer([[65,-13],[245,-14],[245,14],[65,13]],dark,9,2);
    layer([[76,-10],[235,-10],[236,10],[76,10]],aero,10,2);
    layer([[33,-17],[69,-22],[78,-19],[78,19],[69,22],[33,17]],graphite,11,6);
  }else{
    // The five swept blades are dark on one facet, with a bright, offset
    // machined face and a thin rim cut interrupted at each root.
    layer([[21,-21],[55,-34],[248,-37],[251,34],[76,42],[40,33]],graphite,2,44,.053);
    layer([[47,31],[55,8],[70,-3],[249,-4],[245,34],[65,37],[49,35]],alloy,6,4,.053);
    layer([...arc(248,-.158,-1.10),...arc(242,-1.10,-.158)],alloy,10,3);
  }
  return layers;
}

// Vector thumbnails share the wheel menu's colour token and need no network request.
export function wheelIcons(){
  const paths={
    diamond:'M-2 -4L-8 -11L-6 -15Q0 -18 6 -15L8 -11L2 -4Z',
    plum:'M-1 -3L-1.4 -10L-4 -15M1 -3L1.4 -10L4 -15',
    rice:'M-1 -3V-16H1V-3Z',
    blade:'M-1 -3L-2 -16H3L1 -4Z'
  };
  for(const button of document.querySelectorAll('[data-wheel]')){
    const id=button.dataset.wheel,count=id==='rice'?8:5;
    let art='<circle r="19" fill="#101218" stroke="#71737a"/><circle r="16" stroke="#abb0bc" fill="#343740"/>';
    if(id==='rice')art+='<circle r="13" fill="none" stroke="var(--rim-color)" stroke-width="5"/>';
    for(let k=0;k<count;k++){
      const angle=k*360/count+(id==='blade'?44:0);
      const fill=id==='plum'?'none':id==='diamond'||id==='rice'?'#151821':'#dddfe3';
      art+='<path d="'+paths[id]+'" transform="rotate('+angle+')" stroke="#dddfe3" stroke-width="'+(id==='plum'?1.4:.85)+'" fill="'+fill+'"/>';
    }
    button.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="-20 -20 40 40">'+art+'<circle r="3.5" stroke="#cacdd3" fill="#0b0e13"/></svg>');
  }
}
