// Compact episodic memory. No coordinates tied to a lens, wall clock timers
// or DOM references. Only the last two minutes admit an interrupted object.
const fields=['lake','city'],pieces=['Peach','Samara','Russet','Powder','Pearl'];
const word=s=>typeof s==='string'&&/^[a-zA-Z0-9-]{1,32}$/.test(s)?s:'';
const valid=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
const fresh=(now,at)=>valid(now-at,0,120000);
export function album(clock,raw){
  const now=clock(),recent=[],places={},voices={};
  if(Array.isArray(raw?.recent))for(const r of raw.recent.slice(0,12)){
    if(!r||!fields.includes(r.place)||!word(r.action)||!valid(r.at,0,now)||!valid(r.seconds,0,7200))continue;
    recent.push({at:r.at,place:r.place,action:r.action,reason:word(r.reason),object:word(r.object),
      end:word(r.end),hour:word(r.hour),seconds:r.seconds,near:!!r.near});
  }
  for(const name of fields){
    const o=raw?.places?.[name];
    if(!o||!fresh(now,o.at)||!word(o.context)||!word(o.action)||!pieces.includes(o.kind)||
       !valid(o.x,-3.7,3.7)||!valid(o.z,-5.2,5.2)||!valid(o.y,0,.6))continue;
    const motion={};
    for(const [k,limit] of [['vx',3],['vz',3],['vy',4],['spinRate',18],['toX',3.5],['toZ',5],['lag',6],['duration',3],['seed',7]])
      if(valid(o[k],-limit,limit))motion[k]=o[k];
    places[name]={...motion,at:o.at,context:o.context,kind:o.kind,x:o.x,y:o.y,z:o.z,action:o.action,
      spin:valid(o.spin,-1e4,1e4)?o.spin:0,done:!!o.done};
  }
  for(const key of ['voice0','voice1','voice2','salute','follow','bellyPose','pursuit','reply','cheek','belly','paw','nose','object']){
    if(valid(raw?.voices?.[key],0,7))voices[key]=Math.floor(raw.voices[key]);
  }
  // Only completed, shared encounters can teach a new game. Recall it
  // independently of the 12-item log so a busy afternoon cannot erase it.
  const favourites={};
  for(const f of fields){
    const k=raw?.favourites?.[f];
    if(k&&pieces.slice(0,3).includes(k.kind)&&valid(k.at,0,now)&&valid(k.strength,1,8))
      favourites[f]={kind:k.kind,at:k.at,strength:Math.floor(k.strength)};
  }
  const place=e=>e.city?'city':'lake';
  function log(e,v,action,reason,object,end,begin,near){
    if(!action||e.quiet)return;
    if(reason==='finger'&&['tossed','pinned','returned'].includes(end)&&pieces.slice(0,3).includes(object)){
      const entry=favourites[place(e)];
      favourites[place(e)]={kind:object,at:clock(),strength:entry?.kind===object?Math.min(8,entry.strength+1):1};
    }
    recent.unshift({at:clock(),place:place(e),action,reason,object,end,hour:v.hour||'day',
      seconds:Math.round(Math.max(0,v.time-begin)*100)/100,near:!!near});
    recent.length=Math.min(recent.length,12);
  }
  function pick(e,rows){
    const used=recent.filter(r=>r.place===place(e)&&rows.some(([name])=>name===r.action)).slice(0,5).map(r=>r.action);
    let choices=rows.filter(([name,w])=>w>0&&!used.includes(name));
    if(!choices.length)choices=rows.filter(([name,w])=>w>0&&name!==used[0]);
    if(!choices.length)choices=rows.filter(r=>r[1]>0);
    let f=Math.random()*choices.reduce((n,r)=>n+r[1],0);
    return choices.find(r=>(f-=r[1])<0)?.[0]||choices[0]?.[0];
  }
  function remember(e){
    if(!e||e.quiet)return;
    const d=e.cat?.discovery,o=d?.object,name=place(e);
    if(!o||!d.seen||!o.visible){delete places[name];return}
    places[name]={context:d.context,at:clock(),kind:o.kind,x:o.x,y:o.y,z:o.z,action:d.action,spin:o.spin,done:d.finished,
      vx:o.vx,vy:o.vy,vz:o.vz,spinRate:o.spinRate,
      ...(d.fall?{lag:d.dropAt-e.cat.time,toX:o.toX,toZ:o.toZ,duration:d.duration,seed:d.seed}:{})};
  }
  function restore(e,context){
    const o=places[place(e)];
    if(o&&o.context===context&&fresh(clock(),o.at))return o;
  }
  function favourite(e){
    const q=favourites[place(e)];
    if(q&&valid(clock()-q.at,0,1000*86400*21))return q;
  }
  return {recent,voices,log,pick,remember,restore,favourite,data:{recent,voices,places,favourites}};
}
