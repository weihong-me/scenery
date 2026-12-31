// One bar at a time. All times in the score are relative to the audio clock.
// Pitches are MIDI notes, with fractional beats for pickups and ornaments.
// Each line has its own tempo, pitch centre, bass progression, two
// answering melodic phrases, attacks and timbre. A local clock quantises
// changes to the next bar without restarting a weather or holiday cue.
export const arrangements=[
  ['柳芽',74,62,'04203140','02354 64231 35420 31210',[0,.7,1,2.45,3],'z'],
  ['花影',58,60,'30142010','53420 13234 65132 41020',[.32,1.52,2.46,3.25],'h'],
  ['荷风',82,65,'01234210','03246 53520 44312 30210',[0,.5,1.52,2,2.8],'f'],
  ['听潮',62,62,'40312040','35423 10231 24310 42320',[.5,1.98,2.75],'z'],
  ['归帆',69,60,'02431210','64230 23102 13543 41010',[0,1.23,1.98,3.4],'f'],
  ['桂月',56,59,'20430140','42013 24532 53102 30120',[.23,1.01,2.49],'p'],
  ['霜桥',60,63,'03201400','50123 42010 30432 10320',[0,1.73,3.01],'h'],
  ['雪灯',52,60,'04021030','24010 35041 23012 41000',[.2,2.47],'p'],
  ['晨线',97,62,'02103410','10345 32643 24135 04210',[0,.75,1.51,2,3.51],'keys'],
  ['夜班',77,60,'42013020','35210 46531 20412 54020',[.26,1.5,2.79],'pulse'],
  ['晴空',104,65,'01304230','52364 52321 31024 51230',[.01,.49,1.75,2.5,3.25],'pulse'],
  ['过境',89,61,'41203410','03124 65432 21543 14320',[.51,1.35,2.48,3.01],'keys'],
  ['金街',92,63,'20413240','46520 30124 51320 23100',[.25,1.52,2,3.25],'keys'],
  ['高架',81,59,'24030120','40231 56435 43210 12420',[0,.76,2.29,3.02],'pulse'],
  ['白昼',71,62,'03102430','12310 43531 64031 23120',[.01,1.72,2.49],'keys'],
  ['远窗',65,60,'40102310','20420 35103 24210 01300',[.47,2.02,3.42],'keys']
].map(([name,bpm,root,bass,lines,beats,voice])=>({name,bpm,root,bass,lines:lines.split(' '),beats,voice}));
export function arrangement(id,c){
  const s=Math.max(0,['spring','summer','autumn','winter'].indexOf(c.season));
  return arrangements[(id==='cyberpunk'?8:0)+2*s+Number(!!c.night)];
}
const scale=[0,2,4,7,9,12,14,16];
function outdoor(id,c,bar,play){
  const city=id==='cyberpunk',a=arrangement(id,c);
  const soft=c.night||['fog','snow','storm'].includes(c.weather)||c.event==='qing';
  const party=['newyear','lunar','lantern','boat'].includes(c.event);
  const b=60/(a.bpm*(party?1.084:c.time==='late'?.92:1));
  const section=Math.floor(bar/8)%8,part=bar%8;
  const response=part>=4,phrase=(Math.floor(part/2)+Math.floor(section/2))%4;
  const line=a.lines[phrase];
  const low=a.root-24+scale[+a.bass[part]];
  const top=a.root+scale[+line[0]];
  // The ensemble breathes for one bar before the cadence. No drums
  // during observances, or through a storm in either location.
  const rest=(part===7||soft&&part===3)&&!party;
  const breathe=.87+.11*Math.cos((part-3)*.58)+.05*Math.sin(section*1.76);
  const strength=(soft?.74:1)*breathe*(.92+.08*Math.sin(bar*.46+.52));
  const n=(voice,beat,pitch,hold,gain,pan=0,bend=0)=>play(voice,beat*b+.012*Math.random(),pitch,
    hold*b,gain*strength,pan,bend);
  if(city){
    n('pad',0,low+12,5.1,.075,-.31);
    n('pad',.13,a.root+scale[+line[2]]-12,4.63,.061,.39);
    if(!rest||part===3)n('bass',.02,low,soft?1.63:1.01,.166);
    if(!soft&&!rest&&part%2)n('bass',2.75,low+12,.47,.109);
    if(response&&!rest&&part%2===0)n('lead',.46,top,2.78,.041,.17,-.16);
  }else{
    n('c',0,low,4.46,.265,-.21);
    n('h',.035,low+12,3.18,.44,-.32);
    if(!rest&&(part%2===0||!soft))n('h',1.51,low+19,2.46,.27,.36);
    if(soft||response)n('v',.19,low+24,3.94,.156,.32);
  }
  if(!rest){
    const beats=a.beats;
    for(let i=0;i<beats.length;i++){
      if(!party&&section%3===2&&i>0&&(i+part)%3===0)continue;
      if(i===beats.length-1&&part%2||soft&&i===1&&part===6)continue;
      const reverse=section%2&&part%2;
      const j=(i+(part%2?2:0)+(section===6?1:0))%5;
      const key=a.root+scale[+line[reverse?4-j:j]];
      const hold=(beats[i+1]??4)-beats[i];
      const pan=.32*Math.sin(.74*bar+i*.28);
      const voice=city?(response&&i%2?'keys':a.voice):
        (response&&hold>1.01&&key>=65?'f':a.voice==='f'&&hold<.76?'z':a.voice);
      if(city)n(voice,beats[i],key+(section===2&&i===0?12:0),voice==='pulse'?.84:hold+1.54,i?.048:.067,pan);
      else{
        const legato=voice==='f';
        n(voice,beats[i],key,legato?hold*.96:Math.min(3.2,hold+1.37),
          (legato?.355:voice==='z'?.70:.54)*(i?.77:1),pan,legato&&!i?-.21:0);
      }
    }
    if((section===1||section===4||section===7)&&part%2===0)
      n(city?'pulse':'h',3.48,top+7,1.63,city?.036:.23,.47);
  }
  if(party&&c.weather!=='storm'&&!['snow','fog'].includes(c.weather)){
    if(c.event!=='boat')n(city?'kick':'d',0,city?0:60,.81,city?.092:.24);
    if(part%2)n(city?'hat':'d',2.53,city?0:61,.32,city?.022:.127,.28);
  }
  if(part%4===0){
    const bell=city?'keys':'h',level=city?.043:.28;
    switch(c.event){
      case 'qixi':case 'love':
        n(city?'keys':'p',.47,top,2.3,level,-.39);
        n(bell,2.41,a.root+12,2.1,level*.87,.42);break;
      case 'hill':case 'qing':case 'moon':
        n(city?'pad':'c',.32,a.root-12,4.9,level*.67,.32);
        if(c.event==='moon')n(city?'keys':'f',1.65,top,2.46,level*.66,-.43,-.16);
        break;
      case 'lantern':case 'xmas':
        for(let j=0;j<3;j++)n(bell,.25+j*.67,(j===1?a.root:top)+12,1.61,level*.74,j*.25-.25);
        break;
      case 'pumpkin':n(bell,2.67,a.root,1.6,level*.83,.24);break;
      case 'newyear':case 'lunar':n(bell,.04,a.root+12,3.9,level*1.19,.38);break;
    }
  }
  return 4*b;
}
const orbit = [
  [38,45,54,61,64],[42,49,57,61,68],[35,42,50,57,61],[31,38,50,57,66],
  [40,47,55,62,66],[35,42,54,57,62],[31,38,54,59,62],[33,40,52,59,62],
  [35,42,50,57,66],[33,40,52,61,64],[31,38,54,59,62],[38,45,54,61,69],
  [40,47,55,62,71],[31,38,54,59,69],[33,40,52,59,64],[38,45,54,61,66]
];
export function score(id,c,bar,play) {
  if(id!=='orrery')return outdoor(id,c,bar,play);
  const i=bar%16,alt=bar%32>=16,b=60/56;
  const rest=bar%8===7;
  const n=(voice,beat,key,len,gain,pan=0,bend=0)=>
    play(voice,beat*b+.012*Math.random(),key,len*b,gain,pan,bend);
    const [r,f,a,m,h]=orbit[i];
    n('pad',0,r+12,5.6,.105,-.21);
    n('c',0,r,4.3,.34,-.32);
    n('v',.3,a,4.4,.19,.28);
    n('p',0,f+12,3.6,.55,-.19);
    n('p',.1,m,3.3,.37,.11);
    if(!rest)n('p',i%2 ? .98:.24,h,3.8,.52,.24);
    if(!rest&&i%4!==3)n('h',2.55,(alt?m:a)+12,2.4,.34,.52);
    if(!rest&&(i%4===0||alt))n('p',3.25,h+(alt?0:12),2.2,.27,-.47);
    if(alt)n('v',1.4,m,3.3,.15,.47);
  return 4*b;
}

