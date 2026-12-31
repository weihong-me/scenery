import {craft} from './craft.js';
// Local coordinates run along the quay (+X), up, and towards the water.
// The surveyed district keeps its baked vertex order. The later additions
// live in their own draw lists and can cast silhouettes in the mirror.
const {sin,cos,PI}=Math;
function workshop(b,cx,cz,co,si){
  const P=([x,y,z])=>[cx+co*x+si*z,y,cz-si*x+co*z];
  const face=(a,c,d,e,color,gain=1)=>b.quad(P(a),P(c),P(d),P(e),color,gain);
  function box(x,y,z,w,h,d,color,gain=1){
    const A=x-w/2,B=x+w/2,C=z-d/2,D=z+d/2,Y=y+h;
    face([A,y,D],[B,y,D],[B,Y,D],[A,Y,D],color,gain);
    face([A,y,C],[B,y,C],[B,Y,C],[A,Y,C],color,gain*.64);
    for(const q of [A,B])face([q,y,C],[q,y,D],[q,Y,D],[q,Y,C],color,gain*.82);
    face([A,Y,D],[B,Y,D],[B,Y,C],[A,Y,C],color,gain);
    face([A,y,D],[B,y,D],[B,y,C],[A,y,C],color,gain*.43);
  }
  function beam(a,c,w,color,gain=1){
    const dx=c[0]-a[0],dy=c[1]-a[1],dz=c[2]-a[2],l=Math.hypot(dx,dy,dz);
    if(l<1e-6)return;
    const r=Math.hypot(dx,dz),u=r>1e-6?dz/r:1,v=r>1e-6?-dx/r:0;
    const point=(p,s,t)=>[p[0]+w*(s*u+t*v*dy/l),p[1]+w*t*r/l,p[2]+w*(s*v-t*u*dy/l)];
    for(const s of [-1,1]){
      face(point(a,-1,s),point(c,-1,s),point(c,1,s),point(a,1,s),color,gain*(s===1?1:.63));
      face(point(a,s,-1),point(c,s,-1),point(c,s,1),point(a,s,1),color,gain*.84);
    }
  }
  return {box,face,beam,P};
}

