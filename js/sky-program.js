// The five numbers are measured accents in the finished Sound masters.
import {orchestrate,encores} from './symphony.js';
import {dice,shuffle} from './firework-score.js';
export const accents={
 eve:[9.02,18.02,27.02,33.51,46.01],veil:[8.99,16.8,28.76,38.81,40.43],
 lion:[9.77,17.53,28.77,38.85,41.54],nocturne:[9.4,15.08,30.04,35.58,42.79],
 tide:[8.17,14.82,30.34,38.27,44.37],rose:[9.06,13.37,27.35,38.68,44.71],
 koi:[8.52,13.02,28.08,38.22,44.83],stars:[9.92,17.59,27.05,37.67,42.73],
 home:[8.06,18.06,28.08,38.07,41.86],dawn:[9,17.56,28.07,38.75,45.37],
 drift:[9.41,18.12,27.71,38.69,42.49],gold:[8.02,14.81,23.06,35.54,40.83]
};
// Lead, handoff, response and reprise. Only interchangeable roles are shuffled.
export const repertoire={
 lunar:['锦鲤衔灯','ember jade koi lion gold','ff5321 ffbd50','koi lantern dragon bloom16','gate koi lantern dragon','lantern dragon koi bloom7','wheat plumFlower ruby willow'],
 qixi:['星河相逢','silkroad orbitals stars veil drift','ff68ab 75d9ff','wings magpie bridge infinity','magpie bridge wings pair','crane wings bridge moon','lilac rainSilk twinFans doubleHalo'],
 xmas:['一颗回家的星','hearth polar home eve dawn','31ffc4 ffd37e','bell tree ice3 star','star ice4 spruce parcel','parcel bell tree star','frost blizzard snowcrown starfall'],
 newyear:['新年的第一束光','dawn gold lion','7adfff ffce84','orbit clock spiral9 nova6','comet planet clock star','city clock spiral5 sun','quasar orrery galaxy needle'],
 lantern:['一城灯海','lion koi drift','ff672e ffd395','gate lantern koi bloom2','rabbit koi lantern bloom20','bloom1 gate lantern moon','daisy plumFlower barley ruby'],
 love:['双星轨迹','rose stars home','ff5397 ffd6a1','rings wings heartstar pair','comet pair vow heart','bow heart rings vow','doubleHalo camellia halo opal'],
 boat:['竞渡逐浪','tide gold koi','18edca ffba42','waves boat dragon river','koi waves boat dragon','silk dragon boat sun','reed barley rainFan beryl'],
 moon:['月落桂影','drift stars veil','ffcf70 b3d9ff','rabbit crescent bloom2 moon','cloud moon rabbit bloom12','bloom7 rabbit planet moon','halo rainSilk willow opal'],
 national:['山河同辉','gold dawn tide','ff4633 ffc454','peaks gate city star','city rail peaks sun','gate sun city nova0','wheat trinity plumFlower ruby'],
 hill:['云上归雁','drift koi tide','ffd263 ff8137','birds peaks crane bloom23','sun goose peaks bloom7','peaks cloud birds bloom15','barley crane willow daisy'],
 pumpkin:['夜航小南瓜','nocturne dawn home','ff8822 a37cff','crescent pumpkin spiral6 star','star pumpkin bubble moon','spiral12 crescent pumpkin comet','nautilus quasar pinwheel lilac'],
 spring:['春风来信','drift stars veil','ffaac8 a4ffcb','wings bloom16 birds bloom1','crane cloud wings bloom4','river koi wings bloom20','camellia orchid plumFlower plume'],
 summer:['夏夜潮汐','stars dawn tide','53e9ff 8bffc2','waves koi spiral4 planet','comet orbit planet waves','bubble wings moon star','flock halo quasar galaxy'],
 autumn:['秋山寄月','drift gold','ffb561 ffe2ab','peaks crane bloom23 moon','cloud birds peaks bloom20','goose sun bloom4 moon','crane barley rainSilk horsetail'],
 winter:['星雪入夜','hearth polar home eve dawn','90ceff fff2ab','comet ice0 spruce star','moon ice5 nova4 star','clock spiral8 ice3 nova2','needle frost snowcrown blizzard']
};
const pastKey='onecar.sky.153';
const pick=(a,r)=>a[Math.floor(r()*a.length)];
const pool=(n,k)=>Array.from({length:k},(_,i)=>n+i);
const tagged={bloom:24,nova:16,ice:12,spiral:15};
function memory(){
 try{const a=JSON.parse(localStorage.getItem(pastKey));if(Array.isArray(a))return a.filter(x=>x&&typeof x==='object').slice(-12)}catch{}
 return [];
}
export function seenProgram(p){
 if(p.saved||p.preview)return;
 p.saved=true;
 try{localStorage.setItem(pastKey,JSON.stringify([...memory().slice(-11),p.signature]))}catch{}
}
// Shuffle whole banks before picking. A change of resolution cannot change the story.
export function concert({event,season,city,soft,late,seed,preview=false,history,epoch=0}){
 const rand=dice(seed),id=repertoire[event]?event:season;
 const [name,scores,inks,...scripts]=repertoire[id]||repertoire.spring;
 const extras=scripts.pop().split(' '),past=history??(preview?[]:memory());
 const recent=(key,n,list)=>shuffle(list,rand).find(v=>!past.slice(-n).some(h=>h[key]===v))??pick(list,rand);
 const last=past.filter(h=>h.id===id);
 if(encores[id])scripts.push(...encores[id]);
 const story=!last.length?0:(shuffle(scripts.map((_,j)=>j),rand).find(j=>!last.slice(1-scripts.length).some(h=>h.story===j))??((last.at(-1).story+1)%scripts.length));
 const choices=scores.split(' ');
 const track=!last.length?choices[0]:pick(choices.filter(k=>!last.slice(1-choices.length).some(h=>h.track===k)),rand)??pick(choices.filter(k=>k!==last.at(-1).track),rand);

 const randInt=n=>Math.floor(rand()*n);
 const keys=scripts[story].split(' ').map(n=>{
   for(const [pre,len] of Object.entries(tagged))if(n.startsWith(pre))return pick(pool(pre,len),rand);
   return n;
 });
 const rare=rand();
 if(last.length&&rare<.03)keys[3]='ginger'+randInt(12);
 else if(last.length&&rare<.12)keys[3]=pick([keys[3],'paw','heartstar','comet'],rand);
 const intro=recent('intro',7,[0,1,2,3,4,5,6,7,8,9,10,11]);
 const end=recent('end',5,Array.from({length:16},(_,i)=>i));
 const variation=recent('variation',3,[0,1,2,3,4,5]);
 // Avoid reusing the same lead/ending pair if the user returns repeatedly
 // to one holiday, even when the scene or the vehicle has changed.
 const leads=Object.keys(tagged).some(prefix=>keys[0].startsWith(prefix));
 if(!leads&&last.some(h=>h.open===keys[0])){
    const alternatives=[...new Set(scripts.flatMap(v=>v.split(' ')))];
    const unused=alternatives.filter(x=>!last.slice(-3).some(h=>h.open===x)&&!keys.slice(1,3).includes(x));
    if(unused.length)keys[0]=pick(unused,rand);
 }
 if(keys[0]===keys[3])keys[3]=pick(scripts.flatMap(v=>v.split(' ')).filter(k=>!keys.slice(0,3).includes(k)),rand)||keys[3];
 const signature={intro,end,id,story,track,variation,open:keys[0],close:keys[3]};
 const pair=inks.split(' ');
 if(last.length)pair[1]=['ffe6a9','ffd091','b1eaff','ffe6df','ffd995','d7e4ff'][variation];
 return orchestrate({id,name,track,signature,preview,keys,inks:pair,seed,city,soft,late,epoch,
   duration:54,rest:(late?154:soft?97:68)+rand()*68},last,extras);
}
// Only the civil midnight window drives the numbers. Previewing New Year on
// another date does not synthesize midnight or replay an expired countdown.
export function midnightAt(date){
 const m=date.getMonth(),day=date.getDate();
 if(!((m===11&&day===31)||(m===0&&day===1)))return null;
 const year=date.getFullYear()+(m===11?1:0);
 const sec=(date.getTime()-new Date(year,0,1).getTime())/1000;
 if(sec< -10||sec>=6)return null;
 return {year,sec,digit:String(sec<0?Math.ceil(-sec):year)};
}
