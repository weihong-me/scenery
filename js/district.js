import {airShader} from './daylight.js';
import * as THREE from 'three';

// Buildings stand around the vehicle, in a common frame with the lake and rail line.
// Batch all the solid faces in one draw. The same mesh goes into the lake pass.
export function district(city,u,dispose,m=districtMaterial(city,u),terrace,ceramics){
  const pos=[],info=[],uv=[],sectors=32;
  // Spatial bins keep the lighting bake local to each street. Sample the
  // actual buildings and luminous surfaces instead of random dark patches.
  const bins=new Map();
  function source(x,y,z,r,wall,red,green,blue){
    const X=cx+co*x+si*z,Z=cz-si*x+co*z;
    const key=Math.floor(X/7)*128+Math.floor(Z/7);
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push({X,y,Z,r,wall,red,green,blue});
  }
  const arcs=Array.from({length:sectors},()=>[]);
  let seed=city?478:137;
  const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const {cos,sin,PI}=Math;
  let cx,cz,co,si,id,roomTone;
  // Keep the unvisited bank as an exterior shell for probes and shadows.
  // Includes the two end stops, the widest aspect and the wish camera.
  function onSet(){
    const angle=(Math.atan2(-cx,-cz)+2*PI)%(2*PI);
    return angle<3.51||angle>5.89;
  }
  // The horizontal coordinate of glass counts whole bays. Number the
  // perimeter once on a representative floor so twisting or tapering a wall
  // never resets a tenant's windows at each vertical or horizontal seam.
  const density=()=>3.24+3.08*((id*5.37)%1)+.74*id;
  function perimeter(n,point,first=0){
    const run=[];
    let a=point(0);
    for(let j=0;j<n;j++){
      const b=point(j+1);
      const last=first+Math.max(2,Math.round(density()*Math.hypot(b[0]-a[0],b[2]-a[2])));
      run.push([first,last]);
      a=b;first=last;
    }
    return run;
  }
  function face(a,b,c,d,kind,w=1,h=1,run=null){
    const n=pos.length/3;
    for(const [x,y,z] of [a,b,c,d]){
      pos.push(cx+co*x+si*z,y,cz-si*x+co*z);
      info.push(kind,kind>=12?roomTone:id);
    }
    if(kind===5){
      const first=run?run[0]:Math.round((a[0]+a[2])*density())+(a[0]===b[0]?a[0]>0?81:-81:0);
      const last=run?run[1]:first+Math.max(1,Math.round(w*density()));
      const key=Math.round(cx*13+cz*41+id*97)&255;
      uv.push(first,key,last,key,last,key,first,key);
    }else if((kind===1||kind===9)&&run){
      const [x,y]=run;
      uv.push(x,y,x+w,y,x+w,y+h,x,y+h);
    }else if(kind===0){
      // Offset aligned timber bays by wall and by storey, including
      // opposite faces of the same pagoda.
      const tiles=1.04+.93*id;
      const offset=Math.round(cx*7+cz*5+a[0]*3+a[2]*11+a[1]*13)&127;
      const start=offset/tiles,end=start+w;
      uv.push(start,0,end,0,end,h,start,h);
    }else uv.push(0,0,w,0,w,h,0,h);
    // Sample the actual luminous strips and shopfronts once during the
    // existing vertex bake. Narrow mullions do not get their own emitters.
    if(kind===6||kind===8||kind===0){
      const width=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      if(width>(city?.76:1.45)){
        const x=(a[0]+c[0])*.5,y=(a[1]+c[1])*.5,z=(a[2]+c[2])*.5;
        const reach=Math.min(2.34,.54*width);
        if(kind===0)source(x,y,z,reach,0,.146,.063,.014);
        else{
          const t=Math.min(1,Math.max(0,(id-.31)/.53));
          source(x,y,z,reach,0,.017+.106*t,.088-.065*t,.115-.054*t);
        }
      }
    }
    // Keep the whole building in one azimuth sector, including overhangs.
    const sector=Math.floor((Math.atan2(-cx,-cz)/(2*PI)+1)*sectors)%sectors;
    arcs[sector].push(n,n+1,n+2,n,n+2,n+3);
    // Keep these parts in the opaque district so an actual shade, reveal
    // or railing also occludes the sky rays in the offline light bake.
    if(kind===0||kind===5)joinery(a,b,c,d,w,kind===5);
  }

  function joinery(a,b,c,d,w,modern){
    if(!onSet())return;
    const dx=b[0]-a[0],dz=b[2]-a[2],span=Math.hypot(dx,dz);
    const y0=Math.max(a[1],b[1]),y1=Math.min(c[1],d[1]);
    if(dx<.38*span||span<(modern?.53:1.1)||y1-y0<(modern?.72:.57))return;
    const salt=Math.abs(Math.sin(cx*7.1+cz*2.87+a[0]*4.6+a[1]*5.7));
    const style=(id*13.87+Math.abs(cx*.27+cz*.196))%1;
    // Evaluate on both edges, including taper, twist and slanted crowns.
    function at(x,y,z){
      const l=(y-a[1])/(d[1]-a[1]),r=(y-b[1])/(c[1]-b[1]);
      const ax=a[0]+(d[0]-a[0])*l,az=a[2]+(d[2]-a[2])*l;
      const vx=b[0]+(c[0]-b[0])*r-ax,vz=b[2]+(c[2]-b[2])*r-az;
      const scale=z/Math.max(.001,Math.hypot(vx,vz));
      return [ax+x*vx-vz*scale,y,az+x*vz+vx*scale];
    }
    const strip=(l,r,y,h,z,k=modern?7:2)=>face(at(l,y,z),at(r,y,z),at(r,y+h,z),at(l,y+h,z),k,span*(r-l),h);
    const sill=(l,r,y,reach,thick)=>{
      face(at(l,y,.001),at(r,y,.001),at(r,y,reach),at(l,y,reach),modern?7:2,span*(r-l),reach);
      strip(l,r,y-thick,thick,reach);
    };
    if(!modern){
      const bays=Math.round(w*(1.04+.93*id));
      if(bays<2||bays>15)return;
      const floor=1/1.12;
      for(let level=0;y0+level*floor+.54<y1;level++){
        const base=y0+level*floor,t=Math.min(y1-.049,base+.794);
        const shelf=base+.167,high=t-shelf;
        const terrace=level>0&&span>2.46&&style>.51;
        const reach=terrace?.244:.07+.05*style;
        sill(.018,.982,shelf,reach,.033);
        // A real window reveal with a projecting transom. The end
        // walls take the same sun and ambient occlusion as the cafe below.
        const deep=style>.35&&salt<.73&&span>2.05;
        const over=deep?.195+.176*style:.095;
        const head=t-.023;
        if(high>.39){
          const slope=over*(.17+.16*salt);
          const finish=style>.51?1:2;
          face(at(.007,head,.024),at(.993,head,.024),at(.993,head-slope,over),at(.007,head-slope,over),finish,span,over);
          strip(.007,.993,head-slope-.034,.035,over);
          for(let j=0;j<=bays;j++){
            const u=.018+.964*j/bays;
            const dx=(.014+.013*salt)/span;
            const reach=(j===0||j===bays||j%3===0)?.086:.043;
            face(at(u-dx,shelf,.001),at(u-dx,shelf,reach),at(u-dx,head,reach),at(u-dx,head,.001),2,reach,high);
            strip(u-dx,u+dx,shelf,head-shelf,reach);
            if(deep&&j%2===0)face(at(u,shelf+.54*high,.035),at(u,head-slope-.045,over*.86),at(u,head-slope,over*.86),at(u,shelf+.66*high,.035),2,over,.065);
          }
          // An upper lattice, lowered screen, or fully open shop bay.
          // The row follows the house's plan, with individually set leaves.
          for(let j=0;j<bays;j++){
            const l=(j+.084)/bays,r=(j+.916)/bays;
            const draw=.5+.5*sin(j*3.71+style*61+salt*7.3+level*3);
            if(draw<.23&&style<.82){
              const h=high*(.24+.48*salt+.08*draw);
              strip(l,r,head-h,h,.038,11);
              strip(l-.012,r+.012,head-h,.026,.058);
            }else if(style>.39&&draw>.5){
              const bar=head-.161*high;
              strip(l,r,bar,.019,.017);
              for(const sign of [-1,1]){
                const x=(l+r)*.5+sign*.17/bays,dx=.009/span;
                face(at(x-dx,bar,.021),at(x+dx,bar,.021),at(x+sign*.134/bays+dx,head,.021),at(x+sign*.134/bays-dx,head,.021),2,.018,.12);
              }
            }
          }
        }

        if(terrace){
          strip(.018,.982,shelf+.213,.027,reach-.016);
          strip(.018,.982,shelf+.047,.045,reach-.016);
          for(let j=0;j<bays*2;j++){
            const x=(j+.5)/(bays*2);
            strip(x-.013/span,x+.013/span,shelf,.22,reach-.02);
          }
        }
        // Folding pairs on some windows, one solid leaf in the shadow of
        // the other. Leave the shop doors on inhabited floors unobstructed.
        for(let j=0;j<bays;j++){
          const phase=.5+.5*sin(23.32*(j+1)+7.79*level+salt*12.+style*20.);
          if(phase<.42||terrace&&phase<.83)continue;
          const left=j/bays,right=(j+1)/bays;
          if(style<.27&&phase>.73){
            // Light stucco firebreak between adjacent rows of casements.
            strip(left+.01/bays,right-.01/bays,shelf,.97*high,.025,11);
            continue;
          }
          const k=phase>.86?2:1;
          for(let i=0;i<k;i++){
            const sign=i===0?1:-1;
            const hinge=(sign>0?left:right)+sign*.079/bays;
            const end=hinge+sign*(.028+.201*phase)/bays;
            const depth=.082+.136*(1-phase);
            face(at(hinge,shelf,.011),at(end,shelf,depth),at(end,t,depth),at(hinge,t,.011),2,.18,high);
            strip(end-.012/span,end+.012/span,shelf,high,depth+.003);
          }
        }
      }
      return;
    }
    // Office sun-breakers run continuously past storeys. Recessed sky
    // terraces sit on actual slab elevations rather than at each mesh seam.
    const floor=1/(2.94+1.18*((7.1*id)%1));
    const lo=Math.ceil((y0+.055)/floor),hi=Math.floor((y1-.31)/floor);
    if(hi<lo)return;
    const stride=7+Math.floor(style*11);
    const offset=Math.floor((1+sin(cx*2.4+cz))*.49*stride);
    for(let k=lo;k<=hi;k++){
      if((k+offset)%stride!==0)continue;
      const y=k*floor,reach=.102+.164*style;
      const garden=style>.45&&salt>.31;
      sill(.003,.997,y,reach,.039);
      if(garden){
        strip(.003,.997,y+.087,.016,reach-.012);
        const sections=Math.max(1,Math.ceil(span/.71));
        for(let j=0;j<sections;j++){
          const l=j/sections,r=(j+1)/sections;
          strip(l+.031/sections,r-.048/sections,y,.132+.16*salt,reach-.059,10);
          strip(l+.028/sections,r-.046/sections,y,.059,reach-.043);
        }
      }else if(style<.21)strip(.024,.97,y-.021,.008,reach+.005,8);
    }
    if(style<.35||salt<.19)return;
    const count=Math.max(1,Math.round(span/(.61+style*.55)));
    for(let j=0;j<count;j++){
      const x=(j+.11)/count,step=.044/span;
      const out=.068+.091*style;
      face(at(x,y0,0),at(x,y0,out),at(x,y1,out),at(x,y1,0),7,out,y1-y0);
      strip(x,x+step,y0,y1-y0,out);
      face(at(x+step,y0,0),at(x+step,y0,out),at(x+step,y1,out),at(x+step,y1,0),7,out,y1-y0);
    }
  }
  // Recessed rooms, upper galleries and connected back rooms. The shell is
  // appended last so depth testing and premultiplied glazing work inside
  // the existing opaque batch, including when the lake camera is reflected.
  const glazed=[];
  function furnish(a,b,c,d,storey,level,parts,extra=[]){
    if(!onSet())return;
    const floors=[level,...extra];
    for(let i=floors.length-1;i>=0;i--)interior(a,b,c,d,storey,floors[i],parts);
    glazed.push([pos.length/3,floors.map(k=>k+1)]);
  }
  function interior(a,b,c,d,storey,level,parts){
    const base=city?0:a[1];
    const sample=(p,q,y)=>{
      const f=(y-p[1])/(q[1]-p[1]);
      return [p[0]+(q[0]-p[0])*f,y,p[2]+(q[2]-p[2])*f];
    };
    const at=(x,y,z)=>{
      const h=base+(level+y)*storey;
      const l=sample(a,d,h),r=sample(b,c,h);
      const dx=r[0]-l[0],dz=r[2]-l[2],inv=z/Math.hypot(dx,dz);
      return [l[0]+x*dx+dz*inv,h,l[2]+x*dz-dx*inv];
    };
    const phase=.5+.5*sin(cx*17.51+cz*7.32+level*4.31+a[0]*6.7);
    const reach=city?storey*(1.26+.53*phase):.63+.17*phase;
    for(let j=0;j<parts;j++){
      const q=.5+.5*cos(phase*9.1+j*2.73);
      // A single lamp colour for the entire room, shared by the counter,
      // partition and walls even where a floor straddles a height band.
      roomTone=.29*phase+.71*q;
      const pt=(x,y,z)=>at((j+x)/parts,y,(city?.027:.013)+z*reach);
      const wall=(x1,x2,y1,y2,z,style)=>face(pt(x1,y1,z),pt(x2,y1,z),pt(x2,y2,z),pt(x1,y2,z),style);
      const slab=(x1,x2,y,z,t,style)=>face(pt(x1,y,z),pt(x2,y,z),pt(x2,y,t),pt(x1,y,t),style);
      const screen=(x,h,z,t,style)=>face(pt(x,0,z),pt(x,0,t),pt(x,h,t),pt(x,h,z),style);
      // All planes below are in room coordinates. A full opening in the
      // back wall reveals a separate, deeper corridor, with its own light.
      const portal=q>.32&&q<.84,side=q<.56?.13:.58,door=side+.275;
      if(portal){
        wall(0,side,0,1,1,12);wall(door,1,0,1,1,15);
        wall(side,door,.79,1,1,15);
        screen(side,.79,1,1.44,15);screen(door,.79,1,1.44,15);
        slab(side,door,0,1,1.44,13);slab(side,door,.79,1,1.44,14);
        wall(side,door,0,.79,1.44,22);
        wall(side+.018,side+.037,0,.79,1.31,16);
        wall(side-.018,door+.018,.79,.827,.988,16);
      }else wall(0,1,0,1,1,12);
      slab(0,1,0,0,1,13);
      slab(0,1,1,0,1,14);
      if(!j)screen(0,1,0,1,15);
      screen(1,1,0,1,15);
      // Vary the use of a room from one tenancy to the next. Place the
      // leading edge of furniture slightly behind the glazing rebate.
      const plan=(j+level+Math.floor(6*phase))%4;
      if(city&&plan===1){
        // Meeting table and three upholstered chair backs.
        slab(.174,.822,.262,.24,.69,17);
        wall(.174,.822,.223,.262,.24,16);
        for(const x of [.235,.477,.72]){
          wall(x-.058,x+.058,.13,.39,.177,23);
          slab(x-.058,x+.058,.151,.177,.31,16);
          wall(x-.012,x+.012,0,.13,.245,16);
        }
        // The framed screen must not span a corridor opening.
        const left=portal?(side<.5?.458:.065):.18;
        const right=left+(portal?.39:.54);
        wall(left-.012,right+.012,.374,.778,.96,16);
        wall(left,right,.39,.76,.944,19);
        slab(.25,.78,.852,.3,.367,18);
        for(const x of [.25,.78])wall(x,x+.008,.85,1,.31,16);
        continue;
      }
      if(!city&&plan===2){
        // A teahouse with a paper screen, low table, stools and a pendant.
        const x=.35+.18*phase;
        for(let k=0;k<4;k++)wall(.06+k*.072,.09+k*.072,0,.89,.794,16);
        const art=portal&&side>.5?.18:.493;
        wall(art,art+.34,.19,.91,.96,21);
        slab(.28,.69,.28,.23,.53,17);
        for(const s of [.33,.617])wall(s,s+.027,0,.278,.29,16);
        for(const s of [.095,.743]){
          wall(s,s+.14,0,.16,.34,16);slab(s-.016,s+.156,.16,.275,.44,17);
        }
        wall(x-.008,x+.008,.79,1,.45,16);
        wall(x-.067,x+.067,.616,.796,.45,18);
        wall(.42,.47,.28,.343,.36,23);
        continue;
      }
      // Stagger shelving, a low counter, its projecting top and a screen.
      const x=.12+.76*q;
      screen(x,.85+.14*q,.42,.98,16);
      const l=.08+.36*(1-q),r=l+.39+.12*phase;
      wall(l,r,.0,.29,.25,16);
      slab(l-.025,r+.025,.294,.21,.49,17);
      if(q<.55){
        wall(.075,.31+.31*q,.48,.53,.87,17);
        wall(.075,.31+.31*q,.65,.68,.87,17);
      }else wall(.68,.845,.27,.78,.89,16);
      // Interiors vary in plan as well as hue. All profiles sit behind
      // the outer pane, and shade the table from oblique viewpoints.
      if(q>.28&&q<.8){
        const at=q<.5?.77:.14;
        wall(at-.078,at+.078,.0,.38,.63,16);
        slab(at-.076,at+.076,.206,.49,.63,17);
        screen(at-.066,.21,.49,.64,16);
        screen(at+.066,.21,.49,.64,16);
      }
      if(plan===3){
        // Recessed blind with a separate weighted hem, kept away from
        // the window so oblique views can see past it.
        const at=q>.45?.016:.687,width=.243+.038*phase,hem=.26+.31*phase;
        wall(at,at+width,hem,1,.093,24);
        wall(at,at+width,hem-.025,hem,.093,16);
      }
      if(city){
        if(q>.47){
          wall(.045,.093+.43*q,.0,.94,.77,20);
          slab(.046,.1+.43*q,.72,.65,.79,17);
        }
        slab(.12,.89,.93,.27+.28*q,.36+.28*q,18);
        if(q>.56)wall(l+.06,l+.21,.29,.49,.39,19);
      }else{
        const x=.24+.49*(1-q);
        if(q<.58){
          wall(.61,.83,.27,.88,.973,21);
          wall(.589,.849,.88,.91,.965,16);
          wall(.589,.849,.24,.27,.965,16);
        }else{
          // Wooden grille dividing the rear tea room.
          for(let i=0;i<4;i++)wall(.1+i*.052,.12+i*.052,0,.92,.58,16);
        }
        wall(x-.009,x+.009,.76,1,.56,16);
        wall(x-.074,x+.074,.53,.77,.56,18);
      }
    }

  }
  function office(a,b,c,d,w,h,run){
    const storey=1/(2.94+1.18*((7.1*id)%1));
    const lo=Math.ceil(Math.max(a[1],b[1])/storey+.04);
    const hi=Math.floor(Math.min(c[1],d[1])/storey-.04)-1;
    const front=(b[0]-a[0])>.73*Math.hypot(b[2]-a[2],b[0]-a[0]);
    if(front&&hi>=lo&&hi>10&&run[1]-run[0]>=3){
      const level=Math.floor(.5*(hi+lo));
      const span=hi-lo,extra=[];
      if(span>1)extra.push(hi);
      if(span>3)extra.push(lo);
      if(span>=8)extra.push(level-2);
      furnish(a,b,c,d,storey,level,run[1]-run[0]>9?2:1,extra);
    }
    face(a,b,c,d,5,w,h,run);
  }
  // wall, roof, wood, light, plinth, glass, trim, stone
  function block(w,d,y,h,k,offset=0,opening=false){
    const x=w/2,z=d/2,t=y+h;
    const density=1.04+.93*id;
    const span=k===0?Math.max(2,Math.round(w*density))/density:w;
    const a=[-x,y,z+offset],b=[x,y,z+offset],c=[x,t,z+offset],top=[-x,t,z+offset];
    if(!city&&k===0&&h>1.02&&w>1.7&&Math.hypot(cx,cz)<72){
      const bays=Math.round(span*density);
      furnish(a,b,c,top,1/1.12,h>1.79?1:0,Math.max(1,Math.round(bays/2)),h>1.79?[0]:[]);
    }
    if(k===5&&city&&h>2.7&&w>1.25&&Math.hypot(cx,cz)<96){
      const floor=1/(2.94+1.18*((7.1*id)%1));
      const level=Math.floor((y+h*(.22+.43*id))/floor);
      if(level*floor>y&&(level+1)*floor<y+h){
        const floors=[level+1,level-2,Math.floor((y+.83*h)/floor)].filter((f,i,list)=>
          f!==level&&list.indexOf(f)===i&&f*floor>y+.03&&(f+1)*floor<y+h-.03);
        furnish(a,b,c,top,floor,level,Math.max(1,Math.round(w/1.26)),floors);
      }
    }
    if(opening){
      // Cut the lime plaster around the upper storey. The distant houses
      // used to have a flat strip of windows over a solid white wall.
      const r=w*.36,lo=t-.92,hi=t-.23;
      const fill=(l,r,lo,hi)=>face([l,lo,z],[r,lo,z],[r,hi,z],[l,hi,z],11,r-l,hi-lo);
      fill(-x,x,y,lo);fill(-x,x,hi,t);fill(-x,-r,lo,hi);fill(r,x,lo,hi);
      for(const s of [-1,1]){
        const q=s*r;
        face([q,lo,z],[q,lo,z-.141],[q,hi,z-.141],[q,hi,z],2,.141,.69);
      }
      for(const h of [lo,hi])face([-r,h,z+.071],[r,h,z+.071],[r,h,z-.14],[-r,h,z-.14],2,r*2,.21);
      const pts=[[-r,lo,z-.101],[r,lo,z-.101],[r,hi,z-.101],[-r,hi,z-.101]];
      const bays=Math.max(3,Math.round(2*r*density));
      furnish(...pts,hi-lo,0,Math.ceil(bays/2));
      face(...pts,0,bays/density,1/1.12);
      for(let i=0;i<=bays;i++){
        const column=2*r*i/bays-r;
        face([column-.016,lo,z],[column+.016,lo,z],[column+.016,hi,z],[column-.016,hi,z],2,.032,.69);
      }
    }else face(a,b,c,top,k,span,h);
    for(const s of [-1,1]){
      face([s*x,y,offset-z],[s*x,y,offset+z],[s*x,t,offset+z],[s*x,t,offset-z],k,d,h);
    }
    face([-x,t,offset-z],[x,t,offset-z],[x,t,offset+z],[-x,t,offset+z],k===5?7:k,w,d);
  }
  // Six-sided silk lantern with a timber cap, finial and hanging cord.
  // The same geometry receives shadows and appears in both capture passes.
  function lantern(x,y,z){
    const side=(i,r,drop)=>[x+sin(i*PI/3)*r,y-drop,z+cos(i*PI/3)*r];
    for(let i=0;i<6;i++){
      for(const [a,b,t,f,k] of [[.014,.014,0,.13,2],[.076,.125,.13,.195,9],
          [.125,.116,.195,.32,9],[.116,.058,.32,.388,9],[.058,.054,.388,.42,2],[.019,.012,.42,.54,2]]){
        face(side(i,a,t),side(i+1,a,t),side(i+1,b,f),side(i,b,f),k,.1,f-t);
      }
    }
    source(x,y-.26,z,1.03,0,.91,.253,.044);
  }
  // Indigo cloth hangs from an outrigger, with a bowed front hem. Keep
  // texture coordinates continuous across the folds and down the valance.
  function sunshade(l,r,y,z,depth,dye){
    const folds=8,run=r-l;
    const point=(t,s,drop=0)=>{
      const hem=.031*sin(PI*t)+.012*sin(PI*t*5+dye);
      return [l+t*run,y-s*(.19+hem)-.077*sin(PI*s)-drop,z+depth*s+.009*sin(t*PI*4)];
    };
    for(let j=0;j<folds;j++){
      const a=j/folds,b=(j+1)/folds;
      for(let k=0;k<3;k++){
        const u=k/3,v=u+1/3;
        face(point(a,u),point(b,u),point(b,v),point(a,v),9,1/folds,1/3,[12+dye+a,u]);
      }
      face(point(a,1),point(b,1),point(b,1,.108),point(a,1,.108),9,1/folds,.23,[12+dye+a,1]);
    }
    for(const t of [0,1]){
      const [x,v,b]=point(t,1,.026);
      face([x-.014,v,b],[x+.014,v,b],[x+.014,y-.47,z],[x-.014,y-.47,z],2,.028,depth);
      face([x,v-.016,b],[x,v+.016,b],[x,y-.45,z],[x,y-.483,z],2,depth,.032);
    }
  }

  // Stone voussoirs, inner soffit and a recessed timber door, set into the
  // base of a hillside granary. Leave stone between adjacent openings.
  function vault(x,base,z,r){
    const spring=base-r-.32,lo=Math.max(.08,spring-r*1.71);
    const radial=(a,r,off)=>[x+cos(a)*r,spring+r*sin(a),z+off];
    const segment=(t,w,h,o,k)=>face([t,h,z+o],[t+w,h,z+o],[t+w,spring,z+o],[t,spring,z+o],k,w,spring-h);
    segment(x-r,2*r,lo,.009,2);
    for(let i=0;i<11;i++){
      const a=i*PI/11,b=(i+1)*PI/11;
      const lip=.147+.016*cos(i*5.3),thickness=i===5?.197:.137;
      const centre=radial(0,0,.009);
      face(radial(a,r,.009),radial(b,r,.009),centre,centre,2,.21,.46);
      face(radial(a,r,.008),radial(b,r,.008),radial(b,r,lip),radial(a,r,lip),4,.186,lip);
      face(radial(a,r,lip),radial(b,r,lip),radial(b,r+thickness,lip),radial(a,r+thickness,lip),4,.54,.246);
      face(radial(a,r+thickness,lip),radial(b,r+thickness,lip),radial(b,r+thickness,.0),radial(a,r+thickness,0),4);
    }
    for(const sign of [-1,1]){
      const t=x+sign*r;
      segment(t,sign*.14,lo,.156,4);
      face([t,lo,z],[t,lo,z+.156],[t,spring,z+.156],[t,spring,z],4,.15,spring-lo);
      segment(t+sign*.14,-sign*.14,spring-.087,.182,7);
    }
    // Two raised horizontal straps and a central pair of bronze pulls.
    for(const u of [.23,.82]){
      const y=lo+(spring-lo)*u;
      face([x-r,y,z+.044],[x+r,y,z+.044],[x+r,y+.041,z+.044],[x-r,y+.041,z+.044],2,2*r,.041);
    }
    for(const s of [-1,1]){
      const t=x+r*.137*s,h=(spring+lo)*.5;
      face([t-.027,h,z+.051],[t+.027,h,z+.051],[t+.022,h+.088,z+.051],[t-.022,h+.088,z+.051],7);
    }
    for(let i=-3;i<=3;i++){
      const t=r*i/4,top=spring+Math.sqrt(r*r-t*t);
      face([x+t-.013,lo,z+.031],[x+t+.013,lo,z+.031],[x+t+.013,top,z+.031],[x+t-.013,top,z+.031],2,.026,top-lo);
    }
  }
  function house(w,h){
    const d=1.62+rand()*.68;
    block(w+.24,d+.48,.012,.28,4);
    block(w,d,.29,h,0);
    source(0,h+.48,0,w*.47,1,.062,.023,.009);
    const eave=h+.29,rise=.37+rand()*.26+.16*id;
    // Projecting timber galleries sit in front of the wall. Join the ends
    // back to the house, allowing the gaps between balusters to stay open.
    if(h>1.78&&id>.23){
      const z=d*.5+.49,edge=w*.47;
      block(w*.97,.52,1.14,.085,2,z-.26);
      block(w*.98,.072,1.55,.052,2,z);
      for(let j=0;j<=10;j++){
        const x=edge*(j*.2-1),radius=j%5?.016:.048;
        const low=j%5?1.22:.32,high=j%5?1.56:eave;
        face([x-radius,low,z],[x+radius,low,z],[x+radius,high,z],[x-radius,high,z],2,.06,high-low);
        if(j%5===0){
          face([x-radius,low,z-.096],[x-radius,low,z],[x-radius,high,z],[x-radius,high,z-.096],2,.095,h);
          face([x-.1,.72,z-.56],[x-.1,1.09,z+.036],[x+.1,1.09,z+.036],[x+.1,.72,z-.56],2,.21,.6);
          face([x-.16,eave-.12,z],[x+.16,eave-.12,z],[x+.23,eave-.018,z],[x-.23,eave-.018,z],2,.41,.12);
        }
      }
    }
    const address=.5+.5*sin(cx*7.13+cz*13.29);
    if(onSet()&&address>.31&&id>.12){
      const s=address>.73?1:-1;
      const mid=s*w*.225,r=w*(.163+.064*address);
      sunshade(mid-r,mid+r,h>1.55?1.123:eave-.097,d*.5+.171,.58+.22*address,address>.81?2:0);
    }
    const gable=id<.24;
    const hip=gable?0:id<.49?.54:id>.86?.23:0;
    // Stepped fire walls and dark coping project past the pitched tiles.
    if(gable)for(const side of [-1,1]){
      const x=side*(w*.5+.04);
      for(let b=-1;b<=1;b++){
        const z=b*d*.34,lo=z-d*.17,hi=z+d*.17;
        const top=eave+rise*(b?.61:1.14)+.12;
        face([x,eave,lo],[x,eave,hi],[x,top,hi],[x,top,lo],7,d*.34,top-eave);
        face([x-.072,top,lo],[x+.072,top,lo],[x+.072,top,hi],[x-.072,top,hi],1,.14,d*.34);
        face([x-.06,eave,hi],[x+.06,eave,hi],[x+.06,top,hi],[x-.06,top,hi],7,.12,top-eave);
      }
    }
    // A narrow veranda with real depth under the overhanging tiles.
    if(id>.27){
      block(w+.15,.38,.33,.078,4,d*.5+.14);
      block(w+.18,.13,eave-.155,.104,2,d*.5+.17);
      for(const q of [-.46,0,.46]){
        const x=q*w,z=d*.5+.19;
        face([x-.038,.33,z],[x+.038,.33,z],[x+.038,eave,z],[x-.038,eave,z],2,.076,h);
        face([x-.038,.33,z],[x-.038,.33,z-.09],[x-.038,eave,z-.09],[x-.038,eave,z],2,.09,h);
      }
    }
    for(const s of [-1,1]){
      const tile=(x,f)=>[x*(w*.5+(gable?.015:.29)-hip*f),eave+rise*f*f+(gable?.01:.075+.31*id)*x**4*(1.-f),s*(1.-f)*(d*.5+.38)];
      if(s===1&&w>=3.1)ceramics?.slope(cx,cz,co,si,8,3,tile);
      for(let j=-4;j<4;j++){
        const x=j/4,y=(j+1)/4;
        for(let r=0;r<3;r++)face(tile(x,r/3),tile(y,r/3),tile(y,(r+1)/3),tile(x,(r+1)/3),1,w/8,.5,[j*w/8,r*.5]);
        const a=tile(x,0),b=tile(y,0);
        face([a[0],a[1]-.09,a[2]],[b[0],b[1]-.09,b[2]],b,a,2);
      }
      if(!gable&&id>.31){
        // Follow all three slopes of the roof down to each corner.
        for(const end of [-1,1])for(let j=0;j<3;j++){
          const a=tile(end,j/3),b=tile(end,(j+1)/3);
          face(a,b,[b[0],b[1]+.036,b[2]],[a[0],a[1]+.036,a[2]],7,.48,.036);
        }
      }
      if(hip){
        for(let j=0;j<3;j++){
          const a=tile(s,j/3),b=tile(s,(j+1)/3);
          face(a,[a[0],a[1],-a[2]],[b[0],b[1],-b[2]],b,1,d*(1-j/3),.34);
        }
      }
      const end=s*w*.5;
      face([end,eave,-d*.5],[end,eave,d*.5],[end,eave+rise,0],[end,eave+rise,0],7);
    }
    // Hinged timber shutters on a subset of upper galleries.
    if(h>1.75&&id>.29&&id<.81){
      const z=d*.5+.098;
      for(const side of [-1,1]){
        const x=side*(w*.5-.14),angle=.52+.67*sin(13*id+side);
        const dx=-side*.24*cos(angle),dz=.16+.11*sin(angle);
        const top=Math.min(eave-.133,1.99);
        face([x,1.39,z],[x+dx,1.39,z+dz],[x+dx,top,z+dz],[x,top,z],2,.24,top-1.39);
        for(const y of [1.45,top-.072])
          face([x,y,z+.018],[x+dx,y,z+dz+.018],[x+dx,y+.036,z+dz+.018],[x,y+.036,z+.018],4,.235,.036);
      }
    }
    const ridgeWidth=w+(gable?.1:.72)-2*hip;
    block(ridgeWidth,.12,eave+rise-.02,.105,1);
    // Short raised ridge caps and a course of lime along the verge.
    // Anchor the end pieces to the actual hip width of each roof.
    if(id>.31){
      for(const side of [-1,1]){
        const x=side*ridgeWidth*.5,y=eave+rise+.071;
        const a=[x-side*.32,y,.058],b=[x+side*.048,y+.078,.056];
        const t=[x+side*.095,y+.16+.069*id,.056];
        face(a,b,t,[x-side*.19,y+.071,.057],1,.36,.15);
        face(b,[b[0],b[1],-.056],[t[0],t[1],-.056],t,1,.112,.12);
      }
    }
    if(h>1.55&&id>.24){
      block(w+.21,.49,1.17,.071,2,d*.5);
      block(w+.22,.043,1.39,.04,2,d*.5+.234);
      // Recessed balcony with an open balustrade and shadowed soffit.
      const z=d*.5+.23;
      for(let j=-4;j<=4;j++){
        const x=j*w*.12;
        face([x-.021,1.22,z],[x+.021,1.22,z],[x+.021,1.41,z],[x-.021,1.41,z],2,.042,.19);
      }
      face([-w*.5,1.17,z],[w*.5,1.17,z],[w*.5,1.17,z-.24],[-w*.5,1.17,z-.24],2,w,.24);
    }
    if(id>.52){
      const r=w*.47,z=d*.5+.22;
      face([-r,1.14,z],[r,1.14,z],[r,.97,z+.36],[-r,.97,z+.36],1,r*2,.42);
    }
    // A real sill and deep jambs keep the bays legible at oblique angles.
    if(h>1.53&&id>.24){
      const z=d*.5+.013,top=Math.min(eave-.14,2.09),lo=1.37;
      const bays=Math.max(2,Math.round(w*(1.04+.93*id)));
      for(let i=0;i<bays;i++){
        const a=w*(i/bays-.5),b=a+w/bays;
        face([a,lo,z],[b,lo,z],[b,lo,z+.105],[a,lo,z+.105],2,b-a,.105);
        face([a,lo,z],[a,lo,z+.087],[a,top,z+.087],[a,top,z],2,.087,top-lo);
        face([a,lo,z+.087],[a+.045,lo,z+.087],[a+.045,top,z+.087],[a,top,z+.087],2,.045,top-lo);
      }
    }
    // Under the eaves, the projecting beam ends cast shadows on plaster.
    if(id>.34){
      for(let j=-2;j<=2;j++){
        const x=j*w*.215,z=d*.5+.34,y=eave-.078;
        face([x-.052,y,z],[x+.052,y,z],[x+.052,y+.11,z],[x-.052,y+.11,z],2);
        face([x-.052,y,z],[x+.052,y,z],[x+.052,y-.18,z-.26],[x-.052,y-.18,z-.26],2);
      }
    }
    if(id>.67&&h>1.52){
      for(const s of [-1,1])lantern(s*w*.379,eave-.055,d*.5+.254);
      return;
    }
    const lamps=id<.37?0:id>.84?4:2;
    for(let j=0;j<lamps;j++){
      const x=(j/(lamps-1)-.5)*w*.745,z=d*.5+.26;
      const y=eave-.16;
      source(x,y-.13,z,.78,0,.81,.215,.036);
      face([x-.105,y-.26,z],[x+.105,y-.26,z],[x+.105,y,z],[x-.105,y,z],3);
    }
  }
  // Waterfront buildings use a continuous plinth and set-back glass floors.
  function arcade(w,h){
    source(0,h+.68,1.34,2.28,0,.18+.37*id,.24,.67-.41*id);
    block(w+.42,2.64,.23,.39,4);
    block(w,2.11,.62,h,5);
    block(w+.43,2.63,h+.62,.1,7);
    block(w+.4,2.56,h+.59,.04,8);
    for(let i=-2;i<=2;i++){
      const x=i*w*.235;
      face([x-.05,.58,1.27],[x+.05,.58,1.27],[x+.05,h+.65,1.27],[x-.05,h+.65,1.27],7,.1,h);
    }
  }
  function tower(w,h){
    const d=w*(.56+rand()*.42);
    source(0,h,0,w*.55,1,.048,.079,.13);
    source(0,h*.72,d*.5,2.7,0,.32*id,.21,.44);
    // Taper in two asymmetric terraces, or keep a continuous prism.
    const stepped=id>.58&&id<.88;
    if(onSet())terrace?.({cx,cz,co,si,w,d,y:h,family:id,stepped,tower:true});
    if(stepped){
      const split=h*(.51+.24*id);
      block(w,d,.02,split,5);
      block(w*.82,d*.8,split,h*.84-split,5,-d*.085);
      block(w*.61,d*.64,h*.84,h*.16,5,-d*.14);
      block(w*.83,d*.81,h*.84,.052,8,-d*.085);
    }else block(w,d,.02,h,5);
    // Vary the skyline with attached service cores and projecting sun fins.
    // Deep brise-soleil and inset louvres on low office floors.
    if(id<.52||id>.84){
      const n=4+Math.floor(id*7),z=d*.5+.014;
      const lo=.17+h*.063,hi=h*(stepped?.49:.61+.22*id);
      for(let i=0;i<=n;i++){
        const x=w*(i/n-.5),end=x+.07*cos(id*6.3+i*.33);
        face([x,lo,z],[end,lo,z+.128],[end,hi,z+.128],[x,hi,z],7,.15,hi-lo);
        face([end-.013,lo,z+.128],[end+.013,lo,z+.128],[end+.013,hi,z+.128],[end-.013,hi,z+.128],7,.026,hi-lo);
      }
    }
    const side=id>.5?1:-1;
    const rise=h*(.61+.5*id),x0=side*w*.48,x1=x0+side*w*.23;
    const z0=-d*.29,z1=d*.34;
    face([x0,0,z1],[x1,0,z1],[x1,rise,z1],[x0,rise,z1],5,w*.23,rise);
    face([x1,0,z0],[x1,0,z1],[x1,rise,z1],[x1,rise,z0],7,d*.63,rise);
    face([x0,rise,z0],[x1,rise,z0],[x1,rise,z1],[x0,rise,z1],7);
    if(id>.43&&!stepped){
      for(let j=1;j<=3;j++){
        const y=h*(.31+.18*j),z=d*.5+.16,r=w*.51;
        face([-r,y,z],[r,y,z],[r,y+.115,z],[-r,y+.115,z],7,w,.115);
        face([-r,y,z],[r,y,z],[r,y,z-.19],[-r,y,z-.19],8,w,.19);
      }
    }
    if(id>.36&&!stepped){
      // Recessed mechanical floors and stepped roof terraces.
      block(w+.10,d+.09,h*.72,.12,7);
      block(w+.11,d+.1,h*.72+.11,.045,6);
      block(.13,.14,h,.92,6,d*.31);
    }
    if(stepped){
      block(w*.62,d*.66,h,.06,6,-d*.14);
      // Consume the same seeded draw for all crown types.
      block(w*.39,d*.41,h+.06,.17+rand()*.46,7,-d*.14);
      return;
    }
    block(w+.09,d+.11,h,.057,6);
    block(w*.77,d*.76,h+.06,.24+rand()*.96,5);
    if(id>.5)block(w*.37,d*.4,h+.31,.81,7);
    if(id>.77)block(.059,.063,h+.17,1.95,6);
    if(id<.16){
      const x=w*.36,z=d*.5+.02;
      face([-x,h,z],[x,h,z],[x,h+1.63,z],[-x,h+.42,z],5,w*.72,1.35);
      face([-x,h+.42,z],[x,h+1.63,z],[x,h+1.7,z],[-x,h+.49,z],6);
    }
    if(id>=.16&&id<.37){
      block(w*.43,d*.54,h+.29,.46,7,-d*.11);
      block(w*.51,d*.59,h+.78,.067,8,-d*.11);
    }
    for(const s of [-1,1]){
      const x=s*(w*.5-.1),z=d*.5+.012;
      face([x-.022,.1,z],[x+.022,.1,z],[x+.022,h,z],[x-.022,h,z],6);
    }
  }
  for(let cluster=0;cluster<13;cluster++){
    const center=city ? [.865,1.284,1.96,2.227,2.91,3.25,3.951,4.49,4.83,5.208,5.87,.118,.495][cluster]
        : [.891,1.421,1.923,2.332,2.98,3.37,3.936,4.367,4.72,5.292,5.82,.164,.624][cluster];
    const count=city?[4,6,4,6,3,6,5,7,4,7,5,4,4][cluster]:[5,3,6,4,5,3,6,4,3,5,3,2,3][cluster];
    for(let j=0;j<count;j++){
      id=rand();
      const a=center+(j-(count-1)*.5)*(city?.051:.059)+(rand()-.5)*.013;
      const r=city?83+rand()*12+3.65*cos(cluster*4.3+j*.94):59.9+rand()*1.88+.87*cos(cluster*2.3+j*.85);
      cx=-r*sin(a);cz=-r*cos(a);
      const turn=a+(rand()-.5)*.68;
      co=cos(turn);si=sin(turn);
      if(city){
        const high=cluster===1||cluster===6||cluster===10;
        const podium=.76+.39*(.5+.5*cos(3.7*cluster+.8*j));
        tower(1.92+rand()*1.83,podium*(4.4+rand()*8.7+(j===2?4.17:0)+(high?5.*rand():0)));
      }
      else house(2.56+rand()*.81,rand()>.49?1.73+rand()*.51:1.08+rand()*.31);
    }
  }
  if(city){
    // A lower, irregular second row fills the spaces between the taller groups.
    for(let i=0;i<122;i++){
      const a=(i+rand()*.62)*2*PI/122;
      const r=100+rand()*11;
      id=rand();cx=-r*sin(a);cz=-r*cos(a);co=cos(a);si=sin(a);
      const w=2+rand()*4,h=2.28+rand()**2*9.4+3.2*(1.+sin(a*8.));
      block(w,3,0,h,5);
      // The service shaft and stepped plant deck are recessed well
      // inside the roof. Avoid a single repeating penthouse silhouette.
      const style=Math.floor(id*9);
      if(!onSet()||style===0)block(w*.79,2,h,.45,7);
      else{
        const inset=w*(.41+.037*style),base=.21+.4*(.5+.5*cos(id*53));
        block(inset,1.86,h,base,7,-.19);
        if(style%3===1||style===8){
          const rise=.83+.067*style;
          block(.123,.12,h+base-.029,rise,7);
          block(.052,.051,h+base+rise-.035,.56*rise,7);
          block(.063,.064,h+base+1.56*rise-.034,.073,8);
        }else if(style>=4){
          for(let j=0;j<4;j++)block(inset+.08,2.01,h+.13*j,.045,7,-.19);
        }
        if(style%2===0){
          const deck=h*(.61+.22*id);
          block(w+.14,3.14,deck,.267,7);
          for(let j=0;j<3;j++)block(w+.22,3.18,deck+.074*j,.021,7);
        }
      }
      if(id>.65)block(w+.03,3.05,h*.83,.085,6);
    }
    // Three off-axis neighbourhoods beyond the river. Leave the valley
    // between the station and the hotel open, with only low roofs there.
    for(const [a,n,s] of [[.31,9,21],[.713,7,28],[1.387,11,17],[2.15,13,19],[3.73,9,20],[5.31,12,25]]){
      for(let i=0;i<n;i++){
        const t=a+(i-n*.5)*.042;
        lot(t,124+rand()*24,.63*rand()-.22,rand());
        const w=2.1+3.61*rand(),h=5.86+s*(.26+rand()*.73)*Math.sin(Math.PI*(i+.5)/n)*(.89+.21*cos(t*68));
        block(w,w*.82,0,h,5);
        block(w+.11,w*.82+.12,h,.23,7);
        if(id<.32){
          const drop=w*(.21+.37*id),top=h+.234;
          const roof=(q,z)=>[w*q,z===0?top:top+drop*(1.07+1.78*q),w*.373];
          face(roof(-.46,0),roof(.46,0),roof(.46,1),roof(-.46,1),7);
          const cap=x=>[x*w,top+drop*(1.07+1.78*x),-w*.37];
          face(roof(-.46,1),roof(.46,1),cap(.46),cap(-.46),7);
          for(let k=-4;k<=4;k++){
            const x=k*.1,b=roof(x,1);
            face([x*w,top,b[2]+.024],[x*w+.051,top,b[2]+.024],[x*w+.051,b[1],b[2]+.024],[x*w,b[1],b[2]+.024],id<.13?8:7);
          }
        }else if(id<.67){
          block(w*.58,w*.52,h+.23,h*.14,5,-.12*w);
          block(w*.59,w*.54,h*1.14+.23,.095,6,-.12*w);
        }
      }
    }
    // Break up the gap behind the viaduct with a lower retail frontage.
    for(let j=0;j<56;j++){
      const a=(j+.41)*2*PI/56,r=66.4+1.6*sin(j*4.31);
      id=.5+.46*cos(j*2.4);cx=-r*sin(a);cz=-r*cos(a);co=cos(a);si=sin(a);
      arcade(4.8+1.58*sin(j*1.73),1.1+id*1.28);
    }
    // A pair of planted, offset sky terraces over the station. Each
    // storey projects in front of its core, with recessed glass between fins.
    for(const [angle,r,w,n] of [[.982,74,5.24,6],[2.339,81,4.39,5],[5.344,78,4.19,7]]){
      cx=-r*sin(angle);cz=-r*cos(angle);co=cos(angle);si=sin(angle);
      id=.32;block(w*.76,3.7,.015,n*1.26+.55,7,-.53);
      for(let level=0;level<n;level++){
        id=.24+.48*(.5+.5*cos(level*1.4+angle));
        const y=.35+level*1.26,f=1.-.057*level;
        const front=1.58+.55*cos(level*1.24);
        const x=.5*w*f;
        block(2*x,2.86,y,1.19,5,front-1.72);
        block(2*x+.33,3.42,y,.123,7,front-1.71);
        block(2*x+.36,3.44,y+.12,.041,8,front-1.71);
        for(let j=-4;j<=4;j++){
          const u=x*j*.248;
          face([u,y+.16,front],[u+.056,y+.16,front],[u+.056,y+1.25,front],[u,y+1.25,front],7);
          face([u,y+.16,front],[u,y+.16,front-.29],[u,y+1.25,front-.29],[u,y+1.25,front],7);
        }
        if(level%2){
          face([-x,y+.16,front],[x,y+.16,front],[x,y+.39,front],[-x,y+.39,front],10,2*x,.23);
          source(0,y,front,w*.58,0,.11,.46,.49);
        }
      }
    }
    // A folded glass facade with a sloping crown, visible across the lake.
    for(const [a,r,h,w] of [[.716,79,16,4.3],[.635,83,11.7,3.8],[1.135,81,9.6,3.3],[3.02,80,14,4],[4.96,82,19,5]]){
      id=.47+.36*cos(a*13);cx=-r*sin(a);cz=-r*cos(a);co=cos(a);si=sin(a);
      const shell=(j,y)=>{
        const f=y/h,q=j*PI/8+.27+(a===.635?.82*f:0);
        const span=w*(a===.635?.44+.081*cos(f*6.28):a===1.135?.51-.2*f*f:.57-(.055+.25*id)*f+.068*sin(f*4.));
        return [span*sin(q)+f*f*w*(id-.39),y*(1.+(.29*id-.092)*sin(q)),span*cos(q)];
      };
      // Tie the roof and external shades to the actual twisted perimeter.
      // Exposed soffits catch the river light and cast a real depth shadow.
      const lip=(i,l,width=.027)=>{
        const v=shell(i,l),angle=i*PI/8+.27+(a===.635?.82*l/h:0);
        v[0]+=width*sin(angle);v[2]+=width*cos(angle);
        return v;
      };
      const run=perimeter(16,j=>shell(j,.43*h));
      source(0,h,0,w*.46,1,.012,.024,.054);
      const crown=shell(0,h).map((v,k)=>(v+shell(8,h)[k])*.5);
      for(let j=0;j<16;j++){
        face(shell(j,h),shell(j+1,h),crown,crown,7);
        for(let k=0;k<6;k++){
          const y=h*k/6,t=h*(k+1)/6;
          office(shell(j,y),shell(j+1,y),shell(j+1,t),shell(j,t),w*.18,t-y,run[j]);
          if(a===.635||a===1.135){
            const outer=.125+.069*cos(.62*j+k*.71);
            face(shell(j,t),shell(j+1,t),lip(j+1,t,outer),lip(j,t,outer),7);
            face(lip(j,t,outer),lip(j+1,t,outer),lip(j+1,t-.081,outer),lip(j,t-.081,outer),7);
            if((k+j)%4===0&&k<5)
              face(lip(j,t,outer),lip(j+1,t,outer),lip(j+1,t+.17,outer),lip(j,t+.17,outer),10);
          }else if(j%2===0){
            face(shell(j,y),lip(j,y,.16),lip(j,t,.16),shell(j,t),7);
            face(lip(j,y,.16),lip(j+.098,y,.16),lip(j+.098,t,.16),lip(j,t,.16),7);
          }
          if(k===5||k===3&&a!==.635){
            face(lip(j,t-.076),lip(j+1,t-.076),lip(j+1,t),lip(j,t),k===5?6:8);
          }
        }
      }
    }
    // Twin tapered fins share the district buffers and the lake pass.
    const a=1.29;
    cx=-76*sin(a);cz=-76*cos(a);co=cos(a);si=sin(a);
    id=.18;
    block(12,5,.02,2.2,5);
    for(const sign of [-1,1]){
      const edge=(v,u,z)=>{
        const gap=3.07+1.23*sin(PI*v)-2.78*v*v;
        return [sign*(gap+u*(3.57-3.38*v)),2.22+19*v,2.18*z*(1.-.86*v)];
      };
      for(let j=0;j<24;j++){
        const t=j/24,f=(j+1)/24;
        face(edge(t,0,1),edge(t,1,1),edge(f,1,1),edge(f,0,1),5,3.57-3.38*t,.79);
        for(const u of [0,1]){
          face(edge(t,u,-1),edge(t,u,1),edge(f,u,1),edge(f,u,-1),u?7:5,3,.79);
          const end=u?1:.052;
          face(edge(t,end-.052,1.02),edge(t,end,1.02),edge(f,end,1.02),edge(f,end-.052,1.02),6);
        }
        if(j>4&&j<22){
          for(const k of [.24,.47,.74]){
            face(edge(t,k,1.),edge(t,k,1.16),edge(f,k,1.16),edge(f,k,1.),7,.147,.79);
            face(edge(t,k-.009,1.16),edge(t,k+.009,1.16),edge(f,k+.009,1.16),edge(f,k-.009,1.16),7,.039,.79);
          }
        }
        if(j%3===0)face(edge(t,0,1.01),edge(t,1,1.01),edge(t+.006,1,1.01),edge(t+.006,0,1.01),7);
      }
    }
    for(const y of [7,13.6,17.4]){
      const t=(y-2.22)/19;
      const w=2*(3.19+1.23*sin(PI*t)-2.78*t*t);
      block(w,1.44,y,.56,5);
      block(w,1.54,y+.56,.08,6);
      // Glass bridges between tapering wings. Structural V braces stand
      // forward of the transoms, on both the street and canal elevations.
      const bays=Math.max(5,Math.round(w/.53));
      for(const side of [-1,1]){
        const z=side*.78;
        for(let j=0;j<bays;j++){
          const x=w*(j/bays-.5),end=x+w/bays,lo=y-.074,hi=y+.59;
          face([x,lo,z],[x+.044,lo,z],[x+.044,hi,z],[x,hi,z],7,.044,hi-lo);
          const l=j%2?lo:hi,r=j%2?hi:lo;
          face([x,l,z+.033*side],[x+.044,l,z+.033*side],[end+.044,r,z+.033*side],[end,r,z+.033*side],7,w/bays,.66);
        }
      }
      block(w+.17,1.72,y-.087,.086,7);
      block(w+.021,1.06,y-.106,.024,6);
    }
  }
  if(!city){
    // Stagger the second row behind the low eaves. Keep the bridge opening clear.
    for(let j=0;j<24;j++){
      const a=[.576,.722,1.236,1.46,2.2,3.72,4.65,5.38][Math.floor(j/3)]+.057*(j%3-1);
      const r=64.4+1.15*cos(j*3.7);
      id=.49+.43*sin(1.72*j);cx=-r*sin(a);cz=-r*cos(a);
      co=cos(a+.47*cos(j));si=sin(a+.47*cos(j));
      house(2.85+.74*sin(j*4.4),1.13+1.41*id+.37*cos(j*4.));
    }
    // Set a white-walled guild hall behind the lower shopfronts.
    for(const [a,r,w,h,style] of [[.694,65.8,4.72,3.07,.17],[1.16,65.2,3.44,2.48,.41],[.922,66,3.87,1.73,.19]]){
      id=style;cx=-r*sin(a);cz=-r*cos(a);co=cos(a-.28);si=sin(a-.28);
      house(w,h);
    }
    // Two storey riverside tea houses. The open loggia sits on stone
    // footings at the waterline, in front of the main street.
    for(const [angle,w,turn] of [[.746,5.53,.045],[1.49,4.18,-.13],[2.61,4.97,-.18],[4.75,4.36,.12]]){
      cx=-55.3*sin(angle);cz=-55.3*cos(angle);co=cos(angle+turn);si=sin(angle+turn);
      id=.64;
      block(w+.56,3.03,.24,.18,4);
      block(w-.56,1.84,.396,2.48,0,-.32);
      source(0,3.42,0,2.78,1,.091,.045,.012);
      for(let j=-3;j<=3;j++){
        const x=j*w/6,z=1.31;
        for(const [a,b,tone,r] of [[0,.48,4,.113],[.48,2.93,2,.072]]){
          face([x-r,a,z],[x+r,a,z],[x+r,b,z],[x-r,b,z],tone,.14,b-a);
          face([x+r,a,z],[x+r,a,z-.21],[x+r,b,z-.21],[x+r,b,z],tone,.21,b-a);
        }
        if(j%2===0)lantern(x,2.75,z+.15);
        if(j)lantern(x,1.59,z+.15);
      }
      for(const [y,d,span,rise] of [[1.66,.92,w+.65,.41],[2.92,1.83,w+.97,1.12]]){
        block(w+.21,2.82,y-.078,.116,2);
        // The tie beam used to run through the exposed tiles. Seat it in
        // the loft below the roof, retaining its original four-corner IDs.
        block(w+.17,.09,y+.29,.052,2,y>2?.36:.93);
        const v=(j,t)=>[span*.5*j*(1.-t*.18),y+rise*t*t+.33*j**4*(1.-t),1.79-d*t];
        ceramics?.slope(cx,cz,co,si,12,4,v,true);
        if(angle<3)terrace?.({cx,cz,co,si,w,d,y,rise,tea:v});
        for(let i=-6;i<6;i++){
          const a=i/6,b=(i+1)/6;
          for(let m=0;m<4;m++)face(v(a,m*.25),v(b,m*.25),v(b,(m+1)*.25),v(a,(m+1)*.25),1,span/12,.42);
          if(y>2)face(v(a,1),v(b,1),[b*span*.5,y,-1.73],[a*span*.5,y,-1.73],1);
        }
      }
      block(w+.07,.16,4.03,.107,1);
    }
    // A single octagonal pagoda sits above the eastern landing.
    const a=.504;
    cx=-65*sin(a);cz=-65*cos(a);co=cos(a);si=sin(a);id=.72;
    const ring=(j,r,y)=>[r*sin(j*PI/4),y,r*cos(j*PI/4)];
    for(let tier=0;tier<5;tier++){
      const y=.5+tier*1.54,w=2.23-.21*tier;
      for(let j=0;j<8;j++){
        const panel=(lo,hi,b,t,k)=>face(ring(j,b,lo),ring(j+1,b,lo),ring(j+1,t,hi),ring(j,t,hi),k,w*.72,hi-lo);
        panel(y,y+1.31,w*.74,w*.74,0);
        // Half spans lower the middle of each eave, leaving the hips upturned.
        const e=(q,v)=>ring(q,w*(1.19-.65*v),y+.99+.60*v*v+.24*(1.-v)*Math.abs(cos(PI*q)));
        for(const a of [j,j+.5]){
          const b=a+.5,lip=q=>{const p=e(q,0);p[1]-=.093;return p};
          face(lip(a),lip(b),e(b,0),e(a,0),2,w*.44,.093);
          for(let k=0;k<3;k++)face(e(a,k/3),e(b,k/3),e(b,(k+1)/3),e(a,(k+1)/3),1,w*.42,.32);
          face(ring(a,.87*w,y+.19),ring(a+.031,.87*w,y+.19),ring(a+.031,.87*w,y+.93),ring(a,.87*w,y+.93),2);
        }
        // Projecting gallery, stone coping, alternating balustrades and
        // three tiers of dougong bridging the column to the eave.
        panel(y+.037,y+.09,.967*w,.967*w,4);
        face(ring(j,.967*w,y+.09),ring(j+1,.967*w,y+.09),
          ring(j+1,.74*w,y+.09),ring(j,.74*w,y+.09),4,w*.74,w*.227);
        for(let k=0;k<6;k++){
          const a=j+k/6,b=a+(k===0?.021:.012);
          const R=w*.93,lo=y+.09,hi=y+(k?.36:.481);
          face(ring(a,R,lo),ring(b,R,lo),ring(b,R,hi),ring(a,R,hi),2,.028,hi-lo);
        }
        for(let b=0;b<3;b++){
          const R=w*(.86+.074*b),top=y+.895+b*.075;
          const a=.064+.031*b;
          face(ring(j-a,R,top-.065),ring(j+a,R,top-.065),ring(j+a,R,top),ring(j-a,R,top),2,a*w,.072);
          face(ring(j,.84*w,top),ring(j,R+.11,top),ring(j,R+.11,top+.068),ring(j,.84*w,top+.068),2,.29,.078);
        }
        panel(y+.35,y+.39,w*.93,w*.93,2);
        panel(y+.32,y+.37,w*.87,w*.87,2);
        panel(y+.87,y+.94,w*.94,w*.94,2);
        panel(y+.06,y+.16,w*.86,w*.86,2);
        if(tier===4)panel(y+1.59,y+2.31,w*.55,.06,1);
      }
    }
    block(.11,.11,8.85,1.92,2);
    for(let k=0;k<7;k++){
      const y=9.15+.193*k,r=.265-.024*k;
      for(let j=0;j<8;j++){
        face(ring(j,.052,y),ring(j+1,.052,y),ring(j+1,r,y+.063),ring(j,r,y+.063),2);
        face(ring(j,r,y+.063),ring(j+1,r,y+.063),ring(j+1,.052,y+.128),ring(j,.052,y+.128),2);
      }
    }
  }
  // Distant rooflines have their own seed and a lower geometric LOD. Keep
  // the front row and the bridge axis intact when adding a neighbourhood.
  function lot(a,r,turn,style){
    cx=-r*sin(a);cz=-r*cos(a);co=cos(a+turn);si=sin(a+turn);id=style;
  }
  if(!city){
    // Long white side walls, stepped caps and shortened hips seen above
    // foreground shops. The roof is pitched on both sides of the ridge.
    function court(w,d,base,h,hip,dark){
      const family=(id*11.293)%1;
      const guild=family>.72&&w>2.86;
      const loft=family<.31&&base>1.16;
      const y=base+h*(guild?.87:loft?.73:1.);
      const rise=(.36+.18*d)*(.73+family*.67);
      terrace?.({cx,cz,co,si,w,d,y,rise,hip,family});
      const roof=(x,f,s)=>[x*(.5*w+.21-hip*f),y+(.067+.33*family)*Math.pow(x,4)*(1.-f)+rise*f*(.27+.73*f),s*(d*.5+.42)*(1-f)];
      block(w+.31,d+.31,0,base,4);
      if(onSet()&&base>1.48&&(dark||loft||w>3.54)){
        const n=w>4?3:w>3?2:1;
        for(let j=0;j<n;j++)vault((j-(n-1)*.5)*w/n,base,(d+.31)/2,Math.min(.535,.35*w/n));
        block(w+.49,.29,base-.125,.133,4,d/2+.155);
      }
      if(onSet()&&base>1.05&&family>.24){
        const x=(loft?-.173:.208)*w,edge=w*(guild?.279:.204);
        sunshade(x-edge,x+edge,Math.min(y-.26,base+1.04),d*.5+.149,.673,family>.66?0:2);
      }
      block(w,d,base,y-base,dark||loft?0:11,0,!dark&&!loft);
      if(guild){
        // Later side additions step down from the original white gable.
        const x=(id>.45?1:-1)*w*.5,z=d*.5;
        for(let j=-2;j<=2;j++){
          const q=j*d/5,top=y+rise*(1.24-.263*Math.abs(j))+.091;
          const p=(s,t)=>[x,t,q+s*d*.102];
          face(p(-1,y-.41),p(1,y-.41),p(1,top),p(-1,top),11,d/5,top-y+.41);
          const lip=s=>[x+.134,top+.076,q+s*d*.117];
          face(p(-1,top),p(1,top),lip(1),lip(-1),1,d/5,.14);
          face([x-.14,top-.021,q-d*.102],p(-1,top),lip(-1),[x-.14,top+.092,q-d*.102],7);
        }
        block(w+.18,.31,y-.15,.091,2,z+.161);
        block(w+.38,.42,y-.96,.086,2,z+.178);
        for(let i=0;i<6;i++){
          const x=w*(i/5-.5);
          face([x-.034,y-1,z+.38],[x+.034,y-1,z+.38],[x+.034,y-.12,z+.38],[x-.034,y-.12,z+.38],2,.068,.88);
        }
      }
      block(w+.23,d+.36,y-.17,.16,2);
      if(y>3.55)ceramics?.slope(cx,cz,co,si,4,2,(x,t)=>roof(x,t,1));
      for(const s of [-1,1]){
        for(let j=-2;j<2;j++){
          const a=j*.5,b=a+.5;
          for(const t of [0,.5])face(roof(a,t,s),roof(b,t,s),roof(b,t+.5,s),roof(a,t+.5,s),1,w*.25,d*.25);
        }
        const end=w*.5*s;
        const ridge=roof(s,1,s);
        face([end,y,d*.5],[end,y,-d*.5],ridge,ridge,hip>.36?1:7,d,.73);
        if(hip>.36){
          for(const t of [0,.5])face(roof(s,t,-1),roof(s,t,1),roof(s,t+.5,1),roof(s,t+.5,-1),1,d,.5);
        }else{
          for(let j=-1;j<=1;j++){
            const z=j*d/3,hi=y+(j?.47:1.01),x=end+.06*s;
            const pt=(q,v)=>[x,v,z+q*d*.17];
            face(pt(-1,y-.13),pt(1,y-.13),pt(1,hi),pt(-1,hi),7,d/3,hi-y+.13);
            const lip=q=>[x-.22*s,hi+.05,z+q*d*.17];
            face(pt(-1,hi),pt(1,hi),lip(1),lip(-1),1);
          }
        }
      }
      block(w+.61-2*hip,.157,roof(1,1,1)[1],.12,1);
      if(!dark&&!loft){
        // Windows and a deep separate eyebrow are set high in the courtyard wall.
        // Cap tiles, the dark fascia and paired corbels sit outside the
        // window recess. Follow the same four segments as the roof slope.
        const z=d*.5+.018,r=.36*w;
        const count=Math.max(10,Math.round((w+.42)*(6.1+1.46*id)));
        const rim=(f,dy,dz)=>{
          const segment=Math.min(3,Math.floor(f*4)),x=segment*.5-1;
          const a=roof(x,0,1),b=roof(x+.5,0,1),p=4*f-segment;
          return [a[0]+(b[0]-a[0])*p,a[1]+(b[1]-a[1])*p+dy,a[2]+dz];
        };
        for(let i=0;i<4;i++){
          const a=i*.25,b=a+.25;
          face(rim(a,-.085,-.04),rim(b,-.085,-.04),rim(b,.004,-.04),rim(a,.004,-.04),2,w*.25,.09);
          face(rim(a,-.08,-.04),rim(b,-.08,-.04),rim(b,-.08,-.41),rim(a,-.08,-.41),2,w*.25,.39);
        }
        if(y>3.5||id>.713){
          for(let i=0;i<count;i++){
            const l=(i+.025)/count,m=(i+.43)/count,t=(i+.84)/count;
            const over=.042+.019*sin(i*8.51+id),lip=.038+.009*cos(i*11.);
            const left=rim(l,-.012,over),top=rim(m,lip,over),right=rim(t,-.012,over);
            const inner=rim(m,.078,-.145);
            face(left,top,inner,rim(l,.031,-.145),1,.067,.17,[i*.137,.29]);
            face(top,right,rim(t,.031,-.145),inner,1,.067,.17,[i*.137+.067,.29]);
            face(rim(l,-.017,over),rim(t,-.017,over),top,top,1,.133,.058);
          }
        }
        for(const s of [-1,1]){
          const x=s*(r+.046);
          face([x-.031,y-1.13,z],[x+.031,y-1.13,z],[x+.031,y-.062,z],[x-.031,y-.062,z],2,.062,1.07);
          face([x-.061,y-.375,z],[x+.061,y-.375,z],[x+.061,y-.292,z+.256],[x-.061,y-.292,z+.256],2,.12,.26);
          face([x-.047,y-.576,z],[x+.047,y-.576,z],[x+.047,y-.353,z+.189],[x-.047,y-.353,z+.189],2,.09,.32);
        }
        face([-r-.09,y-.94,z],[r+.09,y-.94,z],[r+.09,y-.895,z+.062],[-r-.09,y-.895,z+.062],2,w*.72,.053);
        face([-r-.08,y-.21,z],[r+.08,y-.21,z],[r+.08,y-.29,z+.28],[-r-.08,y-.29,z+.28],1,w*.7,.29);
      }
    }
    seed=3519;
    for(const [a,num,peak] of [[.42,5,1.16],[.677,6,1.93],[.869,4,1.08],[1.39,7,1.69],
        [1.757,6,1.72],[2.13,4,1.21],[2.69,7,1.57],[3.11,6,1.94],[3.66,5,1.74],
        [4.19,7,1.78],[4.59,6,2.06],[5.09,7,1.54],[5.71,5,1.14],[6.254,6,1.21]]){
      for(let j=0;j<num;j++){
        const f=j-(num-1)/2;
        const t=a+f*.052+(rand()-.5)*.009;
        const h=.54+peak*(.37+rand()*.84)*(1.-.143*Math.abs(f));
        lot(t,68.1+(j%2)*2.33+rand()*.64,rand()*1.24-.62,rand());
        court(2.53+1.48*rand(),1.78+rand()*.84,h,1.3+rand()*1.54,id<.53?0:.73,rand()<.39);
      }
    }
    // Stepped alleyways climbing away from the quay. Each landing has
    // a drainage course, parapet, and an exposed flight of stone stairs.
    for(const [a,num,rise] of [[.583,4,3.9],[.919,3,2.53],[1.338,5,4.1],[2.47,4,2.5],[4.98,5,2.34]]){
      for(let i=0;i<num;i++){
        const f=i/(num-1),t=a+.071*i,r=73.4+1.13*Math.cos(3*i+a);
        const y=1.31+rise*Math.sin(.49+2.8*f)*.67+.66*f;
        lot(t,r,-.23+.42*rand(),rand());
        const w=2.97+.69*rand();
        court(w,2.67,y,1.51+.87*rand(),i%3?.41:.09,i%2===0);
        block(w+.42,.79,y-.17,.17,4,1.71);
        block(w+.06,.1,y,.29,7,2.01);
        block(w+.18,.18,y+.29,.061,1,2.01);
        lot(t+.033,r-1.75,-.11,rand());
        for(let k=0;k<9;k++)block(.83,.264,0,y*(1-k/10),4,.264*k);
      }
    }
    // A hilltop hall with a low stone terrace, a timber clerestory and a
    // separate, bell-cast upper roof. Each landing follows the hillside.
    function pavilion(width,depth,base,span,n,upper){
      const line=(x,y,z,w,h,kind)=>face([x-w,y,z],[x+w,y,z],[x+w,y+h,z],[x-w,y+h,z],kind,w*2,h);
      if(cx<0&&base>2.7)terrace?.({cx,cz,co,si,w:width,d:depth,y:base,hall:true,bays:n,storey:span});
      block(width+.71,depth+.53,0,base-.22,4);
      block(width+.94,depth+.74,base-.22,.19,7);
      block(width+.62,depth+.54,base-.03,.056,4);
      block(width*.93,depth*.86,base,span,0);
      function roof(y,r,d,h,sweep){
        const cusp=(x,v,side)=>[r*x*(1.-.258*v),y+h*(.38+.62*v)*v+sweep*(x**4)*(1-v),d*side*(1.-v)];
        ceramics?.slope(cx,cz,co,si,16,4,(x,t)=>cusp(x,t,1),true);
        for(const k of [-1,1]){
          for(let j=-8;j<8;j++){
            const a=j/8,b=a+.125;
            for(let f=0;f<4;f++){
              const p=cusp(a,f/4,k),q=cusp(b,f/4,k);
              face(p,q,cusp(b,(f+1)/4,k),cusp(a,(f+1)/4,k),1,r/8,d/4,[j*r/8,f*d/4]);
              if(!f)face([p[0],p[1]-.113,p[2]],[q[0],q[1]-.113,q[2]],q,p,2,r/8,.113);
            }
          }
          for(let f=0;f<4;f++){
            const a=f/4,b=a+.25;
            face(cusp(k,a,1),cusp(k,a,-1),cusp(k,b,-1),cusp(k,b,1),1,2*d*(1-a),d/4);
          }
          // The ends of the ridge curl up above the dragon spine.
          const pt=(i,v)=>[k*r*(.714+i*.17),y+h+i*i*.31+v,0];
          for(let i=0;i<4;i++)face(pt(i/4,0),pt((i+1)/4,0),pt((i+1)/4,.13),pt(i/4,.13),7);
          line(k*r*.865,y+h+.17,.012,.044,.29,2);
        }
        if(onSet()){
          // The upturned corner is a swept timber beam with a tiled cap,
          // one suspended bell and a small copper wind catcher below it.
          for(const sign of [-1,1]){
            const pt=(t,q)=>[sign*r*(1+.056*t),y+sweep+.267*t*t+q,d+.15*t];
            for(let i=0;i<5;i++){
              const a=i/5,b=(i+1)/5;
              face(pt(a,-.069),pt(b,-.069),pt(b,.079-.039*b),pt(a,.079-.039*a),1,.11,.12);
            }
            const [x,top,z]=pt(.71,-.013);
            const hook=(t,s)=>[x+t,top-s,z];
            face(hook(-.008,0),hook(.008,0),hook(.008,.285),hook(-.008,.285),2);
            face(hook(-.022,.132),hook(.022,.132),hook(.073,.214),hook(-.073,.214),4);
            face(hook(0,.239),hook(.029,.287),hook(0,.359),hook(-.029,.287),2);
          }
        }
        block(1.49*r,.124,y+h-.012,.134,1);
      }
      const z=depth*.51;
      for(let j=0;j<=n;j++){
        const x=width*(j/n-.5);
        line(x,base,z,.064,span,2);
        line(x,base,z+.009,.094,.17,4);
        for(let k=0;k<3;k++)line(x,base+span-.32+.089*k,z+.085+.075*k,.11+.079*k,.075,2);
        if(onSet()&&j<n){
          // A single central signboard in the principal bay, lattice fans
          // on the neighbouring ones. Outer bays have full-height shutters.
          const gap=width/n,mid=x+gap*.5,y=base+span-.235,v=z+.127;
          const panel=(t,s,h,k,offset=0)=>face([mid-t,y+s,v+offset],[mid+t,y+s,v+offset],
            [mid+t,y+s+h,v+offset],[mid-t,y+s+h,v+offset],k,2*t,h);
          if(j===(n-1)/2){
            panel(.582*gap,-.219,.342,2,.057);
            for(const b of [-.21,.092])panel(.567*gap,b,.019,7,.066);
            panel(.486*gap,-.156,.19,4,.067);
          }else if((j===0||j===n-1)&&span>1.42){
            // Side shutters hinge out from the shaded gallery.
            const t=j?1:-1;
            for(let i=0;i<5;i++){
              const q=(i*.185-.47)*gap,turn=.17+.14*sin(id*64+j);
              const p=(u,s)=>[mid+q+u*gap,y+s,z-.058+turn*u*5*t];
              face(p(0,.06),p(.154,.06),p(.154,-span+.42),p(0,-span+.42),2,gap*.154,span-.36);
            }
          }else{
            panel(.5*gap,-.24,.03,2);
            for(let m=-2;m<3;m++){
              const at=(t,s)=>[mid+gap*(.173*m+t),y+s,v];
              face(at(-.091,-.223),at(-.067,-.223),at(.081,-.02),at(.058,-.02),2);
              face(at(.091,-.223),at(.067,-.223),at(-.081,-.02),at(-.058,-.02),2);
            }
          }
        }
        if(j!==n&&j%2===0)lantern(x+width/(2*n),base+span-.24,z+.21);
      }
      block(width+.36,.12,base+span-.133,.15,2,z+.054);
      roof(base+span,width*.5+.65,z+.56,upper?.87:1.3,.49);
      if(upper){
        block(width*.746,depth*.68,base+span+.38,1.25,0);
        for(let j=0;j<=n;j++)line(width*.73*(j/n-.5),base+span+.41,depth*.354,.039,1.24,2);
        roof(base+span+1.54,width*.438+.43,z+.18,1.12,.395);
      }
    }
    for(const [a,r,w,d,y,h,n,turn,two] of [
      [.811,77,7.26,3.47,5.46,1.61,7,.069,true],
      [1.308,79,4.29,2.79,5.96,1.33,3,-.38,false],
      [2.166,72,5.66,3.12,3.27,1.39,5,.46,true],
      [3.735,77,6.51,3.2,4.81,1.7,5,-.26,false],
      [4.645,80,5.65,2.81,5.87,1.47,5,-.11,true],
      [5.694,72,4.78,2.52,3.95,1.26,3,.34,false]
    ]){
      lot(a,r,turn,.57+.19*cos(a*5));
      pavilion(w,d,y,h,n,two);
    }
    // Three individually placed waterfront structures, on pilings in front
    // of the high quay. Open galleries and screens have actual parallax.
    function landing(width,depth,levels,bays,pitch,shrine){
      const r=width/2,z=depth/2;
      const post=(x,v,y,t,w,k=2)=>{
        face([x-w,y,v+w],[x+w,y,v+w],[x+w,t,v+w],[x-w,t,v+w],k,2*w,t-y);
        for(const side of [-1,1]){
          const l=x+side*w;
          face([l,y,v-w],[l,y,v+w],[l,t,v+w],[l,t,v-w],k,2*w,t-y);
        }
      };
      function lintel(l,b,y,v,h,k=2){
        face([l,y,v],[b,y,v],[b,y+h,v],[l,y+h,v],k,b-l,h);
      }
      function canopy(y,x,d,sag){
        const vertex=(s,q,k)=>[s*x*(1-.31*q),y+pitch*(.43*q+.57*q*q)+sag*s**4*(1-q),k*d*(1-q)];
        ceramics?.slope(cx,cz,co,si,20,5,(s,t)=>vertex(s,t,1),true);
        for(const side of [-1,1]){
          for(let i=-10;i<10;i++){
            const left=i/10,right=(i+1)/10;
            for(let j=0;j<5;j++){
              const a=vertex(left,j/5,side),b=vertex(right,j/5,side);
              face(a,b,vertex(right,(j+1)/5,side),vertex(left,(j+1)/5,side),1,x/10,d/5,[i*x/10,j*d/5]);
              if(!j)face([a[0],a[1]-.092,a[2]],[b[0],b[1]-.092,b[2]],b,a,2,x/10,.092);
            }
          }
          for(let j=0;j<5;j++)face(vertex(side,j/5,1),vertex(side,j/5,-1),vertex(side,(j+1)/5,-1),vertex(side,(j+1)/5,1),1,d*2,.28);
          const ridge=(a,h)=>[side*x*(.645+.209*a),y+pitch+.185*a*a+h,.03];
          for(let k=0;k<5;k++)face(ridge(k/5,0),ridge((k+1)/5,0),ridge((k+1)/5,.09),ridge(k/5,.09),1,.12,.095);
        }
        // Paired brackets rise out of the posts. Separate eave rafters,
        // raking end tiles and a return under the fascia cast real shadows.
        for(const s of [-1,1]){
          const corner=(j,h,k)=>[s*x*(1.007-.31*j)+s*k,y+pitch*(.43*j+.57*j*j)+sag*(1-j)+h,d*(1-j)];
          for(let i=0;i<9;i++){
            const l=i/9,r=(i+1)/9;
            face(corner(l,.052,.025),corner(l,.052,-.061),corner(r,.052,-.061),corner(r,.052,.025),1);
            face(corner(l,-.052,.025),corner(l,.052,.025),corner(r,.052,.025),corner(r,-.052,.025),1);
          }
          const horn=(t,h)=>[s*(x+.24*t),y+sag+.054+.39*t*t+h,d+.079*t];
          for(let j=0;j<6;j++)face(horn(j/6,-.014),horn((j+1)/6,-.014),horn((j+1)/6,.061-j*.006),horn(j/6,.067-j*.006),1);
        }
        const teeth=Math.round(2*x/.135);
        for(let i=0;i<teeth;i++){
          const t=-1+(i+.5)*2/teeth,eave=y+sag*t**4,at=x*t;
          lintel(at-.033,at+.033,eave-.154,d-.052,.061);
          face([at-.032,eave-.154,d-.05],[at+.032,eave-.154,d-.05],[at+.032,eave-.122,d-.36],[at-.032,eave-.122,d-.36],2);
        }
        block(x*1.42,.094,y+pitch-.015,.098,1);
      }
      block(width+.37,depth+.21,.372,.126,4);
      for(let j=0;j<=bays;j++)for(const v of [z,-z])post(width*(j/bays-.5),v,-.06,.392,.079,4);
      for(let level=0;level<levels;level++){
        const y=.492+level*1.18,h=level?1.21:1.16,extent=level?.83:1;
        const x=r*extent,v=z*extent;
        const n=level?bays-2:bays;
        // A narrower enclosed upper room opens to a deep timber veranda.
        if(shrine||level){
          const wallZ=v-.407;
          const edge=x*.831;
          const pts=[[-edge,y,wallZ],[edge,y,wallZ],[edge,y+.91,wallZ],[-edge,y+.91,wallZ]];
          furnish(...pts,1/1.12,0,Math.ceil(n/2));
          face(...pts,0,n/(1.04+.93*id),.91);
          lintel(-edge,edge,y+.91,wallZ,h-.91);
          for(const s of [-edge,edge])face([s,y,-v],[s,y,wallZ],[s,y+h,wallZ],[s,y+h,-v],11,2*v,h);
        }else{
          // The covered landing is open through to the street.
          for(let s=-1;s<=1;s+=2)post(s*x,-v,y,y+h,.057);
        }
        for(let j=0;j<=n;j++){
          const l=x*(2*j/n-1),gap=2*x/n;
          if(onSet()&&level&&j<n){
            const left=x*(2*j/n-1),gap=2*x/n;
            const z=v-.064;
            // Alternating rolled bamboo blinds and carved open transoms.
            const blind=Math.sin(17.71*j+id*135)>.54;
            const width=gap*.41;
            const mid=left+gap*.5;
            const bottom=y+h-(blind?.32+.243*(1+cos(4.7*j+id*21)):.304);
            if(blind){
              lintel(mid-width,mid+width,bottom,z,.036,2);
              for(let t=0;t<10;t++){
                const dy=(y+h-.15-bottom)/10;
                lintel(mid-width,mid+width,bottom+t*dy,z-.018,.86*dy,2);
              }
            }else{
              lintel(left,left+gap,bottom,z,.027);
              for(let k=0;k<4;k++){
                const x=left+gap*(.125+.25*k);
                const at=(t,dy)=>[x+gap*t,bottom+dy,z+.006];
                face(at(-.117,.013),at(.0,.147),at(.021,.147),at(-.096,.013),2);
                face(at(.117,.013),at(.0,.147),at(-.021,.147),at(.096,.013),2);
              }
            }
          }
          post(l,v,y,y+h,.039);
          post(l,v,y,y+.115,.056,7);
          for(let t=0;t<3;t++)lintel(l-.074-t*.039,l+.074+t*.039,y+h-.225+.057*t,v+.053+.035*t,.052);
          if(j===n)continue;
          if((j+level)%2===0)lantern(l+.5*gap,y+h-.167,v+.129);
          if(!level&&j===Math.floor(n/2))continue;
          lintel(l,l+gap,y+.263,v+.031,.031);
          lintel(l,l+gap,y+.056,v+.024,.035);
          for(const t of [.21,.5,.79])post(l+t*gap,v,y+.067,y+.272,.012);
        }
        lintel(-x,x,y+h-.14,v+.069,.135);
        source(0,y+.74,v-.21,x,.0,.29,.116,.04);
        if(onSet()&&!level){
          const step=2*x/n;
          if(!shrine||levels===2){
            const first=shrine?1:0;
            for(const j of [first,n-1-first]){
              const a=-x+j*step;
              sunshade(a+.036,a+step-.036,y+h-.157,v+.071,.629,j===0?0:2);
            }
          }
        }
        if(!level&&levels===2){
          block(2*x+.16,2*v+.16,y+h-.043,.113,2);
          face([-x-.16,y+h-.028,v+.29],[x+.16,y+h-.028,v+.29],[x,y+h+.192,v-.17],[-x,y+h+.192,v-.17],1,x*2,.5);
        }else canopy(y+h,x+.32,v+.36,shrine?.37:.176);
      }
    }
    for(const [a,r,turn,w,d,levels,n,pitch,shrine] of [
      [.933,56.48,.052,3.57,1.72,1,5,.59,false],
      [1.867,56.3,-.149,5.72,1.94,2,7,.792,true],
      [2.351,56.46,.285,3.08,1.67,1,3,.883,true]
    ]){
      lot(a,r,turn,.412+.15*cos(5*a));landing(w,d,levels,n,pitch,shrine);
    }

    // View corridors: a shrine on a stone terrace and a lower cloister.
    for(const [a,y,w] of [[.797,3.56,5.43],[1.58,2.71,4.78],[3.86,3.46,5.07],[5.39,2.85,4.7]]){
      lot(a,68.23,.067,.72);
      court(w,3.06,y,1.72,.74,true);
      for(const s of [-1,1]){
        lot(a+.064*s,66.86,-s*.31,.34);
        court(w*.65,2,y*.46,1.67,.1,false);
      }
    }
    // A handful of low piers with worn stairs and shaded tie posts break
    // up the continuous top of the embankment. Solid treads extend to water.
    for(const a of [.565,.827,1.022,1.337,1.61,2.03,2.83,3.35,3.86,4.36,4.97,5.63,6.14]){
      lot(a,57.41,0,.36);
      const w=1.56+rand()*1.84;
      for(let i=0;i<5;i++)block(w+.12*i,.41,.0,.57-.11*i,4,.21+i*.39);
      for(const s of [-1,1]){
        const x=s*(w*.5+.33);
        face([x-.14,.12,.25],[x+.14,.12,.25],[x+.14,1.1,.25],[x-.14,1.1,.25],2,.28,.98);
        face([x-.16,.99,.26],[x+.16,.99,.26],[x+.16,1.14,.26],[x-.16,1.14,.26],7,.32,.15);
      }
    }
  }else{
    // Tapered waterfront landmarks. The outer fins pass in front of
    // the glazing and rise into an open crown above the last occupied floor.
    function exchange(w,d,h,bend,yaw,crest,lanes){
      const rings=onSet()?32:20;
      function pt(i,v,out=0){
        const a=i*2*PI/rings;
        const q=(v-.1)*yaw;
        const widen=1+.17*sin(PI*v)-.23*v*v;
        const x=(w*widen+out)*Math.sign(sin(a))*Math.abs(sin(a))**.74;
        const z=(d*widen+out)*Math.sign(cos(a))*Math.abs(cos(a))**.74;
        return [x*cos(q)+z*sin(q)+bend*v*v,h*v+crest*v**5*(.47+.35*cos(a+.3)+.18*sin(2*a+.56)),z*cos(q)-x*sin(q)];
      }
      const line=perimeter(rings,j=>pt(j,.5));
      source(0,h,0,w,1,.032,.056,.094);
      for(let i=0;i<rings;i++){
        const fin=i%(rings===32?lanes+1:lanes)===0;
        for(let f=0;f<12;f++){
          const lo=f/12,hi=(f+1)/12;
          const at=(s,t,z)=>pt(i+s,lo+(hi-lo)*t,z);
          const skin=(t,h,r,k)=>face(at(0,t,r),at(1,t,r),at(1,h,r),at(0,h,r),k,.84,.097);
          if(f<11){
            face(at(0,0,0),at(1,0,0),at(1,1,0),at(0,1,0),5,.82,h/12,line[i]);
            if(f===10||f===4||f===8){
              skin(.87,.97,.062,7);skin(.97,1,.076,8);
              face(at(0,.87,.062),at(1,.87,.062),at(1,.87,0),at(0,.87,0),7);
            }
          }else{
            skin(.904,1,.036,7);skin(.894,.922,.047,6);
            face(at(0,0,0),at(1,0,0),pt(i+rings/2+1,lo),pt(i+rings/2,lo),7);
          }
          if(fin||f===11){
            const reach=fin?.105+.121*hi:.034;
            const span=fin?.16:.051;
            face(at(0,0,0),at(0,0,reach),at(0,1,reach),at(0,1,0),7);
            face(at(0,0,reach),at(span,0,reach),at(span,1,reach),at(0,1,reach),7);
            if(fin&&i%3===0)face(at(0,0,reach+.012),at(.046,0,reach+.012),at(.046,1,reach+.012),at(0,1,reach+.012),8);
          }
        }
      }
      block(.125,.113,h*.84,crest*.77+h*.175,7);
      block(.12,.13,h*1.015+crest*.77,.082,8);
    }
    // Place the sail at the west end. Preserve the opening over the river.
    for(const [a,r,w,d,h,bend,yaw,crest,lanes,tone] of [
      [.905,115.4,3.98,2.25,27.3,-1.61,.74,5.49,2,.27],
      [2.528,116,2.61,2.34,31,1.78,-.48,1.23,4,.704],
      [4.84,112,3.32,2.79,24.51,.37,-1.14,3.16,3,.497],
      [5.972,117,3.61,2.12,28.7,2.01,.16,5.45,5,.147]
    ]){
      lot(a,r,.062,tone);exchange(w,d,h,bend,yaw,crest,lanes);
    }
    // The side and tail shots see different banks. Shape the edge of the
    // skyline with occupied terraces and a deep cut through a paired tower.
    function skyGarden(a,r,turn,span,depth,height,layers,curve,tone){
      lot(a,r,turn,tone);
      const count=tone<.3?32:28,step=height/layers;
      const pt=(j,y,offset=0)=>{
        const phi=2*PI*j/count,v=y/height;
        const s=.94+.09*sin(v*PI)-v*v*(tone<.3?.235:.176);
        // The fins and glazed edges follow the same twisting perimeter.
        const twist=(tone<.3?.16:tone<.6?-.45:.65)*v*v;
        return [(span*s+offset)*sin(phi+twist)+curve*v*v,y,(depth*s+offset)*cos(phi+twist)];
      };
      const bays=perimeter(count,j=>pt(j,height*.41));
      for(let i=0;i<layers;i++){
        const y=i*step,h=y+step;
        const garden=i===Math.floor((.385+.4*tone)*layers)||(tone<.6&&i===layers-2);
        const recess=garden?.39:.0;
        for(let j=0;j<count;j++){
          const k=j+1;
          const wall=(a,b,v,w,kind)=>face(pt(j,a,v),pt(k,a,v),pt(k,b,w),pt(j,b,w),kind,span*.37,Math.abs(b-a),kind===5?bays[j]:null);
          office(pt(j,y,-recess),pt(k,y,-recess),pt(k,h,-recess),pt(j,h,-recess),span*.37,step,bays[j]);
          const reach=garden?.348:.093;
          if(garden||i%3===1){
            wall(y,y,-recess,reach,7);
            wall(y,y+.09,reach,reach,7);
          }
          if(garden){
            wall(y+.09,y+.142,reach,reach,8);
            wall(y+.13,y+.376,.193,.193,10);
            wall(h,h,-recess,.073,7);
          }
          if(j%(tone>.6?4:3)===0||garden&&j%2===0){
            face(pt(j,y,-recess),pt(j,y,.156),pt(j,h,.155),pt(j,h,-recess),7,.15,step);
            face(pt(j,y,.155),pt(j+.084,y,.155),pt(j+.084,h,.155),pt(j,h,.155),7,.1,step);
          }
          if(i===layers-1){
            // The top storey is a recessed observation room, with a
            // separate metal screen, deep sill and non-circular parapet.
            const top=q=>{
              const phi=2*PI*q/count+turn;
              return h+(tone<.3?1.06+.85*cos(phi):tone<.6?.65+.26*cos(2*phi-.64):1.19+.62*sin(phi+.6)+.24*cos(2*phi));
            };
            const cap=(q,t,v)=>pt(q,h+t*(top(q)-h),v);
            const cladding=(l,u,d,e,k)=>face(cap(j,l,d),cap(j+1,l,d),cap(j+1,u,e),cap(j,u,e),k,.46,Math.max(.05,(u-l)*(top(j)-h)),k===5?bays[j]:null);
            cladding(0,0,.046,-.19,7);
            cladding(0,.9,-.19,-.19,5);
            cladding(.9,.935,-.19,.053,7);
            cladding(.935,.98,.053,.053,7);
            cladding(.98,1.,.053,.053,tone<.6?8:7);
            cladding(1,1,.053,-.41,7);
            if(j%2===0||tone>.65){
              face(cap(j,.0,-.19),cap(j,.0,.066),cap(j,1,.066),cap(j,1,-.19),7,.24,1);
              face(cap(j,.0,.066),cap(j+.115,.0,.066),cap(j+.115,1,.066),cap(j,1,.066),7,.06,1);
            }
            if(tone>.3&&tone<.6)cladding(.33,.43,.017,.024,7);
            const middle=[curve,h+.073,0];
            face(cap(j,0,0),cap(j+1,0,0),middle,middle,7);
          }
        }
      }
    }
    skyGarden(1.673,108,.26,3.04,2.27,18.63,9,-1.05,.756);
    skyGarden(2.082,97,-.14,3.45,2.38,21.94,11,1.44,.227);
    skyGarden(2.179,101,.11,2.88,2.41,17.42,8,-.83,.438);
    lot(2.13,99,-.4,.41);
    for(const y of [10.46,14.11]){
      block(7.71,.97,y,.67,5);
      block(7.84,1.01,y-.098,.102,7);
      block(7.81,1.02,y+.63,.04,8);
      for(let j=-4;j<4;j++){
        const x=j*.78;
        face([x,y,.51],[x+.041,y,.51],[x+.42,y+.64,.51],[x+.376,y+.64,.51],7);
        face([x+.78,y,.51],[x+.74,y,.51],[x+.376,y+.64,.51],[x+.42,y+.64,.51],7);
      }
    }

    // Each quarter has a different grain, colour and height envelope. Keep
    // the silhouettes of the five hero towers clear against the sky.
    seed=6832;
    for(let cluster=0;cluster<17;cluster++){
      const angle=cluster*2*PI/17+.057;
      const height=6.5+rand()*7.6+2.27*cos(4.4*cluster);
      for(let j=-3;j<=3;j++){
        const a=angle+j*.044+(rand()-.5)*.014;
        const back=j%2===0;
        const w=2.1+rand()*2.84,d=1.54+rand()*2.06;
        const h=(height-1.18*Math.abs(j))*(.41+.74*rand())*(.88+.18*sin(2.14*angle+1.4*j));
        lot(a,(back?97:75.5)+rand()*2.3,rand()*.91-.4,rand());
        if(!back&&[.635,.716,.982,1.135,1.29,2.339,3.02,4.96,5.344].some(t=>cos(a-t)>.996))continue;
        const cut=h*(.52+.36*rand());
        block(w,d,0,cut,5);
        block(w*.78,d*.77,cut,h-cut,5,-d*.09);
        if(id<.19){
          block(w*.79,d*.79,h,.23,7,-d*.09);
          block(.093,.107,h+.22,1.+id*5.,7);
          block(.085,.089,h+1.22+id*5.,.125,8);
        }else if(id<.88){
          for(let k=0;k<1+Math.floor(id*3);k++)block(w*(.59-.13*k),d*.52,h+.33*k,.33,7,-d*.165);
        }else{
          const lip=(x,f)=>[x*w*.39,h+f*(.62+x*.47),d*.31];
          face(lip(-1,0),lip(1,0),lip(1,1),lip(-1,1),7,w,1.);
          face(lip(-1,1),lip(1,1),lip(1,1.08),lip(-1,1.08),6);
        }
        if(id>.46)block(w+.03,d+.04,cut-.15,.09,8);
      }
    }
    // Rounded hotels, inclined office slabs and an asymmetric split tower.
    // The reveal between wings is open to the sky. Vertical mullions share
    // floor elevations with the curved facade, even across panel joints.
    for(const [a,r,w,h,form] of [
      [.521,94,4.9,14.7,1],[.832,94,4.8,13.6,2],[1.038,96,5.21,20.27,0],
      [1.076,93,3.34,14.2,1],[1.232,99,3.8,11.8,2],[1.557,95,4.78,12.8,1],
      [1.847,95,5.22,17,0],[2.071,82,5.81,17.4,2],[2.76,96,5.85,19.6,1],
      [3.38,94,4.88,15.47,0],[3.62,96,4.7,21.,2],[4.073,96,4.36,17.37,1],
      [4.375,81,5.51,16.24,2],[4.858,94,4.33,14.29,0],[5.255,96,5.17,20.26,1],
      [5.652,96,4.21,17.5,0],[6.13,85,4.78,18.55,2]
    ]){
      lot(a,r,.23*cos(a*8),.49+.41*sin(a*13.));
      source(0,h,0,w*.46,1,.013,.021,.041);
      const wings=form===2?2:1;
      const mainTone=id;
      for(let side=0;side<wings;side++){
        if(wings===2)id=side?.197+.096*sin(a*64):.526+.148*cos(a*19);
        const span=form===2?w*(side?.485:.422):w;
        const steps=form===0&&onSet()?30:form===0?18:8;
        const pt=(j,v,lip=0)=>{
          const q=j*2*PI/steps+PI/8;
          // Terminate the rake at the roof. The terrace and the two
          // bridge landings must both meet a horizontal finished floor.
          const roofRamp=Math.min(1,Math.max(0,(v-.916)/.084));
          const crest=form===0?1-.054*cos(q)*roofRamp:form===1?.93+.12*sin(q):
            1-side*.19+roofRamp*(side?.047*sin(q+7*a):.035*cos(q-11*a));
          const width=span*(.52-(form===2&&side?.163:.096)*v+lip);
          const bend=form===1?v*v*1.62:v*.64*sin(9*a);
          const scale=form===0?1:1.09/Math.max(Math.abs(sin(q)),Math.abs(cos(q)));
          const shift=form===2?w*(side-.5)*(.56+.24*v*v):0;
          return [shift+width*sin(q)*scale+bend,h*crest*v,width*cos(q)*scale-.79*side];
        };
        const run=perimeter(steps,j=>pt(j,.45),side*127);
        for(let j=0;j<steps;j++){
          for(let level=0;level<4;level++){
            const v=level*.25,f=v+.25;
            office(pt(j,v),pt(j+1,v),pt(j+1,f),pt(j,f),span*PI/steps,h*.25,run[j]);
            if(level===3||form===0&&level%2===0||form===1&&level===1){
              face(pt(j,f-.01,.013),pt(j+1,f-.01,.013),pt(j+1,f,.013),pt(j,f,.013),7);
              face(pt(j,f-.004,.015),pt(j+1,f-.004,.015),pt(j+1,f,.015),pt(j,f,.015),level===3?6:8);
            }
            if(j%2===0&&form!==0){
              const t=j+.047;
              face(pt(j,v,.011),pt(t,v,.011),pt(t,f,.011),pt(j,f,.011),j%4?6:7);
            }
          }
          // Continue the curtain wall through a set-back, occupied roof
          // pavilion. Corner service cores break up the glass silhouette.
          if(onSet()){
            const front=Math.cos((j+.5)*2*PI/steps+PI/8);
            const crown=form===0?.057:form===2?(side?.039:.107):.082;
            const taper=q=>.62+.29*sin(2*PI*q/steps+.81+6.4*a);
            const top=(q,t,out)=>pt(q,1+crown*t*taper(q),out);
            const trim=(x,y,d,e,k)=>face(top(j,x,d),top(j+1,x,d),top(j+1,y,e),top(j,y,e),k,span*PI/steps,Math.max(.046,h*crown*(y-x)),k===5?run[j]:null);
            trim(0,.85,-.071,-.071,5);
            trim(.85,.93,-.071,-.024,7);
            trim(.93,1,-.024,-.024,form===0||form===2&&side?7:8);
            trim(1,1,-.024,-.21,7);
            const centre=top(j,1,-.52);
            face(top(j,1,-.21),top(j+1,1,-.21),centre,centre,7);
            if(j%2===0||form!==0)face(top(j,.0,-.076),top(j,.0,.004),top(j,1,.004),top(j,1,-.076),7,.14,.74);
            // Inhabited loggias on the four hotels facing the water. The
            // balustrade stands proud of the wall, leaving its shadow visible.
            // A split hotel uses a deep bronze frame on one wing and a
            // stepped winter garden on the other. Attach to the *actual*
            // chords of the octagon, including the lean of the upper bays.
            if(form===2&&front>.36){
              const edge=(u,t,z)=>{
                const p=pt(j,t,z),q=pt(j+1,t,z);
                return p.map((x,i)=>x+u*(q[i]-x));
              };
              const rib=(l,b,r,h,w,z,k)=>{
                face(edge(l-w,b,z),edge(l+w,b,z),edge(r+w,h,z),edge(r-w,h,z),k);
                face(edge(l-w,b,0),edge(l-w,b,z),edge(r-w,h,z),edge(r-w,h,0),7);
              };
              if(!side){
                const sections=a>1.5?4:3;
                for(let i=0;i<sections;i++){
                  const lo=.26+.74*i/sections,hi=.26+.74*(i+1)/sections;
                  const flip=(i+j)%2===0;
                  rib(flip?.034:.966,lo,flip?.966:.034,hi,.026,.044,7);
                  if(front>.82)rib(.49,lo,.49,hi,.019,.052,i===sections-1?8:7);
                }
              }else{
                for(let i=0;i<4;i++){
                  const y=.421+.162*i,z=.042+.041*(1+cos(j+i*.81));
                  face(edge(0,y,0),edge(1,y,0),edge(1,y,z),edge(0,y,z),7);
                  face(edge(0,y,z),edge(1,y,z),edge(1,y+.012,z),edge(0,y+.012,z),7);
                  face(edge(0,y+.012,z),edge(1,y+.012,z),edge(1,y+.03,z),edge(0,y+.03,z),10,span*.4,.245);
                  if(i===2)face(edge(0,y,z+.003),edge(1,y,z+.003),edge(1,y+.004,z+.003),edge(0,y+.004,z+.003),8);
                }
              }
            }
            if(front>-.18&&form===0){
              const start=form===0?.129+.068*(1+cos(a*23)):.263;
              for(let deck=0;deck<4;deck++){
                if(cos(deck*2+a*14)<-.78)continue;
                const v=start+deck*.209;
                const reach=.024+.033*(.5+.5*cos(a*37+2*deck+j*.19));
                const belt=(l,r,z,t,k)=>face(pt(j,v+l,z),pt(j+1,v+l,z),pt(j+1,v+r,t),pt(j,v+r,t),k,span*PI/steps,.15);
                belt(0,0,-.006,reach,7);
                belt(0,.005,reach,reach,7);
                belt(.005,.017,reach-.005,reach-.005,10);
                if(deck===2&&id>.7)belt(.016,.018,reach,reach,8);
                if(j%4===0)face(pt(j,v,.0),pt(j,v,reach),pt(j,v+.026,reach),pt(j,v+.026,0),7);
              }
            }
          }
          const p=pt(j,1),b=pt(j+1,1),far=pt(j+steps*.5,1);
          const mid=[(p[0]+far[0])*.5,(p[1]+far[1])*.5,(p[2]+far[2])*.5];
          face(p,b,mid,mid,7);
        }
      }
      if(form===2){
        id=mainTone;
        // The second wing is both farther away and shorter. A centred
        // straight block used to leave its upper landing hanging in air.
        for(const f of [.45,.717]){
          const y=h*f;
          const axis=side=>{
            const v=f/(1-.19*side);
            return [w*(side-.5)*(.56+.24*v*v)+v*.64*sin(9*a),-.79*side];
          };
          const [left,near]=axis(0),[right,far]=axis(1);
          const point=(t,dy,z)=>[left+(right-left)*t,y+dy,near+(far-near)*t+z];
          for(const side of [-1,1]){
            const wall=(t,b,z,k)=>face(point(0,t,z*side),point(1,t,z*side),
              point(1,b,z*side),point(0,b,z*side),k,right-left,b-t);
            wall(0,.38,.498,5);
            wall(.38,.461,.53,7);
            wall(-.086,0,.54,7);
            wall(-.047,-.018,.546,8);
            for(let i=0;i<8;i++){
              const t=i/8,u=t+.125;
              const p=(s,h)=>point(s,h,.514*side);
              face(p(t,0),p(t+.011,0),p(u,.38),p(u-.011,.38),7);
            }
          }
          for(const dy of [-.086,.461])
            face(point(0,dy,-.54),point(1,dy,-.54),point(1,dy,.54),point(0,dy,.54),7);
        }
      }
    }
    // Low street blocks: a staggered glazed concourse with deep brise-soleil,
    // planted roofs and a recessed strip of shopfronts beneath the platforms.
    for(let i=0;i<46;i++){
      const a=(i+.65+rand()*.45)*2*PI/46;
      lot(a,70.8+rand(),.26*sin(a*8.),rand());
      const h=2.3+3.2*rand(),w=4.63+3.87*rand(),z=1.42;
      block(w,2.5,.08,h,5);
      const floors=Math.floor(h/.72);
      for(let j=1;j<=floors;j++){
        const y=h*j/floors;
        const r=w*(.48+.072*sin(j*1.3+a*29));
        face([-r,y,z],[r,y,z],[r,y+.107,z],[-r,y+.107,z],7,r*2,.107);
        face([-r,y,z],[r,y,z],[r,y,z-.26],[-r,y,z-.26],j===floors?8:7,r*2,.26);
        if(j%3===0)face([-r*.93,y+.11,z],[r*.93,y+.11,z],[r*.93,y+.29,z],[-r*.93,y+.29,z],10,r*1.86,.18);
      }
    }
  }
  // A layered skyline in the distant gaps, with offset crowns, roof gardens
  // and a partly open mechanical floor under the lattice spires.
  if(city)for(const [a,r,w,h,n] of [
    [.553,103,3.8,21,3],[.624,105,2.94,15.9,2],[.746,108,3.7,13.5,3],
    [1.218,102,4.56,22.2,4],[1.304,108,3.8,17.7,2],[1.84,102,3.54,13,3],
    [2.48,99,3.5,21,3],[2.592,104,4.74,18.6,3],[3.54,103,5.6,16.7,3],
    [4.26,100,4.26,15.7,2],[5.73,103,3.88,21.3,3],[6.09,99,4.47,13.9,3]
  ]){
    lot(a,r,-.114,.13+.73*(1+cos(13*a))*.5);
    const deck=h*.57;
    block(w,3.21,0,deck,5);
    for(let j=0;j<n;j++){
      const step=(h-deck)/n,off=.22*j-.37,y=deck+j*step;
      const width=w*(.95-.12*j);
      block(width,3.13,y,step,5,off);
      block(width+.18,3.32,y,.15,7,off);
      block(width+.15,3.26,y+.15,.066,8,off);
      for(const side of [-1,1]){
        const x=side*width*.46,z=off+1.59;
        face([x-.065,y,z],[x+.065,y,z],[x+.065,y+step,z],[x-.065,y+step,z],6,.13,step);
      }
    }
    const s=w*.24;
    for(let k=-4;k<=4;k++){
      const x=k*s*.24,h2=h+.91+.57*k*.25;
      face([x-.044,h,1.4],[x+.044,h,1.4],[x+.044,h2,1.4],[x-.044,h2,1.4],7,.09,1);
    }
    block(.074,.072,h,.14*h,7);
    block(.087,.088,h*1.14,.082,8);
  }
  const bounce=new Uint8Array(pos.length/3*4),neighbour=new Uint8Array(pos.length);
  for(let i=0,j=0;i<pos.length;i+=3,j+=4){
    const x=pos[i],y=pos[i+1],z=pos[i+2];
    const cell=Math.floor(x/7)*128+Math.floor(z/7);
    let sky=1,r=0,g=0,b=0,wx=0,wz=0,weight=0;
    for(let dx=-128;dx<=128;dx+=128)for(let dz=-1;dz<=1;dz++){
      const near=bins.get(cell+dx+dz);
      if(!near)continue;
      for(const s of near){
        const d2=(s.X-x)**2+(s.Z-z)**2;
        if(d2>49)continue;
        const v=s.y-y;
        const gain=Math.max(0,1-d2/49)/(1+(d2+v*v)/(s.r*s.r));
        if(s.wall&&v>0){
          const cover=v/(v+1.5)*s.r*s.r/(s.r*s.r+d2);
          sky*=1-.41*cover;
          // Accumulate the direction and solid angle of adjacent walls.
          // A facade facing a courtyard receives reflected sun from them.
          if(d2>1.13*s.r*s.r){
            const w=cover/Math.sqrt(d2);
            wx+=(s.X-x)*w;wz+=(s.Z-z)*w;weight+=cover;
          }
        }
        r+=s.red*gain;g+=s.green*gain;b+=s.blue*gain;
      }
    }
    const inv=1/Math.max(.001,weight);
    neighbour[i]=Math.round(127.5*(1+wx*inv));
    neighbour[i+1]=Math.round(127.5*(1+wz*inv));
    neighbour[i+2]=Math.round(255*Math.min(1,weight));
    bounce[j]=Math.min(255,255*r);bounce[j+1]=Math.min(255,255*g);
    bounce[j+2]=Math.min(255,255*b);bounce[j+3]=Math.round(sky*255);
  }
  const g=new THREE.BufferGeometry();
  // Geometry identity prevents a stale transfer pack from lighting a new facade.
  let layout=2166136261;
  for(let i=0;i<pos.length;i++)layout=Math.imul(layout^Math.round(pos[i]*1000),16777619);
  const transport=new THREE.Uint8BufferAttribute(new Uint8Array(pos.length/3*4),4,true);
  g.setAttribute('transport',transport);
  g.setAttribute('cyclesLight',new THREE.Uint8BufferAttribute(new Uint8Array(pos.length),3,true));
  const rooms=new Uint8Array(pos.length/3);
  const extra=new Uint8Array(pos.length);
  for(const [i,floors] of glazed){
    rooms.fill(floors[0],i,i+4);
    for(let v=i;v<i+4;v++)extra.set(floors.slice(1),v*3);
  }
  g.setAttribute('otherFloors',new THREE.Uint8BufferAttribute(extra,3));
  g.setAttribute('roomLevel',new THREE.Uint8BufferAttribute(rooms,1));
  g.setAttribute('neighbour',new THREE.Uint8BufferAttribute(neighbour,3,true));
  g.setAttribute('bounce',new THREE.Uint8BufferAttribute(bounce,4,true));
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('style',new THREE.Float32BufferAttribute(info,2));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  // Store the angular extent and roof height of the opposite bank in
  // 8 KiB. A reflected ray can test that silhouette without rendering the
  // city once for each facade. Keep it out of the lake program.
  if(city){
    const size=2048,profile=new Uint8Array(size*4);
    const azimuth=i=>Math.atan2(pos[i],pos[i+2])*size/(2*PI);
    for(let i=0;i<pos.length;i+=12){
      if(info[i/3*2]>11.5)continue;
      const a=azimuth(i);
      let lo=0,hi=0,h=0;
      for(let j=i;j<i+12;j+=3){
        const angle=azimuth(j)-a;
        const delta=angle-size*Math.round(angle/size);
        lo=Math.min(lo,delta);hi=Math.max(hi,delta);h=Math.max(h,pos[j+1]);
      }
      for(let j=Math.floor(a+lo);j<=Math.ceil(a+hi);j++){
        const p=4*(j&(size-1));
        if(h*9<=profile[p])continue;
        profile[p]=Math.min(255,h*9);
        profile[p+1]=255*info[i/3*2+1];
        profile[p+2]=Math.hypot(pos[i],pos[i+2])*2;
        profile[p+3]=255;
      }
    }
    const map=new THREE.DataTexture(profile,size,1);
    map.wrapS=THREE.RepeatWrapping;
    map.magFilter=map.minFilter=THREE.LinearFilter;
    map.needsUpdate=true;dispose.push(map);
    u.roofProfile={value:map};
  }
  dispose.push(g,m);
  const districtMesh=sectorMesh(g,m,arcs);
  districtMesh.userData.layout=layout>>>0;
  return districtMesh;
}