// Firewalls capped in grey clay, a timber lookout and the shaded drying
// balconies of the terraced alley. All measurements follow the host court.
export function terraceDetails(batch){
  const slate=0x41434a,wood=0x663824,umber=0x422920,white=0xe5d6ba;
  return ({cx,cz,co,si,w,d,y,rise,hip,family,tea,hall,bays,storey,tower,stepped})=>{
    if(tower){
      // Attach the building services to the measured wall, not the roof
      // profile or the camera. The old baked facade index order is retained.
      const {box,face,beam}=workshop(batch,cx,cz,co,si);
      const side=family>.5?-1:1,z=d/2+.105;
      const truss=0x495761,base=0x192833,skin=family>.41?0x7e898e:0xa68b69;
      if(stepped){
        const cut=y*(.51+.24*family);
        const stepZ=d*.36-.085*d;
        box(-w*.08,cut+.045,stepZ,w*.72,.073,.371,truss);
        craft(face,'condenser',w*.073,cut+.118,stepZ,0,.72,.77,.66);
        for(let k=0;k<=7;k++)box(w*(k*.094-.412),cut+.106,stepZ+.16,.026,.156,.023,skin);
        box(-w*.08,cut+.262,stepZ+.16,w*.68,.018,.018,skin);
      }else if(family<.35){
        // A staggered double-storey winter garden cantilevers into the
        // skyline. Return the side walls so the recess reads in profile.
        for(const h of [.44,.72]){
          const x=side*w*(h>.5?.157:-.189),start=h*y;
          const length=.37*w;
          for(const b of [0,.603])box(x,start+b,z+.13,length,.059,.56,skin);
          for(const s of [-1,1]){
            box(x+s*(length/2-.031),start+.055,z+.11,.061,.564,.53,truss);
            beam([x+s*length*.49,start-.328,z-.09],[x+s*length*.49,start,z+.34],.024,truss);
          }
          for(let j=1;j<4;j++)box(x+length*(j/4-.5),start+.051,z+.372,.024,.56,.031,skin);
          box(x,start+.112,z+.298,length-.11,.103,.085,base);
        }
      }else{
        // An offset stair core and access landings break the identical
        // banks of windows. Paired rails terminate at the plant level.
        const x=side*w*.267,cap=y*(.78+.18*family),start=y*.229;
        box(x,start,z,.354,cap-start,.282,base);
        for(const s of [-1,1])box(x+s*.187,start,z+.15,.04,cap-start+.114,.162,skin);
        for(let j=start;j<cap-.368;j+=.67){
          box(x,j,z+.18,.32,.051,.12,truss);
          if(cos(j*12+family*47)>.09)box(x,j+.098,z+.149,.19,.132,.021,0xf7ba7a,1.86);
        }
      }
      return;
    }
    if(hall){
      // Stone terrace above the canal. Place a projecting veranda against
      // the original surveyed plinth so its baked court indices stay valid.
      const {beam,box,face}=workshop(batch,cx,cz,co,si);
      const edge=(w+.71)/2,wall=(d+.53)/2,a=Math.atan2(-cx,-cz);
      const count=a<1?5:a<2?3:4,span=2*(edge-.113)/count;
      const deck=y-(a<1?1.42:a<2?1.68:1.31),pitch=y-.28-deck;
      const oak=a<1?0x63382a:a<2?0x764130:0x543e31;
      const clay=a<1?.69:a<2?.97:.81;
      // The upper bays were painted directly onto the white infill.
      // Return the end grain, rebate the openings and hang screens from
      // individual pivots. Retain the surveyed centre plaque and lamps.
      const plane=d*.51,head=y+storey-.14,step=w/bays;
      for(let j=0;j<=bays;j++){
        const x=-w*.5+j*step;
        box(x,y,plane,.126,storey-.127,.145,oak,1.24);
        box(x,y+.009,plane,.188,.155,.194,0x867d72);
        craft(face,'corbel',x,head-.234,plane+.072,0,.74,.72,.77);
        if(j===bays)break;
        const mid=x+step*.5,top=head-.345;
        const open=j===(bays>>1),sill=y+(open?.056:.243);
        const height=top-sill;
        box(mid,sill-.047,plane-.008,step-.108,.063,.253,oak,1.29);
        box(mid,head-.378,plane,step-.087,.054,.137,umber);
        if(open){
          box(mid,sill,plane-.044,step-.113,height,.139,0x211f20,.76);
          for(const dir of [-1,1]){
            const p=mid+dir*step*.334;
            box(p,sill,plane+.048,step*.178,height,.033,0x8c4634,.72);
            box(p+dir*.068,sill,plane+.081,.032,height,.033,0x572d20);
          }
        }else{
          const panes=j%3===0?3:2;
          const gap=(step-.155)/panes;
          for(let k=0;k<panes;k++){
            const u=mid+gap*(k+.5-panes*.5);
            const glint=sin(j*7.34+a*41+k*.27);
            box(u,sill,plane-.03,gap-.011,height,.08,glint<-.5?0x8f795e:0x495056,.89+.21*glint);
            box(u-gap*.5,sill,plane+.019,.028,height,.045,wood);
            for(let m=1;m<4;m++){
              const h=sill+height*m*.235;
              box(u,h,plane+.026,gap,.016,.023,umber);
            }
          }
          if((j+(a<1?1:0))%3===0){
            const swing=.26+.33*(1+cos(j*4.32+a));
            craft(face,'screen',mid-step*.254,sill,plane+.175,-swing,step*.69,height/.61,1,1.14);
          }
        }
      }
      // Court above the bridge and river gate keep separate roof lines.
      if(a>1&&a<2){
        const x=w*.34,z=plane+.152;
        box(x,y+.066,z-.04,.845,storey-.392,.052,0x302323);
        craft(face,'oculus',x,y+storey*.413,z,0,.85,.85,1,1.36);
      }else if(a<1){
        for(const s of [-1,1])craft(face,'screen',s*w*.36,y+.147,plane+.156,-s*.51,1.2,1.54,1,1.48);
      }
      // A recessed drip course, a timber fascia and articulated caps.
      // Break the exposed white coping at the ends instead of scaling the plinth.
      const rim=wall+.119;
      box(0,y-.24,rim,2*edge+.31,.165,.134,oak,.91);
      box(0,y-.084,rim+.048,2*edge+.393,.052,.183,slate,1.42);
      box(0,y-.279,rim+.007,2*edge+.254,.041,.127,umber);
      for(const s of [-1,1]){
        box(s*(edge+.12),y-.244,0,.099,.179,2*rim,oak);
        box(s*(edge+.136),y-.088,0,.16,.045,2*rim,slate);
      }
      for(const dir of [-1,1]){
        const x=dir*edge;
        // Returning corner piers with individual alternating quoins.
        for(let j=0;j* .277<deck-.22;j++){
          const bed=.053+j*.277;
          box(x,bed,wall-.037,j%2?.21:.36,.268,j%2?.378:.23,0x8f8a7b,.83+.14*cos(a*17+j*4));
        }
        box(dir*(edge-.128),deck-.192,.014,.44,.196,2*wall+.41,0x766958);
        for(let j=0;j<3;j++){
          const z=(j-1)*wall*.61;
          box(x,deck+.01,z,.167,pitch,.128,oak);
          box(x,deck+.025,z+.28,.121,.357,.447,umber);
          for(let k=0;k<3;k++)box(x+.088*dir,deck+.43,z+.083+k*.16,.037,pitch-.446,.039,wood);
        }
      }
      box(0,deck-.218,wall+.209,2*edge+.32,.124,.87,0x685749);
      box(0,deck-.094,wall+.243,2*edge+.434,.13,.846,0x9a8871);
      box(0,y-.443,wall+.19,2*edge+.167,.142,.55,umber);
      for(let j=0;j<=count;j++){
        const x=-edge+.113+j*span;
        box(x,deck-.034,wall+.456,.128,pitch,.116,oak);
        box(x,deck-.069,wall+.456,.22,.182,.195,0x8a7b6a);
        craft(face,'corbel',x,y-.62,wall+.448,0,.92,.98,.96);
        if(j!==0&&j!==count){
          beam([x,deck+.24,wall+.472],[x,y-.509,wall+.472],.071,oak);
        }
        beam([x,deck-.73,wall+.029],[x,deck-.18,wall+.588],.063,umber);
        box(x,deck-.795,wall+.055,.201,.175,.184,0x72624c);
        if(j===count)continue;
        const mid=x+span*.5,variant=(j+count*2)%4;
        const rear=wall+.038;
        box(mid,deck+.036,rear,span-.018,pitch-.057,.064,0x241d19,.57);
        if(variant!==2){
          const width=span*(variant===0?.79:.46);
          const center=x+.119+.5*width;
          for(let k=0;k<6;k++){
            const u=center+width*(k/6-.423);
            box(u,deck+.088,rear+.068,width*.151,pitch-.274,.064,k===3?0x764a2c:0x5b3622,.87+.14*cos(k*7.5));
          }
          for(const h of [.093,.378,pitch-.236])box(center,deck+h,rear+.119,width,.049,.056,wood);
        }
        if(variant===2||variant===3){
          const u=mid+.21*span;
          box(u,y-.922,rear+.152,.153,.23,.162,0xffaf6b,1.6);
          box(u,y-.709,rear+.152,.194,.047,.203,umber);
          box(u,y-.969,rear+.152,.173,.047,.196,umber);
          box(u,y-.675,rear+.152,.012,.304,.012,umber);
        }
        if(j===0||variant===2){
          const swing=.52+.24*Math.sin(12*a+j);
          const shutter=Math.min(.85,span*.53);
          craft(face,'screen',x+.064+.265*shutter,deck+.134,wall+.276,-swing,shutter,Math.max(.57,(pitch-.43)/.61),1.1,1.23);
        }
        const front=wall+.512;
        box(mid,deck+.423,front,span,.068,.094,oak,1.19);
        box(mid,deck+.096,front,span,.066,.079,umber);
        for(let k=1;k<8;k++)box(x+span*k/8,deck+.141,front,.032,.285,.038,oak);
        for(let k=0;k<9;k++){
          const u=x+span*(k+.5)/9;
          beam([u,y-.276,wall+.022],[u,y-.468,wall+.762],.047,slate,clay+.17*sin(19.*u));
        }
      }
      return;
    }
    if(tea){
      const {beam,box,face}=workshop(batch,cx,cz,co,si);
      // Bracket sets below the tea-house rafters catch reflected lake light.
      // The stone ridge ends turn up gradually and cast their own silhouette.
      const upper=y>2,edge=tea(1,0)[0],peak=y+rise;
      for(let i=-3;i<=3;i++){
        const x=i*w/6;
        box(x,y-.134,1.37,.238,.063,.237,wood);
        box(x,y-.077,1.447,.394,.064,.369,umber);
        for(const s of [-1,1]){
          beam([x,y-.247,1.317],[x+.16*s,y-.076,1.59],.025,wood,1.33);
          beam([x+.108*s,y-.091,1.466],[x+.17*s,y-.037,1.74],.026,wood,1.18);
        }
      }
      for(let i=-18;i<18;i++){
        const l=tea(i/18,0),r=tea((i+1)/18,0);
        beam([l[0],l[1]-.026,1.78],[r[0],r[1]-.026,1.78],.034,umber);
        beam([l[0],l[1]-.067,1.754],[l[0]*.94,y-.062,1.23],.022,wood,1.27);
        if(upper){
          const x=i*(w+.13)/36;
          box(x,peak+.069,.021,(w+.13)/36+.001,.047+.013*cos(i*1.3),.19,slate,1+.22*cos(i*4.47));
        }
      }
      // Six bays around the open tea counter. Reed blinds hang at
      // different heights, with a weighted rail and uneven hand-cut ends.
      const az=Math.atan2(-cx,-cz);
      // Three distinct frontages. Keep the lowest point above the
      // entrance, and bolt every hanging part back into the eave.
      if(upper&&az>1&&az<2){
        box(0,y-.172,1.663,1.29,.088,.144,umber);
        craft(face,'trade',0,y-.532,1.658,0,.944,.926,1,1.7);
        for(const s of [-1,1]){
          for(let i=0;i<3;i++){
            const f=s*(.476+i*.122),length=.344+.096*cos(i*2.131+s);
            box(f,y-.16-length,1.591,.117,length,.026,0x7a3327,1.16);
            box(f,y-.134-length,1.606,.117,.024,.01,0xd5a973);
          }
          // A sheltered balcony, supported by diagonals on either side.
          box(s*1.121,1.925,1.452,1.469,.079,.631,umber);
          for(let j=0;j<=6;j++)box(s*(.44+.218*j),2.,1.724,.037,.306,.045,wood,1.22);
          box(s*1.094,2.294,1.724,1.394,.044,.069,0x985634);
        }
      }else if(upper&&az<1){
        for(const j of [-2,0,2]){
          const x=j*w/6;
          craft(face,'oculus',x,y-.555,1.504,0,.92,.902,1,1.24);
          box(x,y-1.017,1.48,.997,.082,.244,umber);
        }
      }else if(!upper&&az>2){
        for(let k=-2;k<=2;k++){
          const s=k*w/6;
          craft(face,'screen',s,.55,1.53,.62*sin(3.41*k+.55),1.21,1.46,1.07);
        }
      }
      const layout=az<1?[1,3,0,0,2,4]:az<2?[4,2,0,1,3,2]:[0,2,4,1,0,3];
      const step=w/6;
      for(let j=0;j<6;j++){
        const code=layout[j],mid=(j-2.5)*step,base=upper?2.04:.44;
        const left=mid-step*.43,right=mid+step*.43;
        const far=upper?.837:.68;
        const head=y-.19;
        if(code===2||code===4){
          const low=head-(code===4?.53:.214)-.064*sin(az*34+j*2);
          const rows=Math.ceil((head-low)/.019);
          for(let h=0;h<rows;h++){
            const v=low+(head-low)*h/rows,z=1.195+.015*sin(h*.123+j);
            const skew=.022*sin(j*43+az)*(1.-h/rows);
            face([left,v,z],[right,v+skew,z],[right,v+.016+skew,z],[left,v+.016,z],h%4?0x946538:0xb98950,.81+.12*sin(h+j));
          }
          for(const x of [left+.077,right-.077])beam([x,head,1.218],[x,low-.076,1.222],.005,wood);
          box(mid,low-.02,1.203,.88*step,.024,.029,umber);
        }
        if(code===1||code===3){
          const hinge=code===3?right:left;
          const lerp=(q,v)=>[hinge+(code===3?-1:1)*q*step*.67,v,.944+.25*q];
          for(let k=0;k<9;k++)beam(lerp(k/8,base),lerp(k/8,head),k%4?.006:.018,wood,1.26);
          for(let k=0;k<=4;k++)beam(lerp(0,base+(head-base)*k/4),lerp(1,base+(head-base)*k/4),.012,umber);
        }
        if(j===1||j===4){
          box(mid,base+.183,far,.465,.033,.293,wood);
          for(const x of [mid-.16,mid+.16])box(x,base,far,.033,.185,.152,umber);
          for(const k of [-1,0,1])box(mid+.128*k,base+.217,far+.043*sin(3.6*k+j),.051,k?.038:.086,.05,k?0xdad3c0:0x985437);
        }
        if(upper&&j!==2&&j!==4){
          box(mid,base+.044,1.323,step-.074,.029,.04,wood);
          for(let k=0;k<4;k++)box(mid+(k-1.5)*step*.19,base-.19,1.323,.019,.242,.022,wood);
        }
      }
      if(upper)for(const s of [-1,1]){
        const point=t=>[s*(edge*.797+.33*t),peak+.082+.267*t*t,.018];
        for(let i=0;i<7;i++)beam(point(i/7),point((i+1)/7),.076-.051*i/7,slate,1.21);
        const verge=t=>{const [x,h,z]=tea(s,t);return [x,h+.054,z]};
        for(let j=0;j<12;j++)beam(verge(j/12),verge((j+1)/12),.045,0x62656a);
      }
      return;
    }
    const a=Math.atan2(-cx,-cz),r=Math.hypot(cx,cz);
    if(r<71||a<.54||a>2.85)return;
    const {box,face,beam}=workshop(batch,cx,cz,co,si);
    const z=d/2+.42,span=w/2+.21,peak=y+rise;
    const hood=Math.abs(a-1.48)<.012||Math.abs(a-.919)<.019;
    const plaster=a>1.33&&a<1.44||a>2.6||a<.66;
    const sign=cos(47*a)<0?1:-1;
    if(hood||plaster){
      const eave=d/2+.217;
      for(const side of [-1,1]){
        const s=side*(w*.5-.094);
        craft(face,'corbel',s,y-.34,eave,side*.24,.85,.84,1.04);
        beam([s,y-.58,eave-.12],[s,y-.081,eave+.17],.033,wood);
      }
    }
    const lip=x=>y+(.067+.33*family)*x**4;
    // Fired end tiles run along the outer return. Broken colour is fixed
    // to each piece, including the extension on the end of the ridge.
    for(const dir of [-1,1]){
      for(let i=0;i<6;i++){
        const t=i/6,u=(i+1)/6;
        const point=t=>[dir*(span-hip+.067+.32*t),peak+.067+.23*t**2,0];
        beam(point(t),point(u),.057-.026*t,slate,.84+.24*t);
      }
    }
    if(plaster){
      const x=sign*(span-.26),tone=sin(a*16)>.2?white:0xcabca7;
      for(let i=-3;i<=3;i++){
        const center=i*z*.29,top=peak+.62-.29*Math.abs(i);
        const bottom=y-.58;
        box(x,bottom,center,.167,top-bottom,z*.294,tone);
        box(x,top-.052,center,.248,.09,z*.308,0x897566);
        box(x,top+.034,center,.34,.061,z*.338,slate);
        if(i>0)beam([x,top+.07,center+.12],[x,top+.23,center+.36],.046,slate);
      }
      for(const h of [.1,.37,.62])box(x,y+h,z+.025,.103,.11,.04,0x665545);
    }
    if(hood){
      // A narrow lantern storey over the ridge with a hipped, swept roof.
      const W=span*.76,H=peak+1.08;
      box(0,peak-.48,0,W*1.73,.53,1.65,umber);
      box(0,peak+.046,0,W*2.03,.093,1.92,slate);
      box(0,peak+.14,-.34,W*1.44,.91,.76,0x301d19);
      for(let i=-2;i<=2;i++){
        const x=W*.424*i;
        for(const s of [-1,1]){
          box(x,peak+.106,.76*s,.061,.977,.06,wood);
          box(x,H-.127,.76*s,.194,.103,.29,0x8c5332);
          beam([x,H-.185,.74*s],[x,H+.03,1.07*s],.033,wood);
        }
        if(i<2){
          for(let n=0;n<4;n++)box(x+.106*W*(n+.5),peak+.137,.864,.026,.277,.028,wood);
          box(x+.212*W,peak+.41,.863,.429*W,.047,.054,wood);
          const bulb=x+.207*W;
          box(bulb,peak+.615,.36,.12,.149,.114,0xff8c39,1.87);
          box(bulb,peak+.771,.36,.099,.034,.113,umber);
          box(bulb,peak+.594,.36,.094,.026,.107,umber);
          box(bulb,peak+.488,.36,.017,.114,.017,0x973a14);
          for(let j=0;j<3;j++)box(bulb-.047+.047*j,peak+.61,.425,.011,.155,.018,0xa83f19);
          beam([x+.207*W,peak+.77,.36],[x+.207*W,H,.36],.009,umber);
        }
      }
      box(0,H-.075,0,W*2,.103,1.95,umber);
      for(const s of [-1,1]){
        const tile=(f,t)=>[f*(W+.43-.74*t),H+.43*(1-t)**2*f**4+.61*t*(.33+.67*t),s*(1-t)*1.34];
        for(let i=-16;i<16;i++)for(let j=0;j<5;j++){
          const t=i/16,v=t+1/16,q=j/5,p=q+.2;
          face(tile(t,q),tile(v,q),tile(v,p),tile(t,p),slate,.82+.22*cos(i*1.71));
          beam(tile(t,q),tile(t,p),.017,0x777776);
          if(j===0)beam(tile(t,0),tile(v,0),.041,0x523b33);
        }
        for(let j=0;j<5;j++)beam(tile(s,j/5),tile(s,(j+1)/5),.05,0x818087);
      }
      box(0,H+.603,0,2*W-.59,.091,.134,slate);
      for(const s of [-1,1])beam([s*(W-.36),H+.645,0],[s*(W-.13),H+.833,0],.046,slate);
    }
    if(hood||plaster||family<.48){
      const wide=span*(plaster?.59:.82),left=plaster?-sign*span*.24:0;
      const bottom=y-1.1;
      box(left,bottom,z-.041,wide*2.12,.13,.861,umber);
      for(let i=-3;i<=3;i++){
        const x=left+i*wide/3;
        box(x,bottom+.12,z+.187,.048,lip(x/span)-bottom-.1,.041,wood);
        beam([x,bottom-.3,z-.38],[x,bottom,z+.256],.029,umber);
        beam([x,y-.21,z+.192],[x,lip(x/span)+.04,z+.425],.033,umber);
        if(i===3)break;
        for(let j=0;j<4;j++)box(x+wide*(j+.5)/12,bottom+.12,z+.236,.019,.313,.019,wood);
        const right=x+wide/3;
        face([x,lip(x/span)+.04,z-.07],[right,lip(right/span)+.04,z-.07],
          [right,lip(right/span)-.122,z+.544],[x,lip(x/span)-.122,z+.544],slate,1.11);
        if((i+3)%3===0){
          const cloth=family>.47?0x98482e:0x4a626d;
          box(x+.14,y-.51,z+.31,.182,.341,.026,cloth);
          box(x+.14,y-.48,z+.326,.194,.033,.019,0xe7c286);
        }
      }
      box(left,bottom+.43,z+.232,wide*2.11,.049,.047,0x85491f);
    }
  };
}

