import {concert,midnightAt,repertoire} from '../js/sky-program.js';
import {motifs,bouquet,dice} from '../js/firework-score.js';
import {sculptures} from '../js/sky-catalog.js';
import {extra,sockets} from '../js/sockets154.js';
import {beats} from '../js/beats154.js';
import {resolveClimate} from '../js/climate.js';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const atlas=[...sculptures,...extra],names=[...motifs,'springJet','surf','stream','northRay','goldRain','silverRain','stardust','diadem'];
assert.equal(atlas.length,135);
assert.equal(new Set(names).size,72);
assert.equal(readFileSync('assets/sky154/cues.dat').length,extra.length*6144);
assert.equal(readFileSync('assets/sky153/lantern.dat').length,sculptures.length*6144);
for(const k of atlas)assert.ok(sockets[k].length===2&&sockets[k].flat().every(Number.isFinite));
for(const [id,series] of Object.entries(beats)){
 assert.equal(series.length,38);
 assert.ok(series.every((t,i)=>t>1.35&&t<51.2&&(!i||t>series[i-1])),id);
}
for(const type of names)for(const d of [.28,.58,1]){
 const parts=bouquet(type,dice(997),d);
 assert.ok(parts.length>=4&&parts.every(s=>Object.values(s).flat().every(Number.isFinite)),type);
}
const active=new Set(),formations=new Set(),music=new Set(),themes={};
let total=0,unique=0;
for(const event of Object.keys(repertoire)){
 const memory=[],stories=new Set(),orders=new Set(),intros=new Set(),ends=new Set(),signatures=new Set(),counts=[],gaps=[];
 for(let i=0;i<1000;i++){
   const args={event,season:'spring',city:i%2===1,seed:1729+i,soft:i%4<2,late:i%11===0,history:memory};
   const p=concert(args);if(i<8)assert.deepEqual(p,concert(args));
   assert.equal(p.keys.length,5);assert.equal(p.transition.length,5);
   assert.ok(p.transition.every((t,j)=>!j||t-p.transition[j-1]>3.15));
   assert.ok(p.keys.every((k,j)=>atlas.includes(k)&&k!==p.keys[j-1]),p.keys.join());
   p.keys.forEach(k=>formations.add(k));music.add(p.track);
   assert.ok(p.track in beats);
   const n=p.rows.length;
   const [low,high]=args.late?[8,14]:args.soft?[26,40]:[48,72];
   assert.ok(n>=low&&n<=high,event+' '+n);
   const gap=Math.max(...p.rows.slice(1).map((q,j)=>q.time-p.rows[j].time));
   assert.ok(p.rows[0].time<=3&&gap<=(args.late?7:args.soft?4.5:3.8),event+' '+gap);
   assert.ok(p.rows.every((q,j)=>names.includes(q.type)&&q.time>0&&q.time<52&&Number.isFinite(q.x+q.y+q.p)&&(!j||q.time>=p.rows[j-1].time)));
   p.rows.forEach(q=>active.add(q.type));
   for(const [k,m] of [['intro',7],['end',5],['variation',3],['story',1],['track',1]])assert.ok(!memory.slice(-m).some(h=>h[k]===p.signature[k]),k);
   stories.add(p.signature.story);intros.add(p.signature.intro);ends.add(p.signature.end);
   orders.add(p.keys.join()+'|'+p.rows.map(v=>v.type).join()+'|'+p.track);
   signatures.add(p.signature.variation);counts.push(n);gaps.push(gap);
   memory.push(p.signature);if(memory.length>12)memory.shift();total++;
 }
 assert.equal(stories.size,['lunar','qixi','xmas'].includes(event)?5:3);
 unique+=orders.size;
 themes[event]={orders:orders.size,stories:stories.size,intros:intros.size,ends:ends.size,forms:signatures.size,counts:[Math.min(...counts),Math.max(...counts)],maxGapIncludingLate:Math.max(...gaps)};
}
for(const year of [2026,2027,2028,2032]){
 const zero=new Date(year,0,1).getTime();
 for(let i=-11;i<=6;i++){
   const d=midnightAt(new Date(zero+i*1000+80));
   if(i< -10||i>=6)assert.equal(d,null);else assert.equal(d.digit,''+(i<0?-i:year));
 }
}
let climate=0;
for(const festival of [...Object.keys(repertoire).slice(0,11),'qing','none'])for(const fire of ['off','auto','show','soft'])
for(const time of ['dawn','day','dusk','night','late'])for(const weather of ['cloud','clear','rain','storm','snow','fog']){
 const c=resolveClimate({festival,fire,time,season:'summer',weather});
 assert.equal(c.canFire,festival!=='qing'&&fire!=='off'&&['late','night'].includes(time)&&['cloud','clear'].includes(weather));
 if(!c.canFire||fire==='auto'&&festival==='none')assert.equal(c.fire,'off');
 climate++;
}
assert.equal(active.size,names.length);
const results={total,unique,climate,themes,formations:formations.size,music:[...music],active:active.size,missing:names.filter(v=>!active.has(v))};
assert.equal(unique,total);
assert.equal(formations.size,135);
assert.equal(music.size,18);
assert.equal(climate,1560);
console.log({total,unique,climate,formations:formations.size,tracks:music.size,fireworks:active.size});
