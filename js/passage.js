// Keep both transactions independent. A cancelled switch or superseded
// download cannot reveal a half-built car in a world that is still loading.
export function passage(){
  const panel=document.getElementById('passage');
  const title=document.getElementById('passageTitle'),note=document.getElementById('passageCaption');
  const active=new Map(),seen=new Set();
  let last,frames=0,exit,first,previous,steady,settle;
  function reset(){
    clearTimeout(exit);exit=null;
    frames=0;settle=null;
    if(!active.size){
      last=null;
      panel.classList.remove('leaving');
      panel.hidden=true;
      return;
    }
    const items=[...active.values()];
    const scene=active.get('scene');
    if(scene&&scene.art!=='star'&&!seen.has(scene.art))settle=scene.art;
    last=items.find(item=>!item.done)||items.at(-1);
    title.textContent=last.title;
    note.textContent=last.label;
    panel.dataset.art=last.art;
    panel.classList.remove('leaving');
    panel.hidden=false;
  }
  function begin(slot,name,art){
    const item={title:name,art,label:slot==='car'?'正在载入车辆':'正在准备场景'};
    if(exit)active.clear();
    active.delete(slot);
    active.set(slot,item);
    reset();
    return {
      update(label){
        if(active.get(slot)!==item||item.done)return;
        item.label=label;
        if(last===item)note.textContent=label;
      },
      commit(){
        if(active.get(slot)!==item)return;
        item.done=true;item.label='正在呈现';
        reset();
      },
      cancel(){
        if(active.get(slot)!==item)return;
        active.delete(slot);reset();
      }
    };
  }
  function presented(){
    if(!last||exit||!last.done)return;
    // A cold reflection or foliage upload can stall the *fourth* frame.
    // Watch the compositor cadence on first entry only. A slower device
    // still gets through after a bounded wait, even in power-saving mode.
    if(++frames===1){
      first=previous=steady=performance.now();
      return;
    }
    if(settle){
      const now=performance.now();
      if(now-previous>85)steady=now;
      previous=now;
      if(now-first<1300&&(frames<6||now-steady<156))return;
      seen.add(settle);
    }
    panel.classList.add('leaving');
    exit=setTimeout(()=>{active.clear();exit=null;reset()},340);
  }
  return {begin,presented,get covered(){return !panel.hidden&&!!last&&!last.done}};
}
