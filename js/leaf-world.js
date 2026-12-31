// One plant fragment keeps its identity from branch to ground to paw.
// Positions relative to the stone plane, in metres. Advance on ecology ticks
// only. Neither the visible camera nor a reflection owns the simulation.
import {GROUND,SHORE} from './site.js';
import {sight} from './ginger-life.js';
import {clear,unblocked} from './ginger-court.js';
const {min,max,hypot,sin,cos,exp,abs,floor}=Math;
const clamp=(a,l=0,h=1)=>min(h,max(l,a));
export const sizes={Peach:.046,Samara:.065,Russet:.112,Willow:.097};
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const moving=p=>p.state==='air'||p.state==='skate';
const fine=p=>p.kind==='Peach'||p.kind==='Samara';
const outdoor=(c)=>c.season==='autumn'?'Russet':c.season==='spring'?'Peach':c.season==='summer'?'Samara':null;
const activeSurface=p=>p.state==='car'||p.state==='ledge';
const W=160,H=364,unit=.015;
export function roofAt(map,x,z,out){
 if(!map||abs(x)>1.1924||abs(z)>2.7224)return false;
 const a=x/unit+79.5,b=z/unit+181.5,i=floor(a),j=floor(b),dx=a-i,dz=b-j;
 const k=i+W*j,mid=map[k+(dx>.5?1:0)+(dz>.5?W:0)],h=mid&4095;
 if(!h)return false;
 // Interpolate only within a connected panel. No bridging the spoiler,
 // mirrors or gaps between the roof box and rear screen.
 let l=map[k]&4095,r=map[k+1]&4095,u=map[k+W]&4095,v=map[k+W+1]&4095;
 if(abs(l-h)>49)l=h;if(abs(r-h)>49)r=h;
 if(abs(u-h)>49)u=h;if(abs(v-h)>49)v=h;
 const sx=((r-l)*(1-dz)+(v-u)*dz)/15,sz=((u-l)*(1-dx)+(v-r)*dx)/15;
 out.y=((l+(r-l)*dx)*(1-dz)+(u+(v-u)*dx)*dz)*.001;
 out.sx=clamp(sx,-1.62,1.62);out.sz=clamp(sz,-1.62,1.62);
 out.mat=mid>>12;
 return true;
}
function pose(p,o){
 p.sx=o.sx;p.sz=o.sz;p.mat=o.mat;p.y=o.y+.0023;
}
function onRoof(e,x,z,out){
 const r=e.shelter;
 if(!r||abs(x-r.x+.083)>.427||abs(z-r.z)>.396)return false;
 const f=z-r.z;
 out.sx=0;out.sz=-.245*Math.sign(f);out.mat=6;
 out.y=.568-.245*abs(f);return true;
}
function airMove(p,x,y,z){
 p.vx=x;p.vy=y;p.vz=z;p.sx=p.sz=p.mat=0;p.state='air';p.left=0;
}
export function leafWorld(e){
 const list=[],surface={},test={},trail=[],cache=new Map();
 let id=0,seed=0,clock=0,arrival=0,init=false,mode='',lease=null,hero=null,awning=null,chosen=null;
 const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const field={list,trail,vehicle:null,map:null,time:0,ring:{age:8},stamp:0,bind,step,offer,release,kick,mark,attach,atNose,brush,call,
   counters:{land:0,car:0,away:0,water:0,swat:0,reused:0,brush:0},reset(){cache.clear();init=false;clock=0;field.fix=null;hero=awning=lease=chosen=null;field.nextHunt=0;field.senseAt=0;trail.length=0;list.length=0;for(const k in field.counters)field.counters[k]=0},
   get hero(){return hero},get charm(){return awning}};
 function mark(p,kind){
   if(!p)return;
   if(kind in field.counters)field.counters[kind]++;
   if(!p.special&&!p.leased&&p!==chosen&&kind!=='car'&&kind!=='swat'&&kind!=='brush')return;
   if(trail.length===80)trail.shift();
   trail.push({kind,at:clock,id:p.id,x:p.x,y:p.y,z:p.z,mat:p.mat,type:p.kind});
 }
 function bind(car,map){
   if(car!==field.vehicle){
     // Preserve the car's own deposits when swapping vehicles. Ground
     // deposits and the plant at the cat's feet belong to the place.
     if(field.vehicle)cache.set(field.vehicle,list.filter(p=>p.state==='car'));
     for(let i=list.length-1;i>=0;i--)if(list[i].state==='car')list.splice(i,1);
     list.push(...(cache.get(car)||[]));cache.delete(car);
     if(hero&&activeSurface(hero))hero=null;
     field.vehicle=car;field.map=null;
   }
   if(map)field.map=map;
 }
 function create(kind,x,y,z,state,special=''){
   const p={id:++id,kind,x,y,z,state,special,visible:true,scale:(special?1.31:.71+rng()*.68),
     spin:rng()*6.28,roll:0,spinRate:0,fade:1,wet:0,sx:0,sz:0,mat:0,
     vx:0,vy:0,vz:0,seed:rng()*6.28,born:clock,rest:clock,life:rng(),left:0};
   list.push(p);return p;
 }
 function drop(kind,initial,ground=false){
   const a=rng()*6.283,r=ground?3.3+5*rng():rng()<.38?1+4.8*rng():5.3+9*rng();
   const x=cos(a)*r,z=sin(a)*r;
   if(ground&&onRoof(e,x,z,surface))return;
   const y=initial?3.18+5*rng():6+rng()*3;
   const p=create(kind,x,ground?.002:y,z,ground?'stone':'air');
   p.vy=-.4-rng()*.28;
   if(initial&&!ground&&r>3.6)p.y=.25+rng()*7;
   if(!initial)p.fade=0;
   return p;
 }
 function settle(p){
   p.y=.002;p.roll=p.vy=p.sx=p.sz=p.mat=0;
   if(hypot(p.x,p.z)>=SHORE){
      p.state='water';p.rest=clock;field.ring={x:p.x,z:p.z,age:0};mark(p,'water');
   }else{
      p.state='skate';p.vx*=.39;p.vz*=.39;mark(p,'land');
      if(p.kind==='Russet'&&(p.special||gap(p,e.cat||{x:99,z:99})<1.25)&&clock>(field.lastSound||0)){
        field.lastSound=clock+.73;e.emit('rustle',p.x,GROUND,p.z,.087,.93+.17*p.life);
      }
   }
 }
 function wind(p,a,dt,t){
   const light=fine(p),phase=p.seed+t*(1.51+.61*p.life);
   const gust=a.wind*(.85+.28*sin(p.x*.76+t*.81)+.19*cos(t*2+p.z));
   const normalFall=light?.42:.72;
   const shelter=p.y<1.15&&abs(p.x)<1.7&&abs(p.z)<3.3?.55:1;
   let vx=a.dx*gust*1.95*shelter+.316*cos(phase)+.092*sin(phase*2.2);
   let vz=a.dz*gust*1.95*shelter+.291*sin(phase*.89);
   let vy=-normalFall*(.72+.63*p.life+.19*cos(phase*2)+.54*p.wet);
   if(t-p.shaken<1.12){
      // Keep the lateral momentum through the fur wake. Resuming the free
      // wind immediately can blow the petal back through the rib cage.
      const wake=clamp((1.12-t+p.shaken)/.78);
      vx+=(p.throwX-vx)*wake;vz+=(p.throwZ-vz)*wake;
   }
   if(p.sail>clock&&p.wet<.12){
      vx+=a.dx*a.wind*4.25;vz+=a.dz*a.wind*4.25;
      vy=.026+.26*cos(phase*3);
   }
   if(p===hero){
      // A small crosswind over the bonnet. A second gust can lift the
      // same petal at the lip; the grounded target is never teleported.
      if(!p.landed){
        vx=.031*cos(phase);vz=.029*sin(phase);vy=-.452+.089*cos(phase*2);
      }else if(!p.onStone){
        const goal=e.garden.watch;
        const eta=max(.24,p.y/.606);
        vx=clamp((goal.x+.24-p.x)/eta,-1.75,1.75);
        vz=clamp((goal.z+.107-p.z)/eta,-.85,.85);
        vy=-.589+.068*cos(phase);
      }
   }
   const s=1-exp(-dt*(p===hero?8:3.7));
   p.vx+=(vx-p.vx)*s;p.vz+=(vz-p.vz)*s;
   p.vy+=clamp((vy-p.vy)*dt*5.6,-9.81*dt,3.1*dt);
   p.spin+=dt*(1.38+2.61*p.life+.72*sin(phase));
   p.roll=.98*sin(phase*1.7)*clamp(p.y*6);
 }
 function slide(p,a,dt){
   const ledge=p.state==='ledge',age=clock-p.rest;
   const glass=p.mat===2,lip=p.mat===5,hold=lip?1.5:glass?.183:p.mat===3?.34:.254;
   const push=(a.wind+.2*a.gust)*(.235+.163*p.life);
   let x=a.dx*push-p.sx*(1+.68*a.rain),z=a.dz*push-p.sz*(1+.68*a.rain);
   const adhesion=hold+.43*p.wet-.19*a.rain;
   const slope=hypot(x,z),drive=max(0,1-adhesion/max(.01,slope));
   const s=1-exp(-dt*6);
   if(p===hero&&!p.onStone&&!e.rain){
     x=age<1.46?0:.142;z=.009;
   }else{x*=drive;z*=drive}
   p.vx+=(x-p.vx)*s;p.vz+=(z-p.vz)*s;
   const nx=p.x+dt*p.vx,nz=p.z+dt*p.vz;
   const found=ledge?onRoof(e,nx,nz,surface):roofAt(field.map,nx,nz,surface);
   const lift=p===hero&&!p.onStone&&age>1.97&&!e.rain;
   // Old dry edges work loose during a sustained breeze, even without a
   // storm front. Never discard a visible object to make room for a new one.
   const loose=age>64+p.life*92&&p.wet<.14&&a.wind>.16&&p!==hero&&
       cos(clock*.71+3*p.seed)>.84&&rng()<dt*.36;
   if(lift||loose||!found||surface.y<p.y-.062||age>1.7&&a.gust>.78&&a.wind>.41&&p.wet<.21&&p.life>.35&&p!==hero){
     airMove(p,lift?1.04:p.vx+.33*a.dx,.46+.4*a.wind,p.vz+.31*a.dz);
     p.y+=.004;p.roll=.25;mark(p,'away');return;
   }
   // Wet glass holds the lighter fragments at the lower weatherstrip.
   // Use the measured glass-to-trim transition, not a generic bonnet box.
   if(glass&&surface.mat!==2&&p.wet>.24&&p.z>.35&&p.vz>0&&p.sz<-.19&&p.life<.79){
      p.edgeUntil??=clock+1.6+4*p.life;
      if(clock<p.edgeUntil){p.vx=p.vz=0;p.roll=0;return}
   }
   if(surface.y>p.y+.032){p.vx=p.vz=0;return}
   p.x=nx;p.z=nz;pose(p,surface);
   const speed=hypot(p.vx,p.vz);
   p.spin+=dt*min(1,speed*1.8);
   const bounce=age<.27?.26*sin(26*age)*(1-age/.27)*(1-p.wet):0;
   const curl=p===hero&&!p.onStone&&!e.rain?.18*clamp((age-1.54)*2.6):0;
   p.roll+=(bounce+curl-p.roll)*(1-exp(-16*dt));
 }
 function advance(p,a,dt){
   if(!p.visible||p.leased||e.quiet&&(p.state==='back'||p.state==='car'))return;
   const rain=a.rain>.04&&p.state!=='mat';
   const retained=rain?1:p.state==='car'?a.film:p.state==='stone'||p.state==='skate'?a.wet:0;
   if(p.wet||retained)p.wet+=(retained-p.wet)*(1-exp(-dt*(rain?.82:.026+a.wind*.033)));
   if(p.fade<1)p.fade=min(1,p.fade+dt*.91);
   if(p.state==='stone'){
     if(p===hero||p===chosen)return;
     if(p.special==='tassel'){if(clock-p.rest<8)return;p.special=''}
     // A dormant fragment costs no integration. Gusts roll the loose
     // edge first. A wet contact or the lee of a wheel holds it down.
     if(clock-p.rest>58+86*p.life&&p.wet<.12&&a.wind>.15&&
          cos(clock*.59+p.x*.63-p.z*.78+p.seed)>.78&&rng()<dt*.43){
        const x=p.x+a.dx*.85,z=p.z+a.dz*.85;
        if(!onRoof(e,x,z,test)&&!roofAt(field.map,x,z,test)){
           p.sail=clock+.8+1.15*p.life;
           airMove(p,a.dx*.81,.39+.36*p.life,a.dz*.81);p.y=.008;
        }
     }else if(clock-p.rest>4&&p.wet<.17&&a.gust>.68&&a.wind>.31&&p.life>.31&&
         (abs(p.x)>1.24||abs(p.z)>2.89)&&rng()<dt*.32){
        airMove(p,.7*a.dx,.32+.41*rng(),.7*a.dz);p.y=.006;
     }
     return;
   }
   if(p.state==='back'){
     const cat=e.cat,n=cat?.micro?.spine;
     if(n&&clock-p.rest<1.27&&cat.act!=='roll'&&cat.mode==='rest'){
        p.x=n.x;p.z=n.z;p.y=n.y-GROUND+.006;
     }else{
        // A shake throws the petal across the spine. Keep it out of the
        // receiving volume until it has cleared the fur on that side.
        const side=p.coatSide||1,yaw=cat?.yaw||0;
        p.shaken=clock;
        p.throwX=.99*sin(yaw)*side;p.throwZ=.99*cos(yaw)*side;
        airMove(p,p.throwX,.58,p.throwZ);
     }
     return;
   }
   if(p.state==='water'){
     p.x+=dt*(a.dx*.118+.021*cos(clock*.9+p.seed));p.z+=dt*a.dz*.113;
     const radius=hypot(p.x,p.z);
     if(radius<SHORE){p.x*=SHORE/radius;p.z*=SHORE/radius}
     p.y=.0025+.001*sin(clock*3+p.seed);p.roll=.036*sin(clock*2+p.seed);
     p.spin+=dt*.063;return;
   }
   if(p.state==='car'||p.state==='ledge'){slide(p,a,dt);return}
   if(p.state==='cord'||p.state==='mat')return;
   if(p.state==='skate'){
     const v=exp(-(6+14*p.wet)*dt);
     p.x+=dt*p.vx;p.z+=dt*p.vz;p.vx*=v;p.vz*=v;
     p.spin+=dt*p.vx*4;
     if(hypot(p.vx,p.vz)<.015){p.vx=p.vz=0;p.state='stone';p.rest=clock;
       if(p===hero)p.onStone=true}
     return;
   }
   const tether=p.special==='tassel';
   if(tether){
     p.vy=max(-.41,p.vy-3.2*dt);p.vx*=exp(-5*dt);p.vz*=exp(-5*dt);
     p.spin+=dt*5.01;p.roll=sin(p.spin)*.51;
   }else wind(p,a,dt,clock);
   const y=p.y;
   p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;
   if(p.vy>=0)return;
   const cat=e.cat,m=cat?.micro;
   if(m&&p.y<.62&&abs(p.x-cat.x)<.54&&abs(p.z-cat.z)<.48&&!cat.hop&&!e.quiet){
     const n=m.muzzle;
     if(n&&!p.tickled&&hypot(p.x-n.x,p.z-n.z,p.y+GROUND-n.y)<.041){
       p.tickled=true;atNose(p,cat);
     }
     const b=m.spine;
     if(b&&clock-(p.shaken??-1)>.68&&cat.mode==='rest'&&!cat.ribbon&&cat.act!=='roll'&&cat.act!=='nap'&&
       gap(p,b)<.109&&p.y+GROUND<=b.y+.015&&y+GROUND>b.y-.014){
        p.coatSide=p.z>b.z?1:-1;
        p.state='back';p.rest=clock;m.shiverAt=cat.time+.62;p.roll=0;mark(p,'coat');return;
     }
   }
   if(!tether&&p.y>.28){
      const roof=onRoof(e,p.x,p.z,surface);
      if((roof||!e.quiet&&roofAt(field.map,p.x,p.z,surface))&&p.y<=surface.y+.0023&&y>=surface.y-.025){
        pose(p,surface);p.rest=clock;p.state=roof?'ledge':'car';p.landed=true;
        p.vx*=.09;p.vz*=.09;p.vy=0;p.roll*=.15;
        mark(p,p.state);return;
      }
   }
   if(e.shelter&&p.y<.025&&abs(p.x-e.shelter.x)<.32&&abs(p.z-e.shelter.z)<.306){
     p.y=.019;p.state='mat';p.rest=clock;p.roll=0;mark(p,'mat');
   }else if(p.y<.002)settle(p);
 }
 function atNose(p,v){
    if(!v.micro)return;
    v.micro.sneezeAt=v.time;v.flickStart=v.time;v.tailStart=v.time+.23;
    v.earSide=p.z>v.z?1:0;p.vz+=.43;p.vx+=.28;mark(p,'nose');
 }
 function attach(v,g){
    const id=g.event;
    if(!['lunar','lantern'].includes(id)||g.season!=='spring'||!g.fringe||!Number.isFinite(g.fringe.y)||e.rain||e.snow){
      if(awning?.state==='cord')airMove(awning,0,-.06,.09);
      awning=null;g.flowerSeen=false;return;
    }
    const f=g.fringe;
    if(awning&&awning.cord!==f){
       if(awning.state==='cord')airMove(awning,0,-.06,.09);
       awning=null;g.flowerSeen=false;
    }
    if(!g.flowerSeen){
       g.flowerSeen=true;
       if(e.luckyView||rng()>.35){
        awning=create('Peach',f.x,f.y,f.z,'cord','tassel');
        awning.cord=f;awning.scale=1.17;mark(awning,'caught');
       }
    }
    const p=awning;if(!p||p.state!=='cord')return;
    p.x=f.x+.005;p.z=f.z+.004;p.y=f.y+.004;
    p.roll=.77+.32*g.swing;p.spin=.51+.42*g.splay;
    if(v.ribbon?.swats&&g.velocity>2.2&&g.swing>.26||!v.ribbon&&abs(g.velocity)>1.95){
      const speed=g.velocity*.207;
      airMove(p,.39*speed,.029+speed*g.swing,-speed);
      mark(p,'released');
    }
 }
 function release(o){
   if(!o?.leased)return;
   o.leased=false;o.special='';o.rest=clock;
   if(o===lease)lease=null;
   if(o===chosen)chosen=null;
   if(o===hero)hero=null;
   if(o.y>.009||o.vy>.02)airMove(o,o.vx,o.vy,o.vz);
   else {o.state='stone';o.y=.002}
 }
 function adopt(v,d,p){
   if(p===d.object)return;
   const prior=d.object;
   if(prior?.leased)release(prior);
   else if(prior?.visible&&!d.fall&&sizes[prior.kind]){
     // Hand the old specimen to the world, with no second copy underfoot.
     Object.assign(prior,{id:++id,state:'stone',leased:false,life:rng(),seed:rng()*6,
        born:clock,rest:clock,fade:1,sx:0,sz:0,mat:0,special:''});
     list.push(prior);
   }
   lease=chosen=p;p.leased=true;p.state='paw';p.y=.005;p.visible=true;
   Object.assign(d,{object:p,fall:false,skitter:false,fly:null,seen:true,wingAway:0,attempt:0,
     dropAt:v.time,flightStarted:true,held:false,gust:v.time+25,phase:'settled'});
   mark(p,'selected');
 }
 function offer(v,d){
   const entry=v.flowerTrip&&mode==='spring'&&!e.snow&&!e.rain;
   if(entry&&v.outing==='wake'&&!v.foundFlower){
      if(!hero?.onStone){
         if(hero&&clock-hero.born>15){hero.special='';hero=null;v.flowerTrip=false;return false}
         return true;
      }
      adopt(v,d,hero);v.foundFlower=true;return false;
   }
   return false;
 }
 function call(v,d,p){
   if(!p||p.leased||!p.visible||!sizes[p.kind]||d.engaged||d.fall||e.quiet||d.held||
     e.alarm>.04||e.snow||e.rain||v.mode!=='rest'||v.act==='nap'||v.ribbon||v.outing)return false;
   if(!unblocked(e,p,v)||p.state!=='stone')return false;
   adopt(v,d,p);return true;
 }
 function kick(v,s,x,z,y){
   if(!lease||s.object!==lease)return;
   mark(lease,'swat');lease.rest=clock;
 }
 function brush(v,point,side){
   if(point.y>GROUND+.036||v.speed<.09||v.hop||v.micro?.brushStamp===v.time)return;
   if(!field.near?.length)return;
   for(const p of field.near){
     if(p.leased||p.state!=='stone'||gap(p,point)>.046)continue;
     airMove(p,.24*cos(v.yaw),.124,.14*side-.12*sin(v.yaw));
     if(v.micro)v.micro.brushStamp=v.time;mark(p,'brush');break;
   }
 }
 function nearby(v){
   const d=v?.discovery;
   if(!d||e.quiet)return;
   const nearby=field.near??=[];nearby.length=0;
   let best,score=.095;
   const free=!v.company&&!v.outing&&!v.ribbon&&!v.invitation&&v.act!=='wash'&&v.act!=='nap'&&v.act!=='loaf'&&
     !d.engaged&&!d.held&&!d.fall&&!d.chaseAt&&v.mode==='rest'&&!e.snow&&!e.rain&&e.alarm<.04;
   for(const p of list){
     if(p.leased||abs(p.x-v.x)>3||abs(p.z-v.z)>3)continue;
     const distance=gap(p,v);
     if(distance<.8&&p.state==='stone')nearby.push(p);
     if(!free||p===hero||!sight(v,p,e,3))continue;
     if((moving(p)||activeSurface(p))&&p.y<1.9&&distance<2.8){
       const interest=(activeSurface(p)?.23:1.2)/(distance+.41);
       if(interest>score){field.fix=p;field.fixUntil=clock+.36;score=interest}
     }
     if(p.state==='stone'&&clock-p.rest<2.6&&clock-p.rest>.15&&distance<2.6&&
        clear(e,{x:p.x-.266,z:p.z-.112*Math.sign(p.z||1)},.045))best=p;
   }
   if(best&&clock>(field.nextHunt||0)&&v.life?.energy>.3&&rng()<.13&&call(v,d,best)){
      d.next=v.time;d.chaseAt=v.time+.25;d.invitedCast=false;field.nextHunt=clock+19+18*rng();
   }
 }
 function step(c,a,dt){
   if(!e.garden||!e.cat||dt<=0)return;
   const v=e.cat;
   clock+=dt;field.time=clock;field.ring.age+=dt;
   const season=outdoor(c),rain=e.rain;
   if(!init||mode!==c.season){
     if(!init)seed=a.plan.seed>>>0;
     // A season change is a scene cut. Weather alone keeps old deposits.
     cache.clear();init=true;mode=c.season;hero=awning=chosen=lease=null;
     field.fix=null;field.near=[];list.length=0;arrival=0;e.garden.flowerSeen=false;
     if(season){
       for(let i=0;i<(mode==='summer'?28:188);i++)drop(season,true,true);
       for(let i=0;i<(mode==='summer'?14:143);i++)drop(season,true);
     }
   }
   if(!field.map)return;
   // An ordinary spring visitor may notice a bonnet petal too. Decide once
   // per arrival, before a turn or a lens change can replay the decision.
   if(v.flowerTrip==null){
     v.flowerTrip=e.moment==='blossom'||(!e.moment&&mode==='spring'&&!rain&&
       v.outing==='wake'&&!e.luckyView&&!['lunar','lantern'].includes(c.event)&&rng()<.43);
   }
   if(lease&&v.discovery?.object!==lease)release(lease);
   if(!e.quiet&&v.flowerTrip&&!hero&&mode==='spring'&&!rain&&!e.snow&&!v.foundFlower&&v.outing==='wake'){
      // A low car camera cannot see down into the trough in the centre
      // of the bonnet. Land on the curved shoulder above the headlight.
      const saloon=['max','su7','ultra'].includes(field.vehicle);
      hero=create('Peach',.768,2.47,saloon?1.85:1.94,'air','bonnet');
      hero.scale=1.63;mark(hero,'branch');
   }
   if(season&&!e.snow&&clock>=arrival&&list.length<(c.eco?426:636)){
      const rate=mode==='summer'?1.2:rain?.53:.108;
      arrival=clock+rate*(.56+rng())*(c.eco?1.7:1);
      drop(mode==='summer'&&rng()>.36?'Willow':season,false);
   }
   const n=max(1,Math.ceil(dt*44)),h=dt/n;
   for(let i=list.length-1;i>=0;i--){
      const p=list[i];
      if(p.leased)continue;
      if(p.state==='air'||activeSurface(p))for(let j=0;j<n;j++)advance(p,a,h);
      else advance(p,a,dt);
      // Never reclaim a visible deposit. Prefer suspending emission.
      if(clock-p.born>22&&(p.state==='stone'||p.state==='water')&&!p.special&&
           (i+field.stamp)%31===0&&gap(p,v)>3.2&&e.project&&field.stamp-(p.seenFrame??-100)>45){
        const s=e.project(p);
        if(s.hidden||s.left>1.15||s.right<-.15||s.bottom>1.18){
          list[i]=list.at(-1);list.pop();field.counters.reused++;
        }
      }
   }
   field.stamp++;
   if(clock>(field.senseAt||0)){field.senseAt=clock+.139;nearby(v)}
 }
 return field;
}