// The far shore and the buildings use the same azimuth cut. Each camera
// selects its own range, including the mirrored view and off-axis tiles.
export function sectorMesh(g,m,arcs){
  const sectors=arcs.length,PI=Math.PI;
  // A second copy lets a view crossing north submit one continuous range.
  const starts=[0];
  for(const sector of arcs)starts.push(starts.at(-1)+sector.length);
  const size=starts.at(-1);
  const indices=new Uint32Array(2*size);
  for(let i=0;i<sectors;i++)indices.set(arcs[i],starts[i]);
  indices.copyWithin(size,0,size);
  g.setIndex(new THREE.BufferAttribute(indices,1));
  return sectorView(g,m,starts);
}
export function sectorView(g,m,starts){
  const sectors=starts.length-1,size=starts[sectors],PI=Math.PI;
  const mesh=new THREE.Mesh(g,m),forward=new THREE.Vector3();
  mesh.userData.starts=starts;
  mesh.onBeforeRender=(_,scene,camera)=>{
    camera.getWorldDirection(forward);
    const projection=camera.projectionMatrix.elements;
    const angle=Math.atan2(-forward.x,-forward.z);
    const half=Math.atan((1+Math.abs(projection[8]))/projection[0]);
    const eye=Math.hypot(camera.position.x,camera.position.z);
    // Allow for projecting roofs, crowns, the near pier and camera offset.
    const margin=Math.asin(Math.min(1,(eye+9)/55));
    const reach=Math.ceil((half+margin)*sectors/(2*PI));
    if(Math.abs(forward.y)>.32||reach>=sectors/2){
      g.setDrawRange(0,size);
      return;
    }
    const first=(Math.floor((angle/(2*PI)+1)*sectors)+sectors-reach)%sectors;
    const end=first+2*reach+1;
    g.setDrawRange(starts[first],starts[end%sectors]+(end>=sectors?size:0)-starts[first]);
  };
  return mesh;
}

