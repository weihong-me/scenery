// Screen layer for droplets and leaves passing in front of the vehicle.
export function precipitation(){
  const canvas=document.getElementById('precipitation');
  const seeds=Array.from({length:850},()=>[Math.random(),Math.random(),Math.random(),Math.random()*6.28]);
  // Soft defocus for flakes close to the lens. Reuse one feathered sprite.
  const flake=document.createElement('canvas');
  flake.width=flake.height=32;
  const ctx=flake.getContext('2d');
  const gradient=ctx.createRadialGradient(16,16,0,16,16,16);
  gradient.addColorStop(0,'rgba(245,250,255,.94)');
  gradient.addColorStop(.33,'rgba(238,246,255,.68)');
  gradient.addColorStop(1,'rgba(210,229,255,0)');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,32,32);
  let prev=0;
  return (t,c,output,renderRatio=1.75)=>{
    const g=output||canvas.getContext("2d");
    const rain=c && ['rain','storm'].includes(c.weather),snow=c?.weather==='snow';
    const leaves=c && ['autumn','spring'].includes(c.season);
    const w=innerWidth,h=innerHeight;
    if(!output){
      canvas.hidden=!(rain||snow||leaves);
      if(canvas.hidden||t-prev<1/(c.eco?18:35))return;
      prev=t;
      const ratio=Math.min(renderRatio,devicePixelRatio||1,c.eco?1:1.75,Math.sqrt(3600000/(w*h)));
      const W=Math.round(w*ratio),H=Math.round(h*ratio);
      if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
      g.setTransform(W/w,0,0,H/h,0,0);
      g.clearRect(0,0,w,h);
    }
    const scale=Math.min(1.55,Math.max(.72,w*h/920000))*(c.eco ? .66:1);
    const amount=Math.min(seeds.length,Math.round((rain?(c.weather==='storm'?850:430):snow?540:0)*scale));
    const fall=leaves&&!snow?50:0;
    for(let i=0;i<amount+fall;i++){
      const [a,b,z,p]=seeds[i%seeds.length];
      const leaf=i>=amount;
      const speed=leaf?.048:snow?.082:1.18;
      const y=(b+t*speed*(.45+z))%1;
      const wind=leaf?.053:snow?.026:.004;
      const x=(a+2-y*(rain&&!leaf?.15:.04)+wind*Math.sin(t*(1+z)+p))%1;
      // Fade foreground particles as they cross the car, avoiding hard cut-outs.
      const mask=Math.max(0,Math.min(1,(x-.16)*12,(.84-x)*12,(y-.36)*12,(.88-y)*12));
      const alpha=1-mask*(z<.64?.94:.49);
      const drift=leaf?Math.sin(p+t*1.03)*.006:0;
      if(rain&&!leaf){
        const len=5+16*z;
        g.strokeStyle='rgba(195,223,253,'+(alpha*(.055+.19*z))+')';
        g.lineWidth=.45+.65*z;
        g.beginPath();g.moveTo(x*w,y*h);g.lineTo(x*w-len*.15,y*h+len);g.stroke();
        const ring=(b*7+t*(.78+a*.52))%1;
        if(i<76&&(a<.18||a>.82||b>.64)){
          const strength=(1-ring)*Math.min(1,ring*7);
          g.lineWidth=.72;g.strokeStyle='rgba(195,223,253,'+(.34*strength)+')';
          g.beginPath();g.ellipse(w*a,h*(.62+.38*b),2+ring*10,ring*2,0,0,6.29);g.stroke();
        }
      }else{
        g.save();g.translate(w*x,h*(y+drift));
        if(leaf){
          g.rotate(t*1.8+p);g.scale(.22+.78*Math.abs(Math.sin(p+2*t)),1);
          const s=3+7*z;
          const pink=c.season==='spring';
          const tint=g.createLinearGradient(-s,0,s,s*.4);
          tint.addColorStop(0,pink?'#ffdce8':i%3?'#ffe094':'#f6be56');
          tint.addColorStop(.55,pink?'#fc99b3':i%3?'#d67418':'#f5931e');
          tint.addColorStop(1,pink?'#c8577a':'#983419');
          g.fillStyle=tint;g.globalAlpha=alpha*(.46+.47*z)*(c.night?.72:1);
          g.beginPath();g.moveTo(-s,0);
          if(pink){
            g.bezierCurveTo(.4*s,-s,1.2*s,-.48*s,.7*s,0);
            g.bezierCurveTo(1.3*s,.34*s,.28*s,.95*s,-s,0);
          }else{
            g.quadraticCurveTo(-.25*s,-s,s,-.12*s);g.quadraticCurveTo(.35*s,.81*s,-s,0);
          }
          g.fill();
          g.strokeStyle='#71350b66';g.lineWidth=.6;
          g.beginPath();g.moveTo(-s,0);g.lineTo(s*.62,-s*.08);g.stroke();
        }else{
          const near=z>.91;
          const r=(near?4+5*(z-.91)/.09:.88+z*z*2.3)*Math.min(1.45,h/680);
          g.globalAlpha=alpha*(near ? .31:.79)*(.85+.15*Math.sin(t*1.1+p));
          g.drawImage(flake,-r,-r*1.1,2*r,2.2*r);
        }
        g.restore();
      }
    }
  };
}