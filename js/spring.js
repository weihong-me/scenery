import * as THREE from 'three';

// A transparent strip over the lake. Draw at a bounded resolution and frame rate.
export function springLife(disposables) {
  const canvas=document.createElement('canvas');
  const c=canvas.getContext('2d');
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.generateMipmaps=false;
  texture.minFilter=THREE.LinearFilter;
  disposables.push(texture);
  let last=-1;
  const {sin,cos,PI}=Math;
  function oval(x,y,w,h,color,angle=0) {
    c.fillStyle=color;
    c.beginPath();
    c.ellipse(x,y,w,h,angle,0,2*PI);
    c.fill();
  }
  function shape(path,color) {
    c.fillStyle=color;
    c.fill(new Path2D(path));
  }
  function skiff() {
    shape('M-63 -13 Q-35 -7 18 -9 L62 -15 L47 -2 Q0 3 -51 -1Z','#432b1e');
    shape('M-59 -12 Q-13 -5 58 -14 L50 -10 Q-9 -3 -55 -9Z','#c58c50');
    const shade=c.createLinearGradient(0,-35,0,-9);
    shade.addColorStop(0,'#ffdf94');
    shade.addColorStop(.45,'#bd823d');
    shade.addColorStop(1,'#875125');
    shape('M-31 -10 Q-31 -34 -20 -34 L14 -34 Q25 -34 25 -10Z',shade);
    for(let k=-18;k<15;k+=4) shape('M'+k+' -34 q-8 0 -9 24 h1 q1 -21 8 -24','#69432480');
    shape('M-29 -11 L21 -11 L21 -9 L-29 -9Z','#50311e');
    shape('M-49 -9 L-36 -27 L-35 -27 L-47 -9Z','#573c23');
    shape('M-47 -8 L-35 -9 L-33 -8 L-47 -7Z','#ecae66');
    c.save();c.beginPath();c.rect(-40,-39,70,29);c.clip();
    oval(15,-11,10,23,'#dda05c');
    oval(15,-10,8,21,'#36281f');c.restore();
  }
  function boat(x,y,t) {
    c.save();
    c.translate(x,y+sin(t*1.7)*.95);
    c.scale(.84,.84);
    oval(0,0,72,3,'#17494180');
    c.save();
    c.scale(1,-.58);
    c.globalAlpha=.26;
    skiff();
    c.restore();
    for(let k=0;k<13;k++) oval(56*sin(k*42+t*.62),k*1.6,8+6*sin(k*15),.68,'#cbffef99');
    c.rotate(.018*sin(t*1.11));
    skiff();
    c.restore();
  }
  function crane(x,y,t,size) {
    c.save();c.translate(x,y);c.scale(size,size);
    const flap=sin(t*4.3);
    for(const side of [-1,1]) {
      const tip=-22*flap+side*7;
      c.save();c.transform(1,0,-.31*side,1,0,0);
      c.beginPath();c.moveTo(5,0);
      c.quadraticCurveTo(0,tip*.55-5,-15,tip);
      c.quadraticCurveTo(-7,tip*.42+3,-5,1);
      c.fillStyle=side<0?'#c8d7dd':'#fffef6';c.fill();
      c.beginPath();c.moveTo(-15,tip);c.lineTo(-9,tip*.69-1);
      c.lineTo(-10,tip*.6+1);c.fillStyle='#273341';c.fill();
      c.restore();
    }
    shape('M-5 0 L-26 3 L-4 2 L8 0 L24 -3 L33 -3 L24 -5 L6 -2Z','#243846');
    oval(0,0,10,3,'#fffdf3',-.1);
    oval(22,-5,2,1,'#ae4031');
    c.restore();
  }
  function update(t,aspect) {
    if(t-last<1/24) return;
    last=t;
    const w=Math.round(Math.max(.55,Math.min(2.5,aspect))*800);
    const scale=Math.min(1.18,1152/w);
    if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(512*scale)){
      canvas.width=Math.round(w*scale);canvas.height=Math.round(512*scale);
    }
    c.setTransform(scale,0,0,scale,0,0);
    c.clearRect(0,0,w+2,514);
    boat(w*(.165+.053*sin(t*.095)),401+4*sin(t*.22),t);
    for(let i=0;i<3;i++){
      const x=((t*.042+.39)%1)*(w+240)-120-i*44;
      crane(x,151+21*sin(t*.32)+i*16,t+.24*i,.84-i*.11);
    }
    for(let i=0;i<5;i++){
      c.save();
      c.translate(w*(i%2?.88:.09)+37*cos(t*.82+i*23),400+46*sin(t*.57+i*19)+8*cos(t*2+i));
      c.rotate(.6*sin(t+i));
      const a=.22+.78*Math.abs(sin(t*12+i));
      for(const side of [-1,1]){
        oval(side*4*a,-2,4*a,6,'#492f29',side*.4);
        oval(side*4*a,-2,3*a,5,i%2?'#ffe281':'#9defff',side*.4);
        oval(side*3*a,4,2.6*a,3,'#ffe4a8');
      }
      c.restore();
    }
    texture.needsUpdate=true;
  }
  return {texture,update};
}
