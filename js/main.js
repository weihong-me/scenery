import {identify,labelViews,showView,audioState,bindInterface} from './interface.js';
import {companion} from './companion.js';
import {cameraGate,mixGate,smooth,transition} from './director.js';
import { cinemaPose, frameLimits, cinemaGesture, filmShots } from './cinema.js';
import {displayCadence,panelPacing,panelScale,presentationClock} from './quality.js';
import { wheelTypes, ricePaints, wheelIcons } from './wheels.js';
import { wishes } from './wishes.js';
import { exhibition } from './exhibition.js';
import { precipitation } from './precipitation.js';
import { environmentUI } from './climate.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { LensGlow } from './glow.js';
import {temporalResolve} from './temporal.js';
import {shoreView} from './shore-view.js';
import { gradedOutput } from './grade.js';

import { WorldManager, SCENE_META } from './scenes.js';
import {passage} from './passage.js';
import {mountGarage} from './garage.js';
import { YU7System, PAINT_PRESETS } from './car-system.js';
import { SoundtrackEngine } from './audio-engine.js';

// Camera presets tuned specifically for the 5.0m × 2.14m × 1.60m Xiaomi YU7
const CAMERA_PRESETS = {
  hero: { pos: new THREE.Vector3(7.02, 2.19, 5.67), target: new THREE.Vector3(0, 0.85, 0) },
  side: { pos: new THREE.Vector3(9.8, 1.55, 0.0), target: new THREE.Vector3(0, 0.82, 0) },
  rear: { pos: new THREE.Vector3(-6.2, 2.25, -6.8), target: new THREE.Vector3(0, 0.85, 0) },
  front: { pos: new THREE.Vector3(0.0, 1.37, 8.15), target: new THREE.Vector3(0, 0.82, 0) },
  wheel: { pos: new THREE.Vector3(3.45, 0.47, 1.51), target: new THREE.Vector3(0.95, 0.39, 1.51) },
};

class YU7Experience {
  constructor() {
    this.canvas = document.getElementById('stage');
    this.currentSceneId = 'orrery';
    this.currentMode = 'showcase';
    this.autoRotate = false;
    this.isLoaded = false;
    this.activeCamKey = 'hero';

    this.quality=0;
    this.camTransition = null;
    this.clock = new THREE.Clock();
    this.elapsed = 0;

    this.initRenderer();
    this._scene = new THREE.Scene();
    this.initCameraAndControls();
    this.initPostProcessing();
    this.initSystems();
    this.bindUI();
    this.passage=passage();
    this.garage=mountGarage(this);


    this.handleResize();
    this.loadAssets();
    // Link the stage and output passes while model bytes are still in
    // flight. This also leaves the loading screen responsive on a cold GPU.
    requestAnimationFrame(()=>{
      if(this.isLoaded||document.hidden)return;
      this.yu7.root.visible=false;
      try{this.composer.render()}finally{this.yu7.root.visible=true}
    });
  }

