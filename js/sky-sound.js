// All sounds are edited Sound recordings. A late buffer joins at its current
// offset; never restart the show, duplicate the bed, or replay missed hits.
export class SkySound {
  constructor(stage){
    this.stage=stage;this.ctx=stage.ctx;
    this.stats={tracks:0,reports:0,passes:0,seeks:0,peak:0};
    this.sounds=new Set();
    this.bed=stage.m.music;
  }
  fade(out,volume,tau=.28){
    const gain=out.gain,now=this.ctx.currentTime;
    gain.cancelScheduledValues(now);gain.setTargetAtTime(volume,now,tau);
  }
  assets(add){
    const s=this.stage,p=this.program;
    if(!p||s.e.wish)return;
    const request=k=>add('show-'+k,'./assets/'+(['ember','jade','silkroad','orbitals','hearth','polar','spray','salvo'].includes(k)?'sky154/':'sky153/')+k+'.bank',32000);
    if(s.e.levels[0])request(p.track);
    if(s.e.levels[1]){
      request(p.city?'cityfx':'pearl');request('arc');request('spray');request('salvo');
    }
  }
  buffer(name){return this.stage.files.get('show-'+name)?.buffer}
  release(){
    if(this.track){
      this.fade(this.track.out,0,.09);
      this.track.source.stop(this.ctx.currentTime+.53);this.track=null;
      this.fade(this.stage.music,this.stage.e.wish?.1:1,.72);
    }
  }
  stop(){
    this.release();
    for(const v of this.sounds){
      this.fade(v.out,0,.026);v.src.stop(this.ctx.currentTime+.14);
    }
    this.sounds.clear();this.program=null;
  }
  clock(program){
    if(this.track&&program===this.program&&this.ctx.state==='running')return this.ctx.currentTime-this.track.at;
  }
  sync(f){
    const s=this.stage;
    const p=f?.active&&f.time<54&&!s.e.wish?f.program:null;
    if(this.program!==p){
      this.stop();this.program=p;this.pass=0;this.last=this.liftTime=-Infinity;this.lastGroup=-1;
      s.cache();
    }
    if(!p||s.dead||s.hidden)return;
    const ctx=this.ctx,t=f.time,now=ctx.currentTime;
    if(!s.e.levels[0]||(!f.visible&&!this.track)||t>=53.8)this.release();
    else{
      const buf=this.buffer(p.track);
      if(this.track&&Math.abs(now-this.track.at-t)>.24){this.stats.seeks++;this.release()}
      if(!this.track&&buf&&t<buf.duration-.55){
        const source=ctx.createBufferSource(),out=ctx.createGain();
        source.buffer=buf;source.connect(out);out.connect(this.bed);
        out.gain.value=0;source.start(now,t);this.fade(out,p.late?.54:1.06,.43);
        this.fade(s.music,.018,.28);
        this.track={source,out,at:now-t};this.stats.tracks++;
        source.onended=()=>{source.disconnect();out.disconnect()};
      }
      if(this.track){
        this.stats.skew=Math.round((now-this.track.at-t)*1000);
        if(now>(this.duckAt||0)){this.fade(s.music,.018);this.duckAt=now+.36}
      }
    }
    if(!s.e.levels[1]||!f.visible)return;
    if(this.pass<p.transition.length){
      const at=p.transition[this.pass]+.32;
      if(t>at+(this.pass?1.5:6.2))this.pass++;
      else if(t>=at&&this.buffer('arc')){
        const odd=this.pass%2;
        this.stats.passes++;
        this.play('arc',odd?9.91:.08,odd?4.35:8.78,odd?.112:.038,(odd?1:-1)*.49,0,true);
        this.pass++;
      }
    }
  }
  play(bank,offset,length,gain,x,delay,move=false){
    const ctx=this.ctx,t=ctx.currentTime+delay,buf=this.buffer(bank);
    if(!buf||this.sounds.size>=(bank==='arc'?3:6)||!buf.duration)return false;
    const src=ctx.createBufferSource(),out=ctx.createGain(),pan=ctx.createStereoPanner();
    src.buffer=buf;src.connect(out);out.connect(pan);pan.connect(this.stage.m.air);
    pan.pan.value=x;
    if(move)pan.pan.linearRampToValueAtTime(-x,t+length);
    out.gain.value=0;
    out.gain.setValueAtTime(0,t);
    out.gain.linearRampToValueAtTime(gain,t+(move?.48:.014));
    out.gain.setTargetAtTime(0,t+length-.41,.074);
    src.start(t,offset,length);
    const v={src,out};this.sounds.add(v);
    this.stats.peak=Math.max(this.stats.peak,this.sounds.size);
    src.onended=()=>{this.sounds.delete(v);src.disconnect();pan.disconnect();out.disconnect()};
    return true;
  }
  lift({x,power,temp,range}){
    if(!this.program||!this.stage.e.levels[1]||!this.buffer('arc')||this.ctx.currentTime-this.liftTime<1.63)return;
    this.liftTime=this.ctx.currentTime;
    this.play('arc',10.49,2.56,.071*power,(x-.5)*1.26,range/(331.3+.606*(temp??18)));
  }
  report({temp,range,x,power,phase,cue,type}){
    const p=this.program;if(!p||!this.stage.e.levels[1])return false;
    const city=p.city,bank=city?'cityfx':'pearl';
    const lag=range/(331.3+.606*(temp??18));
    const soft=p.late?.45:p.soft?.77:1;
    // One spatial recording per volley. Leave room for the leading transient
    // and its tail; a secondary shell must not mask the next downbeat.
    if(cue?.role&&phase==='burst'){
      if(!cue.sound)return true;
      const bed=cue.role==='veil'||type==='springJet'||cue.role==='sweep';
      const bass=cue.role==='crown'||cue.role==='resolve';
      const reel=bed?'spray':'salvo';
      if(this.buffer(reel)&&(bed||bass||cue.group%3===1)){
        const [at,duration,volume]=bed?type==='springJet'?[1.65,3.57,.35]:cue.role==='veil'?[8.22,4.95,.157]:[5.85,3.48,.205]:
          bass?[8.15,4.52,.42]:cue.group%2?[.72,2.33,.29]:[3.03,3.49,.28];
        if(this.play(reel,at,duration,volume*soft*power,(x-.5)*1.5,Math.max(.01,lag-(bed?0:.076)),bed)){
          this.stats.reports++;this.stats.lastDelay=lag;this.last=this.ctx.currentTime;return true;
        }
      }
    }
    if(!this.buffer(bank))return false;
    const now=this.ctx.currentTime;
    if(now-this.last<.105)return true;
    const prev=this.last??-Infinity;this.last=now;
    const kind=phase==='split'?2:power>=.735?1:0;
    const offset=(city?[.681,6.17,13.03]:[.338,6.152,13.086])[kind];
    const level=(city?[.168,.29,1.55]:[1.61,.29,.134])[kind];
    const volume=level*(p.late?.46:p.soft?.8:1)*power/Math.sqrt(1+Math.exp(-(now-prev)/.68));
    if(this.play(bank,offset,kind===1?4.71:3.85,volume*.83,(x-.5)*1.44,Math.max(.01,lag-.04)))this.stats.reports++;
    this.stats.lastDelay=lag;
    return true;
  }
}
