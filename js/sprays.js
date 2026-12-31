import * as THREE from 'three';

// Top row: three broadleaf forks. Lower row: six slender hanging shoots.
// Normalised byte codes leave 0 for wood and 255 for folded geometry.
// The shadow and the visible crown must use the same cutout coordinates.
export const twigUV=`
  vec2 twigUV(vec2 p,float code){
    if(code>.79){
      float i=clamp(floor((code*255.-201.)/7.),0.,5.);
      return (vec2(i,0.)+p)*vec2(1./6.,.5);
    }
    return (vec2(floor(code*4.),1.)+p)*vec2(1./3.,.5);
  }
`;
// R holds blade relief, low G/B leaflet tilt, high G/B flowers or wood.
let atlas;
export function twigAtlas(){
  if(atlas)return atlas;
  const canvas=document.createElement('canvas');
  canvas.width=3072;canvas.height=2048;
  const c=canvas.getContext('2d');
  let seed=129;
  const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  c.scale(4,4);
  const {sin,cos,PI}=Math;
  function leaf(x,y,a,len,wide){
    // Constrain the tip before drawing instead of clipping a spray to a rectangle.
    const dx=cos(a),dy=sin(a);
    len=Math.min(len,(dx<0?x-6:250-x)/(Math.abs(dx)+.001),(dy<0?y-5:250-y)/(Math.abs(dy)+.001));
    if(len<6)return;
    c.save();c.translate(x,y);c.rotate(a);
    const bend=wide*(rand()-.5)*1.61;
    const light=105+rand()*139;
    for(const s of [-1,1]){
      const w=s*wide*(.69+.49*rand());
      c.beginPath();c.moveTo(0,0);
      c.bezierCurveTo(.27*len,w,.57*len,w+bend*.67,len,bend);
      c.quadraticCurveTo(len*.58,bend*.25,0,0);
      const nx=55+dx*16-s*dy*31,ny=55-dy*16-s*dx*31;
      c.fillStyle='rgb('+light*(s===1?.88:1)+','+ny+','+nx+')';c.fill();
      if(wide>4.8){
        c.strokeStyle='rgba(229,55,55,.41)';c.lineWidth=.49;
        for(let i=1;i<5;i++){
          const t=i*.144;
          c.beginPath();c.moveTo(t*len,bend*t*t);
          c.quadraticCurveTo((t+.083)*len,bend*t*t+.23*w,(t+.19)*len,bend*t+.52*w*sin(t*3.65));c.stroke();
        }
      }
    }
    c.strokeStyle='rgba(255,55,55,.49)';c.lineWidth=.63;
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(.56*len,bend*.25,len,bend);c.stroke();
    c.restore();
  }
  function flower(x,y){
    c.save();c.translate(x,y);c.rotate(rand()*6.28);
    for(let i=0;i<5;i++){
      c.rotate(1.257);
      c.fillStyle='rgb('+(132+rand()*120)+',255,0)';
      c.beginPath();c.ellipse(0,4,3.9,5.3,.16,0,6.284);c.fill();
    }
    c.fillStyle='rgb(68,255,0)';c.beginPath();c.arc(0,0,2,0,6.284);c.fill();
    c.restore();
  }
  for(let j=0;j<9;j++){
    c.save();
    const willow=j>=3;
    if(willow){c.translate((j-3)*128,256);c.scale(.5,1)}
    else c.translate(j*256,0);
    c.beginPath();c.rect(3,3,250,250);c.clip();
    function twig(x,y,X,Y,width){
      c.strokeStyle='rgb(0,0,190)';c.lineWidth=width;c.lineCap='round';
      const bow=.14*sin(x*.91+y*.47);
      c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo((X+x)*.5-(Y-y)*bow,(Y+y)*.5+(X-x)*bow,X,Y);c.stroke();
    }
    if(willow){
      // Vary the bare intervals, point of division and weight of the
      // lateral shoot. Keep all stems attached at the base of the tile.
      const i=j-3,hand=i%2?1:-1;
      function runner(x,y,end,n,reach,main){
        const X=x,Y=y,arc=rand()*3.1;
        for(let k=1;k<=n;k++){
          const t=k/n,side=k%2?hand:-hand;
          const px=X+reach*t*(2.-t)+t*9*sin(arc+6*t);
          const py=Y+(end-Y)*t;
          twig(x,y,px,py,(main?3.1:2.2)*(1-.69*t));
          x=px;y=py;
          if(main&&k===[3,5,2,4,6,3][i]&&i!==2)
            runner(x,y,Math.min(y-21,[87,43,0,108,64,42][i]),i===3?5:9,hand*(44+19*rand()),false);
          if(k<n&&((i===2&&k<4)||rand()<.11+.07*sin(k*.91+i)))continue;
          const angle=-PI*.5+side*(.61+1.02*rand())*(1.-.47*t);
          const len=(main?37:32)*(.68+.59*rand())*(1.-.21*t);
          leaf(x,y,angle,len,3.2+2.6*rand());
          if(rand()<.54)leaf(x-side*1.5,y+3,-PI*.5-side*(.38+.67*rand()),len*.87,3.8);
          if(k===n)leaf(x,y,-PI*.5+.15*side,35,4.4);
        }
      }
      runner(128,253,31+9*rand(),[16,19,14,17,13,21][i],-hand*(13+22*rand()),true);
      c.restore();
      continue;
    }
    let x=128,y=253;
    const steps=9+j;
    const arc=rand()*13;
    for(let i=0;i<steps;i++){
      const side=i%2?1:-1,t=(i+.61+.36*rand())/steps;
      const X=128+sin(4.3*t+arc)*t*32,Y=253-t*205;
      twig(x,y,X,Y,4.5*(1-.78*t));
      const reach=82*(.36+.73*sin(PI*(.08+.86*t)))*(.59+.47*rand());
      let px=X,py=Y;
      const n=5+Math.floor(rand()*3),lift=24+rand()*24;
      const bloom=j===2&&rand()<.66;
      for(let k=1;k<=n;k++){
        const f=k/n,x1=X+side*reach*(f+.086*sin(PI*f)),y1=Y-lift*f*(.46+.54*f);
        twig(px,py,x1,y1,1.83-1.07*f);
        const angle=Math.atan2(y1-py,x1-px);
        const spread=k===n?.12:(k%2===0?-1:1)*(.63+.55*rand());
        leaf(x1,y1,angle+spread,14+rand()*20,5+rand()*6.9);
        if(k>1)leaf(x1,y1,angle-spread*.81,9+rand()*19,4+rand()*5);
        if(bloom&&k>n-3&&y1>12)flower(x1,y1);
        else if(j===1&&rand()<.055)flower(x1,y1);
        px=x1;py=y1;
      }
      if(i===steps-1)leaf(X,Y,-1.54,36,9);
      x=X;y=Y;
    }
    c.restore();
  }
  atlas=new THREE.CanvasTexture(canvas);
  atlas.anisotropy=4;
  return atlas;
}