  renderRatio(){
    return panelScale(innerWidth,innerHeight,devicePixelRatio,this.currentSceneId,
      this.quality,this.settings?.p.eco,navigator.deviceMemory<=4);
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      // Geometry is antialiased in the HDR target, not the output quad.
      antialias: false,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setDrawingBufferSize(innerWidth,innerHeight,this.renderRatio());
    this.screenSize=new THREE.Vector2();
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  initCameraAndControls() {
    this.camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 220);
    this.camera.position.copy(CAMERA_PRESETS.hero.pos);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.target.copy(CAMERA_PRESETS.hero.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 4.4;
    this.controls.maxDistance = 18.5;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI * 0.485; // prevent dipping below floor
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 0.65;

    this.cinema=cinemaGesture(this);
    // Stop camera tween cleanly if user starts dragging
    this.controls.addEventListener('start', () => {
      if(this.currentSceneId!=='orrery')return;
      this.camTransition = null;
      this.clearActiveCamPill();
    });

    // Repeated sky taps should not move the camera.
    this.canvas.addEventListener('dblclick',e=>{
      if(this.currentSceneId!=='orrery'||this.wishes?.active)return;
      this.animateCameraTo('hero');
    });
  }

  initPostProcessing() {
    const target = new THREE.WebGLRenderTarget(this.canvas.width,this.canvas.height, {
      type: THREE.HalfFloatType, samples: 0,
    });
    this.composer = new EffectComposer(this.renderer, target);
    // Use the exact, integer physical dimensions of the drawing buffer.
    this.composer.setPixelRatio(1);

    this.renderPass = new RenderPass(this.scene, this.camera);
    this.clearBank=shoreView(this.renderPass,()=>this.worldManager?.activeWorld);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new LensGlow(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.62,
      0.52,
      0.76
    );
    this.composer.addPass(this.bloomPass);
    this.outputPass=gradedOutput(this.bloomPass);
    this.composer.addPass(this.outputPass);
    this.temporal=temporalResolve(this.composer,this.outputPass);
  }

  initSystems() {
    this.worldManager = new WorldManager(this.scene, this.renderer);
    this.yu7 = new YU7System(this.scene);
    this.audio = new SoundtrackEngine();

    // Restore the last exhibition without requesting any other world.
    this.weatherLayer=null;
    this.settings=environmentUI(this);
    const saved=this.settings.p.world;
    this.restoreWorld=['cyberpunk','xianxia'].includes(saved)?saved:null;
    // Optional same-site deep links. No change to the saved theme, audio
    // permission or the normal date-based experience on the next visit.
    const query=new URLSearchParams(location.search);
    const show=query.get('fireworks');
    const holiday=query.get('festival');
    if(show==='lake'||show==='city'){
      this.previewLink=true;
      this.restoreWorld=show==='lake'?'xianxia':'cyberpunk';
      Object.assign(this.settings.p,{weather:'clear',time:'night',fire:'show'});
      if(['lunar','lantern','qixi','xmas','moon','love','boat','hill','national','pumpkin','newyear','qing'].includes(holiday)){
        const season=['lunar','lantern','love','newyear','xmas'].includes(holiday)?'winter':holiday==='qing'?'spring':['qixi','boat'].includes(holiday)?'summer':'autumn';
        Object.assign(this.settings.p,{festival:holiday,season,fire:'auto'});
      }
    }
    const snow=query.get('snow');
    if(snow==='lake'||snow==='city'){
      this.previewLink=true;
      this.restoreWorld=snow==='lake'?'xianxia':'cyberpunk';
      Object.assign(this.settings.p,{season:'winter',weather:'snow',time:snow==='lake'?'day':'night',cover:false});
    }
    const cat=query.get('cat');
    if(!this.previewLink&&(cat==='lake'||cat==='city')){
      this.restoreWorld=cat==='lake'?'xianxia':'cyberpunk';
      this.natureView=query.get('moment');
      this.tasselView=['tassel','garland'].includes(this.natureView);this.catView=true;this.previewLink=true;this.homeView=['home','evening','miss'].includes(this.natureView);
      // Share a lighting/weather setup without scripting how the cat reacts.
      const moment=query.get('moment'),rain=moment==='rain';
      Object.assign(this.settings.p,{weather:rain?'rain':'clear',season:this.tasselView?'spring':rain?'summer':this.homeView?'autumn':'spring',
        time:moment==='dusk'||moment==='evening'||(!rain&&moment!=='spring'&&cat==='city')?'dusk':'day',
        fire:'off',festival:this.tasselView?'lunar':'none',cover:false});
    }
    const listen=query.get('listen');
    if(!this.previewLink&&(listen==='rail'||listen==='studio')){
      this.previewLink=true;
      this.railPreview=listen==='rail';
      this.restoreWorld=this.railPreview?'cyberpunk':null;
      if(this.railPreview)Object.assign(this.settings.p,{season:'spring',weather:'clear',
        time:'dusk',festival:'none',fire:'off',cover:false});
    }
    const river=query.get('river');
    if(!this.previewLink&&['regatta','sampan','rain','snow','spring'].includes(river)){
      this.previewLink=true;
      this.riverView=river;
      this.restoreWorld='xianxia';
      Object.assign(this.settings.p,{season:river==='snow'?'winter':river==='rain'?'autumn':river==='spring'?'spring':'summer',
        weather:['snow','rain'].includes(river)?river:'clear',time:river==='sampan'||river==='snow'?'dusk':'day',
        festival:river==='regatta'?'boat':'none',cover:river==='snow',fire:'off'});
    }
    this.applyScene('orrery',false);
  }

  get scene() {
    if (!this._scene) {
      this._scene = new THREE.Scene();
    }
    return this._scene;
  }

  async loadAssets() {
    const loaderScreen = document.getElementById('loadingScreen');
    const loaderBar = document.getElementById('loaderBar');
    const loaderCaption = document.getElementById('loaderCaption');

    try {
      await this.yu7.load('./assets/models/yu7-start-v1.dat', (pct, msg) => {
        if (loaderBar) loaderBar.style.width = `${Math.round(pct * 100)}%`;
        if (msg && loaderCaption) loaderCaption.textContent = msg;
      });

      this.yu7.applyPalette(SCENE_META[this.currentSceneId].palette, this.currentSceneId);
      this.yu7.setMode(this.currentMode, true);
      this.setPaint(this.settings.p.paint);
      this.setTrim(this.settings.p.trim);
      if (this.currentMode === 'particles') this.yu7.replayConvergence();


      this.isLoaded = true;
      identify(this);
      performance.mark('yu7-ready');
      this.settings.wake();
      if(!this.restoreWorld)this.exhibit.introduce('orrery');
      if(!this.restoreWorld)this.worldManager.planWarmup(()=>this.settings.p.eco||this.wishes.active);
      this.startLoop();
      loaderScreen?.classList.add('is-done');
      // Give the first draw and input handlers priority over refinements.
      const starter=this.yu7;
      requestAnimationFrame(()=>{
        performance.mark('yu7-frame');
        starter.completion=starter.finishModel(()=>false);
        this.fleetReady=this.garage.restore();
      });
      if(this.restoreWorld){
        const ready=this.exhibit.change(this.restoreWorld,this.previewLink?{}:undefined);
        // Start upstream for the shareable river views. Leave later camera
        // and climate changes to the normal controls, including cancelled loads.
        if(this.catView)ready.then(ok=>{if(ok)this.worldManager.activeWorld.air.ecology.welcome=true});
        if(this.railPreview)ready.then(ok=>{
          if(!ok||this.currentSceneId!=='cyberpunk')return;
          const air=this.worldManager.activeWorld.air;
          // Resume just after a shower. The normal clock drives every sound,
          // including the first pass and the vehicles moving on the wet road.
          Object.assign(air,{wet:.94,pool:.6,drip:.39,film:.52,trainTime:14-air.plan.trainPhase});
          air.ecology.previewTrain=true;
          this.animateCameraTo('side',true);
        });
        if(this.riverView)ready.then(ok=>{
          if(!ok||this.currentSceneId!=='xianxia')return;
          const air=this.worldManager.activeWorld.air;
          const phase=air.plan.boatPhase;
          if(this.riverView==='spring')air.ecology.welcome=true;
          air.boatTime=this.riverView==='regatta'?(2.136+.146*phase-1.78)*28/2.07:6+6*phase;
          this.animateCameraTo('side',true);
        });
      }
    } catch (err) {
      console.error('Failed to load YU7 model:', err);
      const fatal = document.getElementById('fatalError');
      const fatalMsg = document.getElementById('fatalMessage');
      if (fatalMsg) fatalMsg.textContent = `车辆暂时无法载入，请检查网络后重试。`;
      if (fatal) fatal.hidden = false;
    }
  }

  applyScene(sceneId, triggerConvergence = true) {
    this.stage?.invalidate?.();
    const meta = this.worldManager.setScene(sceneId);
    if (!meta) return;
    this.companion?.close();
    const previous=this.currentSceneId;
    this.currentSceneId = sceneId;
    // Texture and shader uploads are transient. Sample the steady cost
    // after each actual scene change, independent of climate or camera.
    if(previous!==sceneId){
      this.profileStart=performance.now()+2700;
      this.quality=0;this.limited=false;
      this.handleResize();
    }
    const outdoor=sceneId!=='orrery';
    if(outdoor&&this.autoRotate)this.toggleAutoRotate();
    document.getElementById('autoButton').hidden=outdoor;
    identify(this);
    if(triggerConvergence&&!this.previewClimate){
      this.settings.p.world=sceneId;
      this.settings.save();
    }

    // Update HTML theme attribute & HUD text
    document.documentElement.setAttribute('data-scene', sceneId);
    // Update bloom tuning per world
    if (this.bloomPass) {
      this.bloomPass.strength = meta.bloomStrength * 0.45;
      this.bloomPass.radius = meta.bloomRadius;
      this.bloomPass.threshold = 1.12;
    }

    // Update car lift & stardust colors
    this.yu7.setSceneLift(sceneId, meta.carLift);
    this.yu7.applyPalette(meta.palette, sceneId);
    if (triggerConvergence && this.currentMode === 'particles') {
      this.yu7.replayConvergence();
    }

    labelViews(this);
    if(previous!==sceneId||!this.cameraAvailable(this.activeCamKey)){
      this.cinema.cancel();
      this.animateCameraTo('hero',true);
    }else this.frameExterior();

    const effects=this.worldManager.activeWorld.effects;
    if(effects){
      if(previous!==sceneId&&this.worldManager.activeWorld.air?.ecology){
        const env=this.worldManager.activeWorld.air.ecology;
        // Input can arrive between draws, especially during a model upload.
        // Dispatch against the live listener without waiting for another frame.
        env.onContact=()=>{
          const mix=this.audio.mix,world=this.worldManager.activeWorld;
          if(document.hidden||!mix||mix.id!==sceneId||world.air?.ecology!==env){
            env.sounds.length=0;
            return;
          }
          mix.contacts(this.viewCamera(),world.lighting);
        };
        env.luckyView=!!this.tasselView;
        env.moment=this.natureView;
        env.fromNest=this.tasselView||this.natureView==='blossom'||this.homeView||(!this.catView?'auto':false);
        env.welcome=true;
      }
      effects.onLift=event=>{
        if(!event.manual&&effects.flight?.visible)this.audio.mix?.recordings.sky.lift(event);
        else this.audio.fireworkLift(event);
      };
      effects.onBurst=event=>{
        effects.air?.ecology?.hear(event);
        if(!event.concert||!this.audio.mix?.recordings.sky?.report(event))this.audio.firework(event,this.viewCamera());
      };
      effects.onBolt=event=>{effects.air?.ecology?.hear(event);this.audio.thunder(event,this.viewCamera())};
      const traffic=(x,gain)=>{
        const source=effects.traffic??={};
        source.at=performance.now()/1000;source.x=x;
        source.gain=x<0?0:Math.max(0,Math.min(1,gain||0));
      };
      effects.onTrain=(...args)=>{traffic(args[0],args[1]);this.audio.train(...args)};
      effects.onWater=(x,motion)=>{traffic(x,motion);this.audio.water(x,motion)};
      effects.onStroke=(...args)=>this.audio.stroke(...args);
      effects.onTea=(...args)=>this.audio.porcelain(...args);
      effects.onStep=(...args)=>this.audio.footstep(...args);
    }
    this.settings.refresh(true);
    this.worldManager.activeWorld.setModeMood?.(this.currentMode);

    // Update active tab card & sub-variants bars
    document.querySelectorAll('#sceneOptions .scene-card').forEach((btn) => {
      const active = btn.dataset.sceneId === sceneId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

  }

  applyClimate(c){
    this.stage?.invalidate?.();
    const id=this.currentSceneId;
    if(!c){
      this.climate=null;
      this.yu7.conditions.value.set(0,0,0);
      this.audio.setScene(id,{});
      document.getElementById('precipitation').hidden=true;
      return;
    }
    this.weatherLayer??=precipitation();
    const world=this.worldManager.activeWorld;
    world.configure(c,()=>{
      if(world!==this.worldManager.activeWorld)return;
      this.climate=c;
      this.frameExterior();
      this.audio.setScene(id,c);
    });
  }

  // A long lens can take the camera beyond the planted terrace. Clip the
  // rear parapet in front of the lens without moving any world geometry.
  viewCamera() {
    if(this.wishes?.camera)return this.wishes.camera;
    if(this.companion?.camera)return this.companion.camera;
    const camera=this.camera;
    if(this.currentSceneId==='orrery')return camera;
    const near=Math.max(.09,Math.min(6.8,camera.position.distanceTo(this.controls.target)-10.9));
    if(Math.abs(near-camera.near)>.0001){camera.near=near;camera.updateProjectionMatrix()}
    return camera;
  }

  shotFocus(cam){
    if(cam===this.companion?.camera)return this.companion.focus;
    return cam.position.distanceTo(this.controls.target);
  }

  frameExterior() {
    const w=innerWidth,h=innerHeight;
    const exterior=this.currentSceneId!=='orrery' && this.activeCamKey!=='wheel';
    const wide=THREE.MathUtils.clamp((w/h-1.33)/.62,0,1);
    const front=this.activeCamKey==='front';
    const studio=this.currentSceneId==='orrery';
    const showroomZoom=front ? 1+.135*wide : this.activeCamKey==='hero' ? 1+.105*wide : 1;
    // Reserve the bridge on the left of the lake shot and a little more
    // headroom for the rail deck and skyline. Keep the orthographic-like
    // inspection angles centred and do not reset a hand-rotated orbit.
    const city=this.currentSceneId==='cyberpunk',hero=exterior||this.activeCamKey==='hero';
    const gate=exterior?cameraGate(this.gate||cinemaPose(this.currentSceneId,this.activeCamKey),w/h):null;
    if(gate)this.camera.fov=gate.fov;
    else this.camera.near=.1;
    const fireworks=exterior&&this.climate?.canFire&&this.climate.fire!=='off';
    const tele=fireworks?THREE.MathUtils.clamp((this.gate?.mm-35)/40,0,1):0;
    const open=fireworks?.934-.198*tele:1;
    const body=this.yu7?.vehicleId;
    const fit=this.activeCamKey==='wheel'?1:body==='n90-explorer'?(exterior?.761:.845):body==='n90'?.933:1;
    this.camera.zoom=(exterior ? open : studio ? showroomZoom : 1)*fit;
    const panel=document.getElementById('vehicle');
    const shift=!panel.hidden&&w>=970&&h>=520&&this.activeCamKey!=='wheel'
      ? (panel.offsetWidth+16)*.5*THREE.MathUtils.clamp((2.12-w/h)/.62,0,1) : 0;
    // Keep the closed-drawer lens for the aerial stage. The temporary
    // garage crop must never become the next shot's permanent projection.
    this.camera.userData.skyZoom=this.camera.zoom;
    this.camera.userData.skyShift=shift;
    if(shift)this.camera.zoom*=1-.8*shift/w;
    const leading=exterior?gate.x*w:0;
    const horizon=exterior?(fireworks?gate.y*.24+.196+.042*tele:gate.y)*h:0;
    if(exterior||shift)this.camera.setViewOffset(w,h,-shift-leading,-horizon,w,h);
    else this.camera.clearViewOffset();
  }

  setMode(mode) {
    this.stage?.invalidate?.();
    if (mode === 'particles' && this.activeCamKey==='wheel') this.animateCameraTo('hero');
    if (mode === this.currentMode) return;
    this.currentMode = mode;
    this.yu7.setMode(mode, false);
    for (const world of Object.values(this.worldManager.worlds)) world.setModeMood?.(mode);

    document.getElementById('solidButton').setAttribute('aria-pressed',String(mode==='showcase'));
    document.getElementById('particleButton').setAttribute('aria-pressed',String(mode==='particles'));
  }

  selectWheel(id,paint=this.settings.p.paint){
    this.stage?.invalidate?.();
    if(this.yu7.fleet)return this.garage.adjust('wheel',id);
    if(!Object.prototype.hasOwnProperty.call(wheelTypes,id))id='diamond';
    const same=ricePaints.includes(paint);
    const rice=document.querySelector('[data-wheel="rice"]');
    rice.setAttribute('aria-disabled',String(!same));
    rice.style.setProperty('--rim-color',same?PAINT_PRESETS[paint].hex:'#c3c5ce');
    rice.title=same?'车漆同色轮圈':'仅搭配流金粉、珍珠白、霞光紫';
    const fallback=id==='rice'&&!same;
    if(fallback)id='plum';
    this.settings.p.wheel=id;
    this.yu7.setWheel(id);
    const spec=wheelTypes[id];
    for(const b of document.querySelectorAll('[data-wheel]')){
      b.setAttribute('aria-pressed',String(b.dataset.wheel===id));
    }
    const status=document.getElementById('tyreSpec');
    status.textContent=(fallback?'当前车漆已改配 20″ 梅花\n':'')+
      spec.tyre+' · 长续航胎\n'+(spec.rear?'前 '+spec.front+'　后 '+spec.rear:'前后 '+spec.front);
    status.dataset.spec=status.textContent;
    this.settings.save();
  }

  setTrim(id) {
    this.stage?.invalidate?.();
    if(this.yu7.fleet)return this.garage.adjust('trim',id);
    const active=this.yu7.setTrim(id);
    this.settings.p.trim=active;
    for(const btn of document.querySelectorAll('#trimOptions button')){
      btn.setAttribute('aria-pressed',String(btn.dataset.trim===active));
    }
    this.settings.save();
  }

  setPaint(paintId) {
    this.stage?.invalidate?.();
    if(this.yu7.fleet)return this.garage.adjust('paint',paintId);
    const preset = PAINT_PRESETS[paintId];
    if (!preset) return;
    this.settings.p.paint=paintId;
    this.yu7.setPaint(paintId, SCENE_META[this.currentSceneId].palette);
    this.selectWheel(this.settings.p.wheel,paintId);

    const nameEl = document.getElementById('paintName');
    if (nameEl) nameEl.textContent = preset.name;

    document.querySelectorAll('#paintSwatches .swatch').forEach((btn) => {
      const active=btn.dataset.paint===paintId;
      btn.classList.toggle('is-active',active);
      btn.setAttribute('aria-pressed',String(active));
      if(active) document.getElementById('paintDot').style.background=btn.style.getPropertyValue('--swatch');
    });
  }

  cameraAvailable(key) {
    return Object.hasOwn(CAMERA_PRESETS,key) && (this.currentSceneId === 'orrery' || filmShots.includes(key));
  }

  animateCameraTo(presetKey, instant = false) {
    this.stage?.invalidate?.();
    if (!this.cameraAvailable(presetKey)) return;
    this.companion?.close();
    const goal=cinemaPose(this.currentSceneId,presetKey);
    const effects=this.worldManager.activeWorld?.effects;
    if(effects&&goal){
      effects.pad=goal.angle;effects.view=this.camera;
    }
    let preset=goal?{
      pos:new THREE.Vector3(goal.radius*Math.sin(goal.angle),goal.eye,goal.radius*Math.cos(goal.angle)),
      target:CAMERA_PRESETS.hero.target
    }:CAMERA_PRESETS[presetKey];
    if(!goal&&this.yu7?.fleet){
      if(presetKey==='wheel'){
        const h=this.yu7.hubs.find(h=>h.side>0&&h.z>0);
        preset={pos:new THREE.Vector3(h.x+2.5,h.y+.08,h.z),target:new THREE.Vector3(h.x,h.y,h.z)};
      }else{
        const delta=this.yu7.vehicleId==='n90-explorer'?.48:this.yu7.fleet.group==='sky'?.11:this.yu7.fleet.group==='su'?-.08:0;
        const lift=new THREE.Vector3(0,delta,0);
        preset={pos:preset.pos.clone().add(lift),target:preset.target.clone().add(lift)};
      }
    }
    if(goal&&matchMedia('(prefers-reduced-motion: reduce)').matches)instant=true;
    this.cinema.cancel();
    const exterior=this.activeCamKey!=='wheel'&&presetKey!=='wheel';
    const startGate=this.gate||goal;
    this.gate=instant?goal:startGate;
    this.activeCamKey = presetKey;

    if (presetKey === 'wheel') {
      this.setMode('showcase');
      if (this.autoRotate) this.toggleAutoRotate();
    }
    // Clear residual studio inertia before applying the first outdoor pose.
    if(instant){
      this.controls.enableDamping=false;
      this.controls.update();
      this.controls.enableDamping=true;
    }
    frameLimits(this.controls,this.currentSceneId,presetKey,!instant);
    const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    this.camera.fov = Math.max(30, THREE.MathUtils.radToDeg(2 * Math.atan(0.325 / aspect)));
    this.frameExterior();

    if (instant) {
      this.camTransition = null;
      this.camera.position.copy(preset.pos);
      this.controls.target.copy(preset.target);
      this.controls.update();
    } else this.camTransition = {
      from:exterior?new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target)):null,
      to:exterior?new THREE.Spherical().setFromVector3(preset.pos.clone().sub(preset.target)):null,
      startPos: this.camera.position.clone(),
      endPos: preset.pos.clone(),
      startTarget: this.controls.target.clone(),
      endTarget: preset.target.clone(),
      t: 0,
      startGate,goal,
      travel:goal?transition(performance.now(),new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target)),goal):null,
      duration:.9,
    };