// Original short themes. Note onsets follow launch, emblem, lettering and finale.
export function wishScore(plan,climate){
  const notes=[];
  const tender=['heart','infinity','rings'].includes(plan.motif);
  const shift=plan.lake&&['autumn','winter'].includes(climate?.season)?-2:0;
  const add=(at,voice,key,len,level,pan=0,bend=0)=>
    notes.push([at,voice,key+shift,len,level,pan,bend]);
  const melody=plan.city?[64,67,71,74,76,79]:[62,66,69,71,74,78];
  const festive=['lantern','cake','peach'].includes(plan.motif);
  const phrases=plan.motif==='moon'||plan.motif==='leaf'?[[4,2,1,0],[3,2,0,1],[2,4,3,1],[3,2,1,0]]:
    festive?[[0,2,4,2],[1,2,4,5],[5,3,4,2],[2,3,4,5]]:tender?[[0,2,3,2],[1,2,4,3],[2,1,0,2],[3,4,2,0]]:
    [[0,1,2,4],[2,3,4,5],[4,2,1,2],[0,2,4,5]];
  for(const [j,at] of [1.1,5.05,9.05,12.65].entries()){
    const line=phrases[j];
    if(plan.city){
      const bass=[45,41,43,45][j];
      add(at,'pad',bass+12,3.85,.084,-.08);
      for(let k=0;k<8;k++){
        const pitch=melody[line[k%4]];
        add(at+k*.388,'pulse',pitch-(k<4?12:0),.66,k%4===0?.084:.053,Math.sin(k*1.5)*.5);
      }
      add(at+.19,'keys',melody[line[0]]-12,3.2,.116,j%2?.34:-.34);
      add(at+1.89,'keys',melody[line[2]],2.05,.072,j%2?-.39:.39);
      add(at+1.52,'lead',melody[line[3]],1.8,.055,.24,-.12);
    }else{
      add(at,'c',[38,35,43,38][j],3.9,.32,-.24);
      add(at+.24,'h',melody[line[0]]-12,2.8,.43,.35);
      for(const [k,beat] of [0,.72,1.52,2.35].entries()){
        const key=melody[line[k]];
        if(plan.lake&&j%2&&k===2)add(at+beat,'f',key,1.78,.32,.18,-.24);
        else add(at+beat,plan.lake?'z':'p',key,2.45,plan.lake?.61:.53,(k-1.5)*.19);
      }
    }
  }
  if(plan.lake&&plan.motif==='lantern'&&climate?.event!=='qing')for(const at of [2.98,6.98,12.96,17])add(at,'d',60,1.21,.28,-.21);
  if(plan.lake&&plan.motif==='moon')add(11.25,'f',74,3.3,.34,.12,-.23);
  if(festive&&plan.lake)for(const at of [3,7.68,12.96,16.99])add(at,'h',50,1.65,.36,-.14);
  if(plan.studio)for(const at of [3,8,13])add(at,'p',81,3.8,.15,.51);
  for(const [i,key] of melody.entries())
    add(16.12+i*.16,plan.city?'pulse':'h',key,2.35,plan.city?.07:.43,(i-2.5)*.18);
  add(17,plan.city?'pad':'v',plan.city?64:62,3.6,plan.city?.085:.21);
  // The two arcs cross at the emblem and settle beside the lettering.
  for(const [t,i,pan] of [[5.92,2,-.56],[6.18,4,.51],[13.58,3,.44],[13.89,4,-.44]]){
    add(t,plan.city?'pulse':'h',melody[i]+(plan.city?12:0),1.62,plan.city?.046:.27,pan);
  }
  // Quiet answering phrase between the emblem and the dedication.
  // Its two sides follow the crossing paths of the formation.
  const wintry=climate?.season==='winter'||climate?.weather==='snow';
  const answer=plan.city?'pulse':plan.lake&&!wintry?'f':'h';
  const gain=plan.city?.032:wintry?.17:.151;
  for(const [j,at] of [6.96,7.49,8.14,10.46,11.21,11.9,14.96,15.53].entries()){
    const step=(tender?[4,3,2,1,2,3,2,0]:[1,2,3,4,2,0,1,2])[j];
    add(at,answer,melody[step]+(plan.city?12:0),wintry?1.71:1.06,gain,
        Math.cos(j*.89)*(plan.city?-.63:.53),answer==='f'?-.08:0);
  }
  if(!plan.studio){
    // One answering figure at the opening of the main inscription.
    const theme=arrangement(plan.city?'cyberpunk':'xianxia',climate||{});
    for(let j=0;j<3;j++){
      const degree=Number(theme.lines[2][j]);
      add(12.74+j*.31,plan.city?'keys':wintry?'p':'h',melody[degree%6],1.59,
        plan.city?.029:.143,.53-j*.53);
    }
  }
  return notes.sort((a,b)=>a[0]-b[0]);
}
