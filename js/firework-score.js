// The time grid gives a show room to breathe. Each performance gets a fresh
// arrangement. Keep its generator separate from particle count, camera and taps.
export const aerial=[
 'reed','barley','wheat','rainFan','halo','doubleHalo','trinity','orrery',
 'daisy','camellia','orchid','plumFlower','flock','plume','crane','twinFans',
 'willow','rainSilk','horsetail','blizzard','pinwheel','nautilus','quasar','galaxy',
 'opal','ruby','lilac','beryl','frost','starfall','snowcrown','needle'
];
export const motifs=['rainbow','clouds','blueFalls','redFalls','brocade','palm','blossom','tree','jelly','spiral',
  'saturn','cross','iris','ghost','silk','love','lotus','pearls','snow','comet',
  'butterfly','peacock','phoenix','peony5','cascade','senrin','helix','vows','swarm','eclipse','fireflies','aster',...aerial];
export const G=[1,.39,.064], H=[1,.69,.26], W=[1,.91,.72], R=[1,.019,.034],
 P=[1,.047,.31], B=[.045,.19,1], V=[.49,.074,1], T=[.025,.82,.77], J=[.07,.87,.29];
const rainbow=[R,[1,.177,.013],H,J,T,B,V];
const tau=Math.PI*2;
export const powerTint={butterfly:P,peacock:T,phoenix:G,peony5:R,cascade:G,senrin:V,helix:T,vows:H,swarm:J,eclipse:W,fireflies:H,aster:R,fountain:H,rainbow:H,clouds:P,blueFalls:B,redFalls:R,brocade:G,palm:H,blossom:P,tree:T,jelly:V,spiral:T,
  saturn:B,cross:G,iris:V,ghost:P,silk:H,love:P,lotus:R,pearls:T,snow:W,comet:H};
export const splitAt={peacock:.78,senrin:.68,helix:1.21,vows:.68,eclipse:.57,swarm:.92,fireflies:1.01,phoenix:.56,peony5:.51,spiral:1.64,tree:.93,blossom:.93,palm:.93,cross:.73,ghost:1.02,saturn:.56,pearls:.96,snow:.87,lotus:.66,iris:.82};
export const seedValue=()=>globalThis.crypto?.getRandomValues(new Uint32Array(1))[0]??(Math.random()*4294967296>>>0);
export function dice(seed){
  return ()=>{
    seed=seed+0x6d2b79f5|0;
    let x=Math.imul(seed^seed>>>15,1|seed);
    x^=x+Math.imul(x^x>>>7,61|x);
    return ((x^x>>>14)>>>0)/4294967296;
  };
}
export function shuffle(list,rand){
  const a=list.slice();
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(rand()*(i+1));
    [a[j],a[i]]=[a[i],a[j]];
  }
  return a;
}
// Each score has a recognisable lead, several related replies and a colour
// progression. The personal cue takes precedence over the calendar.
const themes={
  national:['peony5 brocade phoenix aster wheat doubleHalo','vermilion marigold champagne'],
  lunar:['peony5 brocade senrin phoenix palm aster','vermilion marigold persimmon'],
  newyear:['aster rainbow senrin cascade comet helix','champagne glacier carnival'],
  lantern:['lotus peony5 pearls senrin fireflies clouds','persimmon rose marigold'],
  qixi:['butterfly love vows helix fireflies saturn','iris rose dusk'],
  love:['love vows butterfly iris blossom pearls','rose raspberry champagne'],
  moon:['eclipse fireflies silk saturn pearls lotus','moonlight glacier champagne'],
  boat:['peacock helix comet palm swarm lotus','jade lagoon marigold'],
  hill:['peony5 brocade blossom palm cascade tree','marigold champagne persimmon'],
  pumpkin:['ghost swarm helix cross eclipse jelly','ember iris persimmon'],
  xmas:['tree snow aster fireflies cascade pearls','holly glacier champagne'],
  spring:['butterfly blossom peony5 lotus senrin iris','rose jade raspberry'],
  summer:['peacock jelly helix blueFalls swarm rainbow','lagoon iris carnival'],
  autumn:['brocade peony5 cascade fireflies palm silk','persimmon marigold champagne'],
  winter:['snow fireflies pearls eclipse silk aster','glacier moonlight champagne'],
  lake:['phoenix senrin lotus peony5 brocade fireflies','marigold jade dusk'],
  city:['helix saturn rainbow ghost peacock aster','lagoon carnival iris']
};
const wishes={
  heart:['love','love'],infinity:['vows','qixi'],rings:['vows','love'],cake:['senrin','newyear'],
  peach:['peony5','hill'],lantern:['lotus','lantern'],road:['comet','newyear'],
  star:['aster','newyear'],moon:['eclipse','moon'],tree:['tree','xmas'],lotus:['lotus','boat'],
  snow:['snow','winter'],leaf:['fireflies','autumn'],flower:['butterfly','spring']
};
for(const theme of Object.values(themes))for(let i=0;i<2;i++)theme[i]=theme[i].split(' ');
export function scoreTheme(event,personal,season,city){
  const motif=wishes[personal],fest=themes[event];
  const place=themes[city?'city':'lake'];
  const matchingFestival=personal==='lantern'&&['newyear','lunar','lantern'].includes(event);
  const lead=(matchingFestival&&fest)||(motif&&themes[motif[1]])||fest||themes[season]||place;
  const support=fest&&fest!==lead?fest:place;
  const core=motif?.[0];
  const pair=personal?['rings','heart','infinity'].includes(personal):['love','qixi'].includes(event);
  const list=names=>names.filter(n=>pair||n!=='love'&&n!=='vows');
  return {core,pair,lead:list(lead[0]),support:list(support[0]),inks:lead[1],
    secondary:support[1],specific:!!(fest||motif)};
}
const gold=[1,.56,.106],ivory=[1,.842,.59],mint=[.12,1,.59],azure=[.054,.41,1],
  lemon=[1,.85,.15],rose=[1,.121,.38],orchid=[.7,.195,1],coral=[1,.12,.033];
