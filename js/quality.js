// Accumulate the display deadline instead of rounding to multiples of a
// refresh. Keep the cadence even on 60, 90, 120 and 144 Hz screens.
export function presentationClock(){
  let next=0,rate=0;
  return function due(now,hz){
    if(hz!==rate || now-next>120){rate=hz;next=now}
    if(now+1.1<next)return false;
    const span=1000/hz;
    next+=span;
    if(next<=now+1.1)next=now+span;
    return true;
  };
}

// Keep all screen-space render surfaces inside a 2K long edge, including
// tall split-screen viewports. 16:10 fills 2048 x 1280, 16:9 fills 2048 x 1152.
export const PANEL_LONG=2048,PANEL_SHORT=1280;
export function panelScale(w,h,dpr,world,level,eco,small=false){
  const long=Math.max(1,w,h),short=Math.max(1,Math.min(w,h));
  const limit=eco?1520:small?[1792,1600,1440][level]:[PANEL_LONG,1920,1664][level];
  return Math.min(dpr||1,limit/long,(limit*PANEL_SHORT/PANEL_LONG)/short);
}

// Classify the display once, using several good refresh intervals. Slow
// frames and missed refreshes under GPU pressure must not toggle 24/30 Hz.
export function displayCadence(){
  let frames=0,fast=0,rate=0;
  return step=>{
    if(!rate&&step>=5&&step<=19){
      if(step<9.6)fast++;
      if(++frames>=48)rate=fast>=24?24:30;
    }
    return rate||30;
  };
}

// Compare observed intervals with the chosen cadence. Deliberately skipped
// refreshes, tab suspension and a single upload must not lower the profile.
export function panelPacing(){
  let elapsed=0,count=0,stressed=0,good=0,hold=0,prev=0,ctx='',retry=0;
  return (now,dt,hz,level,id,ignore)=>{
    if(ctx!==id){
      ctx=id;retry=0;hold=now+2500;
      elapsed=count=stressed=good=0;
    }
    if(ignore||dt<=0||dt>350||prev!==hz||now<hold){
      prev=hz;elapsed=count=stressed=good=0;return level;
    }
    elapsed+=dt;count++;
    if(elapsed<1700)return level;
    const pressure=elapsed/(count*(1000/hz));
    // On a sustained deficit, trade 6% of the long edge for cadence
    // before resorting to the single-sample tier. Retain recovery hysteresis.
    stressed=pressure>(level===0?1.085:1.17)?stressed+1:0;
    good=pressure<1.038?good+elapsed:0;
    count=elapsed=0;
    if(level<2&&(stressed>=2||pressure>1.64)){
      stressed=good=0;retry=Math.min(3,retry+1);hold=now+3600;
      return level+1;
    }
    // A frame-limited shot gives no evidence for repeated attempts at
    // a higher resolution tier. Stop probing once a promotion has failed.
    if(level&&good>18000*(1+retry)&&(level===2?retry<3:retry<2)){
      good=stressed=0;hold=now+3200;
      return level-1;
    }
    return level;
  };
}

// Measure submitted frames only. A short upload or tab suspension must not
// switch profiles. Recovery takes longer than reduction to avoid oscillation.
export function frameBudget(){
  let level=0,slow=0,stable=0,hold=0,windowMs=0,frames=0,headroom=0,resuming=false;
  return function sample(ms,now,paused=false,capped=false){
    if(paused||ms<=0||ms>250||now<hold){slow=stable=headroom=windowMs=frames=0;return level}
    slow=Math.max(0,slow+(ms>46?ms:-2*ms));
    // A sleeping wallpaper deliberately skips every other refresh. Its
    // 33 ms cadence carries no evidence that the next tier will fit.
    // After touch, genuine sub-26 ms frames can promote a UHD display.
    if(capped)resuming=true;
    stable=capped?0:ms<38?stable+ms:Math.max(0,stable-8*ms);
    headroom=capped?0:ms<26?headroom+ms:Math.max(0,headroom-5*ms);
    // 40-45 ms frames can persist indefinitely below the spike threshold.
    // Prefer reduced mirror cadence and lens cost to dropping subject detail.
    windowMs+=ms;frames++;
    const sustained=(level===0||capped&&level===1)&&windowMs>=2140&&windowMs/frames>36.7;
    if(windowMs>=2140)windowMs=frames=0;
    if((slow>1750||sustained)&&level<2){
      level++;hold=now+4500;slow=stable=headroom=0;
    }else if(level&&(stable>18000||resuming&&headroom>6400)){
      level--;hold=now+(resuming?4200:18000);resuming=false;slow=stable=headroom=0;
    }
    return level;
  };
}
