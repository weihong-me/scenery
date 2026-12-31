import {ridgeTrees} from './ridge-trees.js';
// Pure expansion of the topography. Also runs on the main thread if the
// host browser blocks module workers. Indices are not duplicated until upload.
export function expandSurvey(raw){
  const [N,M]=new Uint32Array(raw,0,2),count=N*M;
  if(N!==4096||M!==160||raw.byteLength!==8+count*8)throw Error('Relief data');
  const dat=new Uint8Array(raw,8,count*7);
  const offset=new Int8Array(raw,8+count*7,count);
  // Classify the actual visible horizon in every direction. Work in slope,
  // including the change in perspective between low and raised viewpoints.
  const fine=new Uint8Array(count),crest=new Uint8Array(count);
  const h=k=>(dat[k*7]+256*dat[k*7+1])*.001-1;
  const pitch=101/(M-1);
  const next=k=>k%N===N-1?k-N+1:k+1;
  const prev=k=>k%N?k-1:k+N-1;
  for(let i=0;i<N;i++){
    for(const eye of [0,7.5]){
      let top=-Infinity;
      for(let j=0,k=i;j<M;j++,k+=N)top=Math.max(top,(h(k)-eye)/(70+pitch*j));
      for(let j=4,k=i+4*N;j<M;j++,k+=N){
        const delta=top*(70+pitch*j)+eye-h(k);
        if(delta>.34)continue;
        crest[k]=1;
        for(let y=-2;y<=1&&j+y<M-1;y++){
          const left=prev(k)+y*N,right=k+y*N;
          fine[left]=fine[right]=1;
          fine[prev(left)]=fine[next(right)]=1;
        }
      }
    }
  }
  // Adjacent patches share all vertices along their boundaries. A four by
  // two curved patch meets the coarser mesh through one watertight fan.
  const along=new Uint32Array(count),across=new Uint32Array(count),center=new Uint32Array(count);
  let total=count;
  for(let k=0;k<count;k++){
    if(fine[k]||fine[k-N]){along[k]=total;total+=3}
    if(fine[k]||fine[prev(k)])across[k]=total++;
  }
  for(let k=0;k<count-N;k++){
    if(fine[k]){center[k]=total;total+=3}
    else if(along[k]||along[k+N]||across[k]||across[next(k)])center[k]=total++;
  }
  const pos=new Float32Array(total*3),illum=new Uint8Array(total*3),zone=new Float32Array(total*2);
  const sectors=()=>Array.from({length:48},()=>[]);
  const arcs=sectors();
  const put=(k,i,j,y)=>{
    // Follow the baked radial relief through all subdivisions. Interpolate
    // the same four vertices at each shared edge to keep the ridge closed.
    const column=Math.floor(i),row=Math.floor(j),top=row*N+column;
    const low=Math.min(M-1,row+1)*N+column,t=i-column;
    const a=2*Math.PI*i/N;
    const da=offset[top]+(offset[next(top)]-offset[top])*t;
    const db=offset[low]+(offset[next(low)]-offset[low])*t;
    const r=70+pitch*j+.00132*(da+(db-da)*(j-row));
    pos[3*k]=-Math.sin(a)*r;pos[3*k+1]=y;pos[3*k+2]=-Math.cos(a)*r;
  };
  for(let k=0;k<count;k++){
    const b=7*k;
    put(k,k%N,Math.floor(k/N),h(k));
    zone[2*k]=dat[b+2]/255;zone[2*k+1]=dat[b+3]/255;
    illum[3*k]=dat[b+4];illum[3*k+1]=dat[b+5];illum[3*k+2]=dat[b+6];
  }
  function morph(p,a,b,t){
    for(let j=0;j<2;j++)zone[p*2+j]=zone[a*2+j]*(1-t)+zone[b*2+j]*t;
    for(let j=0;j<3;j++)illum[p*3+j]=Math.round(illum[a*3+j]*(1-t)+illum[b*3+j]*t);
  }
  function cubic(a,b,c,d,t){
    // Limit overshoot at the tops of narrow pinnacles.
    const y=b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*b-a-3*c+d)));
    return Math.max(Math.min(b,c)-.08,Math.min(Math.max(b,c)+.08,y));
  }
  function middle(k){
    return cubic(h(k-N),h(k),h(k+N),h(k+2*N<count?k+2*N:k+N),.5);
  }
  for(let k=0;k<count;k++){
    const i=k%N,j=Math.floor(k/N),b=next(k);
    if(along[k])for(let v=1;v<=3;v++){
      const t=v*.25,p=along[k]+v-1;
      put(p,i+t,j,cubic(h(prev(k)),h(k),h(b),h(next(b)),t));
      morph(p,k,b,t);
    }
    if(across[k]){
      put(across[k],i,j+.5,middle(k));morph(across[k],k,k+N,.5);
    }
  }
  for(let i=0;i<N;i++){
    const bucket=arcs[Math.floor(i*48/N)];
    const quad=(a,b,c,d)=>bucket.push(a,b,c,b,d,c);
    for(let j=0;j<M-1;j++){
      const a=j*N+i,b=next(a),c=a+N,d=b+N,o=center[a];
      if(!o){quad(a,c,b,d);continue}
      if(fine[a]){
        let top=a,mid=across[a],bottom=c;
        const y0=middle(prev(a)),y1=middle(a),y2=middle(b),y3=middle(next(b));
        for(let v=0;v<4;v++){
          const right=v===3,end=right?b:along[a]+v;
          const edge=right?across[b]:o+v,foot=right?d:along[c]+v;
          if(!right){
            const t=(v+1)*.25;
            put(edge,i+t,j+.5,cubic(y0,y1,y2,y3,t));
            morph(edge,end,foot,.5);
          }
          quad(top,mid,end,edge);quad(mid,bottom,edge,foot);
          top=end;mid=edge;bottom=foot;
        }
      }else{
        const ring=[a];
        if(across[a])ring.push(across[a]);
        ring.push(c);
        if(along[c])ring.push(along[c],along[c]+1,along[c]+2);
        ring.push(d);
        if(across[b])ring.push(across[b]);
        ring.push(b);
        if(along[a])ring.push(along[a]+2,along[a]+1,along[a]);
        put(o,i+.5,j+.5,.25*(h(a)+h(b)+h(c)+h(d)));morph(o,c,b,.5);
        for(let j=0;j<ring.length;j++)bucket.push(o,ring[j],ring[(j+1)%ring.length]);
      }
    }
  }

  // Accumulate area-weighted normals only once per physical triangle.
  const normal=new Float32Array(3*total);
  for(const sector of arcs){
    for(let j=0;j<sector.length;j+=3){
      const a=3*sector[j],b=3*sector[j+1],c=3*sector[j+2];
      const x=pos[b]-pos[a],y=pos[b+1]-pos[a+1],z=pos[b+2]-pos[a+2];
      const u=pos[c]-pos[a],v=pos[c+1]-pos[a+1],w=pos[c+2]-pos[a+2];
      const dx=y*w-z*v,dy=z*u-x*w,dz=x*v-y*u;
      normal[a]+=dx;normal[a+1]+=dy;normal[a+2]+=dz;
      normal[b]+=dx;normal[b+1]+=dy;normal[b+2]+=dz;
      normal[c]+=dx;normal[c+1]+=dy;normal[c+2]+=dz;
    }
  }
  for(let j=0;j<normal.length;j+=3){
    const x=normal[j],y=normal[j+1],z=normal[j+2];
    const inv=1/Math.sqrt(x*x+y*y+z*z);
    normal[j]*=inv;normal[j+1]*=inv;normal[j+2]*=inv;
  }
  // Sparse understory against the bare ledges, taller crowns down in ravines.
  const st=sectors(),P=[],Z=[],V=[],T=[],A=[];
  let seed=713;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let k=N;k<count-N;k++){
    if(zone[2*k+1]<.36||rand()>.38*zone[2*k+1])continue;
    const x=pos[3*k],y=pos[3*k+1],z=pos[3*k+2];
    if(y<.42)continue;
    const a=2*Math.PI*(k%N)/N+.83*(rand()-.5),id=rand()*16|0;
    const lee=.5+.27*Math.sin(.81*x+.22*z+.36*Math.cos(y))+.22*Math.cos(1.33*y-.47*z);
    // Terrain-anchored gaps and clumps, with mature crowns following
    // sheltered channels. Reuse the six vertices of the base crown.
    const stand=.5+.26*Math.sin(.381*x+.152*z+.053*y)+.22*Math.cos(.211*z-.426*y);
    const pocket=zone[k*2+1]*(.45+.55*stand);
    const h=(.22+.69*rand()**2+.18*zone[2*k])*(.74+.59*lee)*(.79+.66*pocket);
    const w=h*(.38+.26*rand()+.19*(1-lee)),o=P.length/3;
    const group=st[Math.floor(k%N*48/N)];
    // A stratum of bent, asymmetric crowns grows above the low scrub.
    // Two joined lobes use the same trunk and lean, with independent tips.
    // Vary them in clumps, as a single generation of trees occupies a ledge.
    const i=k%N;
    if(i>125&&i<1970&&y>2.1&&h>.58&&
       Math.sin(2.61*x+.73*z)+Math.cos(.86*z-1.43*y)+1.2*zone[2*k]>.75){
      const co=Math.cos(a),si=Math.sin(a);
      const lift=.63+.42*lee+.38*Math.cos(3.47*x+1.68*z);
      const skew=.29*Math.sin(7.37*x-3.49*z);
      const shoot=(cx,cz,span,high,sag,bit)=>{
        // A folded half-crown exposes the UV centre as a vertical cut
        // even with a feathered perimeter. Keep both flanks facing the
        // full 26 m camera envelope, including reflected views.
        const radial=2*Math.PI*i/N;
        const face=bit?radial+.42+.39*(a-radial):a;
        const start=P.length/3,U=Math.cos(face),W=Math.sin(face);
        const taper=bit?.19-.12*skew:.27+.21*skew;
        for(let t=0;t<2;t++)for(let j=-1;j<=1;j++){
          const width=span*(1.-t*taper);
          const d=width*j+span*t*(.53*skew+(bit?.14:-.075));
          const depth=width*(j===0?.58:.07);
          const y0=y+high*(-.31+t*(1.04+sag*j-.136*Math.abs(j)));
          P.push(cx+U*d+W*depth,y0,cz-W*d+U*depth);
          T.push(.5+.5*j,t,(id+bit*7)%16);
          Z.push(zone[2*k]*(t?.99:.77),zone[2*k+1]);
          V.push(illum[3*k],illum[3*k+1],illum[3*k+2]);
          A.push(normal[3*k]+.52*U*j,normal[3*k+1]+.69*t,normal[3*k+2]-.52*W*j);
        }
        for(let q=start;q<start+2;q++)group.push(q,q+1,q+3,q+3,q+1,q+4);
      };
      shoot(x,z,w*1.26,h*(.88+.51*lift),skew*.52,0);
      if(lift>1.08)shoot(x+w*co*.46,z-w*si*.46,w*.87,h*.87,-skew*.54,1);
      // An exposed crown breaks into a few unequal shoots instead of
      // terminating in one symmetric tip. These use the existing atlas,
      // draw list and light probes, only along the recorded skyline.
      if(crest[k]&&h>.73){
        const radial=2*Math.PI*i/N,seed=Math.sin(43*x+31*z);
        const wind=seed<0?-1:1;
        for(let n=0;n<2;n++){
          const size=n===0?.36+.091*seed:.28-.062*seed;
          const lateral=w*(n===0?.685:-.56)*wind;
          const C=Math.cos(radial),S=Math.sin(radial),start=P.length/3;
          const fork=h*(n===0?.27+.16*lift:.356+.087*lee);
          const tall=h*size*(n===0?1.29:1.06);
          const twig=w*size*(1.16+.22*skew);
          for(let t=0;t<2;t++)for(let j=-1;j<=1;j++){
            const d=lateral*(.69+.42*t)+twig*(j+.27*t*skew);
            const front=twig*(.44-.275*j*j+.16*seed);
            P.push(x+C*d+S*front,y+fork+tall*(t*(1.-.19*j*j+.131*j*seed)-.41),z-S*d+C*front);
            T.push(.5+.5*j,t,(id+5+n*4)%16);
            Z.push(zone[2*k]*(.82+.18*t),zone[2*k+1]);
            V.push(illum[3*k],illum[3*k+1],illum[3*k+2]);
            A.push(normal[3*k]+.63*C*j,normal[3*k+1]+.63*t,normal[3*k+2]-.63*S*j);
          }
          for(let q=start;q<start+2;q++)group.push(q,q+1,q+3,q+3,q+1,q+4);
        }
      }
      continue;
    }
    // The bent front of an understorey tree has three distinct depths.
    // A leeward crown climbs out of the slope and opens towards its sky.
    const U=Math.cos(a),W=Math.sin(a);
    const vigour=Math.sin(x*4.417+z*3.177-y*6.283);
    const drift=.39*vigour+.137*Math.cos(z*2.67-y*1.19);
    const width=w*(.86+.22*vigour+.21*stand);
    for(let t=0;t<2;t++)for(let side=-1;side<=1;side++){
      const lateral=width*(side+drift*t);
      const depth=width*(side===0?.61+.16*vigour:.05+.17*side*vigour);
      P.push(x+lateral*U+W*depth,y+h*(t*(1.09+.21*drift*side-.14*side*side)-.34),z-lateral*W+U*depth);
      T.push(.5+.5*side*(vigour<-.14?-1:1),t,id);
      Z.push(zone[2*k]*(.74+.26*t),zone[2*k+1]);
      V.push(illum[3*k],illum[3*k+1],illum[3*k+2]);
      A.push(normal[3*k]+.71*U*side+.23*W,normal[3*k+1]+.62*t,normal[3*k+2]-.71*W*side+.23*U);
    }
    for(let q=o;q<=o+1;q++)group.push(q,q+1,q+3,q+3,q+1,q+4);
  }
  // A separate layer of low shrubs follows the actual skyline. Their
  // crowns have projecting centres and swept tips rather than a flat
  // outline. The lowest edge is buried in the supporting ledge.
  const rockSeed=seed;
  for(let k=4*N;k<count;k++){
    if(!crest[k]||pos[k*3+1]<2.5)continue;
    const i=k%N,a=2*Math.PI*i/N,soil=zone[2*k+1];
    const x=pos[3*k],y=pos[3*k+1],z=pos[3*k+2];
    const cluster=.51+.24*Math.sin(1.83*x+.79*z)+.17*Math.cos(.52*x+1.84*y)+.13*Math.cos(3.7*z);
    if(rand()>.35+.4*soil+.47*cluster)continue;
    const countBush=cluster>.57&&rand()<.5?2:1;
    const height=(.063+.31*rand()**2)*(.57+.73*soil+.49*cluster);
    for(let q=0;q<countBush;q++){
      const size=height*(q?.76:1),angle=a+(q?.51:.0)+(q?.38:.69)*(rand()-.5);
      const width=size*(.43+.44*rand()),slant=size*(rand()-.5)*.59;
      const tile=Math.floor(rand()*16),base=P.length/3;
      const X=Math.cos(angle),dZ=-Math.sin(angle),crown=Math.min(.49*width,size*(.18+.21*rand()));
      for(let t=0;t<2;t++)for(let w=-1;w<=1;w++){
        const span=w*width+slant*t;
        const forward=q*width*.15+(w===0?crown:.0);
        P.push(x+X*span-dZ*forward,y+size*(t*(w===0?1.13:.94)-.36),z+dZ*span+X*forward);
        T.push((w+1)*.5,t,tile);
        Z.push(zone[2*k],soil);
        V.push(illum[3*k],illum[3*k+1],illum[3*k+2]);
        A.push(normal[3*k]+.29*X*w,normal[3*k+1]+.49*t,normal[3*k+2]+.29*dZ*w);
      }
      st[Math.floor(i*48/N)].push(base,base+1,base+3,base+3,base+1,base+4,
        base+1,base+2,base+4,base+4,base+2,base+5);
    }
  }
  // Colonies of stunted broadleaf trees root in the pockets between
  // Survey points. Each shell has an embedded skirt, and three unequal
  // crowns share one trunk. The top turns towards the local sky opening.
  const island=()=>{
    for(let j=10;j<Math.min(M-1,113);j++)for(let i=183;i<1825;i++){
      const k=j*N+i;
      const up=normal[k*3+1],soil=zone[k*2+1],y=pos[3*k+1];
      if(y<1.88||up<.18||soil<.16)continue;
      const x=pos[k*3],z=pos[k*3+2];
      const colony=.5+.24*Math.sin(.99*x+.42*z+.74*y)+.18*Math.cos(x*.42-1.17*z+.24*y)+.13*Math.sin(1.6*y-.37*x);
      const ledge=(1.22-up)*soil;
      if(rand()>.38*ledge*colony)continue;
      const bucket=st[Math.floor(i*48/N)];
      const radius=(.12+.22*rand()+.22*colony)*(.71+.42*soil);
      const tilt=(rand()-.5)*.87;
      const aspect=2*Math.PI*i/N+tilt;
      const X=Math.cos(aspect),tangentZ=-Math.sin(aspect);
      for(let h=0;h<3;h++){
        const span=radius*(h===0?1:.31+.43*rand());
        const turn=h===0?aspect:aspect-.52*tilt+(h===1?-.55:.52);
        const C=Math.cos(turn),S=Math.sin(turn);
        const t=h===0?0:(h===2?-1:1)*radius*(.39+.56*rand());
        const base=P.length/3,id=rand()*16|0;
        const height=span*(1.17+.64*rand());
        const lean=(rand()-.5)*.57;
        const dip=rand()*.32;
        for(let row=0;row<=2;row++){
          for(let col=-1;col<=1;col++){
            const u=col*span*(row===2?.69:1)+lean*row*span*.56;
            const depth=span*(.42-.32*col*col+.16*row);
            const v=row*.5;
            P.push(x+t*X+C*u+depth*S+.128*normal[3*k],
              y+height*(v-.29+dip*col*v-.15*col*col*v)+.032,
              z+t*tangentZ-S*u+depth*C+.128*normal[3*k+2]);
            T.push(.5+.5*col,v,id);
            Z.push(zone[k*2]*(.68+.31*v),soil);
            A.push(.36*normal[3*k]+.81*C*col+S,.18+v*1.3,.36*normal[3*k+2]-.81*S*col+C);
            V.push(illum[3*k],illum[3*k+1],illum[3*k+2]);
          }
        }
        for(const q of [base,base+1,base+3,base+4])bucket.push(q,q+1,q+3,q+3,q+1,q+4);
      }
    }
  };
  island();
  // A sparse overstorey of actual forks above the atlas scrub. Preserve
  // survey seeds for the rock pass. Sample from the surveyed top rather
  // than spacing trees along a regular row at a constant radius.
  const woodyStart=P.length/3;
  const used=new Set(),habits=new Uint16Array(6);
  const frontSlope=new Float32Array(N);
  for(let k=6*N;k<count-N;k++){
    const i=k%N;
    if(i<86||i>2163)continue;
    const distance=70+pitch*Math.floor(k/N),elevation=(pos[3*k+1]-2.2)/distance;
    if(elevation<frontSlope[i]-1.41/distance)continue;
    frontSlope[i]=Math.max(frontSlope[i],elevation);
    const soil=zone[2*k+1],up=normal[3*k+1];
    if(soil<.275||up<.13||pos[3*k+1]<2.63)continue;
    const x=pos[3*k],y=pos[3*k+1],z=pos[3*k+2];
    const hollow=.5+.26*Math.sin(.42*x+.76*z)+.24*Math.sin(.91*y-.38*z-.23*x);
    const rim=crest[k];
    if(!rim&&(k>83*N||hollow<.29||soil<.46))continue;
    if(rand()>(rim?.075:.007)*(.61+.66*hollow)*soil)continue;
    const bed=(Math.floor((x+.64)/1.43)+154)*379+Math.floor((z+.31)/1.43);
    if(used.has(bed))continue;
    used.add(bed);
    const habit=2*(rand()*3|0)+(hollow+.23*rand()>.655&&up>.41?1:0);
    const [wood,vertices]=ridgeTrees[habit];
    habits[habit]++;
    const height=(.97+1.07*rand()**.76)*(.87+.31*hollow)*(rim?.84:1.);
    const size=.001*height,span=size*(.76+.38*rand()),root=P.length/3;
    const a=2*Math.PI*i/N+(rand()-.5)*.29;
    const C=Math.cos(a),S=Math.sin(a),bin=st[Math.floor(i*48/N)];
    const tint=rand()*16|0;
    for(let j=0;j<vertices.length/3;j++){
      const dx=vertices[j*3]*span,dz=vertices[j*3+2]*span,h=vertices[j*3+1]*size;
      P.push(x+C*dx+S*dz,y-.039+h,z-S*dx+C*dz);
      const column=j%3-1;
      const bark=j<wood,f= Math.floor((j-wood)%9/3)*.5;
      if(bark){
        T.push(j%3*.5,h,32);
        const X=Math.cos(j*2.0943951),Y=Math.sin(j*2.0943951);
        A.push(C*X+S*Y,.2,-S*X+C*Y);
        if(!(j%6))for(let s=0;s<3;s++){
          const u=root+j+s,v=root+j+(s+1)%3;
          bin.push(u,v,u+3,v,v+3,u+3);
        }
      }else{
        T.push(.5+.5*column,f,16+(tint+7*Math.floor((j-wood)/9))%16);
        A.push(C*column*.88+S*.64,.27+f*.95,-S*column*.88+C*.64);
        if((j-wood)%9===0)for(const n of [0,1,3,4]){
          const q=root+j+n;
          bin.push(q,q+1,q+3,q+3,q+1,q+4);
        }
      }
      Z.push(zone[2*k]*(.68+.32*Math.min(1,h/height)),soil);
      V.push(illum[3*k],illum[3*k+1],illum[3*k+2]);
    }
  }
  seed=rockSeed;
  const typed=buckets=>buckets.map(bucket=>new Uint32Array(bucket));
  return {N,M,seed,woodyStart,habits,pos,zone,illum,normal,arcs:typed(arcs),st:typed(st),P:new Float32Array(P),
    Z:new Float32Array(Z),V:new Uint8Array(V),T:new Float32Array(T),A:new Float32Array(A)};
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
  self.onmessage=event=>{
    const payload=expandSurvey(event.data);
    const buffers=Object.values(payload).flat().filter(ArrayBuffer.isView).map(v=>v.buffer);
    self.postMessage(payload,buffers);
  };
}