const inks={
  vermilion:[R,gold,coral],marigold:[gold,R,lemon],persimmon:[coral,gold,P],
  champagne:[ivory,gold,azure],glacier:[azure,W,T],carnival:[T,P,lemon],
  iris:[V,T,rose],rose:[rose,ivory,P],raspberry:[P,orchid,coral],dusk:[orchid,rose,azure],
  moonlight:[ivory,azure,gold],jade:[mint,H,J],lagoon:[T,azure,mint],
  ember:[V,coral,J],holly:[J,R,ivory]
};
export function pigments(type,context,index){
  const choices=index%7===6?context.secondary:context.inks;
  const colors=inks[choices[Math.floor(index/3)%choices.length]];
  const i=index%3;
  const tone=type==='blueFalls'?B:type==='redFalls'?R:colors[i];
  return [tone,colors[(i+1)%3],colors[(i+2)%3]];
}
const neutral=['silk','brocade','palm','lotus','comet','pearls','cross','saturn','iris',
  'clouds','blossom','ghost','jelly','spiral','peony5','cascade','aster','fireflies',
  'swarm','senrin','peacock','phoenix','butterfly','helix'];
const canopies=['silk','brocade','cascade','senrin','phoenix'];
const suites=[
  [[1,2,2,3],[2,1,3,2],[1,1,2,1,3],[3,2,2,1],[2,2,1,1,2]],
  [[2,3,1,2],[1,2,1,1,3],[2,1,2,3],[1,2,3,2],[3,1,2,2]],
  [[2,1,1,2,2],[1,3,2,2],[1,2,2,3],[2,2,3,1],[1,2,3,1,1]]
];
// Arrange a changing number of volleys within a fixed particle budget.
// Pre-compute all timings. Frame drops and taps cannot re-roll the next cue.
export function arrange(seed,soft=false,context=scoreTheme(),recent=[]){
  const rand=dice(seed),pick=a=>a[Math.floor(rand()*a.length)];
  const shuffled=a=>shuffle(a,rand);
  const first=context.specific?context.lead:motifs;
  const candidates=first.filter(name=>!recent.includes(name));
  const open=pick(candidates.length?candidates:first);
  const out=[];
  let bag=shuffled((context.specific?neutral:motifs).filter(n=>n!==open));
  let themed=shuffled(context.lead.filter(n=>n!==open));
  const thematic=()=>{
    if(!themed.length)themed=shuffled(context.lead);
    return themed.pop();
  };
  const take=()=>{
    if(!bag.length)bag=shuffled([...new Set([...context.lead,...context.support,...neutral])]);
    return bag.pop();
  };
  let dir=rand()<.5?-1:1;
  function row(at,n,main,span,scale,style,space){
    const center=.502+(rand()-.5)*.076,curve=(rand()-.5)*.055;
    const low=.163+rand()*.041,shade=rand()*128|0;
    if(rand()<.52)dir=-dir;
    for(let i=0;i<n;i++){
      const k=style===1&&n===3?[1,0,2][i]:i;
      const lane=n===1?0:(k*2/(n-1)-1);
      const mainSlot=n===1||n===3&&k===1||n===2&&i===0;
      const reply=style===2||(!context.specific&&bag.length);
      const type=mainSlot?main:reply?take():n===3?pick(context.support):main;
      const x=center+dir*span*lane+(rand()-.5)*.028;
      const p=scale*(n===1?1:n===3&&!lane?1:.69+rand()*.167)*(.93+.107*rand());
      const y=low+curve*lane+.041*(1-Math.abs(lane))+(rand()-.5)*.031;
      out.push([at+i*space,type,x,Math.max(type==='rainbow'?.252:.074+.117*p,y),p,shade+(style===2?i:Math.abs(lane))]);
    }
  }
  row(0,1,open,0,1.078,0,0);
  if(soft){
    const cadence=pick([[2,1,2,1,2,2],[1,2,1,2,2,2],[2,2,1,2,1,2]]);
    cadence.forEach((n,i)=>row(2.64+2.94*i+rand()*.69,n,
      i===5?pick(canopies):i%2===1?thematic():i===2?pick(context.support):take(),
      .124+.133*rand(),.87+.174*rand(),i%3,.27+.38*rand()));
  }else{
    row(.57+rand()*.33,2,take(),.21+.071*rand(),.827,0,.14+.16*rand());
    const movements=shuffled(pick(suites));
    for(let m=0;m<5;m++){
      const phrase=movements[m],start=1.82+m*5.03;
      // Alternate waves, outward chases and answers with a gap to clear the smoke.
      const style=rand()*3|0;
      for(let j=0;j<phrase.length;j++){
        const n=phrase[j],t=start+j*(5.03/phrase.length)+rand()*.20;
        const lead=context.specific&&j===0?thematic():take();
        row(t,n,lead,.166+rand()*.145,n===1?1.025:.83+rand()*.204,style,.123+.135*rand());
      }
    }
    row(27.25,2,thematic(),.273,.951,0,.263);
    row(28.34,3,pick(canopies),.21+rand()*.046,1.11,1,.238);
    row(29.52,1,thematic(),0,.68,0,0);
  }
  return out;
}

