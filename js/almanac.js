// Model latitude 31 N and local noon. No location permission or weather API.
const turn=Math.PI*2;
const clip=x=>Math.min(1,Math.max(0,x));
const cubic=x=>clip(x)**2*(3-2*clip(x));
export function hash(n){
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/4294967296;
}
export function visit(store,entropy){
  let history=[];
  try{history=JSON.parse(store.getItem('yu7.recent.views')||'[]');if(!Array.isArray(history))history=[]}catch{}
  let variant=entropy%24;
  for(let i=0;i<24&&history.slice(0,4).includes(variant);i++)variant=(variant+1)%24;
  try{store.setItem('yu7.recent.views',JSON.stringify([variant,...history.slice(0,3)]))}catch{}
  return {variant,seed:((entropy>>>5)*24+variant)>>>0};
}
export function skyDate(p,date,season,elapsed){
  const y=date.getFullYear(),m=date.getMonth(),d=date.getDate();
  const day=Date.UTC(y,m,d)/86400000;
  const first={winter:11,spring:2,summer:5,autumn:8}[season];
  const month=(m-first+12)%12;
  const phase=month<3?(month+(d-.5)/new Date(y,m+1,0).getDate())/3:.5;
  const solarDay=p.season==='auto'?day-Date.UTC(y,0,0)/86400000:({winter:335,spring:60,summer:152,autumn:244}[season]+91*phase);
  const latitude=31*turn/360,dec=.4091*Math.sin((solarDay-80)*turn/365.2422);
  const half=24/turn*Math.acos(-Math.tan(latitude)*Math.tan(dec));
  const rise=12-half,set=12+half;
  const civil=date.getHours()+date.getMinutes()/60+date.getSeconds()/3600;
  const slots=[rise-.82,rise+1.27,set-1.43,set+.68,23,24+rise-.82];
  const loop=(elapsed/32)%5,index=Math.floor(loop);
  const hour=p.time==='cycle'?(slots[index]+(slots[index+1]-slots[index])*(loop-index))%24:
    p.time==='auto'?civil:({dawn:rise+.31,day:13,dusk:set-.24,night:21,late:2}[p.time]??civil);
  const time=p.time==='cycle'?['dawn','day','dusk','night','late'][index]:
    p.time!=='auto'?p.time:hour<slots[0]?'late':hour<slots[1]?'dawn':hour<slots[2]?'day':hour<slots[3]?'dusk':hour<23?'night':'late';
  const angle=(hour-12)*turn/24;
  const up=Math.sin(latitude)*Math.sin(dec)+Math.cos(latitude)*Math.cos(dec)*Math.cos(angle);
  const west=Math.cos(dec)*Math.sin(angle);
  const south=Math.sin(latitude)*Math.cos(dec)*Math.cos(angle)-Math.cos(latitude)*Math.sin(dec);
  const night=1-cubic((up+.135)/.234);
  const twilight=cubic((up+.16)/.17)*(1-cubic((up-.035)/.32));
  const dawn=hour<12?twilight:0,dusk=hour>=12?twilight:0;
  const band=hour<rise&&hour>=rise-1.12?'predawn':night>.96?time==='late'?'late':'night':hour<12?
    (up<.1?'sunrise':hour<11?'morning':'noon'):(up<-.005?'blue':up<.26?'sunset':hour>13?'afternoon':'noon');
  return {day,hour,rise,set,time,phase,band,up,west,south,night,dawn,dusk};
}
// Coherent six hour fronts. Storm cores are surrounded by ordinary rain.
export function forecast(sky,season,event){
  const {day,hour,time}=sky;
  const x=day*4+hour/6,i=Math.floor(x);
  const field=id=>hash(id)*.82+hash(Math.floor(id/4)+538297)*.18;
  const pressure=field(i)+(field(i+1)-field(i))*cubic(x-i);
  const winter=season==='winter',summer=season==='summer';
  if(event==='qing')return 'rain';
  if(['lunar','lantern','love','newyear','qixi','xmas','moon'].includes(event)&&
    ['night','late','dusk'].includes(time))return pressure<.5?'clear':'cloud';
  if(winter&&pressure>.63)return 'snow';
  if(!winter&&pressure>(summer?.745:.875))return 'storm';
  if(pressure>({spring:.62,summer:.585,autumn:.69,winter:.58}[season]))return 'rain';
  if(time==='dawn'&&pressure>.24&&pressure<.49)return 'fog';
  return pressure>.432?'cloud':'clear';
}
