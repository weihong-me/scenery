const intents=[
  [/生日|birthday/i,'cake'],[/祝寿|福寿|长寿|寿比|寿辰|大寿/,'peach'],[/新婚|百年好合|婚礼|喜结连理|结婚快乐/,'rings'],
  [/纪念|周年|相伴|anniversary/i,'infinity'],[/爱你|喜欢你|嫁给我|告白|求婚|love|七夕|情人节/i,'heart'],
  [/元宵|元旦|新春|过年|新年|春节|发财|new year/i,'lantern'],[/提车|一路顺风|新车|一路生花|喜提/,'road'],[/中秋|月圆/,'moon'],[/圣诞/,'tree'],[/清明/,'leaf'],[/端午/,'lotus'],[/重阳/,'peach'],[/万圣/,'star'],[/平安|健康|顺遂/,'lotus']
];
const festivals={national:'star',qixi:'heart',love:'heart',lunar:'lantern',lantern:'lantern',newyear:'lantern',moon:'moon',xmas:'tree',boat:'lotus',hill:'peach',qing:'leaf',pumpkin:'star'};
const colors={
  spring:['#ff94b8','#fff1cc'],summer:['#5aeeff','#dbfff6'],autumn:['#ff9c45','#fff2bb'],winter:['#77bfff','#e6fdff'],
  gold:['#ffc35a','#fffccc'],rose:['#ff709c','#ffe0f2'],red:['#ff674e','#ffdf86'],sky:['#87afff','#ffedce']
};
// Keep clauses together. Only wrap where the available width would make the text small.
export function phrasesForWidth(text,limit){
  const chars=Array.from(text);
  if(chars.length<=limit)return [text];
  const middle=Math.ceil(chars.length/2);
  let best=middle;
  for(let i=middle-2;i<=middle+2;i++)
    if(/[，、。！,!?？· ]/.test(chars[i-1])&&Math.abs(i-middle)<=2)best=i;
  return [chars.slice(0,best).join('').trim(),chars.slice(best).join('').trim()].filter(Boolean);
}
export function typeset(title,second,aspect){
  return {lines:phrasesForWidth(title,aspect<1.22?7:12),
    byline:phrasesForWidth(second,aspect<1?12:aspect<1.6?19:24)};
}
export function theme(id,c,title,second='',template){
  const studio=id==='orrery',lake=id==='xianxia',city=id==='cyberpunk';
  const {season,weather,event,time}=c||{};
  const night=studio||c?.night;
  const wet=['rain','storm'].includes(weather),snow=weather==='snow',fog=weather==='fog';
  const purpose=line=>intents.find(([re])=>re.test(line))?.[1];
  const intent=festivals[template]||purpose(title);
  const motif=intent||purpose(second)||festivals[event]||({spring:'flower',summer:'star',autumn:'leaf',winter:'snow'}[season]||'star');
  const medium=studio?'stars':(city||lake&&night&&event!=='none'&&event!=='qing'&&!wet&&!snow&&!fog&&c.canFire!==false)?(wet||fog||snow?'hologram':'drones'):
    snow?'snow':wet?'water':fog?'mist':season==='autumn'?'leaf':season==='winter'?'snow':night&&season==='summer'?'firefly':'butterfly';
  let palette=studio?'sky':lake&&night&&season==='summer'||time==='dusk'?'gold':season;
  if(motif==='heart'||motif==='infinity')palette='rose';
  if(motif==='lantern'||motif==='rings')palette='red';
  if(motif==='cake'||motif==='peach')palette='gold';
  const close=motif==='heart'||motif==='rings'||motif==='infinity';
  const [base,light]=motif==='moon'?['#e4c084','#fff5d6']:motif==='lantern'?['#ff7241','#fff0ad']:
    motif==='leaf'&&event==='qing'?['#8fc6b8','#edf9ed']:colors[palette]||colors.sky;
  let seed=2166136261;
  for(const ch of [id,event,title,second,weather,season,c?.seed??0].join('|'))seed=Math.imul(seed^ch.codePointAt(0),16777619);
  const rate=studio?1.28:title.length>9?.94:!second?1.1:1;
  const cool=snow||wet||fog;
  const warm=close||['lantern','cake','peach'].includes(motif);
  const allow=!studio&&night&&!cool&&event!=='qing'&&c.canFire!==false;
  return {studio,lake,city,night,medium,motif,weather,time,event,seed,rate,close,
    base:cool&&!warm?(snow?'#92cbff':'#5edbff'):base,
    light:cool&&!warm?'#e4fbff':light,
    fireworks:allow&&(c.fire!=='off'||(c.automaticFire))};
}

// In a 100 unit square. Each path is sampled once, before the show starts.
export const icons={
 cake:'M12 86H88 M18 85V51Q18 44 26 44H74Q82 44 82 51V85 M18 56Q26 69 34 56Q42 69 50 56Q58 69 66 56Q74 69 82 56 M32 44V30 M50 44V24 M68 44V30 M32 24Q25 19 32 13Q39 19 32 24 M50 18Q43 14 50 5Q57 14 50 18 M68 24Q61 19 68 13Q75 19 68 24 M18 74H82',
 heart:'M50 85C38 75 5 54 9 31C13 10 39 9 50 29C61 9 87 10 91 31C95 54 62 75 50 85Z',
 infinity:'M50 50C10 -12 -12 112 50 50C112 -12 90 112 50 50Z',
 rings:'M63 55A26 26 0 1 1 11 55A26 26 0 1 1 63 55 M89 55A26 26 0 1 1 37 55A26 26 0 1 1 89 55 M50 29L39 17L44 10H56L61 17Z',
 lantern:'M33 17H67V24Q98 49 67 69H33Q2 49 33 24H67 M38 24Q21 47 38 69V76H62V69Q79 47 62 24 M50 24V69 M44 76V88 M50 76V94 M56 76V88',
 snow:'M50 7V93 M13 28L87 72 M13 72L87 28 M36 15L50 28L64 15 M36 85L50 72L64 85 M14 45L31 39L29 21 M71 79L69 61L86 55 M14 55L31 61L29 79 M71 21L69 39L86 45',
 tree:'M50 9L28 35H37L19 56H32L10 79H46V91H54V79H90L68 56H81L63 35H72Z',
 moon:'M68 13A40 40 0 1 0 88 63A34 34 0 0 1 68 13 M70 28V50 M59 39H81',
 leaf:'M18 80Q3 26 86 13Q87 91 18 80L70 28 M12 87L18 80 M32 66L32 44 M44 54H68',
 lotus:'M50 80Q4 79 6 38Q42 39 50 80Q58 39 94 38Q96 79 50 80 M34 50Q30 35 50 11Q70 35 66 50',
 peach:'M50 83C9 94 3 44 50 15C97 44 91 94 50 83Q74 63 94 72Q79 92 50 83Q21 92 6 72Q26 63 50 83 M50 15Q38 35 47 51',
 road:'M9 89L44 42H56L91 89 M50 51V60 M50 71V84 M24 43A26 26 0 0 1 76 43',
 star:'M50 6Q54 46 92 50Q54 54 50 94Q46 54 8 50Q46 46 50 6 M72 16V32 M64 24H80',
 flower:'M50 35C15 -4 85 -4 50 35C97 -4 104 68 63 55C104 88 38 113 50 64C62 113 -4 88 37 55C-4 68 3 -4 50 35Z'
};
