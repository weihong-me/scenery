import {hash} from './almanac.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const ease=(a,b,rate,dt)=>a+(b-a)*(-Math.expm1(-rate*dt));
const seasonBase={winter:2,spring:15,summer:28,autumn:17};
const baseWind={clear:.19,cloud:.28,rain:.36,storm:.72,fog:.075,snow:.26};
const signature={spring:3,summer:5,autumn:7,winter:11};

// Independent streams keep ground placement stable when the number of
// passing vehicles, visible flowers or even the frame rate changes.
export function layout(c,city){
  const seed=((c.seed??1763)^(city?0x78c20:0x6fa32)^Math.imul(c.sky?.day||0,317)^
    Math.imul(signature[c.season],1031))>>>0;
  const variant=c.variant??0;
  const draw=i=>hash(seed+Math.imul(i,571));
  const route=draw(17);
  const moor=(variant%4)*.084+1.014;
  const phase=c.sky?.phase??.5;
  const reed=draw(2);
  const plots=[];
  // Independent root zones on the outer planter. The central parking
  // ellipse and three display stands are always free of seasonal clusters.
  // Keep the raised beds out of the camera lanes. At 10.8 m the city
  // side lens used to sit inside a lily. Relocate the roots here, so the
  // flowers, their pots, ground shadows and perching insects move together.
  const sites=[-.18,.106,.335,.651,.885,1.16,1.476,1.813,2.052,2.306,2.64,2.928,3.188,3.42];
  for(let i=0;i<sites.length;i++){
    if((i+variant)%4===0||draw(i+20)<.13)continue;
    const angle=sites[i]+.051*(draw(i+53)-.5),r=9.48+1.46*draw(i+90);
    plots.push({x:-r*Math.sin(angle),z:-r*Math.cos(angle),angle,r,
      scale:.67+.49*draw(i+121),type:Math.floor(3*draw(i+173)),id:i});
  }
  return {seed,variant,route,moor,phase,reed,plots,draw,
    boatPhase:(route-.5)*3.41,trainPhase:draw(21)*42,flockTime:draw(22)*78,
    peakFlowers:.35+.65*Math.sin(Math.PI*phase),
    litter:Math.round((.35+.65*phase)*(385+150*draw(4))),
    skylinePhase:draw(6)*137,lightAngle:draw(9)*6.28};
}