// Pairs of staggered curtain walls, a blade and an inhabited sky garden.
// Each tower has an independent section, crown and tenant distribution.
export function skyline(batch,glazing){
  const steel=0x697889,graphite=0x253746;
  const towers=[
    // bearing, setback, height, width, depth, turn, crown, glass, lighting
    [1.113,116,22.8,6.6,4.6,.29,1,0x1a374b,0xffc184],
    [1.166,122,15.2,4.6,3.6,-.12,0,0x34485c,0xa0dfff],
    [.813,104,17.54,5.82,4.43,-.51,2,0x243a4b,0x88d5ff],
    [.773,128,22.39,4.1,3.1,.11,0,0x1c2b38,0xffad78],
    [1.646,113,17.11,4.38,5.1,.65,0,0x253748,0xffc08b],
    [1.592,128,14.08,6.83,4.79,-.37,2,0x304355,0xa1daff],
    [1.453,105,19.23,6.24,4.37,.42,1,0x142938,0xffb078],
    [2.423,126,18.48,8.7,5.37,-.48,2,0x203044,0xffcd94],
    [2.364,118,12.79,4.53,4.22,.29,0,0x1a334a,0x95daff]
  ];
  for(const [angle,r,H,W,D,turn,style,glass,accent] of towers){
    const {face,beam,box,P}=workshop(batch,-sin(angle)*r,-cos(angle)*r,cos(angle+turn),sin(angle+turn));
    const levels=Math.round(H/.352);
    // Use a fixed tenant roll per storey. Disjoint phases prevent
    // bands of diagonally repeating lights from marching up the facade.
    const rand=(i,j)=>{const h=sin(i*78.233+angle*375.7+j*12.9898)*43758.5453;return h-Math.floor(h)};
    const outline=(u,v,t)=>{
      const shoulder=style===2?Math.max(0,Math.floor((t-.34)*5))*.096:0;
      const taper=style===1?.31*t*t:style===0?.043*t:0;
      const x=W*(u*(1-taper-shoulder)+.19*shoulder)+
        (style===1?.18*W*t*t:style===0?.36*t:0);
      const z=D*v*(1-.47*taper-shoulder);
      return [x,H*t,z];
    };
    const walls=[[-.5,.5,1,0],[.5,.5,0,-1],[-.5,-.5,0,1],[.5,-.5,-1,0]];
    for(const [x,z,dx,dz] of walls){
      const head=dx===1,side=dx===0;
      const bays=Math.round((side?D:W)/(.243+.082*rand(13,dx+dz)));
      const visible=dx!==-1&&(!side||dz*turn>0);
      const fins=style===1?3:style===2?5:4;
      const offset=Math.round(rand(9,dx+dz*5)*fins);
      const p=(f,t,e=0)=>{
        const v=outline(x+dx*f,z+dz*f,t);
        v[0]-=dz*e;v[2]+=dx*e;return v;
      };
      function panel(l,h,b,t,offset,tint,gain){
        face(p(l,b,offset),p(h,b,offset),p(h,t,offset),p(l,t,offset),tint,gain);
      }
      for(let i=0;i<levels;i++){
        const f=i/levels,g=(i+1)/levels;
        const garden=style===2&&Math.floor((f-.34)*5)!==Math.floor((g-.34)*5)&&g>.51;
        const lobby=i===levels-2||garden||style===1&&i===levels-11;
        // The wall is recessed far enough to expose jambs on the return.
        const depth=.246+.173*rand(i,47);
        const back=visible?-depth:0;
        panel(0,1,f,g,back,glass,.68+.33*rand(i,41));
        panel(0,1,f,f+.19/levels,.026,graphite,1.41);
        if(garden||lobby||i%(8+style*3)===0){
          for(let j=0;j<2;j++)beam(p(0,f+j*.11/levels,.057),p(1,f+j*.11/levels,.057),.024,steel);
          if(lobby)panel(.015,.982,f+.14/levels,f+.267/levels,.098,accent,1.85);
        }
        if(!visible)continue;
        // Alternate ventilated plant floors and recessed garden decks.
        // The depth and reflected upper edge follow the actual wall taper.
        if(head&&(garden||lobby)){
          const run=.23+.41*rand(i,319),start=.038+.21*rand(i,112);
          const end=Math.min(.956,start+run),tip=garden?.243:.142;
          face(p(start,f,.024),p(end,f,.024),p(end,f,tip),p(start,f,tip),steel);
          beam(p(start,f,tip),p(end,f,tip),.022,graphite);
          for(const u of [start,end]){
            beam(p(u,f,tip),p(u,g,.047),.013,steel);
            beam(p(u,f-.29/levels,.034),p(u,f,tip),.018,steel);
          }
          const n=Math.ceil(run*W/.149);
          for(let k=0;k<n;k++){
            const u=start+(end-start)*(k+.44)/n;
            if(garden){
              const h=.29+.31*rand(i,k);
              panel(u-.082/W,u+.082/W,f,f+h/levels,tip-.04,0x284443,.56+.86*rand(k,42));
            }else if(k%5!==1)beam(p(u,f,.086),p(u,g-.14/levels,.064),.013,steel);
          }
        }
        const sill=f+.189/levels,headrail=g-.056/levels;
        face(p(0,sill,back),p(1,sill,back),p(1,sill,.026),p(0,sill,.026),graphite,.81);
        face(p(0,headrail,back),p(1,headrail,back),p(1,headrail,.026),p(0,headrail,.026),steel,.47);
        panel(0,1,headrail,g,.018,graphite,.96);
        glazing?.pane(P(p(0,sill,.031)),P(p(1,sill,.031)),P(p(1,headrail,.031)),P(p(0,headrail,.031)),
          bays,Math.floor(234*angle)+i*3+dz);
        // Structural bays are unequal, while a room may include several
        // windows. The same tenant owns its wall colour, blinds and lamps.
        const core=.12+.73*rand(13,91),bayPhase=rand(i,61);
        for(let j=0;j<bays;){
          const seed=rand(i,j+dz*97)*123;
          const n=Math.min(bays-j,1+Math.floor((1+sin(seed))*(lobby?3.5:1.85)));
          const service=Math.abs((j+.5*n)/bays-core)<.068&&!lobby;
          const suite=cos(rand(i,83)*6.28)+.49*sin(j*.64+angle*7)+.78*sin(seed*4.2);
          const active=!service&&(suite>(head?.19:.39)||lobby);
          const hotel=style===0;
          const studio=!hotel&&n>=3&&!service&&!lobby;
          const light=hotel?(sin(seed)>.43?0xffdfa9:0xf6aa71):sin(seed*1.643)>.36?accent:cos(seed*2.74)>.14?0xa6c6df:0xffd8af;
          const blind=rand(i,j+137);
          const left=j/bays,right=(j+n)/bays,base=sill+.021/levels;
          const high=headrail-.026/levels;
          const gain=active?1.54+1.02*rand(i,j+22)**2:.62+.28*sin(seed);
          panel(left,right,base,high,back+.016,active?light:0x495c70,gain);
          const wall=(x,tone)=>face(p(x,sill,back),p(x,headrail,back),p(x,headrail,.014),p(x,sill,.014),tone,.87);
          wall(left,active?0xa3a092:0x354153);
          if(j+n===bays)wall(right,graphite);
          if(active){
            const offset=depth*(.38+.31*bayPhase);
            const l=left+.12/bays,h=right-.09/bays;
            panel(l,h,high-.119/levels,high-.063/levels,-offset,light,gain*1.79);
            if(n>1){
              const split=left+(.18+.51*rand(j,i))*(right-left);
              panel(split-.004,split+.005,sill,high,-offset+.021,0x394348,.76);
              if(rand(i+4,j)<.62){
                const counter=base+(.123+.127*bayPhase)/levels;
                panel(l,right-.29/bays,base,counter,-offset+.019,0x33323a,.83);
                panel(l+.19/bays,l+.54/bays,counter,counter+.13/levels,-offset+.02,0x1c2739,.66);
              }
            }
          }
          // Use the projected size of the foreground towers to justify
          // furniture. All offsets are measured from the exterior face.
          if(!service&&head&&n>1&&(active||rand(i+2,j)<.22)){
            const gap=right-left,at=x=>left+gap*x;
            const h=x=>base+(high-base)*x;
            const edge=active?1.13:.45;
            if(hotel){
              // Bed, lit wall panel, linen and bedside lamps against the return.
              panel(at(.1),at(.92),h(.05),h(.55),back+.048,0x625042,edge);
              panel(at(.24),at(.81),base,h(.29),-.096,0xc2b29d,edge);
              for(const x of [.16,.86]){
                panel(at(x-.024),at(x+.024),h(.23),h(.54),-.165,steel,.72);
                panel(at(x-.063),at(x+.063),h(.43),h(.598),-.158,0xffc87e,active?3.48:.5);
              }
              const pull=.09+.38*rand(i+9,j);
              for(let k=0;k<6;k++){
                const x=k*pull/6;
                panel(at(x),at(x+pull/6),base,high,-.052-.009*cos(k*2),0xb09582,edge*(.88+.26*cos(k*2)));
              }
            }else if(studio){
              // Recessed conference room, light slots and high-backed seats.
              const sill=.285+.064*sin(seed);
              panel(at(.09),at(.92),h(sill),h(sill+.062),-.081,0x38312d,.91);
              for(let k=0;k<n;k++){
                const x=(k+.48+.07*sin(seed+k))/n;
                panel(at(x-.19/n),at(x+.19/n),h(.022),h(.46+.04*cos(seed+k)),-.074,graphite,.58);
                if(k%2)panel(at(x-.13/n),at(x+.14/n),h(.39),h(.562),-.139,0x93dbee,active?2.51:.12);
              }
              if(lobby||rand(i,j+72)>.39)panel(at(.24),at(.68),h(.81),h(.845),-.123,light,active?5.34:.36);
            }else{
              const x=at(.3+.4*rand(i,j+31));
              panel(left,x,base,h(.5),back+.053,0x333d4a,.96);
              panel(x,x+gap*.009,h(.18),high,-.127,steel,.74);
            }
          }
          if(service||(!lobby&&blind>(hotel?.81:.52))){
            const down=service?.012:.069+.57*rand(i,j+51);
            const tint=service?0x344456:style===1?0xcbbca8:0x8492a7;
            const bottom=base+down/levels;
            panel(left,right,bottom,headrail,-.033,tint,active?1.12:.52);
            panel(left,right,bottom,bottom+.043/levels,-.021,0x272833,.87);
          }
          j+=n;
        }
      }
      // Floor-height reveals on the recessed flank.
      if(dx!==1)for(let j=1;j<levels;j++)panel(.002,.998,(j-.11)/levels,j/levels,.05,steel,.58);
      for(let j=0;j<=bays;j++){
        const fin=(j+offset)%fins===0||j===bays||j===0;
        if(!fin&&dx!==1)continue;
        const k=j/bays;
        for(let i=0;i<levels;i+=2){
          const f=i/levels,g=Math.min(1,(i+2)/levels);
          const band=Math.floor((i+rand(j,34)*9)/(style===1?10:7));
          const thick=fin&&rand(band,j+112)>.46;
          const lip=thick?.125:.066;
          beam(p(k,f,.057),p(k,g,.057),fin?.028:.009,fin?steel:graphite);
          if(thick&&head){
            face(p(k,f,.046),p(k,f,lip),p(k,g,lip),p(k,g,.046),graphite);
            beam(p(k,f,lip),p(k,g,lip),.016,style===1?0x909ca9:0x846e5f);
          }
        }
        if(fin&&style===1&&j%8===0)beam(p(k,.992,.057),p(k,1.045-.062*k,.057),.049,steel);
      }
    }
    // Each complex finishes differently. The pins are below the cap,
    // and the depth returns remain in the same static draw as the glass.
    const roof=outline(0,0,1);
    box(roof[0],H-.016,0,W*(style===2?.71:.68),.079,D*.71,steel);
    box(roof[0],H+.004,0,W*.47,.336,D*.42,graphite);
    if(style===1){
      const start=roof[0]-W*.288,end=roof[0]+W*.307,peak=H+1.78+.56*sin(17*angle);
      const skin=D*.254;
      for(let i=0;i<=11;i++){
        const q=i/11,x=start+q*(end-start),h=H+.48+(peak-H-.48)*(angle>1.3?1-q:q);
        box(x,H,skin,.047,h-H,.104,steel);
        if(i===11)continue;
        const u=(i+1)/11,X=start+u*(end-start),high=H+.48+(peak-H-.48)*(angle>1.3?1-u:u);
        beam([x,h,skin],[X,high,skin],.043,accent,2.07);
        if(i%3===0)beam([x,h,skin],[x,H,-skin],.038,graphite);
      }
    }else if(style===2){
      // Split roof screen with an open gap and a maintenance stair.
      for(const s of [-1,1]){
        const x=roof[0]+s*W*.184,top=.62+(s>0?.31:.04);
        for(let k=0;k<6;k++)box(x,H+.09+k*top/6,.19*D,W*.245,.046,.12,steel);
        for(const p of [-1,1])box(x+p*W*.115,H,D*.17,.064,top,.22,graphite);
      }
    }else{
      for(let j=0;j<3;j++)craft(face,'condenser',roof[0]+W*(j-1)*.213,H+.077,.232*D,0,.76,.89,.71);
    }
    for(let i=0;i<3;i++){
      const x=roof[0]+W*(i-1)*.136;
      box(x,H+.315,-.17,.53,.24+.15*cos(i*2+angle),.71,steel);
      for(let j=0;j<3;j++)box(x,H+.33+j*.057,.197,.49,.031,.021,graphite);
    }
    if(style!==1){
      const R=roof[0]+W*.16,top=H+1.73+.8*sin(53*angle);
      beam([R,H,0],[R,top,0],.032,steel);
      box(R,top,0,.093,.1,.093,0xff5843,4);
    }
  }
  return batch.mesh();
}
