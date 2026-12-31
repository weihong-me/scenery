// Display time is accelerated. Depth is a fraction of surface capacity.
// The ground is colder than metal. A winter landscape has some old snow,
// particularly at altitude, even when the parked car has only just arrived.
// x = paving/soil, y = canopies, z = mountain scree, w = exposed structures.
export function deposits(target,cold,depth){
  const load=Math.sqrt(Math.max(0,Math.min(1,depth)));
  const retained=(base,progress)=>base*cold+(1-base*cold)*progress;
  return target.set(retained(.12,load),retained(.055,load*.64+depth*.36),
    retained(.34,load),retained(.072,load*.37+depth*.63));
}

const rates=[0,.18,.52,1];
const smooth=x=>x*x*(3-2*x);
export function snowfall(random=Math.random){
  const state={level:0,flux:0,wind:0,drift:0,time:0,depth:0,cover:0,remaining:0,configure,update};
  let next=[],active=false,instant=false,ice=false,phase=0,start=0,arrival=0,melt=0;
  function choose(){
    if(!next.length){
      next=[1,2,3];
      for(let i=2;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [next[i],next[j]]=[next[j],next[i]];
      }
      if(next[2]===state.level)next.unshift(next.pop());
    }
    state.level=next.pop();
    state.remaining=(state.level===1?14:23)+random()*(state.level===1?9:14);
    start=state.flux;arrival=0;
  }
  function configure(c){
    const snow=c.weather==='snow';
    ice=snow||c.season==='winter';
    instant=ice&&!!c.cover;
    melt=(c.weather==='rain'||c.weather==='storm')?.105:ice?.026:.13;
    if(snow!==active){
      active=snow;next=[];state.level=state.remaining=0;
      if(snow){
        phase=random()*6.283;
        choose();
        state.flux=start=rates[state.level]*.74;
      }else state.flux=state.wind=0;
    }
    if(instant)state.cover=1;
  }
  function update(dt,environment){
    // Above freezing, radiation and rain accelerate thaw. Below freezing,
    // a little mass is still lost to wind and sublimation.
    const thermal=environment?Math.min(1.8,.095+.096*Math.max(0,environment.temp)+
      .41*Math.max(0,environment.solar?.up??0)*(1-environment.cloud)+.59*environment.rain):1;
    const loss=melt*thermal;
    // Integrate only active display time. Split at weather changes so the
    // clock, deposition and turbulence agree on high and low frame rates.
    let left=Number.isFinite(dt)?Math.max(0,dt):0;
    while(left>1e-8){
      if(active&&state.remaining<1e-8)choose();
      const step=Math.min(.075,left,active?state.remaining:left);left-=step;
      if(active){
        state.remaining-=step;arrival+=step;state.time+=step;
        const progress=smooth(Math.min(1,arrival/4.8));
        state.flux=start+(rates[state.level]-start)*progress;
        const a=state.time*.39+phase;
        const gust=.54+.23*Math.sin(a)+.13*Math.sin(a*2.31)+.1*Math.cos(a*.57);
        state.wind=gust*(.24+.76*state.flux);
        state.drift+=(.083+.71*state.wind)*step;
        const driven=Math.max(0,state.flux-.205);
        const deposition=.0028+driven*.045;
        // A dusting of light snow alone cannot bury the car. Old snow is
        // retained during a lull. No vehicle or camera setting resets it.
        const limit=.093+.907*Math.min(1,driven/.26);
        state.depth=Math.max(state.depth,Math.min(limit,state.depth+step*deposition));
      }else{
        state.depth=Math.max(0,state.depth-step*loss);
      }
      state.cover=instant?1:Math.max(state.depth,state.cover-step*(active?.18:loss));
    }
    return state;
  }
  return state;
}