// Reserve the text's central hold for the signature pair. Variation is
// restricted to windows between the music cues and title transitions.
export function dedication(seed,motif,soft,context=scoreTheme(null,motif),recent=[]){
  const rand=dice(seed),pick=a=>a[Math.floor(rand()*a.length)];
  const signature=context.core||context.lead[0];
  const other=pool=>pool.filter(name=>name!==signature&&!['love','vows'].includes(name));
  const order=shuffle(other([...new Set([...context.support,...neutral])]),rand);
  const leads=shuffle(other(context.lead),rand),waves=[];
  function wave(t,count,scale,feature){
    const dir=rand()<.5?1:-1,first=feature||leads.pop()||order.pop();
    const second=feature||rand()<.42?first:order.pop();
    const advance=.131+rand()*.188,base=rand()*128|0;
    for(let i=0;i<count;i++){
      const name=i<2?(i?second:first):order.pop();
      waves.push({at:t+i*advance,side:dir*(i%2?-1:1),name,outer:i>=2,
        gain:scale*(i>=2?.61:.9+.1*rand()),tone:base+(i%2),personal:!!feature});
    }
  }
  function fans(at,double){
    const sign=rand()<.5?1:-1,base=rand()*128|0;
    for(let i=0;i<(double?4:2);i++){
      waves.push({at:at+i*(.14+rand()*.07),side:sign*(i%2?-1:1),name:'fountain',
        inner:i>1,gain:i>1?.71:.96,tone:base+i});
    }
  }
  const open=leads.findIndex(name=>!recent.includes(name));
  if(open>=0)leads.push(leads.splice(open,1)[0]);
  wave(1.95+rand()*.68,soft?1:2,.9);
  if(!soft)fans(4.24+rand()*.39,false);
  wave(5.91+rand()*.84,2,.99);
  if(!soft)wave(9.28+rand()*.7,2,.86);
  else fans(8.87+rand()*.44,false);
  wave(12.26+rand()*.74,2,1,signature);
  fans(15.21+rand()*.34,!soft);
  wave(16.61+rand()*.39,soft?2:4,1);
  if(!soft)fans(18.65+rand()*.27,true);
  const last=new Set(waves.filter(s=>s.at>16).map(s=>s.name));
  const unused=canopies.filter(n=>n!==signature&&!last.has(n));
  wave(19.31+rand()*.23,2,.94,pick(unused.length?unused:canopies.filter(n=>n!==signature)));
  return waves.sort((a,b)=>a.at-b.at);
}
export function bouquet(type,rand,density,tone=powerTint[type]||H,accent=W,third=H){
  const stars=[];
  const integer=n=>Math.max(4,Math.round(n*density));
  const vary=(a,b)=>a+(b-a)*rand();
  const pick=a=>a[Math.floor(rand()*a.length)];
  // A ballistic step, integrated analytically so long and short frames
  // yield identical paths. Drag is inverse seconds, gravity in radii/s².
  function star(delay,x,y,z,dx,dy,dz,color,tip,life,tail,width,drag=2.8,g=.35,wave=0){
    stars.push({delay,x,y,z,dx,dy,dz,color,tip,life,tail,width,drag,g,wave,
      seed:rand()*tau,heat:vary(.68,1.25),shift:vary(.24,.62)});
  }
  function sphere(cx,cy,cz,r,n,delay,color,tip,life,tail,width,drag=2.92,g=.37){
    const total=integer(n),spin=rand()*tau;
    for(let i=0;i<total;i++){
      const a=spin+2.399963*i+rand()*.18,z=(i+rand())*2/total-1;
      const len=r*vary(.79,1.115),h=len*Math.sqrt(1-z*z);
      star(delay+rand()*.048,cx,cy,cz,h*Math.cos(a),h*Math.sin(a),z*len,
       color,tip,life*vary(.79,1.17),tail*vary(.75,1.15),width*vary(.7,1.2),drag,g);
    }
  }
  // Continuous jets, wind-blown curtains, travelling comets and a two-tier
  // chrysanthemum. All share the ballistic integrator, depth and reflections.
  if(['goldRain','silverRain','stardust','surf','springJet','stream','diadem','northRay'].includes(type)){
    const crown=type==='diadem',jet=type==='springJet',stream=type==='stream',surf=type==='surf';
    const warm=type==='goldRain',ice=type==='silverRain',silver=[.69,.84,1];
    const n=integer(crown?244:jet?64:stream?65:surf?108:192);
    for(let i=0;i<n;i++){
      const u=i/n,a=tau*u,lane=2*u-1,dx=vary(-.04,.04);
      if(type==='northRay'){
        const phase=(i%8)*Math.PI/4,span=(.16+.84*u)*(i%2?.55:1);
        star(.24*u,0,0,0,span*Math.cos(phase)+dx,span*Math.sin(phase)+.017*Math.cos(a),.09*Math.sin(a),H,W,1.46,.65,.88,2.9,.12);
      }else if(crown){
        const r=(i%4===1?.69:1.02)*vary(.973,1.042);
        star(.035*rand()+.29*(i%4===1),0,0,0,r*Math.cos(a),r*Math.sin(a),.23*Math.sin(5*a),
          i%4===1?tone:i%3?accent:W,i%2?H:third,vary(1.48,2.04),.65,vary(.64,1.05),2.32,.16,.004);
      }else if(jet||surf){
        const t=vary(.59,1.15);
        star(.98*rand(),surf?lane:.032*lane,-.52,.13*dx,(surf?.39:.62)*lane+.04*dx,t*(1.38-.44*lane*lane),.1*Math.cos(a),
          i%3?tone:W,i%2?accent:H,vary(.72,1.27),.45,vary(.56,.95),2.97,1.48,.018);
      }else if(stream){
        star(.63*u,0,-.4,.1*lane,lane*.88+dx,.74+.39*Math.cos(2*lane),.22*Math.sin(a),i%3?tone:W,accent,1.39,.78,.9,2.36,.81,.018);
      }else{
        const span=warm?1.36:ice?1.39:1.05;
        const head=ice?.03+.3*Math.cos(lane*1.57):.12+.17*Math.cos(2*lane);
        star(.82*rand()+.46*Math.abs(lane),lane*span,head+.065*rand(),vary(-.21,.2),.14*lane+dx,vary(.03,.23),.15*Math.sin(3*a),
            i%4?(warm?H:ice?silver:W):tone,warm?gold:ice?silver:accent,vary(1.34,2.25),vary(.5,1.04),vary(.54,.91),2.25,.77,.018);
        stars.at(-1).twinkle=vary(6,14);
      }
    }
    return stars;
  }
  const variety=aerial.indexOf(type);
  if(variety>=0){
    const family=variety>>2,k=variety%4;
    const n=integer([96,136,134,94,113,99,66,122][family]),spin=vary(-.22,.22);
    for(let i=0;i<n;i++){
      const f=i/n,a=tau*f,arm=i%(3+k),side=i%2?1:-1;
      let theta=a,r=1,x=0,y=0,dx,dy,dz=0,lag=.04*rand(),fall=.33,life=1.44,tail=.34;
      switch(family){
      case 0:{
        const lane=(i%(3+k*2))/(2+k*2)-.5;
        x=1.35*lane;y=-.52;dx=lane*.84+vary(-.16,.16);
        dy=vary(.77,1.36)*(1-.54*Math.abs(lane));lag+=.72*(k===2?2*Math.abs(lane):lane+.5);
        fall=.94;tail=.68;break}
      case 1:{
        const layer=i%(1+k);
        theta=layer*Math.PI/(k+1)+spin;r=k===1&&layer?.61:1;
        const u=r*Math.cos(a),v=r*Math.sin(a)*(k<2?.87:.39);
        dx=u*Math.cos(theta)-v*Math.sin(theta);dy=u*Math.sin(theta)+v*Math.cos(theta);
        dz=.6*Math.sin(a);lag+=.16*layer;fall=.09;tail=.21;break}
      case 2:
        r=.47+.58*Math.pow(.5+.5*Math.sin(a*(5+k*2)),.66);theta+=spin;
        dx=r*Math.cos(theta);dy=r*Math.sin(theta);lag+=.39*(1-r);dz=.26*Math.sin(4*a);break;
      case 3:{
        const q=Math.abs(f*2-1);
        x=side*(k===3?.39:.07);dx=side*(.06+q*(k===3?.65:1.07));dy=(k===1?1.25:.76)*Math.sin(q*Math.PI*.93)+.12*Math.sin(q*(5+k)*Math.PI)-.18;
        if(k===2&&i%3===0)dy*=-.57;
        tail=.68;lag+=q*.51;break}
      case 4:
        r=vary(.41,1.04);dx=k===2?r-.37:r*Math.cos(a);
        dy=k===3?vary(.19,.68):.35+.58*r*Math.sin(a);dz=.25*Math.sin(a);
        lag+=k===1?f*.8:.05*rand();tail=.77;life=2.15;fall=.86+k*.094;break;
      case 5:
        theta=arm*tau/(3+k)+f*(3+k)+spin;
        dx=Math.cos(theta)*(.1+f);dy=Math.sin(theta)*(.1+f);lag+=.83*f;
        dz=.52*(1-f)*side;fall=.116;break;
      case 6:{
        const q=arm*tau/(3+k)+spin;
        x=.66*Math.cos(q);y=.66*Math.sin(q);lag+=.43+.09*arm;
        dx=.37*Math.cos(a);dy=.37*Math.sin(a);tail=.22;fall=.25;life=1.06;break}
      case 7:
        theta=tau*(i%(6+k*2))/(6+k*2)+spin;
        r=.12+.9*f;dx=r*Math.cos(theta)+vary(-.034,.034);dy=r*Math.sin(theta)+vary(-.034,.034);
        lag+=k%2?.74*f:.08*f;fall=k===1?.76:.148;life=1.64;break;
      }
      star(lag,x,y,0,dx,dy,dz,i%3?tone:accent,i%4?third:W,life*vary(.86,1.1),tail,
        vary(.49,.93),family===4?1.45:2.45,fall,.009);
      if(family===4||family===6)stars.at(-1).twinkle=11+k;
    }
    if(family!==0)sphere(0,0,0,family===6?.72:.27,30,.01,accent,W,1.24,.28,.72);
    return stars;
  }
  if(type==='butterfly'||type==='phoenix'){
    const wing=type==='butterfly',n=integer(wing?103:104),slant=vary(-.15,.15);
    for(const sign of [-1,1])for(let i=0;i<n;i++){
      const f=i/n,a=tau*f,r=i%4?vary(.94,1.025):vary(.49,.73);
      if(wing){
        // Two lobes per wing. A warmer inner vein appears after the outer rim.
        const upper=f<.56,s=upper?f/.56:(f-.56)/.44;
        const ray=Math.sin(Math.PI*s)*r;
        const u=sign*(.038+ray*(upper?1.01:.762));
        const v=(upper?.67:-.56)*ray+.31*Math.sin(tau*s)+.095+slant*u;
        star(.04+.19*(1-ray),0,0,0,u,v,.26*Math.cos(a),
          i%4?tone:W,i%4?accent:third,vary(1.43,2.05),.326,.82,3.06,.164);
      }else{
        // The primary feathers open from the body outwards, then shed gold.
        const q=(i%13)/12,spread=vary(.9,1.08);
        const lift=.39+.72*q+.35*Math.sin(4.8*q)+.44*q**6;
        const x=sign*(.13+1.16*q)*spread;
        star(.4*q+rand()*.06,.21*x,-.175+.29*Math.sin(q*2.5),0,.87*x,
          lift*spread,vary(-.21,.21),i%3?tone:third,i%5?accent:H,
          vary(1.37,2.06),.82,i%3?.54:.85,2.04,.51,.021);
        if(i%6===0)star(.17+.16*q,0,-.125,0,sign*(.037+.29*q),-.46-.13*q,vary(-.08,.08),
          H,coral,1.55,.79,.69,2.09,.48,.018);
      }
    }
    if(wing){
      for(let j=0;j<integer(19);j++)star(.126,0,0,0,vary(-.033,.033),vary(-.46,.73),.1,W,H,1.64,.32,.74,3,.16);
    }else sphere(0,.02,0,.34,44,.56,H,third,1.41,.37,.88);
  }else if(type==='senrin'){
    // Small flowers are born on the parent trajectory, sequentially around
    // the shell. Their centres inherit the downward velocity of the carrier.
    const heads=density<.6?7:11,spin=rand()*tau;
    for(let j=0;j<heads;j++){
      const a=j*2.39996+spin,z=2*(j+.5)/heads-1,h=Math.sqrt(1-z*z);
      const dx=h*Math.cos(a),dy=h*Math.sin(a)+.245,at=.63+.29*(j%3)+.086*rand();
      const f=1-Math.exp(-2.73*at);
      star(0,0,0,0,dx,dy,z*.66,H,third,at+.082,.38,.89,2.73,.31);
      const start=stars.length;
      sphere(dx*f,dy*f-.155*at*at,z*.66*f,vary(.219,.343),density<.6?27:23,at,[tone,accent,third][j%3],W,1.19,.31,.77,3.09,.35);
      for(let k=start;k<stars.length;k++)stars[k].dy-=.088*at;
    }
    sphere(0,0,0,.421,46,.25,W,tone,1.28,.47,.76);
  }else if(type==='aster'||type==='peony5'){
    const starfish=type==='aster',phase=starfish?Math.PI*.5:rand()*tau;
    for(let l=0;l<2;l++){
      const n=integer(l?68:144);
      for(let i=0;i<n;i++){
        const q=(i+rand()*.74)*5/n,j=Math.floor(q),s=q-j,a=phase+tau*q/5;
        const radius=starfish?.465+.63*Math.abs(s*2-1)**1.57:.36+.694*(.5+.5*Math.cos(5*(a-phase)))**.45;
        const r=radius*(l?.64:1)*vary(.97,1.045);
        star(.26*l+.034*j,0,0,0,r*Math.cos(a),r*Math.sin(a)+.087,vary(-.075,.075),
          l?accent:tone,l?W:third,vary(1.37,2.01),starfish?.262:.49,.92,3.2,.19);
      }
    }
    sphere(0,0,0,.222,36,.51,H,W,1.22,.26,.87);
  }else if(type==='vows'||type==='eclipse'){
    const vows=type==='vows',n=integer(vows?93:145);
    const roll=vary(-.25,.25);
    for(const j of [-1,1])for(let i=0;i<n;i++){
      if(!vows&&j===1)break;
      const q=i/n,a=tau*q,cs=Math.cos(a),sn=Math.sin(a);
      const radius=(vows?.644:.916)*vary(.982,1.024);
      const u=radius*cs+(vows?j*.397:0),v=radius*sn+.126;
      star((j+1)*.123+.196*q,0,0,0,u-roll*v,v+u*roll,sn*.23+j*.114,
        vows?(j<0?tone:accent):i%5?ivory:H,j<0?third:W,vary(1.67,2.29),.223,.86,2.8,.121);
    }
    if(vows)sphere(0,.63,0,.151,42,.68,W,gold,.97,.36,.79);
    else{
      const k=integer(61);
      for(let i=0;i<k;i++){
        const a=tau*i/k;
        star(.26+.51*i/k,0,0,0,1.29*Math.cos(a),.29*Math.sin(a)+.43*Math.cos(a)+.1,
          .92*Math.sin(a),tone,accent,vary(.93,1.43),.159,.68,2.95,.17);
      }
    }
  }else if(type==='peacock'){
    const n=density<.6?11:15;
    for(let j=0;j<n;j++){
      const t=2*j/(n-1)-1,a=1.258*t,dx=1.316*Math.sin(a),dy=1.51*Math.cos(a);
      const start=.32*Math.abs(t),when=.69,f=1-Math.exp(-2.36*when);
      for(let i=0;i<integer(6);i++){
        const v=vary(.87,1.09);
        star(start+.05*rand(),0,-.61,0,dx*v,dy*v,vary(-.093,.093),i%3?T:tone,
          i%2?H:accent,1.55,1.09,i?.62:1.21,2.36,.266,.022);
      }
      sphere(dx*f,-.61+dy*f-.133*when*when,.064,.124,12,start+when,j%2?accent:third,W,.95,.262,.74);
    }
  }else if(type==='helix'){
    const n=integer(104),twist=vary(1.19,1.68),spin=tau*rand();
    for(let j=0;j<2;j++)for(let i=0;i<n;i++){
      const u=i/n,a=spin+tau*twist*u+Math.PI*j,cs=Math.cos(a),sn=Math.sin(a);
      star(u*1.232,cs*.492,-.96+1.78*u,sn*.55,.22*cs,.114,.23*sn,
        j?tone:accent,j?W:third,1.23,.32,.94,2.44,.42,.025);
    }
    sphere(0,.774,0,.383,56,1.21,third,H,1.11,.373,.84);
  }else if(type==='cascade'){
    // An aerial curtain sweeps across the sky with sparks that fan out,
    // then surrender to gravity at different times.
    const n=integer(213),dir=rand()<.5?-1:1;
    for(let i=0;i<n;i++){
      const t=2*i/n-1,x=1.176*t*dir;
      star(.396*(t+1)+.117*rand(),x,.401-.142*t*t,vary(-.247,.25),
        x*.157+vary(-.094,.094),vary(.046,.45),vary(-.19,.19),
        i%5?gold:tone,i%4?H:accent,vary(1.54,2.427),1.43,vary(.52,.91),2.53,.851,.027);
    }
  }else if(type==='swarm'||type==='fireflies'){
    const roaming=type==='swarm',n=integer(roaming?118:176);
    for(let i=0;i<n;i++){
      const a=2.39996*i,h=vary(.429,1.018),z=vary(-.654,.654),cs=h*Math.cos(a),sn=h*Math.sin(a);
      const at=vary(.45,1.19);
      star(.051*rand(),0,0,0,cs,sn+.169,z,i%3?H:tone,accent,at,.31,.74,2.59,.21);
      const d=1-Math.exp(-2.59*at),s=rand()*tau;
      star(at+vary(.04,.246),cs*d,(sn+.169)*d-.105*at*at,z*d,
        Math.cos(s)*(roaming?.396:.078),.13+.26*Math.sin(s),.194*Math.sin(a),i%3?tone:third,
        roaming?accent:H,vary(.95,1.67),roaming?.491:.124,.833,1.67,.42,roaming?.118:.013);
      stars.at(-1).twinkle=roaming?0:vary(7,13);
    }
  }else if(type==='fountain'){
    // Waterline mines. A row of low, independently timed fan-shaped jets
    // connects the side bouquets to the far bank below the dedication.
    const rays=integer(11);
    for(let k=-4;k<=4;k++){
      const a=.273*k;
      for(let i=0;i<rays;i++){
        const speed=vary(1.13,1.72)*(1-.018*Math.abs(k));
        star(.045*Math.abs(k)+rand()*.067,0,0,0,
          speed*Math.sin(a)*.9+vary(-.038,.038),speed*Math.cos(a),
          vary(-.15,.15),i%2?H:tone,i%5?third:accent,vary(.83,1.43),.85,i?.65:1.17,2.36,1.16,.018);
      }
    }
  }else if(type==='brocade'){
    sphere(0,0,0,1.073,143,0,[1,.44,.096],[1,.21,.024],2.38,1.09,1.02,2.18,.42);
    sphere(0,0,0,.67,68,.057,G,H,1.77,.79,.64,2.88,.49);
    sphere(0,0,0,.31,37,.17,tone||pick([W,P,T]),H,1.08,.29,.91);
  }else if(type==='clouds'){
    // Twice-changing peony with a delayed, differently coloured heart.
    sphere(0,0,0,1.008,108,0,tone,accent,1.62,.33,1.06);
    sphere(0,0,0,.61,64,.106,accent,tone,1.36,.37,.86);
    sphere(0,0,0,.29,33,.25,H,W,1.08,.2,.87);
  }else if(type==='rainbow'){
    // Seven fans trace a wide arch over the launching bank.
    for(let j=0;j<7;j++){
      const count=integer(29);
      for(let i=0;i<count;i++){
        const a=.195+(Math.PI-.39)*(i+rand())/count,r=1.71-.118*j+rand()*.037;
        star(j*.057+Math.abs(1.57-a)*.065,0,-.76,0,
          1.47*r*Math.cos(a),1.44*r*Math.sin(a),vary(-.28,.28),rainbow[j],rainbow[j],
          vary(1.63,2.21),.49,vary(.68,1.12),2.18,.6);
      }
    }
  }else if(type==='blueFalls'||type==='redFalls'){
    const total=integer(155),cold=type==='blueFalls';
    for(let i=0;i<total;i++){
      const a=i*tau/total,r=vary(.72,1.24),white=i%9===3;
      star(.16*(1+Math.cos(a))+.16*rand(),Math.cos(a)*.36,.15+rand()*.08,Math.sin(a)*.25,
       Math.cos(a)*r,.18+rand()*.22,Math.sin(a)*r*.48,
       white?W:tone,white?H:cold?[.018,.092,1]:[1,.012,.012],
       vary(1.52,2.48),1.39,vary(.69,1.24),2.68,.89,.012);
    }
    sphere(0,.15,0,.4,40,.04,W,tone,1.06,.53,.71);
  }else if(type==='jelly'){
    const total=integer(137);
    for(let i=0;i<total;i++){
      const a=i*2.4,lat=rand()**1.8,r=Math.sqrt(1-lat*lat)*.91;
      star(.085*rand(),0,.01,0,r*Math.cos(a),lat*.84+.125,r*Math.sin(a),
        tone,i%5?accent:W,vary(1.54,2.04),.48,.93,3.26,.22);
    }
    const n=integer(36);
    for(let i=0;i<n;i++){
      const a=i*tau/n;
      star(.083+.093*rand(),0,0,0,.54*Math.cos(a),-.24-.42*rand(),.55*Math.sin(a),
        accent,i%2?T:W,vary(1.67,2.24),1.69,.82,3.15,.37,.078);
    }
  }else if(type==='spiral'){
    const total=integer(121);
    for(let j=0;j<2;j++)for(let i=0;i<total;i++){
      const p=i/total,a=p*tau*2.66+j*Math.PI,r=.18+.46*Math.sin(p*Math.PI);
      star(1.78*p,Math.cos(a)*r,1.85*p-1.09,Math.sin(a)*r,
       .29*Math.cos(a),.13+rand()*.22,.29*Math.sin(a),j?T:P,j?B:G,vary(.54,1.06),.45,1.08,2.14,.8);
    }
    sphere(0,.61,0,.58,90,1.63,H,T,1.4,.6,.88);
  }else if(type==='saturn'||type==='love'||type==='lotus'){
    const spin=vary(-.48,.48),ring=type==='saturn',heart=type==='love';
    if(ring)sphere(0,0,0,.49,104,0,tone,W,1.55,.42,.86);
    const n=integer(ring?131:heart?164:207);
    for(let i=0;i<n;i++){
      const a=tau*(i+rand()*.79)/n,ca=Math.cos(a),sa=Math.sin(a);
      const ripple=vary(.967,1.043);
      if(heart){
        const inset=i%4===0?.72:1;
        const px=1.08*sa**3,py=(13*ca-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/15+.19;
        star(.13*Math.abs(sa),0,0,0,px*ripple*inset,py*ripple*inset,vary(-.115,.115),
          i%4?P:W,i%4?R:accent,vary(1.46,2.16),.32,.91,3.19,.153);
      }else if(ring){
        const radius=i%4===0?1.32:1.14;
        star(.53+rand()*.09,0,0,0,(ca-spin*sa*.28)*radius*ripple,(sa*.34+spin*ca)*radius,
          sa*radius*.84,i%4?H:W,i%4?accent:W,vary(1.33,1.97),.34,.98,3.48,.28);
      }else{
        const l=i%3,p=.22+.79*Math.pow(.5+.5*Math.cos(9*a+l*.56),.54);
        const r=(1.18-l*.19)*p*ripple;
        star(l*.31+rand()*.1,0,-.15,0,r*ca,r*sa+.24+l*.085,l*.29-.32,
          l===1?H:l?accent:tone,l?P:H,vary(1.36,2.05),.59,.92,2.87,.26);
      }
    }
    if(!ring&&!heart)sphere(0,.16,0,.23,38,.71,W,G,.73,.31,.88);
  }else if(type==='cross'||type==='pearls'||type==='snow'){
    // Branches start exactly on the ballistic path of the parent. Preserve
    // a fraction of the parent's velocity at the second break.
    const snow=type==='snow',pearls=type==='pearls',n=snow?12:pearls?9:17,phase=rand()*tau;
    for(let i=0;i<n;i++){
      const a=tau*i/n+phase,ca=Math.cos(a),sa=Math.sin(a);
      const r=snow?(i%2?.63:1.02):vary(.68,1.13);
      const dx=r*ca,dy=r*sa+.12,dz=vary(-.39,.39);
      const when=splitAt[type]+vary(-.068,.127),f=1-Math.exp(-2.82*when);
      const x=dx*f,y=dy*f-.158*when*when,z=dz*f;
      const color=snow?W:i%2?tone:accent;
      star(0,0,0,0,dx,dy,dz,color,H,when+.06,.66,1.4,2.82,.316);
      if(pearls){
        sphere(x,y,z,vary(.168,.279),34,when,color,i%2?G:W,1.26,.46,.79,3.2,.46);
      }else{
        const forks=snow?6:4;
        for(let k=0;k<forks;k++){
          const b=a+tau*k/forks+.58,u=Math.cos(b),v=Math.sin(b);
          for(let s=0;s<(density<.6?1:3);s++){
            const d=(snow?.244:.376)*vary(.82,1.13);
            star(when+rand()*.04,x,y,z,u*d+dx*(1-f),v*d+dy*(1-f)-.076,s*.024,
              W,snow?T:color,vary(.86,1.29),.74,s?.56:1.02,2.76,.57);
          }
        }
      }
    }
    sphere(0,0,0,.35,62,.11,H,accent,.91,.39,.69);
  }else if(type==='silk'||type==='ghost'||type==='iris'){
    const silk=type==='silk',ghost=type==='ghost';
    const n=integer(silk?217:186);
    for(let i=0;i<n;i++){
      const a=2.39996*i,ca=Math.cos(a),sa=Math.sin(a);
      const z=vary(-.93,.93),r=Math.sqrt(1-z*z)*vary(.92,1.13);
      if(silk){
        const h=vary(.17,1.28);
        star(rand()*.113,0,0,0,r*ca,h,r*sa,H,i%7?G:W,vary(2.13,2.91),1.64,
          vary(.49,.98),1.99,.72,.023);
      }else if(ghost){
        // An outward chase appears to vanish then blooms back into colour.
        const wait=.97+.22*(1+ca);
        star(.04*rand(),0,0,0,r*ca,r*sa,z,H,W,.46,.46,.8,2.39,.22);
        star(wait,.78*r*ca,.78*r*sa-.09,.78*z,.39*r*ca,.39*r*sa+.06,.39*z,
          i%3?tone:accent,W,vary(.69,1.21),.218,.98,2.11,.4);
      }else{
        const side=Math.sin(a+.4*z);
        star(.06*rand(),0,0,0,ca*r,sa*r,z,side<0?tone:accent,side<0?W:H,
          vary(1.52,2.33),.768,.85,2.78,.349);
      }
    }
    if(!silk&&!ghost){
      sphere(0,0,0,.68,108,.36,H,P,1.41,.48,.84);
      sphere(0,0,0,.412,76,.815,W,T,1.17,.32,.89);
    }
  }else if(type==='comet'){
    const n=integer(21);
    for(let j=-5;j<=5;j++){
      const a=j*.226,p=Math.cos(a),q=Math.sin(a);
      for(let i=0;i<n;i++){
        const d=vary(1.42,1.92);
        star(.039*(j+5)+rand()*.1,.046*j,-.84,vary(-.18,.18),
          d*q*.87+vary(-.034,.034),d*p,.093*Math.sin(i),i%3?H:W,j%2?G:tone,
          vary(1.1,1.94),1.23,i?.67:1.65,2.13,.52,.016);
      }
    }

  }else{
    const palm=type==='palm',tree=type==='tree',n=palm?14:12;
    const start=palm?-.48:-.82;
    if(!palm){
      // The trunk rises first. Smaller showers open below the crown.
      const boughs=integer(34);
      for(let i=0;i<boughs;i++){
        star(rand()*.23,0,-1.57,0,vary(-.056,.056),vary(.92,1.52),vary(-.08,.08),
          G,tree?J:H,vary(.88,1.61),1.32,vary(.48,.95),3.32,.2,.023);
      }
    }
    for(let j=0;j<n;j++){
      const a=j*2.39996+rand()*.23,h=(j+rand()*.67)/n,
        r=(.58+.64*Math.sin(Math.PI*h))*vary(.86,1.11),
        x=r*Math.cos(a),z=.69*r*Math.sin(a),y=(palm?.38:.41)+h*(palm?1.19:1.29);
      const at=(palm?.08:.64)*h;
      const m=integer(palm?13:8);
      for(let i=0;i<m;i++){
        const k=vary(.76,1.15);
        star(at+.081*rand(),0,start,0,k*x+vary(-.069,.069),k*y,k*z,
          i%3?G:H,palm?G:tone,vary(1.21,1.91),palm?1.32:1.06,i===0?1.22:.62,2.21,.56,.016);
      }
      const q=1-Math.exp(-2.21*.85);
      sphere(x*q,start+y*q-.16,z*q,palm?.18:tree?.345:.31,palm?17:32,at+.8,
        tree?pick([J,T,H]):palm?G:pick([tone,P,W]),palm?W:tree?T:accent,palm?.93:1.27,.5,.86,3.4,.42);
    }
  }
  return stars;
}
