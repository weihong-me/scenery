import {craft} from './craft.js';
import {bridgePlan,quayPlan,crownAt,setQuayTransform} from './quay-plan.js';
// Single batched stone arch. Its opening, intrados and parapets cast their
// own silhouettes in the water. All dimensions are in metres.
export function moonBridge(b){
  const span=4.45,width=1.28;
  const arc=(x,r)=>Math.sqrt(Math.max(0,r*r-x*x))*.69;
  const {half,step}=bridgePlan,top=crownAt;
  for(let j=0;j<2*half;j++){
    const x=(j-half)*step,y=x+step;
    const h=top(x),k=top(y);
    const stone=[0x86877d,0x9a978b,0x83827a,0x989888,0x888880][j%5];
    const f=arc(x,span),g=arc(y,span);
    b.quad([x,h,-width],[y,k,-width],[y,k,width],[x,h,width],0xbabab2);
    b.quad([x,f,-width],[y,g,-width],[y,g,width],[x,f,width],0x454945);
    for(const sign of [-1,1]){
      const z=width*sign;
      b.quad([x,f,z],[y,g,z],[y,k,z],[x,h,z],stone,.85);
      b.quad([x,f,z+.013*sign],[y,g,z+.013*sign],[y,g+.24,z+.013*sign],[x,f+.24,z+.013*sign],0xb0afa7,.7+.25*Math.cos(j*3));
      b.quad([x,h-.112,z+.02*sign],[y,k-.112,z+.02*sign],[y,k,z+.02*sign],[x,h,z+.02*sign],0xc9c8bd);
      b.quad([x,h+.42,z],[y,k+.42,z],[y,k+.51,z],[x,h+.51,z],0xc7c8be);
      const tx=.5*(x+y);
      b.drift(tx,.5*(h+k)+.51,z,step,.092,(k-h)/step,.056);
      // Recessed stone kick rail and drip groove below the parapet.
      b.quad([x,h+.009,z],[y,k+.009,z],[y,k+.088,z],[x,h+.088,z],0x746e60);
      b.quad([x,h-.13,z+.022*sign],[y,k-.13,z+.022*sign],[y,k-.108,z+.022*sign],[x,h-.108,z+.022*sign],0x574c42);
      if(j>0&&j<35){
        b.box(tx,top(tx)+.02,z,.061,.39,.079,0x82817a);
        b.box(tx,top(tx)+.28,z,.093,.075,.094,0xaaa496);
      }
      if(j%2===0){
        b.box(x,h,z,.14,.67,.15,0xabaca7);
        b.box(x,h+.67,z,.18,.09,.18,0xcac8be);
        if(j%8!==2)b.drift(x,h+.76,z,.18,.18);
        if(j%8===2){
          b.box(x,h+.76,z,.16,.255,.16,0xff9d46,2.8);
          b.box(x,h+1.015,z,.24,.047,.24,0x594532);
          b.box(x,h+1.062,z,.11,.068,.11,0x634a34);
          b.drift(x,h+1.13,z,.11,.11);
          for(const s of [-1,1])b.box(x+s*.081,h+.76,z,.023,.26,.18,0x604737);
        }
      }
    }
  }
  // Cut individual arch stones along the true ellipse. Vary the
  // projection and inset each joint a few millimetres.
  for(let i=0;i<41;i++){
    const q=(i+.017)*Math.PI/41,r=(i+.983)*Math.PI/41;
    const rise=i===20?.425:.245+.033*Math.cos(i*1.5);
    for(const sign of [-1,1]){
      const p=(t,d,lip)=>[(span+d)*Math.cos(t),.69*(span+d)*Math.sin(t),sign*(width+lip)];
      const shade=i===20?0xc4bbaa:i%3===0?0x9b9789:0xa9a699;
      b.quad(p(q,0,.087),p(r,0,.087),p(r,rise,.087),p(q,rise,.087),shade);
      b.quad(p(q,0,0),p(r,0,0),p(r,0,.087),p(q,0,.087),0x4a504c);
      b.quad(p(q,rise,.087),p(r,rise,.087),p(r,rise,.01),p(q,rise,.01),0x7a786b);
    }
  }
  for(const sign of [-1,1]){
    b.box(sign*9.25,0,0,2.1,.72,2.84,0x736f63);
    b.box(sign*10.45,0,-7,1.68,.63,16.8,0x746f67);
    b.box(sign*10.45,.63,-7,1.79,.085,16.8,0xacaba4);
  }
  const bridge=b.mesh();
  bridge.name='Moon bridge';
  setQuayTransform(bridge);
  return bridge;
}