export function districtMaterial(city,u){
  // The district computes its own air path and lighting in every pass.
  // A raw WebGL2 program shares a single cache key between GI, reflections
  // and the main scene even when their Three.js fog and light counts differ.
  const m=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,uniforms:u,defines:city?{METRO:1}:{},side:THREE.DoubleSide,
    blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
    vertexShader:`
      precision highp float;
      precision highp int;
      #define attribute in
      #define varying out
      in vec3 position;
      in vec2 uv;
      uniform mat4 modelMatrix,projectionMatrix,viewMatrix;
      attribute vec4 transport;
      attribute vec3 cyclesLight;
      varying vec3 irradianceBaked;
      varying vec4 skyTransport;
      attribute vec2 style;
      attribute float roomLevel;
      uniform float uTime,wet;
      attribute vec3 otherFloors;
      varying vec4 landing;
      attribute vec3 neighbour;
      varying vec3 adjacent;
      attribute vec4 bounce;
      varying vec4 indirect;
      varying vec2 panel,kind;
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        skyTransport=transport;irradianceBaked=cyclesLight*cyclesLight;
        kind=style;panel=uv;indirect=bounce;landing=vec4(roomLevel,otherFloors);
        if(style.x==9.&&uv.x>11.){
          float release=smoothstep(1.,1.23,uv.y);
          float bow=sin(3.14159*mod(uv.x,2.))*sin(3.14159*min(1.,uv.y));
          float wave=sin(1.65*uTime+dot(world.xz,vec2(1.91,-.81)));
          world.y+=wave*(.027*bow+.019*release)*(1.-.61*wet);
          world.xz+=release*wave*vec2(.037,-.016);
        }
        adjacent=vec3(2.*neighbour.xy-1.,neighbour.z);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      precision highp float;
      precision highp int;
      precision highp sampler2D;
      #define varying in
      #define texture2D texture
      out vec4 districtColor;
      uniform vec3 cameraPosition;
      varying vec4 landing;
      bool occupiedFloor(float level){
        return level>=0.&&any(lessThan(abs(landing-vec4(level+1.)),vec4(.1)));
      }
      uniform float transferGain,roomGain,cyclesGain;
      varying vec3 irradianceBaked;
      uniform sampler2D roomMap,oppositeBank,bankRange;
      uniform float bankReflect;
      varying vec4 skyTransport;
      uniform float uTime,uNight,sunset,haze,cloud,deep,snow,flash;
      uniform vec4 streetClock;
      uniform vec3 sunDir,burstColor;
      uniform vec3 shellCenter[4];
      uniform vec4 pools[4];
      uniform sampler2D grain;
      uniform float skyMode;
      ${airShader}
      #ifdef METRO
        uniform sampler2D roofProfile;
      #endif
      uniform float wet,daylightGain;
      uniform mat4 lens;
      uniform float wishTime;
      varying vec4 indirect;
      uniform sampler2D bankDepth,wallMap;
      #ifndef METRO
        uniform sampler2D plasterPhoto,plasterNormal;
        uniform float fieldReady;
      #endif
      uniform float surfaceGain;
      varying vec3 adjacent;
      uniform mat4 bankLens;
      uniform float bankShadow;
      float tenantDraw(vec2 house){
        vec3 t=fract(house.xyx*vec3(.1031,.1089,.13787));
        t+=dot(t,t.yzx+33.33);
        return fract((t.x+t.y)*t.z);
      }
      float sunVisibility(vec3 p,vec3 normal){
        if(bankShadow<.001)return 1.;
        vec3 q=(bankLens*vec4(p+.065*normal,1.)).xyz*.5+.5;
        float size=float(textureSize(bankDepth,0).x);
        vec2 pixel=q.xy*size-.5;
        vec2 start=(floor(pixel)+.5)/size;
        vec2 f=fract(pixel);
        vec2 d=vec2(1./size,0.);
        vec4 depths=vec4(texture2D(bankDepth,start).r,texture2D(bankDepth,start+d.xy).r,
                         texture2D(bankDepth,start+d.yx).r,texture2D(bankDepth,start+d.xx).r);
        vec4 mask=smoothstep(vec4(q.z-.00052),vec4(q.z-.00008),depths);
        return mix(1.,mix(mix(mask.x,mask.y,f.x),mix(mask.z,mask.w,f.x),f.y),bankShadow*.91);
      }
      uniform vec3 wishTint,holidayLight;
      const float uCity=${city?'1.':'0.'};
      uniform float uAspect,uParallax;
      uniform vec2 banks;
      varying vec2 panel,kind;
      varying vec3 world;

      // Trace a ray in room coordinates. Coordinates are continuous across
      // neighbouring panes in the same suite. Distances are in floor heights.
      // Return interior light and distance to the visible wall for glazing.
      // Intersect the reflected ray with the opposite bank, then
      // project from the same capture centre as the vehicle. Filter in
      // angular space and constrain every mip footprint to one face.
      vec4 bankMirror(vec3 ray,float radius,float lod){
        vec2 dir=ray.xz/max(.001,length(ray.xz));
        float along=dot(world.xz,dir);
        float delta=along*along+radius*radius-dot(world.xz,world.xz);
        float distanceToWall=sqrt(max(.0,delta))-along;
        vec3 p=world-vec3(0.,.98,0.)+ray*distanceToWall/max(.001,length(ray.xz));
        float axis=max(abs(p.x),abs(p.z));
        float face=abs(p.x)>abs(p.z)?(p.x>.0?1.:3.):(p.z<.0?0.:2.);
        float across=abs(p.x)>abs(p.z)?sign(p.x)*p.z:-sign(p.z)*p.x;
        vec2 q=.5+.5*vec2(across,2.4*p.y)/max(.001,axis);
        // Correct shell parallax against the actual depth seen by the
        // panoramic camera. Near/far and optical centre match the bank pass.
        vec2 coord=clamp(q,vec2(.002,.004),vec2(.998,.996));
        float z=textureLod(bankRange,vec2((face+coord.x)*.25,coord.y),0.).r;
        float axial=1025./(205.-200.*z);
        float slope=abs(p.x)>abs(p.z)?dir.x*sign(p.x):dir.y*sign(p.z);
        float offset=(axial-axis)/max(.08,slope);
        float confidence=(1.-smoothstep(.998,1.,z))*smoothstep(.1,.48,slope);
        confidence*=1.-smoothstep(9.,26.,abs(offset));
        p+=ray*(offset*confidence/max(.001,length(ray.xz)));
        across=face==1.?p.z:face==3.?-p.z:face==0.?p.x:-p.x;
        q=.5+.5*vec2(across,2.4*p.y)/max(1.,axis+offset*confidence*slope);
        vec2 margin=exp2(ceil(lod))/(vec2(textureSize(oppositeBank,0))*vec2(.25,1.));
        vec2 uv=clamp(q,margin,1.-margin);
        vec4 sampleValue=textureLod(oppositeBank,vec2((face+uv.x)*.25,uv.y),lod);
        float valid=smoothstep(.0,6.,-along)*smoothstep(0.,12.,delta);
        return sampleValue*valid*(1.-smoothstep(.42,.50,abs(q.y-.5)));
      }
      // The rear plaster, side return and front furniture intersect the
      // same ray at three distinct depths. Keep neighbouring suites apart
      // even in the coarse mips used in the water and paint passes.
      vec4 suiteLayer(vec2 p,float plan,float row,float footprint){
        float level=clamp(log2(max(1.,footprint*144.))-.56,0.,4.);
        vec2 pad=(.86*exp2(ceil(level))+.4)/vec2(320.,160.);
        vec2 tc=(vec2(plan,row)+clamp(p,pad,1.-pad))*vec2(.5,.25);
        return textureLod(roomMap,tc,level);
      }
      vec2 roomLight(vec2 p,vec2 ray,float depth,float seed,float aa,float modern){
        vec2 wall=mix(p,1.-p,step(vec2(.0),ray))/max(abs(ray),vec2(.001));
        float travel=min(depth,min(wall.x,wall.y));
        vec2 at=p+travel*ray;
        float back=smoothstep(depth-.10,depth,travel);
        float horizontal=step(wall.y,wall.x)*(1.-back);
        float ceiling=horizontal*step(.5,at.y);
        float floorHit=horizontal-ceiling;
        float side=1.-back-horizontal;
        float z=travel/depth;
        // Daylight falls off with distance from the recess. A ceiling
        // strip, wooden beams or a divider sit behind the front glass.
        float edge=min(at.x,1.-at.x);
        float shade=.52+.48*smoothstep(.0,.28,at.y);
        shade*=.65+.35*smoothstep(.0,.16+aa,edge+side*z);
        float room=mix(.46+.34*z,shade,back)+.49*ceiling-.29*floorHit;
        float soffit=abs(z-.49);
        room+=ceiling*(.46+.47*modern)*(1.-smoothstep(.045,.13+aa,soffit));
        float panelX=.27+.44*seed;
        float frame=1.-smoothstep(.021,.039+.45*aa,abs(at.x-panelX));
        room*=1.-back*frame*(.33+.22*modern);
        // Intermediate plane moves relative to both the window and rear wall.
        vec2 mid=p+ray*depth*.42;
        float inside=step(.42,z)*smoothstep(.0,.12,min(mid.x,1.-mid.x));
        float divider=1.-smoothstep(.036,.091+aa*.32,abs(mid.x-.91+panelX*.79));
        float desk=1.-smoothstep(.25,.33+aa*.27,mid.y);
        room*=1.-inside*max(.65*desk,(.58-.25*modern)*divider);
        room+=.31*back*smoothstep(.50,.88,at.y)*(1.-frame);
        float visible=roomGain*(1.-smoothstep(.079,.233,aa));
        if(visible>.001){
          float plan=step(.5,fract(seed*7.87));
          float reverseRoom=step(.48,fract(seed*4.61));
          vec2 farUV=vec2(mix(at.x,z,side),at.y);
          farUV.x=mix(farUV.x,1.-farUV.x,reverseRoom);
          vec3 rear=suiteLayer(farUV,plan,modern,aa).rgb;
          float lum=dot(rear,vec3(.24,.64,.12));
          float light=(.061+1.84*lum*lum)*(.76+.29*seed);
          // Pane-to-pane continuity for the blind at the far wall.
          float curtain=fract(seed*43.717);
          float blind=smoothstep(.32+.55*curtain,.42+.55*curtain,farUV.y);
          float weave=cos(52.*farUV.y)*(1.-smoothstep(.01,.08,aa));
          light=mix(light,.52+.14*weave,.68*blind*step(.58,fract(seed*31.1)));
          float furnishing=mix(.32,.58,fract(seed*7.13));
          vec2 frontUV=p+ray*depth*furnishing;
          float span=.74+.51*fract(seed*17.1);
          frontUV.x=(frontUV.x-.5)*span+.5;
          frontUV.x=mix(frontUV.x,1.-frontUV.x,step(.44,fract(seed*3.23)));
          vec4 front=suiteLayer(frontUV,step(.5,fract(seed*12.41)),modern+2.,aa);
          float cover=front.a*smoothstep(furnishing-.028,furnishing+.022,z);
          cover*=smoothstep(.0,.041,min(frontUV.x,1.-frontUV.x))*smoothstep(.034,.17,seed);
          float key=dot(front.rgb,vec3(.24,.64,.12));
          light=mix(light,light*(.28+.48*z),side);
          light=mix(light,room,horizontal);
          light=mix(light,.038+key*key*1.92,cover);
          room=mix(room,light,.92*visible);
        }
        // A side partition cuts the viewing ray in front of the rear wall.
        // Some bays open to a wider gallery. Use the tenant's seed for
        // continuity across its panes, never individual window numbers.
        float sideX=mix(.16,.84,step(.5,seed));
        float ht=(sideX-p.x)*sign(ray.x)/max(abs(ray.x),.002);
        float hz=ht/depth;
        float doorY=p.y+ray.y*ht;
        float jambWidth=.027+.53*aa;
        float screen=smoothstep(.34,.48,hz)*(1.-smoothstep(.85,.99,hz))
          *smoothstep(.0,jambWidth,travel-ht)*smoothstep(.025,.11,abs(ray.x));
        float doorway=smoothstep(.08,.08+jambWidth,abs(hz-.69))
          +smoothstep(.76,.76+jambWidth,doorY);
        float wood=smoothstep(.45,.76,fract(29.37*seed))*(1.-.42*modern);
        room*=1.-min(1.,doorway)*screen*(.31+.44*wood)*(1.-smoothstep(.08,.21,aa));
        // Ceiling light washes down on the working area. A soft footprint
        // from the counter suppresses spill on the back wall and floor.
        float glowX=mix(.26,.74,fract(12.84*seed));
        float wash=max(0.,1.-dot(vec2((at.x-glowX)*1.24,(at.y-.78)*.87),
                                 vec2((at.x-glowX)*1.24,(at.y-.78)*.87)));
        float occlusion=(1.-smoothstep(.0,.22+aa,abs(z-.47)))*floorHit;
        room*=.84+.28*wash*wash-.31*occlusion;
        room+=.18*wash*wash*back*step(.48,fract(seed*19.7))*(1.-frame);
        return vec2(room,z);
      }
      void main(){
        // Subpixel facade triangles can have parallel position derivatives
        // at a partially covered MSAA sample. A degenerate face has no
        // defined reflection plane. Keep the valid sample behind it.
        vec3 plane=cross(dFdx(world),dFdy(world));
        float area2=dot(plane,plane);
        vec3 normal=plane*inversesqrt(max(1.e-18,area2));
        vec3 eye=normalize(cameraPosition-world);
        float k=kind.x,id=kind.y;
        float visibility=sunVisibility(world,normal)*mountainSun(world,normal);
        float openLight=cloudGap(world)*daylightGain;
        float incoming=openLight*visibility;
        float sun=max(0.,dot(normal,sunDir))*incoming;
        float roughness=.83,opacity=1.;
        vec3 specular=vec3(0.);
        float specWeight=.027;
        vec2 wallCoord=vec2(dot(world.xz,vec2(.815,-.58)),world.y+.33*world.x);
        float salt=texture2D(grain,wallCoord*.104+id).r;
        float weathering=texture2D(grain,wallCoord*vec2(.026,.0031)+id*.14).r;
        vec3 surface=vec3(.39,.36,.32);
        vec3 glow=vec3(0.);
        vec3 neon=mix(vec3(.056,.84,1.),vec3(.95,.14,.57),smoothstep(.31,.84,id));
        // Orient increasing U correctly on opposite sides of a building.
        vec3 du=dFdx(world)*dFdy(world.y)-dFdy(world)*dFdx(world.y);
        float orient=sign(dFdx(panel.x)*dFdy(world.y)-dFdy(panel.x)*dFdx(world.y));
        vec3 tangentU=du*(orient*inversesqrt(max(1.e-18,dot(du,du))));
        vec3 upU=cross(normal,tangentU)*orient;
        if(upU.y<0.)upU=-upU;
        vec2 viewSlope=vec2(dot(eye,tangentU),dot(eye,upU))/max(.25,dot(eye,normal));
        // Plaster and weathering are continuous across stacked walls.
        vec2 wallUV=vec2(dot(world.xz,vec2(.203,-.179)),world.y*.21)+id;
        vec3 scanned=texture2D(wallMap,wallUV).rgb;
        float worn=surfaceGain*(scanned.g-.505);
        #ifndef METRO
        if(k<.5){
          vec2 bay=panel*vec2(1.04+.93*id,1.12);
          vec2 f=fract(bay);
          float plaster=texture2D(grain,world.xz*.014+world.y*.019).r;
          float stain=(1.-smoothstep(.39,1.34,world.y+.26*plaster));
          float lime=(.846+.072*salt+.14*plaster)*(1.-.33*stain);
          // The plaster meets recessed posts and a real overhanging lintel.
          vec2 joint=min(f,1.-f);
          vec2 paintAA=1.-smoothstep(vec2(.1),vec2(.42),fwidth(bay));
          vec2 contact=(1.-smoothstep(vec2(.078),vec2(.153,.212),joint))*paintAA;
          lime*=1.-.16*contact.x-.22*contact.y*smoothstep(.3,.88,f.y);
          lime*=1.+worn*.24;
          // Rain streaks track vertical joints, lime blooms near the waterline.
          float run=texture2D(grain,vec2(dot(world.xz,vec2(.131,.092)),world.y*.004)+id).r;
          float runoff=smoothstep(.48,.86,run)*(.12+.24*wet)*(.36+.64*stain);
          float runoffPath=smoothstep(.45,.84,weathering)*smoothstep(.16,.92,f.y);
          lime*=1.-runoff-.15*runoffPath;
          lime*=.89+.19*texture2D(grain,world.xz*.034+.08*plaster).r;
          float wood=1.-smoothstep(.066,.108,min(f.x,f.y));
          float glass=smoothstep(.115,.18,f.x)*(1.-smoothstep(.85,.94,f.x))
            *smoothstep(.21,.28,f.y)*(1.-smoothstep(.76,.85,f.y));
          // Blank limewashed bays and shaded timber shutters.
          vec2 house=textureLod(grain,(floor(bay)+vec2(0.,floor(id*233.))+.5)/256.,0.).rg;
          bool openBay=occupiedFloor(floor(bay.y));
          float closed=openBay?.37+.6*house.x:house.x;
          if(openBay){
            glass=smoothstep(.084,.134,f.x)*(1.-smoothstep(.9,.975,f.x))
              *smoothstep(.18,.216,f.y)*(1.-smoothstep(.83,.896,f.y));
          }
          glass*=smoothstep(.17,.24,closed)*(id<.24&&!openBay?.38:1.);
          float shutter=1.-smoothstep(.26,.39,closed);
          // Timber sash styles change by household. Keep paired casements
          // together, but vary the apron, transom height and lattice panel.
          vec2 household=textureLod(grain,(floor(bay*vec2(.5,1.))+vec2(37.,floor(id*153.)+91.)+.5)/256.,0.).rg;
          float craft=tenantDraw(floor(bay*vec2(.5,1.))+floor(id*124.));
          float family=floor(4.*mix(household.x,craft,.74));
          float apron=.179+.169*household.y;
          float head=.65+.113*household.x;
          vec2 ft=fwidth(bay);
          vec2 barWidth=clamp(ft*.58,vec2(.009),vec2(.22));
          float cabinet=1.-smoothstep(apron-barWidth.y,apron+barWidth.y,f.y);
          float transomLine=1.-smoothstep(.014,.024+barWidth.y,abs(f.y-head));
          float join=mix(.5,.37,step(.774,craft));
          float casement=1.-smoothstep(.016,.032+barWidth.x,abs(f.x-join));
          float screen=smoothstep(head-barWidth.y,head+barWidth.y,f.y);
          // Staggered rectangular, lozenge and straight vertical screens.
          vec2 fret=vec2(4.*f.x,3.7*f.y);
          if(family<1.)fret=vec2(f.x+f.y,f.x-f.y)*3.29;
          else if(family<2.)fret=vec2(f.x*6.,f.y*1.31);
          else if(family<3.)fret=vec2(f.x*3.,f.y*4.8);
          vec2 bars=abs(fract(fret+.5)-.5);
          float resolve=1.-smoothstep(.048,.18,max(ft.x,ft.y));
          float lattice=mix(.77,smoothstep(.021,.112,min(bars.x,bars.y)),resolve);
          float pattern=openBay?screen:max(screen,.91*step(.61,household.y));
          lattice=mix(.975,lattice,pattern)*(1.-.91*casement)*(1.-.86*transomLine);
          lattice*=1.-cabinet*(openBay?.31:.95);
          if(!openBay&&family>2.5&&household.y<.54){
            vec2 arch=(f-vec2(.5,.51))*vec2(1.,1.14);
            float r=length(arch);
            glass*=1.-smoothstep(.319,.342+barWidth.x,r);
            lattice*=1.-smoothstep(.274,.314+barWidth.x,r);
          }
          vec3 timber=mix(vec3(.063,.021,.013),vec3(.19,.064,.024),id)*(.69+.49*salt);
          surface=mix(mix(vec3(.49,.446,.377),vec3(.90,.88,.82),id<.24?.96:id)*lime,timber,wood);
          surface=mix(surface,mix(timber,vec3(.04,.065,.078),lattice*(1.-shutter)),glass);
          float exposed=(1.-glass)*(1.-wood);
          surface*=1.+worn*exposed*(.79+.53*stain);
          vec2 bump=(scanned.rb-scanned.gg)*surfaceGain*exposed;
          normal=normalize(normal+vec3(normal.z*bump.x,bump.y,-normal.x*bump.x)*1.31);
          sun=max(0.,dot(normal,sunDir))*incoming;
          float ledge=smoothstep(.06,.15,f.x)*smoothstep(.05,.18,1.-f.y);
          surface*=.49+.34*smoothstep(.0,.39,1.-f.y)+.17*ledge;
          surface=mix(surface,surface*vec3(.46,.67,.53),stain*run*(1.-glass)*.79);
          surface+=glass*lattice*vec3(.052,.088,.116)*(.29+.71*sun)*(1.-shutter);
          float room=mix(house.y,craft,.38);
          float blind=glass*step(.57,closed)*smoothstep(.65-.41*room,.71-.41*room,f.y)*(openBay?.22:1.);
          surface=mix(surface,vec3(.27,.157,.065)*(.49+.37*salt+.42*room),blind*.86);
          float shade=.76+.31*smoothstep(.18,.77,f.y);
          float footprint=max(fwidth(bay.x),fwidth(bay.y));
          vec2 interior=vec2(.75,.6);
          if(!openBay&&glass>.01&&footprint<.78){
            vec2 aperture=clamp((f-vec2(.15,.24))/vec2(.75,.56),.001,.999);
            interior=roomLight(aperture,-viewSlope*vec2(.68,.85),.88+.43*room,room,footprint,.0);
          }
          float reveal=interior.y;
          shade*=mix(interior.x,.67,smoothstep(.29,.78,footprint));
          float eave=smoothstep(.0,.47,1.-f.y+.16*viewSlope.y);
          surface*=(.67+.32*shade)*(.63+.37*eave);
          // Mineral stains beneath the sill and a directional shadow on
          // the recess follow each casement, even along angled street walls.
          float lipShade=smoothstep(.43,.86,f.y-.11*sunDir.y)*(.32+.68*wood);
          float damp=smoothstep(.24,.54,run+.41*stain-.26*f.y);
          surface*=1.-.26*lipShade-.12*exposed*damp;
          surface=mix(surface,vec3(.39,.306,.232)*surface.g,.28*damp*exposed);
          float window=glass*lattice*(1.-shutter)*(1.-.87*blind);
          surface+=window*(vec3(.019,.027,.034)*sun+vec3(.103,.071,.042)*interior.x);
          if(openBay)opacity-=.94*window*(1.-smoothstep(.23,.64,footprint));
          // Warm local light escapes just below the sill and grazes the posts.
          float leak=(1.-glass)*smoothstep(.14,.23,f.y)*(1.-smoothstep(.24,.36,f.y));
          float jamb=1.-smoothstep(.022,.11,min(f.x-.14,.85-f.x));
          float soffit=smoothstep(.61,.81,f.y);
          surface*=1.-glass*(.21*(1.-reveal)+.23*jamb+.27*soffit);
          shade*=1.-.52*jamb-.14*soffit;
          specular+=window*skyFill*vec3(.079,.093,.121)*(.28+.72*reveal);
          if(bankReflect>.5&&window>.01){
            vec4 bank=bankMirror(reflect(-eye,normal),63.,1.3+1.4*wet);
            float edge=pow(1.-clamp(dot(normal,eye),0.,1.),3.);
            specular+=window*bank.rgb*(.092+.27*edge)*(.54+.4*reveal);
          }
          roughness=mix(clamp(.83-worn*.46,.46,.97),.38,wood+window*(1.-wood));
          glow=mix(vec3(.73,.22,.048),vec3(.95,.54,.18),room)*(.52+.69*household.y)*(window*shade+.058*leak*closed)*(.15+.89*smoothstep(.12,.64,room));
          // A louvered wooden leaf casts onto the paper screen.
          float draw=step(.68,craft)*smoothstep(.37,.68,house.x);
          float hingeShadow=draw*window*(1.-smoothstep(.0,.18+.41*craft,f.x+.22*viewSlope.x));
          float slat=.58+.36*cos(38.*f.y+1.74*craft)*(1.-smoothstep(.027,.12,ft.y));
          surface*=1.-hingeShadow*slat;
          glow*=mix(vec3(.72,.89,1.04),vec3(1.24,1.07,.71),craft)*(1.-.87*hingeShadow);
          glow*=.43+.83*smoothstep(.17,.69,craft+.14*house.x);
        }else if(k<1.5){
          // A rolled tile profile with filtered ridges and overlapping rows.
          // Continuous courses across all 24 quads of a roof slope. Offset
          // the joints by column and integrate narrow seams at a distance.
          vec2 firedField=texture2D(grain,world.xz*.072+world.y*.053).rg;
          float pitch=panel.x*(6.1+1.46*id)+.068*panel.y*(id-.46)+.18*(firedField.r-.5);
          float col=floor(pitch+.5);
          float drift=fract(sin(col*39.71+id*9.87)*167.1);
          float row=panel.y*(5.1+1.3*id)+.29*(drift-.5);
          vec2 footprint=fwidth(vec2(pitch,panel.y*5.8));
          vec2 resolved=1.-smoothstep(vec2(.18),vec2(.84),footprint);
          vec2 tile=vec2(col,floor(row))+floor(id*vec2(179.,237.));
          vec2 kilnNoise=textureLod(grain,(tile+.5)/256.,0.).rg;
          float firedClay=kilnNoise.r;
          float clearTile=resolved.x*resolved.y;
          float curve=fract(pitch+.5)-.5;
          float crest=1.-smoothstep(.01,.27,abs(curve));
          float ridge=mix(.41,crest*.81+.19*smoothstep(.26,.5,abs(curve)),resolved.x);
          float joint=fract(row);
          float edge=(1.-smoothstep(.025,.175+.28*footprint.y,joint))*resolved.y;
          float lip=smoothstep(.84,.995,joint)*resolved.y;
          float patina=texture2D(grain,world.xz*.014+id).r;
          surface=mix(vec3(.036,.049,.063),vec3(.088,.112,.127),ridge);
          surface*=1.-.32*edge+.18*lip;
          surface*=mix(vec3(.82,.88,.94),vec3(1.16,1.09,1.03),.5+(kilnNoise.y-.5)*clearTile);
          // Rain tracks follow each roof course. Darker repairs cover
          // several neighbouring tiles and run into the wet lower rim.
          float runoff=texture2D(grain,vec2(.019*pitch,.0027*row)+id*1.91).r;
          float lichen=smoothstep(.51,.85,.51*runoff+.37*patina+.12*kilnNoise.y);
          surface*=mix(vec3(.66,.76,.78),vec3(1.13,1.1,1.05),runoff);
          surface=mix(surface,vec3(.074,.105,.056)*(.47+.57*ridge),lichen*.79);
          float facing=max(0.,normal.y);
          surface*=.54+.46*facing;
          surface*=.74+.43*firedField.g+.16*kilnNoise.x;
          surface*=(.81+.19*salt-.27*edge)*(1.+.48*(firedClay-.5)*clearTile);
          surface+=vec3(.04,.062,.089)*facing*(.32+.68*ridge)*(.51+wet);
          float kiln=fract(id*5.716);
          vec3 fired=mix(vec3(.56,.68,.77),vec3(1.32,1.13,.88),kiln);
          surface*=fired*(.59+.21*id+.46*patina+.19*worn);
          surface*=mix(vec3(.73,.91,.95),vec3(1.18,1.,.89),fract(id*3.7));
          surface=mix(surface,surface*vec3(.68,1.07,.55),smoothstep(.58,.87,patina)*(.43+.42*wet));
          // Rolled clay catches grazing light across the tile, fading to
          // its integrated roughness when the roll is narrower than a pixel.
          vec3 tangent=dFdx(world)*dFdy(panel.y)-dFdy(world)*dFdx(panel.y);
          tangent*=inversesqrt(max(1e-14,dot(tangent,tangent)));
          float profile=sin(curve*6.283185)*(.21+.53*crest)*resolved.x;
          float axis=sign(dFdx(panel.x)*dFdy(panel.y)-dFdy(panel.x)*dFdx(panel.y));
          normal=normalize(normal+tangent*(profile*axis)+cross(normal,tangent)*(.19*lip-.075*edge));
          sun=max(0.,dot(normal,sunDir))*incoming;
          roughness=.56+.19*patina-.09*ridge;
          specWeight=.048;
          specular+=skyFill*vec3(.021,.031,.046)*facing*(1.+2.*wet)*ridge;
          glow=vec3(.29,.104,.024)*(1.-smoothstep(.0,.16,panel.y))*.093;
          surface=mix(surface,vec3(.79,.85,.93),snowCatch(world,.84,snowBed.w,.28+.48*ridge));
        }else if(k<2.5){
          float fibre=texture2D(grain,vec2(panel.x*.11,panel.y*.014)+id).r;
          float ring=texture2D(grain,vec2(panel.x*.37,panel.y*.03)+.067*fibre).r;
          surface=mix(vec3(.078,.031,.017),vec3(.246,.089,.031),fibre)*(.67+.58*ring);
          surface*=.61+.39*smoothstep(.31,1.72,world.y);
          roughness=.47+.29*fibre;
          surface*=.74+.36*weathering;
          #ifndef METRO
            // Broad areas of exposed red cedar pick up a warm polish.
            // Recesses stay cool and the end grain remains rougher.
            float rubbed=smoothstep(.24,.83,ring+.21*(weathering-.5));
            surface*=mix(vec3(.82,.89,.92),vec3(1.28,1.16,1.05),rubbed);
            roughness+=.089-.172*rubbed;
          #endif
        }
        else if(k<3.5){
          float silk=1.-smoothstep(.34,.51,length(panel-.5));
          if(silk<.04)discard;
          surface=vec3(.84,.055,.019);
          glow=vec3(2.8,.53,.04)*silk;
        }else
        #endif
        if(k<4.5){
          // Keep courses at a physical size on both tall podiums and steps.
          vec2 stone=vec2(dot(world.xz,normalize(vec2(normal.z,-normal.x)+vec2(1.e-5))),world.y);
          vec2 brick=mix(stone*vec2(1.72,3.81),panel*vec2(1.8,4.),max(uCity,step(.82,abs(normal.y))));
          float band=floor(brick.y);
          float offset=fract(band*.431+id*.63);
          brick.x=brick.x*(.85+.27*offset)+offset+.53*mod(band,2.);
          float fw=max(fwidth(brick.y),length(fwidth(stone)*vec2(1.54,1.93)));
          vec2 edge=abs(fract(brick)-.5);
          float joint=smoothstep(.413,.509,max(edge.x,edge.y)+.076*(salt-.5));
          joint=mix(joint,.115,smoothstep(.29,.83,fw));
          float mineral=textureLod(grain,(floor(brick)+.5)*.079+id,0.).r;
          float stain=texture2D(grain,stone*vec2(.263,.027)+id).r;
          surface=vec3(.182,.155,.126)*(.53+.32*salt+.58*mineral-.36*joint);
          float moss=(1.-smoothstep(1.14,3.98,world.y))*(.38+.62*stain);
          surface=mix(surface,surface*vec3(.58,.75,.49),moss*smoothstep(.25,.71,weathering));
          surface*=.81+.24*stain;
          roughness=.69+.18*joint;
          surface*=.51+.49*smoothstep(.23,.72,world.y);
        }
        #ifdef METRO
        else if(k<5.5){
          // Sample at texel centres, decorrelating floor, suite and pane.
          // Keys are constant per building. Only the column winds around it.
          float useType=fract(id*5.37);
          float key=floor(panel.y+.5);
          // Map architectural bays to pane coordinates. Each vertical run
          // has a mix of wide vision panels and narrow operable lights.
          // The mapping is continuous on a curved wall and is independent
          // of camera, season, time and floor, even around the back.
          float facade=fract(key*.317+id*7.691);
          float pitch=4.+floor(facade*5.);
          float run=floor(panel.x/pitch);
          float alongRun=panel.x-run*pitch;
          vec2 modKey=textureLod(grain,(vec2(run+41.,key+89.)+.5)/256.,0.).rg;
          float ends=1.+step(.7,modKey.g);
          float cut=ends*(.53+.89*modKey.r);
          float wing=(pitch-ends)/(pitch-cut);
          float x=alongRun<cut?alongRun*ends/cut:ends+(alongRun-cut)*wing;
          float row=world.y*(2.94+1.18*fract(7.1*id));
          vec2 cell=vec2(run*pitch+x,row);
          vec2 unit=floor(cell);
          // Lease lines vary by floor and do not coincide with all the
          // mullions. Adjacent tenants share a party wall, never a fixture.
          vec2 lease=textureLod(grain,(vec2(key+91.,unit.y+4.)+.5)/256.,0.).rg;
          float extent=9.+floor(8.*facade);
          float start=cell.x+floor(lease.g*extent);
          float zone=floor(start/extent);
          float localX=start-zone*extent;
          vec2 contract=textureLod(grain,(vec2(zone+key*2.,unit.y+key)+.5)/256.,0.).rg;
          float split=2.+floor((extent-5.)*contract.r);
          float hinge=split+2.+floor((extent-split-2.)*contract.g);
          float third=step(hinge,localX)*step(hinge,extent-2.);
          float second=step(split,localX);
          float boundary=mix(split,mix(hinge,extent,max(third,step(extent-1.,hinge))),second);
          float origin=mix(0.,mix(split,hinge,third),second);
          float panes=boundary-origin;
          float address=localX-origin;
          vec2 tenant=vec2(zone*3.+second+third,unit.y);
          vec2 suite=textureLod(grain,(tenant+vec2(key,125.)+.5)/256.,0.).rg;
          vec2 phaseKey=unit+vec2(key*3.,key+23.);
          vec2 paneData=textureLod(grain,(phaseKey+.5)/256.,0.).rg;
          float phase=paneData.r;
          float floorLight=textureLod(grain,(vec2(key,unit.y)+.5)/256.,0.).r;
          vec2 f=fract(cell);
          vec2 footprint=fwidth(cell);
          vec2 aa=clamp(footprint,.012,.56);
          float joint=step(.5,modKey.g)*step(alongRun,cut);
          float splitRail=step(.41,facade)*step(.68,lease.r);
          vec2 inset=vec2(.022+.034*step(.69,useType)+.047*joint,.054+.08*fract(id*29.)+.063*splitRail);
          vec2 opening=smoothstep(inset-aa*.5,inset+aa*.5,.5-abs(f-.5));
          // Fade to the average open area before subpixel edges shimmer.
          vec2 resolved=1.-smoothstep(vec2(.31),vec2(.85),footprint);
          opening=mix(1.-2.*inset,opening,resolved);
          float vent=1.-smoothstep(.022,.034+.54*aa.y,abs(f.y-.697));
          float frame=opening.x*opening.y*(1.-.85*vent*joint*resolved.y);
          float reflection=pow(1.-clamp(dot(normal,eye),0.,1.),4.);
          surface=mix(vec3(.077,.163,.255),vec3(.53,.75,.89),reflection+.021*world.y);
          float columnCount=3.+floor(6.*useType);
          float spine=(1.-smoothstep(.057,.17+aa.x,abs(fract((cell.x+.5)/columnCount)-.5)*columnCount))*resolved.x;
          float belt=(1.-smoothstep(.055,.16+aa.y,f.y))*resolved.y;
          surface*=mix(vec3(.51,.74,.89),vec3(1.,.91,.87),id)*(.54+.34*frame+.19*phase);
          surface+=vec3(.18,.22,.26)*spine*(.4+.6*id);
          surface*=1.-(.21+.44*useType)*belt;
          // Small changes of pane angle break continuous reflected bands.
          vec3 pane=normalize(normal+vec3(normal.z,0.,-normal.x)*(.025*phase-.0125)
                             +vec3(0.,.013*(floorLight-.5),0.));
          // Glazed panels bow slightly between fastenings. The displacement
          // goes to zero along all four frame edges and at subpixel sizes.
          vec2 arch=sin(f*3.141593);
          float bow=(.008+.013*phase)*arch.x*arch.y*resolved.x*resolved.y;
          pane=normalize(pane+bow*(vec3(normal.z,0.,-normal.x)*(2.*f.x-1.)+vec3(0.,f.y-.5,0.)));
          vec3 ray=reflect(-eye,pane);
          float column=textureLod(grain,(vec2(unit.x,key)+.5)/256.,0.).r;
          vec2 skyUV=vec2(.5+atan(ray.x,ray.z)*.15915494,asin(clamp(ray.y,0.,1.))*.63661977);
          vec3 deck=textureLod(skyField,skyUV,1.4+wet*.64).rgb;
          float above=smoothstep(-.07,.19,ray.y+.026*(column-.5));
          vec3 clouds=skyFill*(.36+1.69*deck.g);
          vec3 sky=mix(landFill*.49,skyMode>.5?4.*deck*deck*mix(vec3(1.),vec3(.02,.049,.13),optics.w):mix(airLight,clouds,deck.r),above);
          sky*=mix(vec3(.57,.83,.91),vec3(1.07,.99,.84),id);
          #ifdef METRO
            vec2 heading=normalize(ray.xz);
            float along=dot(heading,world.xz);
            vec2 opposite=world.xz-2.*along*heading;
            vec3 silhouette=textureLod(roofProfile,vec2(atan(opposite.x,opposite.y)*.15915494,.5),0.).rgb;
            float distanceAcross=max(.01,length(opposite-world.xz)+127.5*silhouette.b-length(world.xz));
            float projected=world.y+ray.y*distanceAcross/max(.1,length(ray.xz));
            float screenHeight=silhouette.r*28.3333;
            float screened=(1.-smoothstep(-.44,.48,projected-screenHeight))*smoothstep(.1,4.,-along);
            vec3 skyline=mix(vec3(.047,.112,.166),vec3(.163,.249,.28),silhouette.g);
            sky=mix(sky,skyline*(1.-.78*optics.w),screened*.97);
            if(bankReflect>.5){
              float range=mix(73.,127.5*silhouette.b,step(.15,silhouette.b));
              vec4 reflected=bankMirror(ray,range,1.08+1.48*wet+.71*reflection);
              float strength=.54+.31*screened;
              sky=sky*(1.-reflected.a*strength)+reflected.rgb*strength;
              specular+=reflected.rgb*frame*(.063+.22*reflection);
            }
          #endif
          surface*=.63+.54*column;
          float blinds=step(.66,.66*suite.g+.34*paneData.g);
          vec3 tint=mix(vec3(.36,.78,.99),vec3(1.34,.91,.61),smoothstep(.43,.76,id));
          float group=fract(13.75*id);
          float hue=step(.28,group);
          // Coatings vary by tower, with less transmitted light on
          // reflective facades. Preserve the colour of passing clouds.
          float coating=smoothstep(.23,.78,fract(id*8.74));
          // Group panes by tenant and give the mechanical bands a warmer
          // metal finish. Filter floor lines below a pixel at shallow views.
          float bronze=smoothstep(.46,.79,fract(id*5.86));
          sky*=mix(vec3(.78,1.,1.07),vec3(1.63,1.07,.62),bronze);
          surface*=mix(vec3(.84,1.,1.),vec3(1.47,1.14,.68),bronze);
          float interval=9.+floor(10.*fract(id*13.2));
          float deckIndex=mod(unit.y+floor(9.*id),interval);
          float stories=1.-step(1.,deckIndex);
          float lobby=step(interval-1.,deckIndex)*step(.44,useType);
          // Service shafts line up vertically, while recessed blinds vary
          // with each tenant. Suppress these details at subpixel scales.
          float serviceBay=1.-smoothstep(.03,.15,abs(fract((tenant.x+key)*.174)-.5));
          float slatDrop=smoothstep(.47,.89,suite.x)*smoothstep(.23,.85,f.y+.23*phase);
          surface*=1.-frame*(.42*serviceBay+.16*slatDrop)*resolved.x*resolved.y;
          sky*=mix(vec3(1.),vec3(.83,.86,.89),serviceBay*frame*resolved.x);
          surface=mix(surface,vec3(.048,.061,.072),stories*(.33+.57*useType));
          surface*=1.-lobby*.36;
          float crystal=smoothstep(.34,.87,fract(id*11.274));
          sky*=mix(vec3(.73,.88,1.08),vec3(1.08,.92,.82),crystal);
          // The glazing sits behind a frame. Its shadow shifts onto a
          // reveal at low sun, while one thin metal edge catches the sky.
          vec2 clearance=.5-abs(f-.5)-inset;
          vec2 rim=(1.-smoothstep(vec2(.0),aa+.061,abs(clearance)))*resolved;
          vec2 incidence=vec2(dot(tangentU,sunDir),sunDir.y);
          vec2 setback=(f-.5)*incidence;
          float frameShade=dot(rim,clamp(.53+1.8*setback,0.,1.));
          float rail=dot(rim,clamp(.41-1.8*setback,0.,1.));
          surface*=1.-min(.54,.32*frameShade)*frame;
          specular+=rail*(1.-frame)*(.061*skyFill+.16*beam*sun);
          float film=.08*(weathering-.5)+.064*(phase-.5);
          float fresnel=(.093+.24*coating+.39*reflection+.083*wet+film)*(1.-.16*frameShade);
          surface*=mix(vec3(.81,.94,1.),vec3(1.15,.93,.69),smoothstep(.54,.77,tint.r));
          surface*=1.-.44*coating*frame;
          sky+=beam*pow(max(0.,dot(ray,sunDir)),61.)*.41*visibility;
          specular+=sky*frame*fresnel*mix(vec3(1.),tint,.38)*(.86+.21*phase);
          roughness=mix(.58,.245+.112*weathering+.047*frameShade-.096*wet,frame);
          specWeight=mix(.038,.087,frame);
          surface*=1.-frame*(.25+.51*reflection);
          surface*=mix(tint,vec3(.56,.73,.81),.44*hue)*(.44+.81*group);
          float tower=fract(id*19.6);
          float rib=(1.-smoothstep(.08,.22+aa.y*.32,abs(fract(cell.y/(3.+floor(5.*group)))-.5)))*resolved.y;
          vec3 trim=mix(vec3(.077,.111,.148),vec3(.51,.57,.61),step(.7,tower));
          surface=mix(surface,trim,(.16+.5*step(.67,tower))*rib);
          surface*=mix(vec3(.65,.94,1.07),vec3(1.14,.98,.84),tower);
          // Alternating belts of dark spandrel glass and recessed fins.
          float fin=(1.-smoothstep(.013,.053+aa.x*.21,abs(fract(cell.x/columnCount)-.5)))*resolved.x;
          surface*=1.-.41*fin*step(.56,group);
          surface+=vec3(.15,.159,.17)*fin*sun*step(.56,group);
          // Group blinds by suite and keep service shafts out of the glass.
          float offices=textureLod(grain,(floor(unit*vec2(.114,.32))+vec2(key,48.)+.5)/256.,0.).r;
          surface*=.69+.18*phase+.12*blinds+.31*offices;
          specular*=(.68+.49*offices)*(1.-.48*stories);
          surface*=1.+.34*worn*(1.-frame);
          normal=normalize(mix(normal,pane,frame));
          sun=max(0.,dot(normal,sunDir))*incoming;
          // Lit suites cluster by tenant. Lobby floors and service cores
          // retain different depths even when no individual pane resolves.
          float service=(1.-.92*stories)*(1.-.79*step(.93,column)*step(.57,useType));
          float occupancy=.54*suite.r+.095*phase+.206*floorLight+.159*offices;
          // Changes are slow and coherent throughout a suite. Freeze
          // service floors and keep isolated bright panes out of the skyline.
          float tenantBias=smoothstep(.28,.72,suite.g+.35*(offices-.5));
          occupancy+=.15*(tenantBias-.5);
          float shift=sin(suite.g*57.+key+uTime*(.014+.02*suite.r));
          occupancy+=.095*shift*(1.-stories);
          float occupancyBias=.155*(fract(id*13.86)-.5)+.057*sin(3.54*unit.y+id*8.);
          float activeLight=smoothstep(.39+.065*group,.71,occupancy-occupancyBias);
          activeLight=mix(activeLight,.45+.39*suite.g,lobby)*service;
          // Match neighbours within a tenancy. Window brightness falls off
          // smoothly where an office is screened from the facade.
          float roomShade=.46+.29*suite.g+.17*paneData.g;
          float detail=resolved.x*resolved.y;
          vec2 inside=vec2(.8,.7);
          bool gallery=occupiedFloor(unit.y);
          if(!gallery&&detail>.01&&frame>.01){
            vec2 pos=vec2(address/panes,f.y);
            vec2 direction=-viewSlope*vec2(1.53/panes,1.);
            inside=roomLight(pos,direction,1.21+.83*suite.g+.53*lobby,suite.r,
                             .44*max(aa.x/panes,aa.y),1.);
          }
          float recess=mix(.76,inside.y,detail);
          float blind=1.-blinds*smoothstep(.09+.36*suite.r,.24+.36*suite.r,f.y)*.79;
          float slat=1.-smoothstep(.048,.197,abs(fract(f.y*7.2+.17*phase)-.5));
          blind*=1.-.29*slat*blinds*(1.-smoothstep(.028,.104,aa.y));
          roomShade*=mix(.82,inside.x*blind,detail);
          float spandrel=(1.-smoothstep(.14,.28,f.y))*detail;
          if(gallery){
            float clear=frame*detail*(1.-reflection)*(.64+.33*blind)*(1.-spandrel);
            opacity-=.955*clear;
            specular+=sky*frame*.089;
            activeLight*=.24;
          }
          float jamb=smoothstep(.69,.92,f.x)*detail;
          surface*=1.-.38*frame*(1.-recess)*detail*(1.-reflection);
          surface*=1.-.44*spandrel-.13*jamb;
          surface+=vec3(.104,.139,.16)*(1.-frame)*sun*(.38+.62*jamb);
          roomShade*=1.-.8*spandrel;
          // Recess the frame and add side reveals to suites, so the depth
          // shifts independently of the pane reflections at grazing angles.
          float roomX=address/panes;
          vec2 rearUV=vec2(roomX,f.y)-viewSlope*vec2(.41/panes,.31);
          vec2 edgeRoom=min(rearUV,1.-rearUV);
          float sideWall=(1.-smoothstep(-.031,.036+aa.x/panes,edgeRoom.x))*detail;
          float soffitBand=smoothstep(.75,.93,rearUV.y)*detail;
          float fixture=(1.-smoothstep(.012,.058+aa.y*.45,abs(rearUV.y-.806-.075*lease.r)))
                         *smoothstep(.044,.22,edgeRoom.x)*detail*(1.-blinds);
          float wallFinish=step(.54,contract.g);
          float curtain=smoothstep(.67,.88,suite.g)*detail*step(.53,facade);
          float draw=1.-smoothstep(.045+.31*suite.r,.115+.31*suite.r,edgeRoom.x);
          float weave=cos(rearUV.x*74.+.41*sin(19.*rearUV.x));
          float pleat=.68+.234*weave*(1.-smoothstep(.061,.22,aa.x/panes));
          float gauze=curtain*draw;
          roomShade*=1.-.53*sideWall-.19*soffitBand;
          roomShade=mix(roomShade,pleat*.78,gauze);
          roomShade+=fixture*(.56+.68*wallFinish);
          surface+=frame*(sideWall*.046+gauze*pleat*.102)*vec3(1.,.79,.62);
          // Grille panels cover a service riser. The slot spacing is
          // filtered before it falls below a screen pixel.
          float shaft=step(.836,modKey.g)*step(alongRun,cut);
          float duct=max(shaft,stories*.81);
          float grille=.58+.24*cos(f.y*31.416)*(1.-smoothstep(.047,.18,aa.y));
          surface=mix(surface,trim*(.24+.37*grille),duct*.87);
          specular*=1.-.68*duct;
          activeLight*=1.-.94*duct;
          opacity=mix(opacity,1.,duct);
          // Double-height reception bands have tall reveal edges and
          // continuous warm ceiling light. Leave the exterior glass intact.
          float reception=lobby*smoothstep(.23,.74,lease.g);
          roomShade+=reception*detail*(.27+.67*smoothstep(.61,.94,rearUV.y));
          surface+=frame*vec3(.084,.094,.109)*roomShade*(1.-reflection);
          specular*=1.-frame*.16*detail*clamp(inside.x,.0,1.);
          float cool=smoothstep(.32,.69,.38*tower+.46*suite.g+.16*floorLight);
          vec3 lamps=mix(vec3(1.,.505,.217),vec3(.55,.763,1.),cool);
          lamps=mix(lamps,vec3(1.,.77,.5),.61*lobby);
          glow+=frame*activeLight*mix(lamps,neon,.07+.27*id)*roomShade*(.75+.26*recess);
          glow+=lamps*activeLight*(.028+.047*spandrel*(1.-frame));
          // Fit continuous mechanical floors and cool conference galleries
          // between the office banks. Entire tenant suites share a colour
          // temperature and a setback behind the exterior solar fins.
          float towerBand=smoothstep(.21,.83,tower);
          float elevator=step(.68,tower)*step(.72,column);
          vec3 interiorTint=mix(vec3(1.31,.773,.428),vec3(.527,.85,1.24),smoothstep(.19,.75,offices));
          glow*=mix(vec3(1.),interiorTint,frame*(.29+.37*towerBand))*(1.-.38*elevator);
          glow+=neon*.042*spine*smoothstep(.1,.75,id);
          float grazing=pow(clamp(1.-abs(dot(normal,eye)),0.,1.),3.);
          vec3 mirrorTint=mix(vec3(.65,.84,1.13),vec3(1.09,.92,.75),bronze);
          specular+=frame*mirrorTint*sky*(.047+.16*grazing)*(.32+.67*coating);
          surface*=1.-.19*frame*coating-.12*stories;
          float sill=1.-smoothstep(.022,.102+aa.y,abs(f.y-.16));
          glow+=sill*lobby*vec3(.67,.383,.183)*resolved.y*frame;
          glow+=.076*stories*neon*frame*towerBand;
          // Shared tenancies have one lighting plan across several floors.
          // Strong vertical curtain walls alternate with bronze spandrels,
          // open conference lounges and shielded residential balconies.
          float campus=fract(id*28.913+key*.0216);
          float section=floor((unit.y+3.*id)/(3.+floor(7.*campus)));
          float officeWing=floor((unit.x+id*17.)/(6.+floor(17.*tower)));
          vec2 policy=textureLod(grain,(vec2(section+key,officeWing+key*3.)+.5)/256.,0.).rg;
          float roomLights=smoothstep(.22,.71,policy.r*.83+policy.g*.17);
          // Tenancies share a schedule, but adjacent suites switch at different
          // times. Windows never track the lens or billboard in reflections.
          float suiteStart=tenantDraw(vec2(key+floor(unit.x*.36),unit.y+streetClock.x));
          float clock=(uTime+streetClock.x+suiteStart*87.)*(.016+.021*policy.r);
          float drift=sin(clock)*.23+cos(.416*clock+policy.g*22.)*.16;
          float hours=mix(.24,.75,streetClock.y);
          float officeHours=smoothstep(.29,.43,hours+drift+.42*(suiteStart-.5));
          float inhabited=mix(.13,1.43,roomLights)*(.24+.76*officeHours);
          float coreShade=step(.59,campus)*smoothstep(.72,.87,column);
          float blindsDown=(1.-smoothstep(.12,.31,policy.g))*(1.-lobby);
          float ribWidth=step(.54,campus)*smoothstep(.68,.88,column);
          glow*=mix(1.,inhabited,.84-.64*lobby)*(1.-.78*coreShade)*(1.-.49*blindsDown);
          glow*=mix(vec3(1.28,.99,.58),vec3(.68,.94,1.22),smoothstep(.32,.73,campus));
          specular*=vec3(1.05,.97,.91)*(.65+.61*policy.g)*(1.-.53*ribWidth);
          surface*=1.-.39*ribWidth-.19*coreShade;
          surface+=vec3(.087,.078,.066)*blindsDown*frame;
          // Differential occlusion from the transom, blind and side reveals.
          // At long range integrate into the room colour rather than add lines.
          float revealLit=smoothstep(.03,.34+aa.y,min(f.y,1.-f.y)+.12*policy.g);
          float blindY=.26+.59*policy.g+.07*floorLight;
          float blindCover=smoothstep(blindY-.05-aa.y,blindY+.05+aa.y,f.y);
          float screenShade=frame*(1.-lobby)*resolved.y;
          glow*=1.-screenShade*((1.-revealLit)*.23+blindCover*(.19+.32*blindsDown));
          specular+=screenShade*mirrorTint*sky*.047*revealLit*(.26+.74*coating);
          float copper=1.-smoothstep(.19,.49,campus);
          surface=mix(surface,surface.bgr*vec3(1.07,.91,.84),copper*.69);
          // Direct daylight hits the outward side of woven shades.
          // The narrow top casing remains above the individual pull cords.
          float faceDay=(1.-optics.w)*detail*frame*(1.-duct);
          float pull=clamp(.67*suite.g+.28*lease.g+.15*paneData.g,.0,1.);
          float down=smoothstep(.32,.67,pull);
          float drop=1.-down*(.29+.66*contract.g);
          float cloth=smoothstep(drop-.037-aa.y*.44,drop+.015+aa.y*.44,f.y);
          float seam=1.-smoothstep(.011,.034+aa.y*.35,abs(f.y-drop));
          float fabric=faceDay*cloth*(.47+.42*contract.r);
          vec3 lining=mix(vec3(.218,.226,.24),vec3(.41,.329,.242),step(.51,lease.g));
          lining*=.7+.22*phase+.37*lease.r-.35*seam;
          surface=mix(surface,lining,fabric);
          float openSpace=faceDay*(1.-cloth)*(.38+.52*coating);
          surface*=1.-.47*openSpace*(1.-lease.r);
          specular*=1.-.42*fabric-.17*openSpace*(1.-suite.r);
          specular+=skyFill*faceDay*(.021+.037*sun)*cloth*lining;
          // Choose the internal plan along the full width of each lease.
          // Break a continuous strip of glass into a corner suite, an
          // individual room or an open office. Only the floor and tenant
          // keys decide which lights are in use, never the camera angle.
          vec2 addressKey=tenant+vec2(71.*key,28.*key);
          float program=tenantDraw(addressKey);
          float retrofit=tenantDraw(vec2(key,section+83.));
          float apartment=1.-smoothstep(.29,.51,campus);
          float hotel=step(.76,campus);
          float hall=(1.-apartment)*(1.-hotel);
          float shadePlan=.27+.68*program;
          float mullion=1.-smoothstep(.023,.064+.46*aa.x,abs(f.x-.44-.23*contract.r));
          float blindRail=smoothstep(shadePlan-.04-aa.y*.52,shadePlan+.04+aa.y*.52,f.y);
          float division=detail*frame*max(hotel,apartment*.66);
          float divider=division*mullion*step(.43,program);
          // The corner reveal and the curtain lie on separate planes.
          // Darken the floor behind each slab at oblique incidence.
          float door=address-.17*viewSlope.x;
          float serviceWall=1.-smoothstep(.06,.32+.32*aa.x,min(door,panes-door));
          float depthShadow=detail*frame*serviceWall*(.34+.43*retrofit);
          float screenOver=division*blindRail*smoothstep(.52,.71,suite.r);
          vec3 trimReturn=mix(vec3(.109,.13,.166),vec3(.39,.31,.198),bronze);
          surface=mix(surface,trimReturn,divider*.78);
          surface*=1.-.45*depthShadow;
          specular*=1.-.52*divider-.36*screenOver;
          float sunk=smoothstep(.03,.48,program);
          float vacancy=mix(.08,1.28,sunk)*(.78+.47*retrofit);
          float litSuite=mix(vacancy,.68+.53*retrofit,lobby);
          glow*=mix(1.,litSuite,.91-.34*hall)*(1.-.72*divider)*(1.-.63*depthShadow)*(1.-.66*screenOver);
          vec3 tungsten=mix(vec3(1.29,.876,.479),vec3(.669,.945,1.19),smoothstep(.24,.85,contract.g));
          glow*=mix(vec3(1.),tungsten,.73*apartment+.48*hotel+.38*hall);
          float stripY=.687+.146*program;
          float ceilingLine=(1.-smoothstep(.017,.044+aa.y*.51,abs(rearUV.y-stripY)));
          float longStrip=smoothstep(.11,.3,door)*smoothstep(.15,.47,panes-door);
          glow+=tungsten*hall*detail*ceilingLine*longStrip*frame*activeLight*(.16+.55*retrofit);
          float darkBay=step(.79,retrofit)*step(.65,lease.g)*hall*(1.-lobby);
          surface*=1.-.47*darkBay;
          specular*=1.+.47*darkBay;
          glow*=1.-.83*darkBay;
          // Project the rooms beyond the glass. The mullions follow the
          // facade while monitors, bookshelves and pendants move in parallax.
          vec2 officeUV=vec2(door,f.y)-viewSlope*vec2(.48+.62*suite.g,.18+.26*suite.r);
          float workstation=fract(officeUV.x*.61+program);
          float deskEdge=abs(workstation-.54)*1.64;
          float monitor=(1.-smoothstep(.121,.18+.33*aa.x,deskEdge))*
            (1.-smoothstep(.06,.116+aa.y*.37,abs(officeUV.y-.396)));
          float partitions=smoothstep(.26,.83,contract.g)*smoothstep(.73,.9,deskEdge)*(1.-smoothstep(.47,.61,officeUV.y));
          float roomVisibility=hall*frame*detail*(1.-.79*screenOver)*(1.-duct);
          float ceilingBeam=(1.-smoothstep(.031,.081+aa.y*.45,abs(officeUV.y-.723)))*step(.63,contract.g);
          glow*=1.-roomVisibility*(.71*partitions+.37*monitor);
          glow+=roomVisibility*(.031+.71*activeLight)*(vec3(.16,.33,.57)*monitor+.38*tungsten*ceilingBeam);
          // A coating reflects the surroundings coherently along a
          // curved corner. Keep inactive offices cooler and more reflective.
          vec3 filmTint=mix(vec3(.29,.58,.76),vec3(.86,.76,.55),bronze*.77);
          float slant=1.-smoothstep(.08,.69,abs(dot(normal,eye)));
          float darkGlass=frame*(1.-.86*activeLight)*(1.-.86*stories);
          specular+=sky*filmTint*darkGlass*(.17+.4*slant)*(.58+.77*coating);
          surface*=1.-darkGlass*(.11+.21*coating);
          glow*=mix(vec3(.91,.94,1.06),vec3(1.12,1.,.86),suite.g);
          float skyLobby=step(.93,policy.g)*smoothstep(.59,.71,policy.r);
          glow+=frame*skyLobby*vec3(.29,.17,.078)*(.31+.69*roomShade);
          // Screen, spandrel and recess belong to the building, not to
          // individual tenants. Use the continuous perimeter coordinate so
          // a structural rib turns the corner with the facade.
          float scheme=fract(key*.7581+id*15.937);
          float bronzeRail=1.-smoothstep(.31,.4,scheme);
          float corner=abs(alongRun-.5*pitch);
          float webWidth=.16+.67*modKey.g;
          float web=1.-smoothstep(webWidth,webWidth+.12+aa.x,corner);
          float maintenance=step(.77,scheme)*step(.73,modKey.r);
          float vert=mix(web*bronzeRail,.89,maintenance);
          float rebate=(1.-smoothstep(.07,.18+aa.x,abs(corner-webWidth)))*resolved.x;
          vec3 alloy=mix(vec3(.107,.146,.169),vec3(.49,.326,.185),bronzeRail);
          float crownSide=clamp(.54+.46*dot(tangentU,normalize(sunDir)),.1,1.);
          surface=mix(surface,alloy*(.64+.36*salt),.88*vert);
          specular*=1.-.86*vert;
          specular+=alloy*rebate*(.038+.16*crownSide)*bronzeRail;
          glow*=1.-.984*vert;
          // A double-height mechanical plenum breaks the lit floors at a
          // different elevation on each tower. Filter the ventilation slots.
          float ductHeight=1.26+.55*facade;
          float ductY=abs(row-16.-floor(39.*fract(key*.618+id)));
          float plenum=(1.-smoothstep(ductHeight,ductHeight+.38,ductY))*smoothstep(.24,.46,scheme);
          float vane=cos(row*20.)*(1.-smoothstep(.059,.322,aa.y));
          surface=mix(surface,alloy*(.56+.23*vane),plenum*.89);
          specular*=1.-.71*plenum;
          glow*=1.-.94*plenum;
          glow+=vec3(.63,.34,.139)*plenum*resolved.y*(1.-smoothstep(.0,.16+aa.y,abs(ductY-ductHeight)))*(.31+.67*modKey.g);
          // Optical density of the laminated panels is constant across a
          // block. Let recesses carry broad cool reflections at dusk.
          vec3 coatingTint=mix(vec3(.59,.83,.94),vec3(1.04,.83,.608),scheme);
          surface*=mix(vec3(.71,.79,.88),vec3(1.12,.968,.82),scheme);
          specular*=coatingTint*(.82+.41*slant);
          glow*=mix(vec3(.76,.91,1.04),vec3(1.21,.926,.68),scheme);
          glow*=mix(1.,.64,step(.65,lease.r)*step(.46,contract.g));
          // A tenant may span several levels. The setback is anchored to
          // the floor plan, while the highlight follows the moving eye.
          vec2 stack=vec2(floor((cell.x+key)/6.3),floor((row+.7*key)/3.6));
          float floorUse=tenantDraw(stack+key*1.38);
          float warm=tenantDraw(stack+vec2(35.25,19.53));
          float sectionLight=frame*(1.-plenum)*(1.-vert)*(1.-lobby*.81);
          float floorGroup=sectionLight*smoothstep(.51,.81,floorUse);
          float bottom=1.-smoothstep(.08,.24+aa.y*.6,f.y);
          float railing=bottom*floorGroup*resolved.y;
          float cone=abs(fract(cell.x*.39+warm*.61)-.5);
          float spot=(1.-smoothstep(.06,.31+aa.x,cone))*smoothstep(.08,.68,f.y);
          glow*=1.-.44*railing;
          glow*=mix(vec3(1.),mix(vec3(.69,.85,1.06),vec3(1.31,1.07,.71),warm),floorGroup);
          glow*=mix(.59,1.16,smoothstep(.09,.42,floorUse))*(1.+.66*spot*floorGroup);
          specular+=sectionLight*sky*mix(.045,.21,floorUse)*(.39+.57*reflection);
          surface*=1.-.21*sectionLight*(1.-smoothstep(.16,.71,warm));
          // Thin ledges on some floors. Fade to an area average instead of
          // a wire grid when a window approaches one pixel in the distance.
          float ledgeWidth=clamp(fwidth(row),.022,.92);
          float ledgeHeight=.058*snowBed.w*smoothstep(.28,.71,lease.r);
          float ledgeBand=abs(fract(row+.5)-.5);
          float ledgeMask=1.-smoothstep(.0,ledgeWidth+ledgeHeight,ledgeBand);
          float sift=ledgeMask*(ledgeHeight/(ledgeWidth+ledgeHeight))*(.46+.54*salt);
          surface=mix(surface,vec3(.8,.86,.94),sift);
          specular+=vec3(.082,.106,.14)*uNight*sift;
          glow*=1.-sift;
        }else if(k<6.5){
          surface=vec3(.38,.54,.69);
          float warmMetal=step(.525,id)*step(id,.737);
          glow=mix(neon,vec3(1.13,.659,.281),warmMetal)*(.54+.33*id);
        }
        #endif
        else if(k>11.5){
          // All silhouettes here are depth-tested room geometry. Let the
          // sky through the opening, with cooler recesses and a grazing
          // shaft of sun on the wall opposite each row of windows.
          float roomPhase=smoothstep(.08,.92,id);
          vec3 finish=mix(vec3(.58,.374,.198),vec3(.56,.633,.654),uCity);
          vec3 bulb=mix(vec3(1.32,.563,.147),vec3(.48,.78,1.04),uCity*roomPhase);
          float lip=min(min(panel.x,1.-panel.x),min(panel.y,1.-panel.y));
          float ao=.45+.55*smoothstep(.0,.18,lip);
          float ceiling=1.-step(.25,abs(k-14.));
          float rear=1.-step(.25,abs(k-12.));
          float side=1.-step(.25,abs(k-15.));
          float oak=step(15.5,k);
          float grainLine=texture2D(grain,wallCoord*vec2(.46,.016)).r;
          surface=mix(finish,mix(vec3(.155,.059,.022),vec3(.078,.108,.142),uCity),.41+.46*oak);
          surface*=ao*(.56+.36*grainLine+.12*salt);
          float reach=clamp(dot(sunDir.xz,normalize(-world.xz)),0.,1.);
          float shaft=1.-smoothstep(.69,.99,panel.y+sunDir.y/max(.14,reach)*.64);
          float lattice=abs(fract(panel.x*(3.+floor(id*3.))+.16*sunDir.x)-.5);
          shaft*=1.-.67*smoothstep(.33,.49,lattice);
          sun=rear*shaft*reach*openLight*.69;
          // A recessed ceiling wash, a darker floor and edge shadows.
          float pool=1.-smoothstep(.0,.74,length((panel-vec2(.57,.83))*vec2(1.,.71)));
          float spill=rear*(.23+.74*pool)+.27*side+.35*ceiling+.061;
          float poolLight=exp(-8.*pow(abs(panel.x-.38-.31*id),2.)-4.*pow(abs(panel.y-.64),2.));
          float floorBoard=1.-step(.25,abs(k-13.));
          float stripX=.27+.43*roomPhase;
          float localLamp=exp(-7.*abs(panel.x-stripX)-2.2*(1.-panel.y));
          float wallWash=rear*localLamp+.38*side*pool;
          float occlusion=1.-.47*floorBoard*smoothstep(.65,.92,panel.y);
          surface*=occlusion;
          glow=bulb*(spill+.49*wallWash)*ao*(.34+.59*roomPhase)*mix(1.44,.92,uCity);
          glow+=bulb*floorBoard*(.09+.19*pool)*ao*occlusion;
          specular+=bulb*floorBoard*localLamp*.13;
          glow+=bulb*(rear+.14*side)*poolLight*(.24+.16*roomPhase);
          surface+=finish*rear*.063;
          // True furnished floors have their own desks in front of the
          // back wall. Only project the shelving behind those desks.
          if(roomGain>.001 && rear>.5){
            vec3 mural=suiteLayer(panel,step(.52,id),uCity,max(fwidth(panel.x),fwidth(panel.y))).rgb;
            vec3 bounce=mural*mural;
            surface=mix(surface,finish*(.23+1.34*bounce)*ao,roomGain*.88);
            glow*=mix(vec3(1.),.16+2.3*bounce,roomGain);
          }
          if(k>16.5&&k<17.5)glow+=bulb*.13;
          if(k>17.5&&k<18.5){
            float silk=length((panel-.5)*vec2(1.,.79));
            if(uCity<.5&&silk>.495)discard;
            glow=bulb*(uCity>.5?2.46:3.7-5.9*silk);
          }
          if(k>18.5){
            float lightLeak=.42+.58*smoothstep(.0,.38,panel.y);
            float film=.27+.46*id+.27*smoothstep(.1,.51,panel.x);
            surface=vec3(.013,.026,.033);
            glow=vec3(.098,.179,.207)*lightLeak*film;
          }
          if(k>19.5){
            float shelf=abs(fract(panel.y*5.)-.5);
            vec2 idBook=floor(panel*vec2(12.,5.));
            float book=textureLod(grain,(idBook+vec2(floor(id*139.),3.)+.5)/256.,0.).r;
            surface=mix(vec3(.073,.09,.115),vec3(.409,.264,.156),book)*(.4+.6*ao);
            surface*=1.-.68*smoothstep(.38,.5,shelf);
            glow=bulb*.063*book;
          }
          if(k>20.5&&k<21.5){
            float ink=texture2D(grain,panel*.045).r;
            float wash=smoothstep(.15,.26,ink*.39+.23-panel.y*.61);
            surface=mix(vec3(.72,.61,.44),vec3(.069,.076,.052),wash);
            glow=surface*bulb*.27;
          }
          if(k>21.5&&k<22.5){
            // Warm spill from a secondary room past the solid door jamb.
            float reveal=smoothstep(.12,.52,panel.y)*(.68+.32*panel.x);
            surface=finish*vec3(.54,.51,.43)*ao;
            glow=bulb*(.23+.91*reveal+.36*localLamp)*ao;
          }
          if(k>22.5&&k<23.5){
            surface=mix(vec3(.52,.37,.14),vec3(.057,.08,.116),uCity);
            glow=bulb*.041;
          }
          if(k>23.5){
            float hem=.87+.13*sin(panel.y*45.);
            float flutes=.63+.22*cos(panel.x*31.+id)+.08*cos(panel.x*54.);
            surface=finish*hem*flutes;
            glow=bulb*.34*flutes;
          }
          // Two independent bakes: furniture contact and a five-ray cone
          // towards the real window. Only the latter admits direct daylight.
          vec2 lightAccess=mix(vec2(.76,.45),skyTransport.rg*(255./248.),transferGain);
          surface*=.32+.68*lightAccess.x;
          sun*=.15+.85*lightAccess.y;
          surface+=finish*lightAccess.y*(.083+.13*lightAccess.x)*(.54+.46*rear);
          float inhabited=mix(.44+.53*roomPhase,.129+.97*smoothstep(.21,.64,id),uCity);
          glow*=inhabited*(.42+.7*lightAccess.x);
          glow+=bulb*.049*lightAccess.y*lightAccess.x;
          roughness=mix(.84,.46,oak);
        }else if(k>10.5){
          float run=texture2D(grain,vec2(.11*dot(world.xz,vec2(.63,-.82)),.005*world.y)+id).r;
          surface=mix(vec3(.465,.408,.312),vec3(.776,.735,.639),id);
          float limeScale=texture2D(grain,wallUV*vec2(.32,.14)).r;
          vec3 grainWall=texture2D(wallMap,wallUV*2.61+id).rgb;
          // Washed lime absorbs below the coping. Long streaks of run-off
          // pass through several blocks of finer, slightly warmer plaster.
          float bloom=smoothstep(.24,.82,limeScale+.24*(run-.5));
          surface*=.78+.116*salt-.112*run+.107*bloom;
          surface*=mix(vec3(.84,.861,.82),vec3(1.06,1.02,.96),bloom);
          surface*=1.+surfaceGain*(grainWall.g-.5)*.25;
          float damp=smoothstep(.42,.79,run+.16*salt)*(1.-smoothstep(1.,3.1,world.y));
          surface=mix(surface,surface*vec3(.41,.62,.49),damp);
          surface*=.84+.16*smoothstep(.23,.63,world.y+.093*run);
        }else if(k>9.5){
          float ivy=texture2D(grain,panel*.037+id).r;
          surface=mix(vec3(.013,.065,.047),vec3(.079,.194,.065),ivy);
          surface*=.64+.58*smoothstep(.04,.21,panel.y);
          float tuft=texture2D(grain,world.xz*.152+world.y*.029).r;
          float top=smoothstep(.11,.29,panel.y);
          if(top>.26+.51*tuft+.17*ivy)discard;
          surface*=.47+.86*tuft;
          glow=vec3(.016,.028,.012)*ivy;
        }else if(k>8.5&&panel.x>11.){
          float bolt=mod(panel.x,2.);
          float selvedge=1.-smoothstep(.013,.045,min(bolt,1.-bolt));
          float stitch=1.-smoothstep(.012,.036,abs(panel.y-1.166));
          float flax=texture2D(grain,panel.xy*vec2(.48,.16)).r;
          vec3 dye=mix(vec3(.036,.108,.117),vec3(.364,.103,.051),step(13.5,panel.x));
          surface=mix(dye,vec3(.596,.427,.232),max(stitch,selvedge)*.71);
          surface*=(.77+.39*flax)*(.58+.42*smoothstep(.01,.83,panel.y));
          roughness=.89;
          glow=vec3(.144,.053,.012)*(.58+.42*flax)*smoothstep(.91,1.21,panel.y);
        }else if(k>8.5){
          float rib=.85+.14*cos(panel.x*62.83);
          surface=vec3(.62,.061,.022)*rib;
          glow=vec3(2.93,.63,.061)*rib*(.48+.59*max(0.,dot(eye,normal)));
        }else if(k>7.5){
          surface=vec3(.24,.22,.19);
          glow=mix(vec3(1.12,.43,.13),vec3(.24,.74,.91),smoothstep(.41,.65,id));
        }else if(uCity>.5){
          surface=mix(vec3(.083,.118,.139),vec3(.38,.39,.37),smoothstep(.26,.72,id))*(.76+.38*salt);
          roughness=.38+.12*weathering;
          specWeight=.11;
        }else{
          surface=vec3(.67,.63,.55)*(.83+.28*salt);
          surface*=1.-.32*smoothstep(.45,.89,texture2D(grain,world.xz*.073+world.y*.005).r);
        }
        if(abs(k-11.)<.4||abs(k-4.)<.4||abs(k-7.)<.4)surface*=1.+worn*(.72+.49*wet);
        #ifndef METRO
        if(fieldReady>.5&&(abs(k-11.)<.4||abs(k-7.)<.4||(k<.5&&roughness>.62))){
          // Project the limewash survey continuously across storeys. Preserve
          // soiling under the sill while keeping timber and glass independent.
          float orientWall=step(abs(normal.x),abs(normal.z));
          vec3 T=mix(vec3(0.,0.,1.),vec3(1.,0.,0.),orientWall);
          vec2 plasterUV=vec2(dot(world,T),-world.y)*(.372+.113*id)+vec2(id,.51*id);
          vec3 albedo=texture2D(plasterPhoto,plasterUV).rgb;
          vec2 relief=2.*texture2D(plasterNormal,plasterUV).rg-1.;
          float deposits=smoothstep(.58,.82,weathering)*smoothstep(.39,.83,salt);
          surface*=mix(vec3(.77,.807,.85),vec3(1.22,1.146,.99),albedo);
          surface*=1.-.24*deposits;
          float factor=1.-abs(normal.y);
          normal=normalize(normal+factor*(T*relief.x+vec3(0.,relief.y,0.))*.49);
          sun=max(.0,dot(normal,sunDir))*incoming;
        }
        #endif
        // Stone coping, parapets, terraces and horizontal frame tops share
        // the same sky exposure as their indirect light. Exclude the rooms,
        // glazing and traffic lights. Keep the tile pass's own ridge mask.
        if(k<11.5&&abs(k-1.)>.5&&abs(k-5.)>.5&&normal.y>.075&&snowBed.w>.001){
          float openTop=mix(.72,clamp(skyTransport.r,.0,1.),transferGain);
          float ledge=snowCatch(world,normal.y,snowBed.w*(.53+.47*openTop),salt);
          ledge*=1.-smoothstep(.14,.65,max(glow.x,max(glow.y,glow.z)));
          surface=mix(surface,vec3(.8,.872,.956)*(.87+.23*weathering),ledge);
          roughness=mix(roughness,.82,ledge);
          specular*=1.-.83*ledge;
        }
        float skyView=.5+.5*normal.y;
        vec3 ambient=diffuseSky(normal);
        ambient*=.47+.53*smoothstep(.34,2.31,world.y);
        // Low, cool fill in the shade of real overhangs.
        ambient*=mix(vec3(.51,.63,.82),vec3(1.),.23+.77*visibility);
        // Soft occlusion from adjacent rooftops. Keep the upper skyline open.
        float cover=1.-indirect.a;
        float shade=(1.-smoothstep(.45,3.2+uCity*7.,world.y))*smoothstep(.18,.84,cover);
        sun*=1.-.62*shade;
        ambient*=mix(vec3(1.),vec3(.69,.78,.91),shade);
        ambient*=mix(vec3(.45,.59,.71),vec3(1.),indirect.a);
        float waterView=max(0.,dot(normal.xz,normalize(-world.xz)))*(1.-smoothstep(.3,6.,world.y));
        ambient+=skyFill*vec3(.106,.166,.196)*waterView;
        ambient+=landFill*vec3(.21,.14,.09)*(1.-skyView);
        float facingWall=max(.0,dot(normal.xz,adjacent.xy))*adjacent.z;
        vec3 plasterTint=mix(vec3(.69,.53,.38),vec3(.31,.51,.65),uCity);
        float crossLight=max(.0,-dot(adjacent.xy,sunDir.xz));
        // Sun reflected from the opposite wall reaches otherwise shaded
        // reveals. Multiply by cloud cover, not the receiver's sun shadow.
        ambient+=plasterTint*(skyFill*.37+beam*crossLight*.77*openLight)*facingWall;
        vec3 remote=bankLightAt(normal);
        ambient+=remote*(.17+.46*waterView)*(1.-.69*abs(normal.y))*(.51+.49*indirect.a);
        ambient+=remote*plasterTint*facingWall*.29;
        // GGX with a height-correlated visibility approximation. The
        // diffuse albedo and the glossy lobe respond separately to rain.
        float nv=clamp(dot(normal,eye),.01,1.);
        float nl=max(.0,dot(normal,sunDir));
        vec3 H=normalize(eye+sunDir);
        float nh=clamp(dot(normal,H),0.,1.);
        float vh=clamp(dot(eye,H),0.,1.);
        float alpha=clamp(roughness*(1.-.5*wet)+.19*snowBed.w*max(0.,normal.y),.22,.94);
        float a2=alpha*alpha*alpha*alpha;
        float denom=nh*nh*(a2-1.)+1.;
        float D=a2/(3.14159*denom*denom);
        float V=.5/max(.012,nv*sqrt(nl*nl*(1.-a2)+a2)+nl*sqrt(nv*nv*(1.-a2)+a2));
        float F=specWeight+(1.-specWeight)*pow(1.-vh,5.);
        specular+=beam*min(1.72,D*V*F*sun);
        // Trace-derived sky openness and horizontal first moments are
        // re-lit from the current sky, never baked into the base colour.
        vec4 tr=skyTransport*(255./248.);
        vec2 blocked=2.*tr.gb-1.;
        float lee=clamp(dot(blocked,sunDir.xz),-.45,.45);
        float outdoors=transferGain*(1.-step(11.5,k));
        vec3 indirectRoof=plasterTint*(landFill*.28+skyFill*.23+beam*max(.0,-lee)*.46)*tr.a;
        float bounceVisibility=clamp(.42+.58*visibility-.41*lee,.12,1.);
        indirectRoof+=bankLightAt(vec3(0.,1.,0.))*tr.a*plasterTint*.24;
        ambient=mix(ambient,ambient*(.41+.72*tr.r-.21*lee)+indirectRoof*(.65+.46*bounceVisibility),outdoors);
        if(k<4.5)ambient+=skyFill*.037*(1.-uCity)*vec3(.8,1.,1.32);
        // Cycles diffuse indirect in a neutral sky. Relight it with current
        // sky and low sun, retaining the analytic contact visibility term.
        vec3 relit=irradianceBaked*(skyFill*1.28+landFill*.58+beam*.17);
        // In shadow, broad areas of lit water and glowing opposite
        // windows become part of the source for the baked colour return.
        // The bank capture disables remote light to break the feedback loop.
        vec3 reflectedFill=remote*max(.0,waterView)*(.37+uNight*.86);
        relit+=irradianceBaked*reflectedFill*(1.-.71*sun);
        ambient+=cyclesGain*relit*mix(1.6,1.,tr.r);
        float shadowed=1.-.45*outdoors*(1.-tr.r);
        float facade=smoothstep(.11,.78,abs(dot(normal,sunDir)));
        ambient*=mix(.83,1.04,facade)+.07*optics.w;
        #ifndef METRO
          // Only covered bays and pillars receive low, warm light bounced
          // off sunlit stone. Do not add it to emissive windows or the roof.
          float reveal=(1.-smoothstep(.036,.214,surface.g))*(1.-abs(normal.y));
          float sheltered=(1.-.76*sun)*(.34+.66*indirect.a);
          float woodBay=float(k<.5||abs(k-2.)<.49);
          ambient+=vec3(.29,.145,.061)*valleyAir.y*woodBay*reveal*sheltered;
          if(abs(k-1.)<.49){
            float hardGlaze=smoothstep(.3,.81,weathering)*(.34+.66*visibility);
            surface*=mix(vec3(.93,.93,.91),vec3(1.25,1.11,.94),hardGlaze);
          }
          // Bright end walls have a diffuse lime finish. Attenuate excess
          // sky bounce at high albedo without clipping direct sun or snow.
          float lime=step(10.5,k)*(1.-step(11.5,k))+float(k<.5)*smoothstep(.25,.61,surface.g);
          ambient*=1.-lime*.28*(1.-uNight)*(1.-snowBed.w);
        #endif
        vec3 lit=surface*(ambient+skyFill*.058*salt+1.08*beam*sun*shadowed);
        if(k<11.5)lit*=1.-.22*wet*roughness;
        lit+=specular*(.62+.38*indirect.a);
        float building=tenantDraw(vec2(floor(id*123.),floor(world.y*.34)));
        float lamp=smoothstep(.04+.21*building,.66+.31*building,uNight);
        float open=smoothstep(.04,.52,streetClock.y+.23*building);
        lit+=glow*(.027+.94*lamp)*(.64+.36*open)*(1.-.35*deep);
        float bounceMask=k<.5?.47+.37*smoothstep(.15,.86,normal.y+.42):1.;
        lit+=indirect.rgb*(.062+.67*surface)*uNight*bounceMask*(1.-.37*deep);
        lit+=flash*burstColor*surface*.32;
        if(uNight>.01&&flash>.015){
          vec3 eyeDir=normalize(cameraPosition-world);
          for(int j=0;j<4;j++){
            vec3 lightDir=normalize(shellCenter[j]-world);
            float edgeFlash=max(dot(normal,lightDir),0.);
            float specFlash=pow(max(0.,dot(reflect(-lightDir,normal),eyeDir)),mix(43.,9.,roughness));
            lit+=pools[j].rgb*(.29*surface*edgeFlash+.14*specFlash*(1.-.64*roughness));
          }
        }
        if(uNight>.01&&dot(holidayLight,holidayLight)>.001){
          float along=dot(world.xz,vec2(.601,-.799));
          float rim=pow(max(0.,cos(.29*along-.44*uTime+.04*world.y)),8.);
          // Only actual window and luminaire materials receive the accent.
          vec3 light=holidayLight*(.21+.29*rim);
          lit+=light*glow*uNight*(1.-.5*deep);
        }
        if(wishTime>1.){
          // A wave of light travels along real facades, also in the lake pass.
          float lateral=abs(dot(world.xz,vec2(.601,-.799)));
          float dt=wishTime-min(lateral,35.)*.041;
          vec3 beats=vec3(dt)-vec3(2.46,12.74,16.56);
          float response=dot(exp(-beats*beats*1.9),vec3(.71,.47,1.21));
          response+=.39*exp(-3.2*pow(abs(dt-6.15-.082*world.y),2.));
          response*=1.-smoothstep(18.,20.,wishTime);
          lit+=wishTint*response*(.14*surface+.88*glow)*(.18+.82*uNight);
        }
        // Bound coverage and validate the premultiplied radiance before
        // blending into the half-float scene or any of its reflection maps.
        // One non-finite texel can contaminate all levels of a bloom pyramid.
        float distanceBand=smoothstep(62.,109.,length(world.xz));
        if(uCity>.5){
          float storey=floor(world.y*.36);
          float tenancy=textureLod(grain,vec2(floor(world.z/16.)+storey*7.,floor(world.x/17.))*.00390625,0.).r;
          float roomLight=smoothstep(.25,.74,tenancy);
          float nightCut=(.14+.27*distanceBand+.23*(1.-roomLight))*uNight;
          lit*=1.-nightCut;
          lit+=vec3(.008,.016,.029)*distanceBand*uNight;
        }else{
          float lowerArc=1.-smoothstep(1.,6.7,world.y);
          lit*=mix(vec3(1.,.995,1.012),vec3(.805,.853,.925),lowerArc*(1.-uNight*.64));
        }
        float alphaOut=clamp(opacity,0.,1.);
        vec4 outgoing=vec4(airPath(lit,world,0.)*alphaOut,alphaOut);
        // 65504 is the largest finite binary16 value. Test exponent bits
        // so fast-math optimizations cannot remove a floating-point NaN check.
        if(area2<1.e-18||any(greaterThan(floatBitsToUint(abs(outgoing)),uvec4(0x477fe000u))))discard;
        districtColor=outgoing;
      }`});
  return m;
}
