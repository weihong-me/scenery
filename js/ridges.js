import {elevation} from './karst.js';
import {airShader} from './daylight.js';
import * as THREE from 'three';

// Each crest has its own drainage, slope and distance from the lake.
// The wrap uses shared vertices, including their accumulated normals.
export function ridges(city,u,dispose,m=ridgesMaterial(city,u)){
  const sectors=32,arcs=Array.from({length:sectors},()=>[]);
  const xyz=[],profile=[],aspects=[];
  const {sin,cos,PI,exp}=Math;
  let seed=14093;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Continuous around the seam. Vary the spacing of drainage channels
  // between neighbouring ridges without cutting across the lake.
  // Independent periodic fields keep every ring closed, including the
  // drainage lines and the tree line. Preserve the original layout seed.
  function field(size,key){
    const knots=Float32Array.from({length:size},()=>{
      key=(Math.imul(key,1664525)+1013904223)>>>0;
      return key/2147483648-1;
    });
    return a=>{
      const v=a*size/(2*PI)+size,k=Math.floor(v),t=v-k;
      return knots[k%size]+(knots[(k+1)%size]-knots[k%size])*t*t*(3-2*t);
    };
  }
  const bands=city?[[111,8,384]]:[[78,10,832],[94,18,1024],[111,21,832]];
  // Insert paired shelves between the original slope samples. Keep the
  // seeded crest and forest distribution independent of the extra rows.
  const rows=city?[[5,0],[2,.61],[0,1],[-2,.69]]:[
    [8,0],[5,.28],[4.32,.31,1],[4.03,.39,1],[3,.43],
    [2.41,.51,1],[2.22,.65,1],[1.75,.78],[.83,.82,1],[.62,.93,1],
    [0,1],[-2.5,.63]];
  const count=rows.length;
  const crestStart=bands.reduce((v,b)=>v+b[2]*count,0);
  let crest=crestStart;
  // Redirect the hidden back skirt to the skyline. Split the shoulder
  // in two and the crest in four. These patches also seat the cliff scans.
  const patches=[
    [[0,2,4],[0,4,1],[1,4,3]],
    [[0,2,5],[0,5,4],[4,5,6],[4,6,7],[4,7,1],[1,7,3]],
    [[0,2,5],[5,2,6],[6,2,3],[6,3,7],[7,3,1]]
  ];
  const corners=(p,q,s)=>[p,q,p+1,q+1,s,s+1,s+2,s+3];
  for(const [band,[radius,scale,n]] of bands.entries()){
    const start=xyz.length/3;
    const peaks=[];
    const fold=field(23+band*4,15731+9821*band),scarp=field(71+band*9,16819+band*2591);
    const fault=field(139+band*23,31169+band*7103),chip=field(340+band*13,7129+band*2083);
    for(let i=0;i<37;i++){
      const a=(i+random())*2*PI/37;
      peaks.push([sin(a),cos(a),.27+.75*random(),.0011+.006*random()]);
    }

    for(let i=0;i<n;i++){
      const faces=arcs[Math.floor(i*sectors/n)];
      const a=i*2*PI/n,s=sin(a),c=cos(a);
      const sweep=a+(city?0:.017*fold(a)+.012*scarp(a)+.0045*fault(a));
      const east=sin(sweep),north=cos(sweep);
      let mass=0;
      for(const [x,z,h,w] of peaks){
        const d=(1-east*x-north*z)/w*(1+.22*sin(7*a+band));
        if(d<5)mass=Math.max(mass,h*exp(-d*(.41+.31*d)));
      }
      const valley=1-.68*exp(-17*(1-cos(a-.98)));
      const rib=scarp(sweep),spur=fault(sweep),grit=chip(a);
      // Shelves cut across the softer flanks, then break along short faults.
      const hard=.5+.5*fold(a+.14);
      const crag=.061*rib+.036*spur+.018*grit+.009*(random()-.5);
      const relief=.81+.18*cos(a-.98)+.15*sin(5*a+band*2);
      const form=.16+.84*mass+.046*sin(a*14);
      const beds=form*(4.1+band*.82)+.61*fold(a)+.39*rib;
      const cut=beds-Math.floor(beds);
      const terrace=(THREE.MathUtils.smoothstep(cut,.24,.62)-cut)*(.06+.17*hard);
      // The three DEM silhouettes maintain independent sight lines, with
      // fluvial erosion in the foreground and atmospheric depth behind.
      const line=i*768/n,lo=Math.floor(line),w=line-lo;
      const dem=(elevation.charCodeAt(768*band+lo)*(1-w)+elevation.charCodeAt(768*band+(lo+1)%768)*w)/255;
      const horizon=.12+.94*dem+.12*fold(a)+.09*scarp(a);
      const height=city?scale*Math.max(.053,form+crag)*valley*relief:
        scale*Math.max(.075,horizon+.14*mass+.55*crag+.38*terrace)*(.84+.16*valley);
      const drift=1.5*sin(9*a+band)+.76*cos(29*a+band*3);
      for(const [j,[offset,f,extra]] of rows.entries()){
        // Jointed limestone retreats unevenly between more resistant beds.
        const joint=fault(sweep+(.016+.012*hard)*(1-f));
        const block=.5+.5*scarp(sweep+.01*f);
        const ledge=(.39+.87*f)*(rib+.76*joint+.34*grit)
          +.25*spur-(extra?(.28+.54*hard)*block:0);
        const variation=extra?.5+.42*chip(a+.012*f):random();
        // Keep neighbouring shelves ordered even on narrow, undercut
        // ledges. Crossed rings used to leave isolated triangular slivers.
        let r=radius-offset+drift+variation*.47+(city?0:ledge);
        if(!city&&j>0)r=Math.max(r,-s*xyz[xyz.length-3]-c*xyz[xyz.length-1]+.096);
        const layer=city?1:1+.054*fold(a+.14*f)+.041*joint+.029*block
          +f*f*f*(.027*grit+.018*chip(a+.04));
        const y=f?height*f*layer*(.97+.061*(extra?variation:random())):-.12;
        xyz.push(-s*r,y,-c*r);
        profile.push(f,city?.88:band*.5);
        if(!j)continue;
        const k=start+i*rows.length+j,l=start+((i+1)%n)*rows.length+j;
        if(!city&&j>=9){
          const ids=corners(k-1,l-1,crest+4*i);
          for(const [a,b,c] of patches[j-9])faces.push(ids[a],ids[b],ids[c]);
        }else faces.push(k-1,k,l-1,l-1,k,l);
      }
      // Preserve the sampled layout of the next column and every forest.
      if(!city){random();random()}
    }
    crest+=4*n;
  }
  // Erode exposed tips and soften the talus fans without blurring the
  // vertical shelves. Sample across the seam from a single frozen profile.
  if(!city){
    const src=new Float32Array(xyz);
    let base=0;
    for(const [,,n] of bands){
      for(let i=0;i<n;i++)for(let j=1;j<count;j++){
        const at=step=>src[3*(base+((i+step+n)%n)*count+j)+1];
        const h=at(0),shoulder=.5*(at(-1)+at(1));
        const foot=.5*(at(-2)+at(2));
        const blend=.76-.57*rows[j][1]+(j===10?.18:0)+(h>shoulder?.08:.0);
        // Runoff follows the steepest neighbour. Carry a fraction of
        // the cut into a lower talus fan without straight vertical gullies.
        const catchment=.6*(at(-4)+at(4))-.2*(at(-8)+at(8))-.8*h;
        const height=rows[j][1];
        const cut=Math.min(h*.105,Math.max(0,catchment)*.24);
        const deposit=height<.39?cut*.43:0;
        const channel=height>.39&&height<.99?cut*(1.27-height):0;
        // Round the long flanks as well as the lip. Repeated short straight
        // runs in the elevation survey were especially visible in side light.
        const flank=.5*(at(-3)+at(3));
        const round=THREE.MathUtils.smoothstep(height,.58,.99);
        const curved=h+blend*(.71*shoulder+.29*foot-h);
        const eroded=.29*h+.41*shoulder+.22*foot+.08*flank;
        xyz[3*(base+i*count+j)+1]=curved+.78*round*(eroded-curved)+deposit-channel;
      }
      base+=count*n;
    }
  }
  // Choose the diagonal that better follows a contour. Keep the two
  // fans at either side of each shared cubic crest intact.
  const other=new Uint8Array(crestStart);
  if(!city){
    const distance=(i,j)=>(xyz[3*i]-xyz[3*j])**2+(xyz[3*i+1]-xyz[3*j+1])**2+
      (xyz[3*i+2]-xyz[3*j+2])**2;
    for(const faces of arcs)for(let k=0;k<faces.length;){
      const a=faces[k],b=faces[k+1],c=faces[k+2];
      if(a%count===8){k+=42;continue}
      const d=faces[k+5];
      if(distance(a,d)<distance(b,c)){
        faces[k+2]=d;faces[k+3]=a;faces[k+4]=d;faces[k+5]=c;
        other[a]=1;
      }
      k+=6;
    }
  }
  // Bake the two local horizon slopes at each vertex. Sunlight from
  // either side can then fall behind a spur without a shadow-map pass.
  let offset=0;
  for(const [radius,scale,n] of bands){

    for(let i=0;i<n;i++)for(let j=0;j<count;j++){
      const y=xyz[3*(offset+i*count+j)+1];
      for(const side of [-1,1]){
        let rise=0;
        for(const step of [2,5,11,21]){
          const index=offset+((i+side*step+n)%n)*count+j;
          rise=Math.max(rise,(xyz[3*index+1]-y)/(step*2*PI*radius/n));
        }
        aspects.push(Math.min(4,rise));
      }
    }
    offset+=n*count;
  }
  // Periodic Hermite heights with linearly interpolated radial depth.
  // The two contours share displaced rock joints, not a repeating notch
  // on every span. Keep the angular samples on rays through the lake.
  const slope=(x,y)=>x*y>0?2*x*y/(x+y):0;
  const growth=arcs.map(()=>[]);
  let ring=0;
  if(!city)for(const [band,[radius,scale,n]] of bands.entries()){
    const lip=field(2*n+79,7309+band*1213),chips=field(4*n+7,37113+band*61);
    const seam=field(215+band*37,53129+band*457),wrinkle=field(591+band*19,3159+band*521);
    const unit=2*PI/n;
    for(let i=0;i<n;i++){
      const a=i*unit;
      const worn=.24*seam(a)+.136*wrinkle(a);
      for(let j=6;j<=11;j++){
        const k=3*(ring+i*count+j)+1;
        xyz[k]+=worn*(.68+.33*band)*rows[j][1];
      }
    }
    for(let i=0;i<n;i++){
      for(let j=9;j<=10;j++){
        const at=di=>ring+((i+di+n)%n)*count+j;
        const l=at(0),r=at(1);
        const left=xyz[3*l+1],right=xyz[3*r+1],rise=right-left;
        const d0=slope(left-xyz[3*at(-1)+1],rise),d1=slope(rise,xyz[3*at(2)+1]-right);
        const rl=Math.hypot(xyz[l*3],xyz[l*3+2]),rr=Math.hypot(xyz[r*3],xyz[r*3+2]);
        for(let v=1;v<(j===9?2:4);v++){
          const t=j===9?.5:v*.25,a=(i+t)*unit;
          const h=left+rise*t+t*(1-t)*((1-t)*(d0-rise)+t*(rise-d1));
          const grain=(.093+.043*band)*(.67+Math.min(2,Math.abs(rise))*.65);
          const cut=grain*(lip(a)*.88+chips(a)*.54);
          const depth=rl+t*(rr-rl)+.045*chips(a+.082);
          xyz.push(-sin(a)*depth,h+cut,-cos(a)*depth);
          profile.push(rows[j][1],band*.5);
          for(let k=0;k<2;k++)aspects.push(aspects[2*l+k]*(1-t)+aspects[2*r+k]*t);
        }
      }
    }
    ring+=count*n;
  }
  // Small stands of trees trace the actual crest. They share its index ranges.
  let first=0;
  if(!city)for(const [band,[radius,scale,n]] of bands.entries()){
    const forest=field(43+band*13,8972+band*651),soil=field(103+band*12,87533-band*411);
    for(let i=0;i<n;i++){
      const faces=arcs[Math.floor(i*sectors/n)];
      const phi=i*2*PI/n;
      // Grow in stands on broad shoulders. Avoid isolated trees on cliffs.
      const row=forest(phi)<-.42&&soil(phi)<-.27?7:10;
      // A summit sapling may root at a survey knot or on the intervening
      // rock. Avoid one identically spaced tree per original grid column.
      const drift=sin(79.4*phi+band)+.7*cos(17.27*i);
      const node=row===10&&drift>.22?crestStart+4*(first/count+i)+(drift>.94?3:1):first+i*count+row;
      const a=node*3;
      const x=xyz[a],y=xyz[a+1],z=xyz[a+2];
      const stand=Math.max(.25,.74+.44*forest(phi)+.28*soil(phi));
      // Short, wind-pruned scrub clings to exposed crests. Broader
      // patches overlap along the tangent instead of a line of round trees.
      const grade=Math.abs(xyz[(first+((i+1)%n)*count+row)*3+1]-xyz[(first+((i+n-1)%n)*count+row)*3+1]);
      const h=(.48+.49*random()**1.6)*(1.03-.14*band)*(.44+.56*stand)
        *(row===10?(.79+.27*drift)/(1.+.41*grade):1.32);
      const w=(h*(.53+.24*random())+.059)/(1.+.21*grade);
      const k=xyz.length/3;
      // A rounded crown with a projecting centre and unequal shoulders.
      // Leave space around the cutout instead of clipping the silhouette
      // to the straight edges of a pyramid.
      const phase=i*2.399963+band*1.57;
      for(let j=0;j<5;j++){
        const centre=j===4,s=centre?0:(j===0||j===3?-1:1);
        const v=centre?.52:Number(j>1);
        const lean=s*w*(1.+.16*sin(phase*3))+v*h*(.23*soil(phi)-.09);
        const radial=centre?-.26*w:.12*w*sin(phase+s);
        xyz.push(x-lean*z/radius+radial*x/radius,y+h*(v-(row===10?.52:.64)),z+lean*x/radius+radial*z/radius);
        profile.push(2.5+.5*s,band*2+v);
        aspects.push(.5+.5*sin(i*1.92+band),cos(phase+s));
        if(!centre)faces.push(k+j,k+(j+1)%4,k+4);
      }
      // A second tree line rooted in the actual slope. Four folded faces
      // give each crown a profile even when viewed from the side.
      const ledge=2+Math.floor(5*(.5+.39*forest(phi+.058)+.10*soil(phi)));
      const base=(first+i*count+ledge)*3;
      const px=xyz[base],py=xyz[base+1],pz=xyz[base+2];
      const t=i*2.399+band,top=(.34+.86*stand)*(.82+.27*sin(t))*(1.-.17*band);
      const span=top*(.49+.17*cos(t*3.));
      const score=stand+.29*sin(t*7.1)-.16*band-.14*Math.max(aspects[base/3*2],aspects[base/3*2+1]);
      growth[Math.floor(i*sectors/n)].push({px,py,pz,top,span,t,band,score});
    }
    first+=count*n;
  }
  // Let trees cluster on sheltered shelves, leaving sheer faces bare.
  // Keep the same per-sector vertex budget. Every azimuth
  // sector has an identical index count, including across the seam.
  if(!city)for(const [s,candidates] of growth.entries()){
    candidates.sort((a,b)=>b.score-a.score);
    for(const {px,py,pz,top,span,t,band} of candidates.slice(0,49)){
      const tree=xyz.length/3;
      for(let j=0;j<5;j++){
        const a=t+j*PI*.5,tip=j===4;
        xyz.push(px+(tip?.096:span)*cos(a),py+(tip?.53:-.53)*top,pz+(tip?.096:span)*sin(a));
        profile.push(4+(tip?.5:j%2),band*2+Number(tip));
        aspects.push(.53+.41*sin(t*.83),.21+.73*cos(a));
        if(!tip)arcs[s].push(tree+j,tree+(j+1)%4,tree+4);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('aspectSlope',new THREE.Float32BufferAttribute(aspects,2));
  g.setAttribute('zone',new THREE.Float32BufferAttribute(profile,2));
  g.setIndex(arcs.flat());
  g.computeVertexNormals();
  const normals=g.attributes.normal.array;
  if(!city){
    // Resolve the fine normals against the two adjacent columns. Limiting
    // the high-frequency slope prevents tiny triangles from catching an
    // entire sunbeam at long focal lengths.
    let ringStart=0;
    for(const [,,n] of bands){
      for(let i=0;i<n;i++){
        for(let j=0;j<4;j++){
          const t=j?j*.25:.5,k=3*(crestStart+4*(ringStart+i)+j);
          const a=3*((ringStart+i)*count+(j?10:9));
          const b=3*((ringStart+(i+1)%n)*count+(j?10:9));
          for(let q=0;q<3;q++)normals[k+q]=.33*normals[k+q]+.67*((1-t)*normals[a+q]+t*normals[b+q]);
        }
      }
      ringStart+=n;
    }
    // Remove high-frequency normal spikes while preserving the crests and
    // the rock shelves. Do not average the forest billboards into the slope.
    const raw=normals.slice(0,crestStart*3);
    let first=0;
    for(const [,,n] of bands){
      for(let i=0;i<n;i++)for(let j=1;j<10;j++){
        const at=3*(first+i*count+j);
        const a=3*(first+((i+n-1)%n)*count+j),b=3*(first+((i+1)%n)*count+j);
        for(let q=0;q<3;q++){
          const home=raw[at+q];
          normals[at+q]=.58*home+.13*(raw[a+q]+raw[b+q])+.08*(raw[at+q-3]+raw[at+q+3]);
        }
      }
      first+=count*n;
    }
    g.normalizeNormals();
  }
  dispose.push(g,m);
  // Submit only the visible arc. A repeated index tail handles the +/-pi seam
  // without duplicating vertices or splitting the three ranges into draws.
  const mesh=new THREE.Mesh(g,m);
  const stride=arcs[0].length,order=g.index.array;
  const wrap=new Uint16Array(order.length*2);
  wrap.set(order);wrap.set(order,order.length);
  g.setIndex(new THREE.BufferAttribute(wrap,1));
  const dir=new THREE.Vector3();
  mesh.onBeforeRender=(_,scene,camera)=>{
    camera.getWorldDirection(dir);
    const angle=Math.atan2(-dir.x,-dir.z);
    const center=Math.floor((angle/(2*PI)+1)*sectors)%sectors;
    const proj=camera.projectionMatrix.elements;
    const halfFov=Math.atan((1+Math.abs(proj[8]))/proj[0]);
    const reach=Math.min(16,Math.ceil((halfFov+.31)*sectors/(2*PI)));
    if(Math.abs(dir.y)>.4)g.setDrawRange(0,order.length);
    else g.setDrawRange(((center-reach+sectors)%sectors)*stride,Math.min(sectors,2*reach+1)*stride);
  };
  if(!city)mesh.outcrops=(scan,sectorMesh)=>{
    // Barycentric weights in the two refined strips. Use identical
    // triangles for the exposed surface and for the buried scan edges.
    const uv=[[0,0],[1,0],[0,1],[1,1],[.5,0],[.25,1],[.5,1],[.75,1]];
    function seat(row,x,y,ids){
      uv[4][1]=row===9?1:0;
      for(const [a,b,c] of patches[row-9]){
        const [ax,ay]=uv[a],[bx,by]=uv[b],[cx,cy]=uv[c];
        const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
        const s=((x-ax)*(cy-ay)-(y-ay)*(cx-ax))/det;
        const t=((bx-ax)*(y-ay)-(by-ay)*(x-ax))/det;
        if(s>=-1e-7&&t>=-1e-7&&s+t<=1.0000001)
          return (arr,w,k)=>(1-s-t)*arr[w*ids[a]+k]+s*arr[w*ids[b]+k]+t*arr[w*ids[c]+k];
      }
      throw Error('Outside terrain patch');
    }
    // Fit the scanned cliff between the foot and shoulder of each ridge.
    // Sink the margins inside the terrain, retain the overhangs in the core.
    const vertices=[],zone=[],light=[],seams=Array.from({length:sectors},()=>[]);
    const smooth=THREE.MathUtils.smoothstep,under=[],support=[];
    function embed(band,a,width,lo,hi,hand,stone=0){
      const {points,indices}=scan[stone];
      const bytes=new Uint8Array(points.buffer,points.byteOffset,points.byteLength);
      const n=bands[band][2];
      const offset=bands.slice(0,band).reduce((v,b)=>v+b[2]*count,0);
      const dip=sin(a*23.74)*.21,skew=.14*cos(a*42.1);
      const strike=.09+.17*sin(a*14.2),scale=.79+.27*cos(a*27.9);
      const base=vertices.length/3;
      const faces=seams[Math.floor(a/(2*PI)*sectors)];
      for(let i=0;i<points.length;i+=4){
        const x=points[i]/30000,y=points[i+1]/31000,z=points[i+2]/30000;
        const turn=a+hand*width*(x+strike*(y-.5)+skew*z);
        const sample=turn*n/(2*PI),first=Math.floor(sample),mix=sample-first;
        const cut=y+y*(1-y)*(dip*4*x+skew);
        const fraction=Math.max(.021,Math.min(.995,lo+(hi-lo)*cut*(1.-.085*stone)));
        let row=1;
        while(row<10&&fraction>rows[row][1])row++;
        const t=(fraction-rows[row-1][1])/(rows[row][1]-rows[row-1][1]);
        // Evaluate the very same triangle used by the base mesh. Bilinear
        // patches can cut the diagonal across an entire gully on steep land.
        const p=offset+((first+n)%n)*count+row-1,q=offset+((first+1+n)%n)*count+row-1;
        const flip=other[p],diagonal=flip?Math.min(mix,t):Math.max(0,mix+t-1);
        const left=1-t-mix+diagonal,top=t-diagonal,right=mix-diagonal;
        const along=row>=9?seat(row,mix,t,corners(p,q,crestStart+4*Math.floor(p/count))):
          (array,stride,k)=>left*array[stride*p+k]+top*array[stride*(p+1)+k]+
          right*array[stride*q+k]+diagonal*array[stride*(q+1)+k];
        const edge=smooth(Math.min(.49-Math.abs(x),y,1.-y),.0,.185);
        // Cover the irregular upper lip and the missing lower corner
        // of the sandstone survey with the underlying continuous terrain.
        const border=stone?smooth(Math.min(.94-y-.56*x,.72+x+y),.12,.36):1;
        const mask=border*edge;
        const depth=mask*(1.07+z*(stone?7.31:6.41)+.36*y)*scale-.94*(1.-mask);
        const strength=mask*smooth(depth,.07,.94);
        vertices.push(along(xyz,3,0)+sin(turn)*depth,along(xyz,3,1),along(xyz,3,2)+cos(turn)*depth);
        under.push(along(normals,3,0),along(normals,3,1),along(normals,3,2));
        support.push(Math.round(63.75*along(aspects,2,0)),Math.round(63.75*along(aspects,2,1)),Math.round(255*strength));
        zone.push(fraction,band*.5);
        light.push(-1-2*stone-bytes[2*i+6]/255,-1-bytes[2*i+7]/255);
      }
      for(const k of indices)faces.push(k+base);
    }
    for(const patch of [
      [2,.286,.18,.11,.94,1],[1,.585,.164,.15,.98,-1,1],[2,.691,.12,.26,.99,1],
      // The main camera looks through the opening between 0.73 and
      // 1.24 radians. Seat four different shoulders in this interval.
      [2,.794,.123,.46,.985,-1,1],[1,.879,.132,.32,.975,1],
      [2,1.012,.157,.23,.96,-1],[1,1.167,.123,.42,.982,1,1],
      [1,1.347,.207,.13,.96,-1,1],[2,1.93,.146,.27,.87,-1],[1,2.31,.21,.13,.92,1,1],
      [2,2.96,.179,.21,.99,1,1],[1,3.72,.195,.09,.84,-1],[2,4.23,.146,.21,.99,-1,1],
      [1,4.84,.17,.19,.9,1],[2,5.33,.22,.28,.91,1],[1,5.98,.145,.11,.98,-1,1]
    ])embed(...patch);
    const out=new THREE.BufferGeometry();
    out.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    out.setAttribute('zone',new THREE.Float32BufferAttribute(zone,2));
    out.setAttribute('aspectSlope',new THREE.Float32BufferAttribute(light,2));
    const result=sectorMesh(out,m,seams);
    out.setAttribute('foundation',new THREE.Uint8BufferAttribute(support,3,true));
    out.computeVertexNormals();
    const field=out.attributes.normal.array;
    for(let i=0;i<field.length;i+=3){
      const dot=field[i]*under[i]+field[i+1]*under[i+1]+field[i+2]*under[i+2];
      const w=smooth(support[i+2]/255,.03,.89)*(.47+.42*Math.min(1,Math.abs(dot)));
      for(let j=i;j<i+3;j++)field[j]=(1-w)*under[j]+w*(dot<0?-field[j]:field[j]);
    }
    out.normalizeNormals();
    result.name='Mountainside';
    dispose.push(out);
    return result;
  };
  return mesh;
}

export function ridgesMaterial(city,u){
  const m=new THREE.ShaderMaterial({uniforms:u,side:THREE.DoubleSide,alphaToCoverage:true,
    vertexShader:`
      attribute vec2 zone,aspectSlope;
      attribute vec3 foundation;
      varying vec3 contact;
      varying vec2 band,horizon;
      varying vec3 point,slope;
      void main(){
        point=position; slope=normal; band=zone; horizon=aspectSlope;
        contact=foundation;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D grain,rockColor,rockNR;
      uniform float shoreGain,cragGain;
      uniform sampler2D cliffMap,forestMap;
      uniform float forestGain,bankPass;

      uniform vec3 sunDir,burstColor;
      uniform float cloud,haze,sunset,uNight,snow,autumn,wet,uTime,flash,daylightGain;
      varying vec2 band,horizon;
      varying vec3 point,slope,contact;
      ${airShader}
      // Triplanar stone follows steep faces without polar texture seams.
      // The weak-link path keeps the same erosion and mineral distribution.
      void stratum(vec3 n,vec3 p,inout vec3 rock,inout vec3 normal){
        vec3 weights=n*n;
        weights*=weights;
        weights/=max(.001,dot(weights,vec3(1.)));
        vec2 yz=p.zy*vec2(.085,.061);
        vec2 xz=p.xz*.067;
        vec2 xy=p.xy*vec2(.085,.061);
        vec3 albedo=weights.x*texture2D(rockColor,yz).rgb+
                    weights.y*texture2D(rockColor,xz).rgb+
                    weights.z*texture2D(rockColor,xy).rgb;
        vec2 ax=texture2D(rockNR,yz).rg-.5;
        vec2 ay=texture2D(rockNR,xz).rg-.5;
        vec2 az=texture2D(rockNR,xy).rg-.5;
        vec3 detail=vec3(0.,-ax.y,ax.x)*weights.x+vec3(ay.x,0.,-ay.y)*weights.y
                   +vec3(az.x,-az.y,0.)*weights.z;
        normal=normalize(n+.88*shoreGain*(detail-n*dot(detail,n)));
        rock=mix(rock,rock*.58+albedo*albedo*vec3(.48,.57,.61),shoreGain);
      }
      void main(){
        if(band.x>1.5){
          float row=floor(band.y*.5);
          bool slopes=band.x>3.5;
          vec2 tex=vec2(band.x-(slopes?4.:2.),band.y-2.*row);
          // Irregular crowns with a rounded outline even at the coarsest mip.
          vec2 local=vec2((tex.x-.5)*2.,tex.y);
          float seed=texture2D(grain,point.xz*.0027).r;
          float bough=texture2D(grain,(point.xz+point.y*.81)*.067,-.36).r;
          float radius=length(vec2(local.x,(local.y-.34)*1.64));
          float conifer=smoothstep(.27,.74,horizon.x);
          float taper=abs(local.x)*1.13+.97*max(.0,local.y-.09);
          float tufts=texture2D(grain,point.xz*.144+point.y*.216).g;
          bough=.57*bough+.43*tufts;
          // Use the directional crown survey at resolved scales. All
          // vertices still follow the actual summit instead of the lens.
          // Use stable tree IDs even when the reduced atlas is selected.
          float grid=textureSize(forestMap,0).x>1024?4.:2.;
          vec2 tile=floor(grid*fract(horizon.x*vec2(7.41,3.13)));
          float detail=forestGain*(.46+.54*smoothstep(.12,.66,horizon.x));
          // Bent branch tips follow the rock in all passes. Distort just the
          // interior of the UV island so the top row never leaks to a neighbour.
          float tips=smoothstep(.32,.81,tex.y);
          tex+=tex*(1.-tex)*vec2(.105*(tufts-.5)+.21*(seed-.5),.15*(bough-.5))*tips;
          float margin=.0;
          vec2 canopyDx=.964*dFdx(tex)/grid,canopyDy=.964*dFdy(tex)/grid;
          if(detail>.01){
            vec2 crownUV=(tile+.018+clamp(tex,0.,1.)*.964)/grid;
            vec4 crown=textureGrad(forestMap,crownUV,canopyDx,canopyDy);
            float coverage=mix(.69-.61*mix(radius,taper,conifer)+.15*bough,crown.a,detail);
            // Retain connected undergrowth even if mip filtering removes
            // the fine stem. Keep the upper margin porous against the sky.
            if(!slopes){
              float heart=length(vec2(local.x*1.07,(local.y-.42)*2.27));
              coverage=max(coverage,.74-.68*heart+.41*(tufts-.5));
            }
            margin=coverage-(.315+.112*tufts+.054*tips);
            float east=dot(sunDir.xz,normalize(vec2(-point.z,point.x)));
            bough=mix(bough,.64*crown.g+.57*mix(crown.r,crown.b,.5+.5*east),detail);
          }else if(slopes){
            float foliage=.544+sin(tex.y*33.+horizon.x*6.)*.094+.27*bough;
            foliage+=.078*cos(17.*local.x+horizon.x*9.);
            margin=min(tex.y-.23-.14*bough,foliage-abs(local.x)-tex.y*.81);
          }else{
            margin=.574+.22*seed+.64*(bough-.5)-mix(radius,taper,conifer);
            margin=max(margin,min(.11-abs(local.x),.46-local.y));
          }
          if(!slopes){
            float rim=length(vec2(local.x*.86,1.66*(local.y-.52)));
            margin=min(margin,min(.82+.31*(tufts-.5)-rim,.89+.17*(bough-.5)-abs(local.x)));
          }
          float filterWidth=clamp(fwidth(margin)*.53,.021,.195);
          float alpha=smoothstep(-filterWidth,filterWidth,margin);
          if(alpha<.16+.34*bankPass)discard;
          vec3 trees=mix(vec3(.034,.099,.061),vec3(.32,.107,.024),autumn*(1.-.81*conifer));
          trees=mix(trees,vec3(.71,.8,.88),snowCatch(point,.28+.61*tex.y,snowBed.z,tufts));
          float key=dot(normalize(-point.xz),sunDir.xz);
          trees*=(.11+.47*bough+.32*seed+.72*tex.y)*(.84+.32*key);
          if(slopes)trees*=.51+.69*tex.y+.24*horizon.y*sunDir.x;
          trees*=.67+.54*bough+.12*horizon.x;
          trees*=mix(vec3(1.),vec3(1.32,.78,.52),sunset);
          // The tree line and rock below it share the same optical depth.
          float daylight=cloudGap(point)*mountainSun(point,vec3(0.,1.,0.));
          vec3 canopyN=normalize(vec3(-point.x*.009+local.x,.28+.81*tex.y,-point.z*.009+horizon.y));
          float wrap=clamp(.27+.77*dot(canopyN,sunDir),0.,1.);
          float forward=pow(max(.0,dot(normalize(point-cameraPosition),sunDir)),4.);
          trees*=diffuseSky(canopyN)+beam*daylight*(.63*wrap+.26*forward*tips);
          trees+=vec3(.031,.057,.012)*beam*forward*tips*daylight*(1.-alpha);
          trees+=skyFill*vec3(.021,.038,.025)*tufts*tex.y;
          gl_FragColor=vec4(airPath(trees,point,.094*row+.046*(1.-tex.y)),max(alpha,bankPass));
          return;
        }
        // Negative horizon channels on a surveyed outcrop encode reflectance
        // and baked crevice visibility. Its true normals come from the scan.
        bool scanned=horizon.x<-.5;
        float blend=scanned?smoothstep(.08,.82,contact.z):0.;
        float sandstone=(1.-step(-2.5,horizon.x))*blend;
        if(scanned&&cragGain<1.){
          float sampleAt=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
          if(sampleAt>=cragGain)discard;
        }
        vec3 n=normalize(slope);
        vec2 horizonSlope=scanned?4.*contact.xy:horizon;
        vec2 p=point.xz;
        // Strata follow the strike of the rock, with smaller vertical fissures.
        float u=dot(p,vec2(.71,-.57))+.18*point.y;
        vec2 st=vec2(u+.26*sin(p.y*.69+p.x*.3),point.y+.12*point.z);
        vec2 shoulder=p*.061+vec2(.021,.055)*point.y;
        float broad=texture2D(grain,shoulder*.037).r;
        float fold=texture2D(grain,st*.0021+p*.0009).r;
        st+=vec2(1.06*(fold-.5),1.15*(broad-.5)+.29*sin(.73*st.x+fold));
        float vein=texture2D(grain,st*vec2(.009,.005)+broad*.006).r;
        float grit=texture2D(grain,st*vec2(.049,.031)+vein*.004).r;
        float moss=texture2D(grain,shoulder*.53+vec2(.008*grit,.012*vein)).r;
        float forest=texture2D(grain,shoulder*.126+fold*.015).r;
        float crevices=texture2D(grain,st*vec2(.008,.0038)+vein*.003).r;
        vec2 tangent=normalize(vec2(p.y,-p.x));
        float side=dot(sunDir.xz,tangent);
        float ridge=mix(horizonSlope.x,horizonSlope.y,step(0.,side))*abs(side);
        float exposure=1.-smoothstep(sunDir.y-.16,sunDir.y+.12,ridge);
        float cavity=1./(1.+.28*(horizonSlope.x+horizonSlope.y));
        if(scanned)cavity*=mix(1.,clamp(-horizon.y-1.,.19,1.),blend);
        float strata=point.y*.86+u*.31+1.78*broad+.43*vein;
        float shelf=1.-smoothstep(.0,.17+min(.3,fwidth(strata)),abs(fract(strata)-.48));
        float fissure=smoothstep(.49,.87,crevices+.18*grit);
        // Blend hard fracture planes with weathered normals on the shoulders.
        // Derive small ledges from the continuous mineral field instead
        // of accentuating the plane of each terrain triangle.
        vec3 bedding=vec3(tangent.x,.71,tangent.y);
        vec3 reliefDir=bedding-dot(bedding,n)*n;
        float outcrop=(1.-smoothstep(.21,.76,n.y))*smoothstep(.25,.71,fold+.24*vein);
        vec3 stoneNormal=normalize(n+reliefDir*outcrop*(.29*(crevices-.5)-.13*shelf));
        vec3 facet=normalize(stoneNormal+vec3(tangent.x,0.,tangent.y)*(.56*(vein-.5)+.31*(grit-.5)));
        float skyAccess=mountainSun(point,n);
        float sunlit=cloudGap(point)*daylightGain*skyAccess;
        float canopy=smoothstep(.16,.74,n.y+.53*(moss-.5)+.52*(broad-.5)+.62*(forest-.5)+.13*band.x);
        float woodline=1.-smoothstep(.19,.72,band.x+.32*(fold-.5));
        canopy=max(canopy,woodline*smoothstep(.19,.53,forest+.19*moss));
        canopy*=.53+.47*smoothstep(.24,.51,fold+.18*(vein-.5));
        canopy*=smoothstep(.02,.43,crevices+.37*n.y);
        vec3 leaf=mix(vec3(.018,.054,.042),vec3(.111,.172,.084),moss);
        leaf=mix(leaf,vec3(.36,.105,.024),autumn*smoothstep(.23,.89,broad));
        vec3 rock=mix(vec3(.042,.061,.084),vec3(.43,.415,.35),vein*.69+grit*.31);
        float jointAxis=st.x*.77+st.y*.15+.48*broad+.17*vein;
        float joint=abs(fract(jointAxis)-.5);
        float split=(1.-smoothstep(.012,.084,joint))*(1.-smoothstep(.19,.52,fwidth(jointAxis)));
        float broken=smoothstep(.3,.71,crevices+.21*fold)*outcrop;
        rock*=1.-.13*shelf-.23*fissure-.43*split*broken;
        rock+=vec3(.052,.044,.031)*broken*smoothstep(.085,.125,joint)*(1.-smoothstep(.125,.215,joint))*exposure;
        rock+=vec3(.076,.064,.045)*smoothstep(.44,.77,vein)*(1.-wet);
        vec3 domain=point+vec3(fold-.5,broad-.5,fold-.5)*1.92;
        if(shoreGain>.001)stratum(facet,domain,rock,facet);
        // Analytic derivatives keep the +/- pi seam at the correct mip.
        float azimuth=atan(p.x,p.y)*.15915494;
        vec2 across=tangent*(.15915494/max(1.,length(p)));
        vec2 gradX=vec2(dot(across,dFdx(p)),dFdx(point.y));
        vec2 gradY=vec2(dot(across,dFdy(p)),dFdy(point.y));
        float rockPores=0.;
        if(cragGain>.001){
          // Use tangential arc length around the bank. This keeps
          // joint texture from collapsing along east-facing cliff edges.
          vec2 scale=vec2(floor(47.+band.y*23.),.109);
          vec2 faceUV=vec2(azimuth,point.y)*scale+.031*vec2(fold,broad);
          // Cross-bedding tilts with the neighbouring strata, without
          // stretching the fine mineral grains on the flatter shelves.
          faceUV.y+=.064*fold+.043*vein;
          faceUV.x+=.053*broad;
          vec3 relief=textureGrad(cliffMap,faceUV,gradX*scale*.81,gradY*scale*.81).rgb;
          // A smaller rotated scale resolves flakes in close and telephoto
          // views. Match footprint in both directions to avoid sparkling.
          mat2 tilt=mat2(2.,-1.,1.,2.);
          vec3 flakes=textureGrad(cliffMap,tilt*faceUV,tilt*(gradX*scale),tilt*(gradY*scale)).rgb;
          vec2 detail=(relief.rb-relief.gg)*1.73+(flakes.rb-flakes.gg)*.83;
          rockPores=cragGain*clamp(1.49*(relief.g-.51)+1.07*(flakes.g-.51),-.48,.48);
          float occlusion=smoothstep(.02,.37,-rockPores)*.46;
          cavity*=1.-occlusion;
          exposure*=1.-occlusion*.68;
          vec3 strike=vec3(tangent.x,0.,tangent.y);
          vec3 ridges=strike*detail.x-vec3(0.,detail.y,0.);
          facet=normalize(facet+cragGain*(ridges-dot(ridges,facet)*facet));
          rock*=max(.12,1.+cragGain*(1.88*(relief.g-.51)+.96*(flakes.g-.51)));
          if(scanned){
            float albedo=clamp(-horizon.x-1.-2.*step(horizon.x,-2.5),.06,.98);
            rock*=mix(1.,.31+albedo*1.64,blend);
            rock*=mix(vec3(.99,1.,1.03),vec3(1.29,1.052,.84),sandstone);
            canopy*=mix(1.,smoothstep(.17,.82,n.y)*.89,blend);
            exposure*=mix(1.,smoothstep(.14,.79,cavity),blend);
          }
        }
        // Long karst flutes cross tilted sedimentary beds. Take the
        // gradient of a continuous channel so the lit lip and cavity
        // cannot slide apart as the sun moves. Integral repeat counts
        // keep both sides of the azimuth seam coherent.
        vec2 jointScale=vec2(13.,.0118);
        vec2 fissureUV=vec2(azimuth,point.y)*jointScale
            +vec2(.0103*fold+.004*vein+.0026*point.y*(broad-.43),.017*broad);
        float panelSlope=sin(6.283185*azimuth*17.+.43*fold);
        fissureUV.x+=.0029*panelSlope*point.y+.0044*sin(.94*point.y+5.*broad);
        vec2 fracture=textureGrad(grain,fissureUV,gradX*jointScale,gradY*jointScale).rg;
        vec2 seams=textureGrad(grain,2.*fissureUV+.0016*vein,
              2.*gradX*jointScale,2.*gradY*jointScale).rg;
        float flute=.69*fracture.x+.31*fold+.28*(seams.x-.5)+.164*(grit-.5);
        float hardRock=smoothstep(.27,.77,.56*fold+.44*forest+.25*(broad-.5));
        float karst=(1.-smoothstep(.39,.84,n.y))*smoothstep(.15,.62,band.x)*(.16+.84*hardRock);
        float gully=karst*(1.-smoothstep(.21,.56,flute));
        vec3 lateral=vec3(tangent.x,0.,tangent.y);
        float convex=clamp((seams.y-.5)*1.37+fracture.y-.5,-.73,.73);
        facet=normalize(facet+karst*convex*.69*(lateral-dot(lateral,facet)*facet));
        float lip=smoothstep(.44,.64,flute)*(1.-smoothstep(.64,.83,flute));
        float ledgeY=point.y*.43+.38*fold+dot(p,vec2(.047,-.072))+.067*seams.g;
        float ledgeAA=min(.48,fwidth(ledgeY));
        float shelfBand=1.-smoothstep(.016,.082+ledgeAA,abs(fract(ledgeY)-.43));
        shelfBand*=smoothstep(.26,.67,fracture.y)*(1.-2.*ledgeAA);
        exposure*=1.-.71*gully;
        cavity*=1.-.56*gully;
        canopy*=1.-.74*karst*smoothstep(.38,.74,flute);
        rock*=mix(vec3(.48,.54,.56),vec3(1.32,1.21,1.12),smoothstep(.18,.77,flute)*karst+(.58-.58*karst));
        rock*=(1.-.34*karst*shelfBand);
        rock+=vec3(.136,.119,.094)*karst*lip*(1.-wet)*exposure;
        float slopeLight=clamp(.091+.99*dot(facet,sunDir)+.11*(grit-.5),.0,1.)*exposure;
        leaf*=.69+.37*smoothstep(.21,.78,moss)+.25*slopeLight;
        leaf*=(.59+.63*forest)*(.78+.24*smoothstep(.38,.64,moss));
        // Fine stands break the waxy highlight on forested slopes.
        vec2 flake=vec2(208.,.239);
        vec2 fleck=textureGrad(grain,vec2(azimuth,point.y)*flake+.024*vec2(broad,fold),gradX*flake,gradY*flake).rg;
        leaf*=.45+.53*grit+.44*fleck.r;
        canopy=smoothstep(.05,.88,canopy+.26*(fleck.g-.5)+.14*(grit-.5));
        rock*=.71+.47*fleck.g+.11*grit;
        // Wet seams, flaked lips and moss sit on the same fissure field.
        float facing=1.-smoothstep(.15,.81,n.y);
        float seep=facing*smoothstep(.39,.72,fissure*.49+crevices*.37+.42*(1.-cavity));
        rock*=1.-seep*(.22+.31*wet);
        float lichen=seep*smoothstep(.48,.81,moss+.23*fleck.g);
        rock=mix(rock,vec3(.092,.128,.064),lichen*.63);
        // Broken vertical ribs drain onto darker patches of evergreen forest.
        vec2 runoff=vec2(azimuth*16.3+.002*point.y+.003*fold,point.y*.007);
        vec2 scars=textureGrad(grain,runoff,gradX*vec2(16.3,.007),gradY*vec2(16.3,.007)).rg;
        float splitFace=smoothstep(.32,.69,scars.x+.32*(fold-.5));
        rock*=mix(vec3(.64,.67,.69),vec3(1.16,1.1,1.),splitFace);
        float rainForest=smoothstep(.35,.86,.34*forest+.34*fold+.25*scars.y+.19*grit+.13*n.y);
        canopy=max(canopy,.89*rainForest*(1.-smoothstep(.54,1.,band.x))*(1.-.68*karst));
        canopy=max(canopy,.77*gully*(.39+.61*moss));
        // Tight scalloped forest margins reveal pale stone between stands.
        canopy=smoothstep(.083,.836,canopy+.18*(fleck.r-.5));
        leaf*=.72+.54*smoothstep(.19,.75,scars.y+.27*(grit-.5));
        leaf*=mix(vec3(.61,.76,.87),vec3(1.19,1.12,.86),fleck.g);
        // Resolve canopy clumps against the stone at long focal lengths.
        // Steeper walls reveal fractures where soil cannot accumulate.
        float tuft=smoothstep(.31,.69,fleck.r+.35*(moss-.5));
        leaf*=mix(.63,1.19,tuft);
        // A narrow discontinuous scree line below the limestone cap.
        float ledge=outcrop*(1.-smoothstep(.28,.61,canopy));
        rock*=1.+ledge*(.39*(grit-.5)-.21*seep+.26*exposure*max(.0,flute-.46));
        float forestRim=smoothstep(.44,.65,canopy)*(1.-smoothstep(.65,.85,canopy));
        leaf+=vec3(.034,.043,.009)*forestRim*tuft*exposure;
        vec3 pigment=mix(rock,leaf,canopy);
        // Snow collects on ledges. Steep flutes and exposed seams stay dark.
        float deposit=snowCatch(point,n.y+.12*(moss-.5)-.11*fissure,snowBed.z,.51*grit+.49*moss);
        pigment=mix(pigment,vec3(.79,.86,.95),deposit);
        pigment*=.61+.31*grit+.21*moss+.23*crevices;
        // Inclined limestone beds split along vertical joints. Filter at distance.
        float bed=st.y*1.51+.09*st.x+.57*broad+.14*vein;
        float cut=abs(fract(bed)-.5);
        float seam=(1.-smoothstep(.018,.12,cut))*(1.-smoothstep(.19,.64,fwidth(bed)));
        float ridgeFace=smoothstep(.13,.72,vein+.25*(crevices-.5));
        float shadow=(.29*seam+.26*fissure)*(1.-canopy)*(1.-deposit);
        pigment*=1.-shadow;
        pigment+=vec3(.069,.062,.046)*ridgeFace*(1.-canopy)*shelf;
        pigment*=.7+.56*moss+.29*(grit-.5);
        float valley=texture2D(grain,st*vec2(.0038,.0027)+broad*.004).r;
        float channelWet=smoothstep(.27,.72,1.-cavity+.18*fold)*(1.-deposit);
        pigment*=1.-channelWet*(.19+.22*wet);
        pigment=mix(pigment,leaf,.27*channelWet*lichen);
        float skyView=(.15+.85*cavity)*(.79+.21*skyAccess);
        vec3 fill=diffuseSky(facet)*skyView;
        // Sky occluded by a neighbouring face is partially replaced by
        // scattered light from the sunlit wall above the drainage channel.
        vec3 bedTint=mix(vec3(.34,.29,.24),vec3(.109,.186,.073),canopy);
        fill+=bedTint*(1.-cavity)*(.47*skyFill+.68*beam*sunlit*max(.0,-dot(facet,sunDir)));
        fill+=bankLightAt(facet)*(.08+.15*cavity)*(1.-smoothstep(.6,11.,point.y));
        fill+=skyFill*vec3(.058,.127,.148)*(1.-smoothstep(1.,10.,point.y))*(1.-n.y);
        vec3 c=pigment*(fill+beam*slopeLight*sunlit)*(1.-.31*wet);
        c*=mix(.57,1.17,smoothstep(.15,.84,valley))*(.61+.39*cavity);
        // Warm chips on the lip, colder cavities immediately below.
        // Preserve medium-frequency relief even on the sunless bank.
        float solid=(1.-canopy)*(1.-deposit);
        c+=solid*max(.0,rockPores)*(.114+.19*exposure)*(skyFill+beam*sunlit*.44);
        // Directional weathering runs down the slope rather than along UV seams.
        float bandPhase=point.y*2.17+dot(point.xz,vec2(.26,-.18))+1.37*valley+.46*fleck.r;
        float bedLine=(.5+.5*cos(bandPhase))*(1.-smoothstep(.32,2.1,fwidth(bandPhase)));
        float undercut=solid*bedLine*bedLine*(1.-smoothstep(.23,.86,abs(facet.y)));
        c*=1.-undercut*(.124+.116*wet);
        c+=solid*beam*sunlit*vec3(.033,.024,.014)*smoothstep(.53,.91,exposure)*bedLine;
        c*=mix(vec3(1.),vec3(.48,.59,.67),solid*seep);
        c*=.82+.29*fleck.r+.24*(fleck.g-.4);
        // Trees grow together in the gullies, interrupted by exposed ribs.
        // Restrain pale specular patches in the shaded mass of a ridge.
        float stand=smoothstep(.16,.78,forest+.31*(valley-.5)-.24*karst);
        float green=(1.-deposit)*(1.-autumn)*stand;
        c*=mix(vec3(1.),vec3(.65,.84,.75),green*(.56+.44*canopy));
        c*=.78+.22*skyAccess;
        c+=skyFill*vec3(.012,.021,.018)*canopy*(1.-sunlit);
        vec3 sight=normalize(point-cameraPosition);
        float alignment=clamp(dot(sight,sunDir),0.,1.);
        float rim=pow(alignment,5.);
        c+=beam*vec3(.076,.102,.029)*rim*canopy*exposure*sunlit*(1.-snow);
        // Thin highlights stay confined to exposed wet rock faces.
        vec3 halfAngle=normalize(sunDir-sight);
        float gloss=pow(max(0.,dot(facet,halfAngle)),mix(19.,46.,wet));
        c+=beam*sunlit*gloss*(.042+.38*wet)*(1.-canopy)*slopeLight;
        c+=flash*burstColor*pigment*.51;
        // A world-space inversion layer: wisps gather below saddles and
        // dissipate over sunlit summits. No camera-facing stripes.
        float vapour=texture2D(grain,p*.0017+vec2(.00026*uTime,.0)).r;
        float eddy=texture2D(grain,p*.0047+vec2(.00031*uTime,.0031*point.y)).r;
        float belt=point.y-(.88+3.16*vapour+1.17*eddy+.79*band.y);
        float inversion=exp(-.22*belt*belt)*(.036+.39*haze+.087*sunset);
        float hollow=1.-smoothstep(.12,.76,band.x);
        float mist=(.028+.14*vapour)*hollow*(1.-.64*optics.w)+inversion*(.42+.58*eddy);
        mist+=.072*band.y+.05*(1.-cavity)*hollow;
        // Leave ridge tops clear and separate the forested foothills with
        // low scatter. Keep silhouettes legible in overcast light.
        mist+=.089*hollow*(.32+.68*eddy)*(1.-uNight);
        float lowFog=exp(-max(.0,point.y-1.6)*.157);
        mist+=lowFog*(.052+.22*band.y+.17*haze)*(.43+.72*eddy);
        c+=beam*pow(alignment,26.)*inversion*sunlit*(.146+.46*eddy);
        gl_FragColor=vec4(airPath(c,point,mist),1.);
      }`});
  // The base terrain carries its own horizon, no extra vertex stream.
  m.defaultAttributeValues.foundation=[0,0,0];
  return m;
}