// Landing and a canvas tea shelter, seen in silhouette below the old span.
export function landing(b){
  for(let j=0;j<44;j++){
    b.box((j-22)*.18,.37,0,.175,.095,2.36+.06*Math.cos(j*4),0x795440,.75+.22*Math.sin(4*j));
  }
  for(const z of [-1,1]){
    b.box(0,.23,z,8,.16,.15,0x44332b);
    for(let i=-3;i<=3;i++){
      const x=i*1.244;
      b.box(x,-.32,z,.139,1.06+.06*Math.cos(i),.17,0x32241a);
      for(let j=0;j<4;j++)b.box(x,.51+j*.034,z,.148,.027,.18,0x966841);
    }
  }
  for(let j=0;j<7;j++)b.box(2.67,.37-j*.068,1.35+.22*j,1.65,.085,.228,0x594437);
  for(const x of [-3.18,.48])for(const z of [-.86,.87])b.box(x,.43,z,.074,2.05,.084,0x6a402a);
  b.box(-1.39,2.644,0,4.36,.074,.081,0x3e2922);
  b.box(-1.34,.45,.45,3.6,.72,.57,0x563525);
  b.box(-1.34,1.17,.45,3.76,.076,.72,0x9e724d);
  for(let j=0;j<24;j++){
    const x=-3.55+j*.184;
    const sag=x=>.038*Math.cos(12*x)+.034*x*(x+2.7);
    for(const z of [-1,1]){
      const v=(u,k)=>[u,2.81-.48*k+.55*sag(u)-.073*Math.sin(k*Math.PI),1.32*z*k];
      const hue=j%4===0?0xa56e4f:0x89432d;
      for(let k=0;k<4;k++)b.quad(v(x,k/4),v(x+.184,k/4),v(x+.184,(k+1)/4),v(x,(k+1)/4),hue,1.14-.12*k);
      b.quad(v(x,1),v(x+.184,1),[x+.184,2.207+.72*sag(x+.184),1.32*z],[x,2.207+.72*sag(x),1.32*z],hue);
    }
    if(j%7===0){
      // Brass-banded paper lanterns, with a cord reaching the rafter.
      b.box(x,2.05,1,.012,.329,.012,0x654327);
      const ring=(i,y,r)=>[x+Math.sin(i*Math.PI/6)*r,y,1+Math.cos(i*Math.PI/6)*r];
      const profile=[[1.83,.043],[1.859,.05],[1.876,.069],[1.931,.079],[2.024,.066],[2.043,.039],[2.057,.034]];
      for(let j=1;j<profile.length;j++)for(let i=0;i<12;i++)
        b.quad(ring(i,...profile[j-1]),ring(i+1,...profile[j-1]),ring(i+1,...profile[j]),ring(i,...profile[j]),
          j===1||j===6?0x4d2a1e:0xffc37e,j===1||j===6?1:1.66+.12*Math.cos(i*8));
    }
  }
  // The old shelter occupied the same space as the bridge. A gangway
  // now connects the far landing to a separate counter on the water.
  const access=-10.03*bridgePlan.scale-quayPlan.x;
  for(let j=0;j<14;j++){
    const t=j/13;
    b.box(access,.501-.093*t,-2.521+.108*j,1.24,.057,.106,0x785640,.83+.13*Math.cos(1.6*j));
  }
  for(const s of [-1,1]){
    b.box(access+s*.47,.309,-1.76,.102,.08,1.64,0x433429);
    for(let j=0;j<4;j++)b.box(access+s*.55,.451,-2.39+.38*j,.071,.49-.022*j,.078,0x65472e);
  }
  // Timber aprons, contrasting panels, service trays and a tiered tea shelf.
  for(let j=0;j<7;j++){
    const x=-2.86+j*.502;
    b.box(x,.531,.757,.442,.492,.038,j===1||j===5?0x744731:0x633f2b);
    b.box(x,.567,.781,.382,.413,.019,0x47291f);
  }
  for(const h of [.483,.758,1.045])b.box(-1.323,h,.802,3.609,.034,.046,0x8a5d3a);
  for(const x of [-2.82,-2.11,-.19]){
    b.box(x,1.246,.48,.38,.032,.292,0x351f1c);
    for(const dx of [-.073,.072]){
      craft(b.quad,'cup',x+dx,1.278,.508+.03*Math.sin(x*9+dx*5),0,1.03);
    }
  }
  craft(b.quad,'pot',-1.699,1.246,.49,-.41,1.31);
  craft(b.quad,'pot',-.548,1.246,.51,2.69,.98);
  for(const s of [-1,1])for(const x of [-3.18,.48])craft(b.quad,'corbel',x,2.041,s*.86,0,.89);
  b.box(-2.62,.472,-.662,.84,.872,.232,0x513225);
  for(const h of [1.35,1.592,1.834]){
    b.box(-2.62,h,-.687,.89,.033,.29,0x815236);
    if(h<1.8)for(let k=0;k<4;k++)craft(b.quad,'canister',-2.91+k*.196,h+.033,-.663,0,.96,.92+.19*Math.cos(k*8+h*18),.96,.91+.26*Math.sin(k*5+h*4));
  }
  for(const x of [-3.026,-2.243])b.box(x,1.344,-.703,.053,.501,.04,0x553526);
  // Backing and posts of a rolled bamboo sun shade.
  for(let j=0;j<26;j++)b.box(-3.09+j*.135,1.77+.036*Math.cos(.43*j),-.87,.131,.613,.026,0x986a41,.77+.116*Math.sin(4*j));
  for(const x of [-3.18,.48]){
    b.box(x,2.326,0,.096,.087,2.01,0x402a21);
    b.box(x,2.462,0,.096,.276,.101,0x513323);
  }
  const m=b.mesh();
  m.name='Tea landing';
  setQuayTransform(m,true);
  return m;
}



