// Integer sample clocks on both stems avoid encoder padding at a picture cut.
const rate=48000,tracks=['score','field'];

export function pcmBlock(bytes,ctx,width,frames,offset=0){
  if(![2,3].includes(width)||bytes.byteLength-offset!==frames*2*width)throw Error('PCM length');
  const buf=ctx.createBuffer(2,frames,rate);
  const l=buf.getChannelData(0),r=buf.getChannelData(1);
  if(width===2){
    const src=new Int16Array(bytes,offset);
    for(let i=0;i<frames;i++){l[i]=src[2*i]/32768;r[i]=src[2*i+1]/32768}
  }else{
    const x=new Uint8Array(bytes,offset);
    // Assemble into the high 24 bits of a signed 32-bit word.
    for(let i=0,j=0;i<frames;i++,j+=6){
      l[i]=(x[j]<<8|x[j+1]<<16|x[j+2]<<24)/2147483648;
      r[i]=(x[j+3]<<8|x[j+4]<<16|x[j+5]<<24)/2147483648;
    }
  }
  return buf;
}

async function load(ctx,track,i,manifest,seconds,signal){
  const file=manifest?.[track].files[i]||tracks[track]+'-pcm.dat?v=113';
  const count=seconds*rate;
  for(let attempt=0;attempt<3;attempt++){
      // The first retry can reuse a broken connection. Allow a new connection
      // to be established before giving the shot back to the live renderer.
      if(attempt===2)await new Promise(resolve=>setTimeout(resolve,180));
      if(signal.aborted)throw Error('cancelled');
    try{
      const reply=await fetch('./assets/film/'+file,{signal,cache:attempt?'reload':'default'});
      if(!reply.ok)throw Error('PCM HTTP '+reply.status);
      const data=await reply.arrayBuffer();
      if(manifest)return pcmBlock(data,ctx,manifest[track].width,count);
      const h=new DataView(data);
      if(h.getUint32(0)!==0x52494646||h.getUint32(36)!==0x64617461||
          h.getUint16(20,true)!==1||h.getUint16(22,true)!==2||
          h.getUint32(24,true)!==rate)throw Error('Unrecognised PCM');
      return pcmBlock(data,ctx,h.getUint16(34,true)/8,count,44);
    }catch(e){if(signal.aborted||attempt===2)throw e}
  }
}

// Music, direct field and reflected field retain the owner's gain settings.
// Preload only one pair ahead. Switch to the live mix if a pair arrives late.
export function filmSound(audio){
  const node=document.getElementById?.('stems');
  const manifest=node?JSON.parse(node.textContent):null;
  const seconds=manifest?8:48,blocks=[],pending=new Set(),retryAt=[];
  let control,origin,buses=[],ducked=false;
  const scheduled=new Map();
  function queue(i){
    if(i<0||i>=48/seconds||blocks[i]||pending.has(i)||performance.now()<retryAt[i])return;
    const session=control;
    pending.add(i);
    Promise.all([0,1].map(k=>load(audio.ctx,k,i,manifest,seconds,session.signal)))
      .then(pair=>{if(!session.signal.aborted)blocks[i]=pair})
      .catch(()=>{if(!session.signal.aborted)retryAt[i]=performance.now()+3500})
      .finally(()=>{if(session===control)pending.delete(i)});
  }
  function prepare(){
    if(!audio.enabled||!audio.ctx||!audio.levels.some(Boolean)||navigator.connection?.saveData)return;
    control??=new AbortController();
    queue(0);
  }
  function duck(on){
    if(ducked===on)return;
    audio.filmDucked=ducked=on;
    for(const [i,bus] of [audio.music,audio.ambient].entries()){
      bus.gain.setTargetAtTime(on?0:audio.levels[i],audio.ctx.currentTime,.045);
    }
  }
  function stop(){
    if(!buses.length)return;
    const t=audio.ctx.currentTime;
    for(const bus of buses)bus.gain.setTargetAtTime(0,t,.024);
    for(const pair of scheduled.values())for(const src of pair)src.stop(t+.16);
    const old=buses;
    setTimeout(()=>old.forEach(bus=>bus.disconnect()),240);
    buses=[];scheduled.clear();duck(false);
  }
  function schedule(i,ctx,now){
    if(!blocks[i]||scheduled.has(i))return;
    const target=origin+i*seconds,offset=Math.max(0,now-target);
    if(offset>=seconds)return;
    const pair=blocks[i].map((buffer,k)=>{
      const src=ctx.createBufferSource();
      src.buffer=buffer;src.connect(buses[k]);src.onended=()=>src.disconnect();
      src.start(Math.max(now,target),offset);
      return src;
    });
    scheduled.set(i,pair);
  }
  function sync(t){
    if(!control||!audio.enabled||audio.ctx.state!=='running'||t>=48||t<0)return stop();
    const i=Math.floor(t/seconds);
    queue(i);
    if(!blocks[i])return stop();
    queue(i+1);
    const ctx=audio.ctx,now=ctx.currentTime;
    if(buses.length&&Math.abs(now-origin-t)>.115)stop();
    if(!buses.length){
      origin=now-t;
      buses=audio.levels.map(()=>{
        const bus=ctx.createGain();
        bus.gain.value=0;bus.connect(audio.trim);
        return bus;
      });
      duck(true);
    }
    for(const [k,bus] of buses.entries()){
      if(bus.targetLevel===audio.levels[k])continue;
      bus.targetLevel=audio.levels[k];
      bus.gain.setTargetAtTime(.61*bus.targetLevel,now,.049);
    }
    for(const k of scheduled.keys())if(k<i)scheduled.delete(k);
    schedule(i,ctx,now);
    schedule(i+1,ctx,now);
  }
  function close(){
    stop();
    control?.abort();control=null;
    pending.clear();retryAt.length=0;blocks.length=0;
  }
  return {prepare,sync,stop,close};
}
