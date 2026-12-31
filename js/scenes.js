
import { buildStage } from './stage.js';
import * as THREE from 'three';

export const SCENE_META = {
  orrery: {
    id: 'orrery',
    index: '01',
    fogColor: 0x03040c,
    fogDensity: 0.0085,
    bloomStrength: 0.31,
    bloomRadius: 0.44,
    bloomThreshold: 0.84,
    carLift: 0.08,
    bgColor: 0x03040c,
    palette: {
      paint: '#47dcff',
      glass: '#9582ff',
      trim: '#d4e2f2',
      wheel: '#f5d08a',
      headlight: '#ffffff',
      taillight: '#ff2e55',
      badge: '#ffe19e',
      interior: '#6ea6e6',
    },
    labels: {
      paint: '车漆',
      glass: '玻璃',
      trim: '饰件',
      wheel: '轮毂·制动',
      headlight: '前灯',
      taillight: '尾灯',
      badge: '标识·雷达',
      interior: '内饰',
    },
  },
  xianxia: {
    id: 'xianxia',
    index: '02',
    fogColor: 0x16100e,
    fogDensity: 0.0045,
    bloomStrength: 0.40,
    bloomRadius: 0.38,
    bloomThreshold: 0.90,
    carLift: 0.16,
    bgColor: 0x160d0c, // subtle fallback (renderer alpha shows full-bleed backdrop)
    transparentBackdrop: true,
    palette: {
      paint: '#5cf2d0',
      glass: '#ffd8a6',
      trim: '#f2dfbe',
      wheel: '#ffd266',
      headlight: '#ffffff',
      taillight: '#ff4d3d',
      badge: '#ffe494',
      interior: '#74b0ec',
    },
    labels: {
      paint: '灵玉车漆',
      glass: '琉璃天幕',
      trim: '云纹饰件',
      wheel: '金罡轮毂',
      headlight: '破晓灵灯',
      taillight: '朱雀尾焰',
      badge: '御风法印',
      interior: '内饰',
    },
  },
  cyberpunk: {
    id: 'cyberpunk',
    index: '03',
    fogColor: 0x040814,
    fogDensity: 0.0045,
    bloomStrength: 0.36,
    bloomRadius: 0.36,
    bloomThreshold: 0.90,
    carLift: 0.02,
    bgColor: 0x050712,
    palette: {
      paint: '#00f0ff',
      glass: '#ff2a85',
      trim: '#b9cae0',
      wheel: '#fcee0a',
      headlight: '#99f9ff',
      taillight: '#ff144b',
      badge: '#fcee0a',
      interior: '#5ec4ff',
    },
    labels: {
      paint: '电镀车漆',
      glass: '全息玻璃',
      trim: '碳纤装甲',
      wheel: '荧光制动',
      headlight: '脉冲矩阵',
      taillight: '霓虹光环',
      badge: '荒坂徽标',
      interior: '内饰',
    },
  },
};

function buildEnvironmentMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const domeGeo = new THREE.SphereGeometry(40, 32, 24);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      void main() {
        float y=vPos.y;
        vec3 col=mix(vec3(.045,.054,.075),vec3(.27,.30,.36),smoothstep(-.23,.10,y));
        col*=1.-.82*smoothstep(.1,.85,y);
        col+=vec3(.42,.45,.49)*exp(-abs(y-.045)*22.);
        vec3 n = normalize(vPos);
        float sky = smoothstep(-0.08, 0.64, n.y);
        vec3 studio = mix(vec3(.055,.061,.075), vec3(.51,.55,.62), sky);
        studio += .26 * smoothstep(.02,.19,-n.y) * (1. - smoothstep(.2,.6,-n.y));
        gl_FragColor = vec4(studio + col * .32, 1.);
      }
    `,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const stripGeo = new THREE.PlaneGeometry(1, 1);
  function panel(x, y, z, w, h, power, tint = 0xfff9f2) {
    const mat = new THREE.MeshBasicMaterial({color: tint, side: THREE.DoubleSide});
    mat.color.multiplyScalar(power*.78);
    const mesh = new THREE.Mesh(stripGeo, mat);
    mesh.scale.set(w, h, 1);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  }
  const accent = 0x94beff;
  panel(-9, 6, 0, 24, 2.4, 2.35);
  panel(-8, 3.7, 3, 15, .36, 2.31, 0xf7e0be);
  panel(4, 5.3, -9, 6, .81, 2.71, 0xcfe4ff);
  panel(10, 4, -2, 20, 1.45, 2.7);
  panel(1, 8, 10, 14, 3, 1.65);
  panel(-2, 3, -12, 18, 1, 3.6, accent);
  panel(-11, 1, 0, 22, .36, 2, accent);
  panel(0, 10, 0, 10, 12, 1.08);
  {
    // Low strip boxes give the doors a second highlight below the shoulder.
    for(const side of [-1,1]){
      panel(side*10,-2,0,17,1.6,1.65,0xe5e9f5);
      panel(side*9,1.65,1,19,1.32,2.45,0xfaf8ff);
    }
  }
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  domeGeo.dispose();
  domeMat.dispose();
  stripGeo.dispose();
  envScene.children.slice(1).forEach(mesh => mesh.material.dispose());
  return rt.texture;
}

export class WorldManager {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;

    this.environments = {};
    this.worlds = {};
    this.activeId = 'orrery';
    this.activeWorld = null;

    this.setupLights();

  }

  setupLights() {
    this.hemiLight = new THREE.HemisphereLight(0xaad4ff, 0x141224, 0.58);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    this.keyLight.position.set(10, 16, 7);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x6ae4ff, 1.25);
    this.rimLight.position.set(-7, 3, -12);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.PointLight(0xffd78a, 0.5, 24, 1.8);
    this.fillLight.position.set(-5.5, 2.2, 5.5);
    this.scene.add(this.fillLight);
  }

  async outdoorCode(){
    if(this.waterfront)return;
    this.moduleRequest??=import('./waterfront.js').then(mod=>{this.waterfront=mod.waterfront})
      .finally(()=>{this.moduleRequest=null});
    return this.moduleRequest;
  }

  planWarmup(paused){
    // The base vehicle is decoded. Overlap only the shared code transfer
    // with its first GPU draw. No outdoor media or geometry on this path.
    const net=navigator.connection;
    const allowed=()=>!document.hidden&&!this.requested&&!paused()&&!this.limited&&
      this.activeId==='orrery'&&!net?.saveData&&!/2g/.test(net?.effectiveType||'')&&
      !(navigator.deviceMemory<=2)&&!this.renderer.getContext().isContextLost();
    const start=performance.getEntriesByType('resource').find(r=>r.name.endsWith('/yu7-start-v1.dat'));
    const speed=start?.transferSize&&start.duration?start.encodedBodySize*.008/start.duration:net?.downlink;
    if(!allowed()||!(speed>=1.25)||!this.renderer.extensions.has('KHR_parallel_shader_compile'))return;
    // Prefer idle slots with room for a small CPU task. No waiting on this
    // chain during a scene switch, the foreground consumes the same iterator.
    const next=()=>window.requestIdleCallback?requestIdleCallback(slice,{timeout:200}):setTimeout(slice,42);
    const slice=async()=>{
      if(!allowed())return;
      try{
        if(!this.waterfront){
          await this.outdoorCode();
        }else if(!this.worlds.xianxia){
          const lake=this.ensureWorld('xianxia');
          // The small trunk scan and worker can run while the first three
          // programs link. Avoid speculative outdoor downloads on 3G.
          if(speed>=5&&net?.effectiveType!=='3g')lake.prime?.();
        }else if(!this.worlds.xianxia.warm(true))return;
        next();
      }catch{/* The foreground path remains available on a failed preload. */}
    };
    this.outdoorCode().catch(()=>{});
    requestAnimationFrame(()=>setTimeout(next,350));
  }

  async prepareWorld(id,climate,film=false,curtain){
    this.requested=true;
    if(!this.waterfront)await this.outdoorCode();
    return this.ensureWorld(id).prepare(climate,true,film,curtain);
  }

  ensureWorld(id) {
    if (this.worlds[id]) return this.worlds[id];
    const world=id==='orrery'?buildStage():this.waterfront(this,id==='cyberpunk');

    world.group.visible = false;
    this.scene.add(world.group);
    this.worlds[id] = world;
    return world;
  }

  setScene(sceneId) {
    const meta = SCENE_META[sceneId];
    if (!meta) return null;

    if (this.activeWorld) {
      if(this.activeId!==sceneId)this.activeWorld.hd?.hide();
      this.activeWorld.group.visible = false;
    }

    this.activeId = sceneId;
    this.activeWorld = this.ensureWorld(sceneId);
    this.activeWorld.group.visible = true;

    this.environments.orrery??=buildEnvironmentMap(this.renderer);
    this.scene.environment = this.environments.orrery;
    this.scene.environmentIntensity = 0.86;

    this.scene.background=null;
    this.scene.fog=new THREE.FogExp2(meta.fogColor,meta.fogDensity);

    if (sceneId === 'orrery') {
      this.hemiLight.color.setHex(0xbcd8ff);
      this.hemiLight.groundColor.setHex(0x0e1022);
      this.hemiLight.intensity = 0.68;
      this.keyLight.position.set(11, 16, 7);
      this.keyLight.color.setHex(0xfff6ea);
      this.keyLight.intensity = 1.26;
      this.rimLight.color.setHex(0xcadeff);
      this.rimLight.intensity = .84;
      this.fillLight.position.set(-5.5,2.2,5.5);
      this.fillLight.color.setHex(0xffd494);
      this.fillLight.intensity = 0.42;
    }
    return meta;
  }

  update(t, dt, snowDt=dt) {
    if (this.activeWorld) {
      for (let i = 0; i < this.activeWorld.updatables.length; i++) {
        this.activeWorld.updatables[i](t, dt, snowDt);
      }
    }
  }
}
