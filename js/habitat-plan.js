import {hash} from './almanac.js';

// One layout per visit. Animal timing is independent of placement and
// rendering cadence. Additional draws in one species never reshuffle another.
const month={spring:1,summer:2,autumn:3,winter:4};
const front={clear:1,cloud:2,fog:3,rain:4,storm:5,snow:6};
export function habitatPlan(config,plan,city,visit){
  const {season,weather,night,eco}=config;
  const seed=(plan.seed^Math.imul(month[season],7103)^Math.imul(front[weather],9973)^
    Math.imul(visit,0x4a3c51d7)^(night?0xd3201:0))>>>0;
  const random=i=>hash(seed+Math.imul(2131,i));
  const winter=season==='winter'||weather==='snow';
  const dry=['clear','cloud'].includes(weather);
  const mist=weather==='fog',rain=weather==='rain';
  const warm=!winter&&season!=='autumn';
  const flower=winter?'holly':{spring:'iris',summer:'lily',autumn:'reed',winter:'holly'}[season];
  const clusters=[],perches=[],swift=[],wings=[],glow=[];
  // Keep permanent flower beds and trees in place. Fresh accents grow
  // from their actual soil surface. No rays or random calls in the frame loop.
  const sorted=plan.plots.map(p=>[random(10+p.id),p]).sort((a,b)=>a[0]-b[0]);
  const count=sorted.length?Math.max(1,Math.round((.68+.32*random(35))*sorted.length)):0;
  const scale=eco?.65:1;
  for(let i=0;i<Math.ceil(count*scale);i++){
    const p=sorted[i][1],j=p.id*11+75;
    const y=city?(.34+.11*p.scale)*.893:.042;
    const angle=random(j)*6.283;
    const size=(.91+random(j+1)*.57)*p.scale*(city?.91:1);
    // A few companion clumps share the same bed. Cluster colours in
    // drifts so each visit has a palette rather than unrelated random hues.
    const tint=.75*random(41)+.25*random(j+4);
    clusters.push({species:flower,x:p.x,y,z:p.z,angle,size,tint});
    if(warm&&!eco&&random(j+5)<.46){
      const species=season==='spring'?'lily':random(j+6)<.52?'iris':'reed';
      const r=(city?.185:.266)*p.scale;
      clusters.push({species,x:p.x-r*Math.sin(angle),y,z:p.z-r*Math.cos(angle),angle:angle+3.1,size:size*.71,tint:1-tint});
    }
    if(!winter&&season!=='autumn'&&random(j+2)<(rain?.91:.54))
      clusters.push({species:'fern',x:p.x+.14*Math.sin(angle),y,z:p.z+.14*Math.cos(angle),angle:angle+1.8,size:size*.78});
  }
  const number=(offset,lo,n)=>Math.ceil((lo+Math.floor(random(offset)*n))*scale);
  if(!night&&(dry||mist||rain||weather==='snow')){
    // The two edges of the parked car are clear landing strips. Scatter
    // the rest near the planters. Keep even the largest body and tail clear.
    const points=[[-.84,3.64],[-.23,-4.06],[-2.38,3.67],[.45,-4.13],[-4.44,-4.89],[-5.81,4.18]];
    // Move among separate feeding patches, retaining one visible bird
    // close to the near side of the display. Keep solo birds off the road.
    if(random(410)<.5)[points[0],points[2]]=[points[2],points[0]];
    for(let i=points.length-1;i>1;i--){
      const k=1+Math.floor(random(402+i)*i);
      [points[i],points[k]]=[points[k],points[i]];
    }
    // Two unobstructed feeding sites on the camera side of the car.
    // Keep live birds outside the wheel corridor, on the same stone apron.
    // Only the choice of landing site changes, never the flock budget.
    if(dry&&!winter)for(const s of [-1,1]){
      const j=920+10*s;
      perches.push({x:2.31+.22*random(j),z:s*(.74+.26*random(j+1)),yaw:1.1+random(j+2)*3.6,
        size:.5+random(j+3)*.19,tempo:.34+random(j+4)*.21,phase:random(j+5),leader:false,apron:true});
    }
    const groups=Math.min(6,number(401,rain||mist?2:3,rain?2:4));
    for(let i=0;i<groups;i++){
      const j=416+10*i;
      const [x,z]=points[i];
      perches.push({x:x+.59*(random(j)-.5),z:z+.36*(random(j+1)-.5),yaw:random(j+2)*6.283,
        size:.49+random(j+3)*.22,tempo:.32+.2*random(j+4),phase:random(j+5),leader:i===0});
    }
  }
  if(!night&&dry&&!winter){
    const n=number(500,city?3:4,season==='autumn'?7:5);
    for(let i=0;i<n;i++){
      const j=i*9+510;
      swift.push({phase:random(j)*.096+(i%3-1)*.96-.037*i,lift:3.7+2.3*random(j+1),
        r:19+random(j+2)*5.8,scale:.72+.36*random(j+3),beat:random(j+4)*6.28});
    }
  }
  if(!night&&dry&&!winter&&(!city||warm)){
    const n=number(700,city?3:warm?8:3,warm?8:4);
    for(let i=0;i<n;i++){
      const j=723+9*i,site=plan.plots.length?plan.plots[Math.floor(random(j)*plan.plots.length)]:null;
      if(!site)continue;
      const dart=season==='summer'&&random(j+7)<(city?.34:.77);
      wings.push({dart,x:site.x,z:site.z,y:(city?.82:.5)+random(j+1)*.68,
        phase:random(j+2)*6.28,size:.64+.38*random(j+3),speed:.58+.52*random(j+4)});
    }
  }
  if(night&&warm&&(dry||mist)){
    const n=number(900,city?9:19,season==='summer'?30:11);
    for(let i=0;i<n;i++){
      const j=913+i*5,angle=.08+random(j)*2.89,r=6.7+random(j+1)*4;
      glow.push({x:-r*Math.sin(angle),z:-r*Math.cos(angle),y:.42+random(j+2)*1.08,phase:random(j+3)*6.28});
    }
  }
  return {seed,visit,clusters,perches,swift,wings,glow,offset:6.28*random(2222),
    dawn:config.time==='dawn',callable:!night&&dry,quiet:city||winter,season,weather};
}