// Integrate retained water separately from current rainfall. Display time
// compresses evaporation, runoff and thaw. No dependence on rendered frames.
export function microclimate(city){
  let plan,c,initialized=false,prevCover=0;
  const splash={id:-1,age:99,x:0,z:0,strength:0};
  function surfaceEvent(t){
    // A short breach, then a dispersing ring. All three lenses see the
    // same origin. Use time cells rather than drawing lots every frame.
    const period=c.season==='summer'?13:21;
    const clock=t+plan.route*period;
    const cell=Math.floor(clock/period),i=920+cell*4;
    const age=clock-cell*period-plan.draw(i)*(period-5);
    const radius=14.5+plan.draw(i+1)*6;
    const a=.36+plan.draw(i+2)*1.53;
    const live=!city&&c.season!=='winter'&&s.rain<.04&&s.wind<.45&&s.gust<.17&&!c.night&&c.weather!=='snow';
    splash.age=age;splash.id=cell;
    splash.x=-radius*Math.sin(a);splash.z=-radius*Math.cos(a);
    splash.strength=live&&age>=0&&age<4.6?.5+.5*plan.draw(i+3):0;
  }
  const s={splash,rain:0,film:0,wind:0,dx:1,dz:0,wet:0,pool:0,humidity:0,temp:0,soil:0,drip:0,
    trainTime:0,walkTime:0,boatTime:0,boatRate:1,gust:0,frost:0,shelter:0,speed:0,cloud:0,air:0,airZ:0,solar:null,bloom:0,traffic:1,leaf:1,configure,step};
  function configure(config){
    // A jump of several months discards retained ice and saturated paving.
    // A front within one season still melts and drains continuously.
    if(c&&config.season!==c.season){
      initialized=false;
      prevCover=0;
      s.frost=s.drip=0;
    }
    c=config;
    if(!plan||s.key!==[c.seed,c.season,c.sky?.day].join('/')){
      plan=layout(c,city);s.plan=plan;s.key=[c.seed,c.season,c.sky?.day].join('/');
    }
    if(!initialized){
      s.wet=['rain','storm'].includes(c.weather)?.86:0;
      s.pool=.41*s.wet;s.film=s.wet;
    }
  }
  function step(t,dt,snow){
    if(!c)return s;
    dt=Math.max(0,Math.min(1,dt));
    const w=c.weather,sky=c.sky,season=c.season,phase=plan.phase;
    const a=t*.17+plan.lightAngle,b=t*.043+plan.skylinePhase;
    const pulse=.48+.24*Math.sin(a)+.16*Math.sin(a*2.3+1.3)+.12*Math.cos(b);
    // A discrete front crosses the bank. The same pressure impulse reaches
    // branches, the surface and the audio mixer, with short inertial lags.
    const period=22+plan.draw(9321)*14;
    const cell=Math.floor((t+plan.flockTime)/period);
    const offset=(t+plan.flockTime)-cell*period;
    const center=7+(period-15)*plan.draw(9410+cell*2);
    const elapsed=offset-center;
    const front=Math.max(0,1-Math.abs(elapsed)/(elapsed<0?3.1:6.7));
    s.gust=front*front*(3-2*front)*(.29+plan.draw(9411+cell*2)*.71);
    const jet=(baseWind[w]??.2)*(.54+.98*pulse+.82*s.gust)+(snow?.wind||0)*.54;
    const windDir=-.43+.54*Math.sin(plan.lightAngle)+.22*Math.sin(b)+.08*Math.cos(a*1.4)+.29*s.gust;
    const rain=w==='storm'?.79+.21*pulse:w==='rain'?.31+.32*pulse:0;
    const solar=sky?clamp(sky.up):c.night?0:.62;
    const humidity=w==='fog'?.99:rain>0?.94:w==='snow'?.85:.48+.13*Math.sin(b);
    const temp=(seasonBase[season]??14)+(season==='spring'?14:season==='autumn'?-16:0)*(phase-.5)
      +8*solar-(c.night?3:1)-rain*3+(city?1.4:0);
    const follow=(last,value,rate)=>initialized?ease(last,value,rate,dt):value;
    s.temp=follow(s.temp,w==='snow'?Math.min(-1,temp):w==='rain'?Math.max(2,temp):temp,.29);
    s.humidity=follow(s.humidity,humidity,.41);
    s.wind=follow(s.wind,jet,1.8);
    s.dx=Math.cos(windDir);s.dz=Math.sin(windDir);
    s.speed=1.1+9.5*s.wind;
    s.air+=dt*s.wind*s.dx;s.airZ+=dt*s.wind*s.dz;
    s.rain=follow(s.rain,rain,rain>0?.92:1.32);
    const old=prevCover;
    prevCover=snow?.cover||0;
    const thaw=Math.max(0,old-prevCover)*(s.temp>0?1:0);
    const evaporation=(.014+.042*solar+.014*s.wind)*(.45+1-s.humidity)*clamp((s.temp+4)/14);
    s.wet=clamp(ease(s.wet,1,.54*s.rain,dt)+.57*thaw);
    s.wet=ease(s.wet,0,evaporation+.013+prevCover*.23,dt);
    // Hydrophobic paint sheds a shower faster than porous stone.
    s.film=clamp(ease(s.film,1,s.rain*.94,dt)+.35*thaw);
    s.film=ease(s.film,0,.046+evaporation*1.35+prevCover*.26,dt);
    s.pool=clamp(ease(s.pool,s.wet*s.wet,s.wet>s.pool?.093:.041,dt)+.19*thaw);
    s.soil=follow(s.soil,s.wet,.026);
    s.drip=follow(s.drip,Math.max(s.rain*.62,clamp(thaw/Math.max(.001,dt)*6),s.wet*.16),.37);
    s.cloud=follow(s.cloud,clamp(({clear:.039,cloud:.53,rain:.88,storm:.97,fog:.69,snow:.62}[w]??0)
      +(.12*Math.sin(b)+.074*Math.cos(a))*(w==='clear'?.24:1)+.31*(snow?.flux||0)),.24);
    s.bloom=follow(s.bloom,plan.peakFlowers*(season==='spring'?1:season==='summer'?.79:.36),.52);
    s.leaf=follow(s.leaf,season==='winter'?.23:season==='spring'?.45+.55*phase:season==='autumn'?1-.65*phase:1,.44);
    const hour=sky?.hour??(c.time==='late'?2:c.night?21:12);
    const rush=Math.exp(-.42*(hour-8.2)**2)+Math.exp(-.28*(hour-17.9)**2);
    const flow=hour<5?.17:hour>22?.34:.65+.34*rush;
    const visibility=1-.29*s.rain-.21*(w==='fog')-.26*(snow?.flux||0);
    s.traffic=follow(s.traffic,clamp(flow*visibility),.21);
    s.frost=follow(s.frost,clamp(-s.temp/5)*s.humidity*(1-solar),.027);
    s.shelter=follow(s.shelter,clamp(.78-.31*s.wind-.29*s.rain+.22*s.leaf),.74);
    // Integrate travel, so changes in visibility never jump the train
    // or its reflected lights to a new point along the route.
    s.trainTime+=dt*(.64+.38*s.traffic)*(.87+.13*visibility);
    s.boatRate=(.68+.34*visibility)*Math.max(.57,1-.23*s.wind);
    s.boatTime+=dt*s.boatRate;
    // Integrated walking distance avoids phase jumps on a weather change.
    if(c.time!=='late'&&w!=='storm')s.walkTime+=dt*(w==='snow'?.649:w==='rain'?.914:1.048)*(.91+.09*visibility);
    if(sky){
      s.solar??={...sky};
      for(const k of ['west','up','south','night','dawn','dusk'])s.solar[k]=follow(s.solar[k],sky[k],1.26);
    }else s.solar=null;
    surfaceEvent(t);
    initialized=true;
    return s;
  }
  return s;
}
