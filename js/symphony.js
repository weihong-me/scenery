// Author the phrase in normalized stage space. A negative lane is left of
// the subject, depth is independent of its apparent angular size.
import {dice,shuffle,scoreTheme,aerial} from './firework-score.js';
import {beats} from './beats154.js';

const reprises={
 lunar:['lantern','tideGate','fireLotus','dragon','lantern'],
 qixi:['infinity','roseOrbit','moon','starArch','pair'],
 xmas:['star','warmHouse','northStar','star','chimePair']
};
export const encores={
 lunar:['twinCarp lantern tideGate dragon','silkFan koi twinCarp fireLotus'],
 qixi:['wingPair lovebirds starArch roseOrbit','starArch magpie bridge lovebirds'],
 xmas:['chimePair ribbonTree winterRail northStar','northStar aurora warmHouse ribbonTree']
};
// Low, cross, canopy, curtain and signature. These families change the motion
// as well as the palette; the calendar still controls the show and the scenery.
const motifs={
 lunar:'wheat phoenix brocade goldRain plumFlower',
 qixi:'twinFans butterfly doubleHalo silverRain vows',
 xmas:'reed starfall snowcrown stardust frost',
 newyear:'needle orrery galaxy stardust senrin',
 lantern:'barley lotus plumFlower goldRain pearls',
 love:'rainFan butterfly camellia silverRain love',
 boat:'reed comet peacock surf rainFan',
 moon:'plume halo eclipse goldRain lotus',
 national:'wheat trinity peony5 goldRain brocade',
 hill:'barley crane daisy goldRain horsetail',
 pumpkin:'twinFans ghost nautilus stardust pinwheel',
 spring:'rainFan butterfly camellia silverRain orchid',
 summer:'reed flock galaxy surf beryl',
 autumn:'wheat crane plumFlower goldRain willow',
 winter:'needle blizzard frost stardust snowcrown'
};
const returns={boat:'waves',lantern:'lantern',newyear:'northStar',national:'star',moon:'riverMoon',hill:'goose',love:'pair',pumpkin:'pumpkin',spring:'wings',summer:'aurora',autumn:'riverMoon',winter:'northStar'};
const select=(a,r)=>a[Math.floor(r()*a.length)];
export function orchestrate(p,past,extras){
 const {id,signature:s,seed,track,soft,late}=p,r=dice(seed^0xae813a);
 const [low,cross,sky,rain,seal]=motifs[id].split(' ');
 const ctx=scoreTheme(id,null,id,p.city);
 const grid=beats[track], rows=[];
 const form=s.variation,dir=(s.intro%2?1:-1),flip=(s.end%2?1:-1);
 const ending=select([seal,sky,...ctx.lead,...extras].filter(k=>!past.slice(-3).some(h=>h.finale===k)),r)||seal;
 s.finale=ending;
 let last=reprises[id]?.[s.story]||returns[id]||'northStar';
 if(last===p.keys.at(-1))last=id==='xmas'?'northStar':id==='qixi'?'lovebirds':id==='lunar'?'tideGate':'aurora';
 if(p.keys.at(-1).startsWith('ginger'))[last,p.keys[3]]=[p.keys[3],last];
 for(let j=1;j<p.keys.length;j++){
    if(p.keys[j]===p.keys[j-1])p.keys[j]=j===1?'orbit':'nova3';
 }
 if(last===p.keys.at(-1))last=['northStar','star','aurora'].find(k=>!p.keys.slice(-2).includes(k));
 p.keys.push(last);s.close=last;
 p.transition=[0,grid[8]-.69,grid[17]-.53,grid[26]-.84,grid[35]-.67];
 // Give the sky to the shells, then carry the colour back into the next shape.
 p.solo=[[grid[10+form%3]-.7,grid[16]+.48],[grid[29+form%2]-.33,grid[34]+.6]];
 p.beats=grid;
 const mode=late?0:soft?1:2;
 const rise=id==='xmas'&&['tree','ribbonTree','spruce'].includes(p.keys[1]);
 if(rise)p.solo[0]=[grid[13]-.39,grid[16]+.64];
 const support=shuffle([...extras,...ctx.lead,...aerial.slice(4,16)],r);
 support[1]=select(aerial,r);
 if(id==='national'&&form%2===0)support[0]='redFalls';
 if(id==='pumpkin'&&form%2===1)support[0]='spiral';
 let i=0;
 const small=()=>support[i++%support.length];
 function cue(slot,kind,lanes,power,y,space=.12,role='answer',shape=seal){
    const j=rows.length;
    for(let n=0;n<lanes.length;n++){
       const x=lanes[n],time=grid[slot]+n*space;
       const lead=role==='crown'||role==='veil'||role==='resolve';
       const type=typeof kind==='string'?kind:kind[n%kind.length];
       const hue=id==='qixi'?(x<0?1:3):id==='xmas'?(slot%2?0:4):(slot+form+(n%2))%9;
       rows.push({time,x,y:y+(n%2)*.012,p:power*(late?.73:1),type,hue,role,group:slot,
         sound:n===0,relay:(role==='give'||role==='return')&&n<2,
         reverse:role==='return',depth:lead?158:role==='low'?108:128+((j+n)%3)*5,
         accent:lead||role==='give',partner:shape});
    }
 }
 const pair=(a,d=dir)=>[d*a,-d*a];
 const pace=soft?.22:.135;
 const wave=(reverse=false)=>{
   const sets=[[-.84,-.38,.22,.75],[-.14,.14,-.52,.52],[-.8,.8,-.46,.46],[-.92,-.54,.54,.92],[-.65,-.22,.22,.65],[-.85,.85,-.46,.46]];
   return sets[form].map(x=>x*(reverse?-dir:dir));
 };
 const side=(k)=>((k+form)%2?1:-1)*dir;
 const crown=(k,type,scale=1.18)=>cue(k,type,[0],scale,.211,0,'crown');
 // Quiet late edition keeps a recognisable miniature of every chapter.
 if(late){
    for(const k of [0,4,7,10,13,16,19,22,25,28,31,34,37]){
       const type=k===16||k===34?rain:k===37?ending:k===13?sky:k%2?low:small();
       cue(k,type,[side(k)*.62],k%3?.69:.87,k%2?.27:.194,0,k===16||k===34?'veil':k%3?'answer':'give');
    }
 }else{
    // Prologue. Even the soft edition starts with an audible ribbon of fire.
    cue(0,'springJet',soft?pair(.51):wave(),.69,.325,.155,'low');
    if(mode===2)cue(1,low,pair(.8),.61,.238,.18,'answer');
    cue(2,id==='lunar'?'goldRain':cross,[id==='lunar'?.71:dir*.67],.87,.21,0,'give');
    cue(4,seal,pair(.67),.91,.174,pace,'give');
    if(!soft)cue(5,small(),pair(.42),.54,.317,.11,'low');
    cue(6,small(),[-dir*.78],.87,.207,0,'return');
    cue(8,id==='xmas'?'tree':low,pair(.64),.86,.26,pace,'give');
    if(!soft)cue(9,'springJet',pair(.29),.75,.33,.14,'low');
    // The first independent firework passage moves through the centre.
    if(rise){
      cue(10,'springJet',pair(.31),.57,.29,.18,'low');
      cue(11,'starfall',pair(.22),.47,.223,.1,'return');
      cue(12,'northRay',[0],.59,.126,0,'give');
    }else{
    cue(10,form%2?cross:'stream',soft?pair(.71):wave(true),.71,.274,.164,'sweep');
    cue(12,form%3===2?'diadem':sky,[form%3===2?0:dir*.13],1.18,.207,0,'crown');
        }
    if(!soft)cue(13,seal,pair(.74),.8,.194,.14,'answer');
    cue(14,rain,soft?[0]:[0,-.57,.57],soft?1.07:.84,.206,.28,'veil');
    cue(16,form%2?'stream':cross,pair(.6,-dir),.81,.246,.21,'return');
    // Theme-specific centrepiece. The stage is divided vertically here.
    cue(18,small(),[side(18)*.73],.89,.163,0,'give');
    if(!soft)cue(19,low,pair(.49),.69,.317,.09,'low');
    if(id==='qixi'||id==='moon'||id==='love'){
       cue(20,'silverRain',[0],1.23,.246,0,'veil');
       cue(22,'stream',pair(.72),.93,.222,.08,'return');
    }else if(id==='xmas'||id==='winter'){
       cue(20,'stardust',pair(.65),.94,.185,.295,'veil');
       cue(22,'diadem',[0],1.1,.225,0,'crown');
    }else{
       cue(20,id==='boat'?'surf':'stream',soft?pair(.72):wave(),.74,.318,.186,'sweep');
       cue(22,seal,pair(.62),.89,.186,.21,'give');
    }
    if(!soft)cue(23,small(),[dir*.8],.67,.247);
    cue(24,rain,[side(24)*.61],.94,.173,0,'veil');
    cue(26,cross,pair(.7),.92,.24,.19,'return');
    if(!soft)cue(27,'springJet',wave(true).slice(0,4),.7,.339,.158,'low');
    cue(28,small(),[flip*.74],.86,.153,0,'give');
    // Alternating high and low waves. The principal bloom has a clear centre.
    if(id==='qixi'){
      cue(29,'stream',pair(.59),.75,.273,.096,'sweep');
      cue(30,'vows',[0],1.17,.223,0,'crown');
    }else {
    cue(29,form%2?low:'stream',soft?pair(.5):wave(),.75,.291,.135,'sweep');
    cue(30,form%2?'diadem':sky,[0],1.25,.208,0,'crown');
        }
    if(!soft)cue(31,[small(),seal],pair(.75),.92,.172,.136,'answer');
    cue(32,cross,pair(.52,flip),.86,.23,.15,'give');
    if(!soft)cue(33,'springJet',wave(true).slice(0,4),.73,.336,.122,'low');
    crown(34,s.end%3===1?'diadem':ending,1.22);
    cue(35,rain,pair(.69),.89,.177,.18,'veil');
    if(!soft)cue(36,low,pair(.4),.62,.313,.22,'low');
    if(s.end%3===0)cue(37,'diadem',[0],1.01,.207,0,'resolve');
    else cue(37,s.end%3===1?rain:seal,pair(.62,flip),.85,.194,.16,'resolve');
 }
 // Changing stories changes which two phrases expand or turn inward.
 for(const row of rows){
   if(!late&&row.group===14&&form===3)row.type='diadem';
   if(!late&&row.group===32&&form%3===1){row.x*=.69;row.y+=.043;row.reverse=true}
   if(!late&&row.group===35&&s.end%4===1)row.y-=.032;
 }
 p.rows=rows.sort((a,b)=>a.time-b.time);
 return p;
}