    document.querySelectorAll('#cameraPills .view-pill').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.cam === presetKey);
      btn.setAttribute('aria-pressed',String(btn.dataset.cam===presetKey));
    });
  }

  clearActiveCamPill() {
    document.querySelectorAll('#cameraPills .view-pill').forEach((btn) => {
      btn.classList.remove('is-active');
      btn.setAttribute('aria-pressed','false');
    });
  }

  toggleAutoRotate() {
    if(!this.autoRotate&&this.currentSceneId!=='orrery')return;
    this.autoRotate = !this.autoRotate;
    this.controls.autoRotate = this.autoRotate;
    const btn = document.getElementById('autoButton');
    const label = document.getElementById('autoButtonLabel');
    if (btn) {
      btn.classList.toggle('is-on', this.autoRotate);
      btn.setAttribute('aria-pressed', String(this.autoRotate));
    }
    if (label) label.textContent = this.autoRotate ? '停止环视' : '自动环视';
  }

  async toggleFullscreen() {
    const btn = document.getElementById('fullscreenButton');
    const label = document.getElementById('fullscreenButtonLabel');
    if (!document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen();
      } catch (_) {
        /* ignore browser block */
      }
    } else {
      try {
        await document.exitFullscreen();
      } catch (_) {
        /* ignore */
      }
    }
    const isFull = Boolean(document.fullscreenElement);
    if (btn) btn.setAttribute('aria-pressed', String(isFull));
    if (label) label.textContent = isFull ? '退出全屏' : '全屏';
  }

  async toggleAudio() {
    await this.audio.toggle(this.currentSceneId);
    audioState(this);
  }

  bindUI() {
    this.exhibit=exhibition(this);
    this.wishes=wishes(this);
    this.companion=companion(this);
    // Start the shared module during a real touch. The click still owns
    // the scene, the texture requests and the camera transition.
    const options=document.getElementById('sceneOptions');
    options?.addEventListener('pointerdown',e=>{
      const id=e.target.closest('.scene-card')?.dataset.sceneId;
      if(id && id!=='orrery' && e.isPrimary && !navigator.connection?.saveData)
        this.worldManager.outdoorCode().catch(()=>{});
    },{passive:true});
    options?.addEventListener('click', (e) => {
      const btn = e.target.closest('.scene-card');
      if (!btn) return;
      const id = btn.dataset.sceneId;
      this.closePanels();
      this.exhibit.change(id);
    });

    this.ui=bindInterface(this);
    document.getElementById('particleButton').onclick=()=>this.setMode('particles');
    document.getElementById('solidButton').onclick=()=>this.setMode('showcase');
    document.getElementById('autoButton').onclick=()=>{
      if(this.activeCamKey==='wheel')this.animateCameraTo('hero');
      this.toggleAutoRotate();this.closePanels();
    };
    document.getElementById('fullscreenButton').hidden=!document.fullscreenEnabled;
    for(const btn of document.querySelectorAll('.swatch')) btn.setAttribute('aria-label',btn.title);
    wheelIcons();
    document.getElementById('wheelOptions').onclick=e=>{
      const btn=e.target.closest('[data-wheel]');
      if(!btn||!this.isLoaded)return;
      if(btn.getAttribute('aria-disabled')==='true'){
        document.getElementById('tyreSpec').textContent=btn.dataset.wheel==='warrior'?'先选择曜石黑车漆与武士黑套装':'米型仅搭配流金粉、珍珠白、霞光紫\n请先选择对应车漆';
        return;
      }
      if(this.currentMode==='particles')this.setMode('showcase');
      this.selectWheel(btn.dataset.wheel);
    };
    document.getElementById('trimOptions').addEventListener('click',e=>{
      const btn=e.target.closest('[data-trim]');
      if(!btn)return;
      if(this.currentMode==='particles')this.setMode('showcase');
      if(this.activeCamKey==='wheel')this.animateCameraTo('hero');
      this.setTrim(btn.dataset.trim);
    });
    document.getElementById('paintSwatches')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.swatch');
      if (!btn) return;
      if(this.currentMode==='particles')this.setMode('showcase');
      this.setPaint(btn.dataset.paint);
    });

    document.getElementById('cameraPills')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.view-pill');
      if (!btn) return;
      if(this.autoRotate)this.toggleAutoRotate();
      this.animateCameraTo(btn.dataset.cam);
      this.closePanels();
      if(!this.camTransition)showView(this);
    });


    document.getElementById('fullscreenButton')?.addEventListener('click', () => this.toggleFullscreen());
    document.addEventListener('fullscreenchange', () => {
      const isFull = Boolean(document.fullscreenElement);
      const btn = document.getElementById('fullscreenButton');
      const label = document.getElementById('fullscreenButtonLabel');
      if (btn) btn.setAttribute('aria-pressed', String(isFull));
      if (label) label.textContent = isFull ? '退出全屏' : '全屏';
    });

    window.addEventListener('resize', () => this.handleResize());
  }

  handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / Math.max(h, 1);
    this.camera.aspect = aspect;
    this.camera.fov = Math.max(30, THREE.MathUtils.radToDeg(2 * Math.atan(0.325 / aspect)));
    this.frameExterior();
    this.worldManager?.worlds?.xianxia?.setViewportAspect?.(aspect);
    this.worldManager?.worlds?.cyberpunk?.setViewportAspect?.(aspect);
    const ratio=this.renderRatio();
    const old=this.renderer.getSize(this.screenSize);
    // Touch browsers can issue redundant resize events while a panel is
    // opening. Assigning even the same canvas width clears the visible frame.
    if(old.x!==w||old.y!==h||ratio!==this.renderer.getPixelRatio()){
      this.renderer.setDrawingBufferSize(w,h,ratio);
    }
    const current=this.composer.readBuffer;
    if(current.width!==this.canvas.width||current.height!==this.canvas.height)
      this.composer.setSize(this.canvas.width,this.canvas.height);
    const eco=this.settings.p.eco;
    // At full quality use fixed coverage samples for vegetation and body
    // edges. Use the spatial resolve at lower tiers without reallocating
    // another full-resolution multisample buffer.
    const samples=!eco&&this.quality<2&&!(navigator.deviceMemory<=4)?
      Math.min(2,this.renderer.capabilities.maxSamples):0;
    const rt=this.composer.readBuffer;
    if(rt.samples!==samples){rt.dispose();rt.samples=samples}
    // Restrict the blur chain, keeping the car and UI at full working resolution.
    this.bloomPass.enabled=!eco&&!this.limited;
    const blur=Math.min(ratio,(this.limited?720:this.quality?896:1152)/Math.max(w,h));
    this.bloomPass.setSize(Math.round(w*blur),Math.round(h*blur));
    // The display resolve also filters subpixel specular highlights.
    this.outputPass.antialias(current.width,current.height);
    this.yu7.pixelRatio.value=ratio;
  }

  startLoop() {
    let last=0,interacted=performance.now(),motion=0,drag=false;
    const budget=panelPacing(),due=presentationClock();
    const cadence=displayCadence();
    let priorTick=0;
    const wake=()=>{interacted=performance.now();motion=0};
    document.addEventListener('pointerdown',wake,true);
    document.addEventListener('visibilitychange',wake);
    this.controls.addEventListener('start',()=>{wake();drag=true});
    this.controls.addEventListener('end',()=>{wake();drag=false});
    let away;
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)away=performance.now();
      else if(away!=null){
        const travel=this.camTransition?.travel;
        if(travel)travel.now+=performance.now()-Math.max(away,travel.now);
        last=performance.now();
        away=null;
      }
    });
    const axis=new THREE.Vector3(0,1,0);
    const stillMotion=matchMedia('(prefers-reduced-motion: reduce)');
    // Only drop resolution after sustained slow frames, never on a single texture upload.

    const tick = (now=0) => {
      requestAnimationFrame(tick);
      const eco=this.settings.p.eco;
      if(this.still||document.hidden){last=now;priorTick=0;wake();return}
      const step=now-priorTick;priorTick=now;
      const steadyHz=cadence(step);
      const resting=!drag&&!this.camTransition&&!this.wishes.active&&now-interacted>12000;
      const action=this.companion.playing||this.companion.moving||drag||this.cinema.moving||this.camTransition||now-interacted<1650;
      const animated=this.autoRotate||this.wishes.active||this.currentMode==='particles'||
        (this.currentSceneId!=='orrery'&&this.climate?.canFire&&this.climate.fire!=='off');
      const outdoor=this.currentSceneId!=='orrery';
      const idleRate=outdoor&&!this.limited?steadyHz:20;
      // The opaque transition owns the screen during preparation. Give
      // the driver headroom without stopping clocks or input handling.
      const rate=this.passage.covered?12:eco?(action?30:20):action?(outdoor||this.limited?30:60):animated?30:idleRate;
      if(!due(now,rate))return;
      const level=budget(now,now-last,rate,this.quality,this.currentSceneId,
        eco||this.passage.covered||now<this.profileStart||!!this.camTransition||drag||now-interacted<1650);
      if(this.quality!==level){
        this.quality=level;
        this.limited=level===2;
        this.handleResize();
      }
      // The camera needs a short interpolation step. Accumulation follows
      // visible elapsed time even when a heavy frame misses a refresh.
      const snowDt=last?Math.min(1,Math.max(0,(now-last)*.001)):0;
      last=now;
      const dt = Math.min(this.clock.getDelta(), 0.075);
      this.elapsed += dt;

      // Smooth camera preset transition
      if (!this.wishes.active && this.camTransition) {
        const tr = this.camTransition;
        tr.t=tr.travel?Math.max(0,Math.min(1,(now-tr.travel.now)/(tr.travel.seconds*1000))):Math.min(1,tr.t+dt/tr.duration);
        if(tr.travel){
          this.gate=mixGate(tr.startGate,tr.goal,smooth(tr.t));
          this.frameExterior();
        }
        const ease=this.currentSceneId==='orrery'?tr.t*tr.t*(3-2*tr.t):tr.t**3*(10+tr.t*(6*tr.t-15));
        this.controls.target.lerpVectors(tr.startTarget,tr.endTarget,ease);
        if(tr.from){
          const {from,to}=tr;
          const angle=to.theta-from.theta;
          const arch=4*ease*(1-ease)*Math.min(1,Math.abs(angle));
          // Compensate the lens change in log distance. A shallow crane
          // clears the foreground bed and settles with zero terminal speed.
          this.camera.position.setFromSphericalCoords(
            Math.exp(THREE.MathUtils.lerp(Math.log(from.radius),Math.log(to.radius),ease)),
            THREE.MathUtils.lerp(from.phi,to.phi,ease)-.023*arch,
            from.theta+ease*Math.atan2(Math.sin(angle),Math.cos(angle))
          ).add(this.controls.target);
        }else this.camera.position.lerpVectors(tr.startPos,tr.endPos,ease);
        if(tr.t>=1){
          this.camTransition=null;
          showView(this);
          frameLimits(this.controls,this.currentSceneId,this.activeCamKey);
        }
      }

      // Move only in unattended default view. Manual photo framing stays fixed.
      if(this.currentSceneId==='orrery'&&resting&&!eco&&!this.autoRotate&&!stillMotion.matches&&now-interacted>30000&&
         document.body.classList.contains('idle')&&!document.body.classList.contains('hud-hidden')&&
         this.activeCamKey!=='wheel'&&this.currentMode==='showcase'){
        motion+=dt;
        const ease=Math.min(1,motion/5);
        const yaw=.018*ease*(.5+.5*Math.cos(motion*.131))*dt;
        this.camera.position.sub(this.controls.target).applyAxisAngle(axis,yaw).add(this.controls.target);
      }
      if(!this.wishes.active)this.controls.update(dt);
      if(this.wishes.active)this.wishes.frame();
      this.worldManager.limited=this.limited;
      this.worldManager.economize=!!this.quality||drag||this.cinema.moving||!!this.camTransition||this.autoRotate;
      this.worldManager.pixelRatio=this.renderer.getPixelRatio();
      this.companion.frame(dt);
      const worldTime=this.elapsed;
      const fireworks=this.worldManager.activeWorld.effects;
      if(fireworks){
        fireworks.quality=this.quality;
        fireworks.playClock=this.audio.mix?.recordings.sky?.clock(fireworks.flight?.program);
        fireworks.portrait=!!this.companion.current;
        fireworks.view=this.viewCamera();
        fireworks.view.updateMatrixWorld();
        fireworks.inTransit=!!this.camTransition||this.cinema.moving;
      }
      this.worldManager.update(worldTime, dt, snowDt);
      const snow=this.worldManager.activeWorld.powder;
      this.settings.snowLevel(snow?.level||0);
      this.audio.snow(snow);
      this.audio.mix?.recordings.sky?.sync(fireworks?.flight);
      if(!this.wishes.active)this.yu7.update(worldTime, dt);
      const world=this.worldManager.activeWorld;
      this.yu7.landscape.value=world.landscape?.value||null;
      const night=this.climate?.night;
      if(!this.wishes.active)this.yu7.updateLighting(worldTime,dt,world);
      this.yu7.skyLight.value=night && (this.wishes.active||this.currentMode==='showcase') ? world.effects.capture(this.renderer) : null;
      if(world.sky)world.sky.value=this.yu7.skyLight.value;
      const view=this.viewCamera();
      this.renderPass.camera=view;
      if(this.audio.mix&&this.climate){
        view.updateMatrixWorld();
        this.audio.mix.orient(view,world.lighting);
      }
      this.stage?.step?.(view);
      world.moving=this.companion.moving||drag||this.cinema.moving||!!this.camTransition||this.autoRotate;
      world.reflect?.(this.renderer,this.scene,view,this.yu7,world);
      // Drain events from initialisation before the live listener was bound.
      if(this.audio.mix)this.audio.mix.contacts(view,world.lighting);
      else if(world.air?.ecology?.sounds.length)world.air.ecology.sounds.length=0;
      this.outputPass.setScene(world);
      const signature=[this.currentSceneId,this.currentMode,this.yu7.vehicleId,this.yu7.kit,this.yu7.currentPaint,this.yu7.trimId,
        this.yu7.wheelId,this.yu7.accessoryDetail,!!this.yu7.visibilityLight,this.quality,world.lighting?.propVersion?.value,this.wishes.active].join('/');
      this.renderPass.camera=this.temporal.lens(view,signature,
        !eco&&!this.wishes.active&&this.currentMode==='showcase',
        world.moving,world,this.shotFocus(view),this.limited);
      this.composer.render();
      this.passage.presented();
      this.stage?.frame?.();
      this.wishes.draw(now);
      if(world.volume)document.getElementById('precipitation').hidden=true;
      else if(this.climate)this.weatherLayer(this.elapsed,this.climate,null,this.worldManager.pixelRatio);

    };

    tick();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('retryPage').onclick=()=>location.reload();
  try {
    window.__yu7App = new YU7Experience();
  } catch (err) {
    console.error(err);
    const fatal = document.getElementById('fatalError');
    if (fatal) fatal.hidden = false;
  }
});
