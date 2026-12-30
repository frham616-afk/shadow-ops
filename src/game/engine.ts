import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { TacticalAudio } from './audio';
import {
  BARRIER_PLACEMENTS,
  BASE_BOUNDS,
  BUILDING_FOOTPRINTS,
  CAMPAIGN_SPAWNS,
  CRATE_PLACEMENTS,
  FIRE_BARREL_POSITIONS,
  FLOODLIGHT_POSITIONS,
  OBJECTIVES,
  PLAYER_SPAWN,
  SURVIVAL_SPAWN_RING,
  TRUCK_PLACEMENTS,
  getZoneNameFa,
} from './levelData';
import {
  EnemyRig,
  EnemyTankRig,
  WeaponViewmodel,
  addColliderBox,
  createAllySoldier,
  createArmoredTruck,
  createBarracks,
  createCommandCenter,
  createCommanderVip,
  createCommsTower,
  createCrateStack,
  createEnemySoldier,
  createEnemyTank,
  createFireBarrel,
  createFloodlightPole,
  createGuardTower,
  createHangar,
  createHelicopter,
  createJerseyBarrier,
  createWeaponViewmodel,
} from './models';
import { ProceduralTextures, createProceduralTextures } from './textures';
import {
  AABB,
  Difficulty,
  GameMode,
  GameScreen,
  HudSnapshot,
  QualityPreset,
  SavedStats,
  TimeOfDay,
  WEAPONS,
  WeaponId,
  WorldMarker,
} from './types';

// Reusable module-scope math temporaries (zero GC in loop)
const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _v3C = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();
const _raycaster = new THREE.Raycaster();
const _ndcCenter = new THREE.Vector2(0, 0);

const STATS_KEY = 'shadow_ops_dark_storm_stats_v1';

interface EnemyEntity {
  id: number;
  role: 'rifleman' | 'flanker' | 'boss';
  rig: EnemyRig;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  yaw: number;
  patrol: [number, number][];
  patrolIdx: number;
  alerted: boolean;
  fireCooldown: number;
  strafeDir: number;
  strafeTimer: number;
  walkPhase: number;
  hitFlash: number;
  muzzleTimer: number;
  deathTimer: number;
  hitMeshes: THREE.Object3D[];
}

interface AllyEntity {
  id: number;
  callsign: string;
  rig: EnemyRig;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  yaw: number;
  offsetX: number;
  offsetZ: number;
  fireCooldown: number;
  muzzleTimer: number;
  hitFlash: number;
  walkPhase: number;
  regenDelay: number;
  deathTimer: number;
}

interface CommanderEntity {
  rig: EnemyRig;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  yaw: number;
  fireCooldown: number;
  muzzleTimer: number;
  hitFlash: number;
}

interface TankEntity {
  id: number;
  rig: EnemyTankRig;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  hullYaw: number;
  turretYaw: number;
  fireCooldown: number;
  muzzleTimer: number;
  hitFlash: number;
  deathTimer: number;
  hitMeshes: THREE.Object3D[];
}

interface RocketEntity {
  mesh: THREE.Group;
  owner: 'player' | 'tank';
  vx: number;
  vy: number;
  vz: number;
  life: number;
  smokeTimer: number;
}

interface TracerFX {
  mesh: THREE.Line;
  life: number;
  maxLife: number;
}

interface ParticleFX {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
}

interface GrenadeEntity {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
  bounces: number;
}

interface PickupEntity {
  kind: 'health' | 'ammo';
  mesh: THREE.Group;
  x: number;
  z: number;
  life: number;
}

export class ShadowOpsEngine {
  private container: HTMLElement;
  private onHud: (snap: HudSnapshot) => void;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private tex!: ProceduralTextures;
  private audio = new TacticalAudio();
  private isSoftwareGl = false;

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsedClock = 0;
  private hudTimer = 0;

  // Lighting & Sky references for dynamic Sunset / Dusk toggle
  private skyMat!: THREE.ShaderMaterial;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fog!: THREE.FogExp2;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private dustPoints: THREE.Points | null = null;
  private dustGeo: THREE.BufferGeometry | null = null;
  private dustMat: THREE.PointsMaterial | null = null;

  // Animated environment props
  private fireBarrels: { flame: THREE.Mesh; light: THREE.PointLight; phase: number }[] = [];
  private radarDish: THREE.Group | null = null;
  private commsBeacon: THREE.Mesh | null = null;
  private patrolHeli!: { group: THREE.Group; mainRotor: THREE.Group; tailRotor: THREE.Group };
  private objectiveBeacon!: THREE.Group;
  private objectiveRingMat!: THREE.MeshBasicMaterial;
  private viewmodel!: WeaponViewmodel;
  private muzzleLight!: THREE.PointLight;

  // Collision & Raycasting
  private colliders: AABB[] = [];
  private solidRaycastMeshes: THREE.Object3D[] = [];

  // Dynamic entities
  private enemies: EnemyEntity[] = [];
  private tanks: TankEntity[] = [];
  private rockets: RocketEntity[] = [];
  private allies: AllyEntity[] = [];
  private commander: CommanderEntity | null = null;
  private commanderMaxHp = 320;
  private commanderFell = false;
  private rpgUnlocked = false;
  private nextEnemyId = 1;
  private nextTankId = 1;
  private tracers: TracerFX[] = [];
  private particles: ParticleFX[] = [];
  private grenades: GrenadeEntity[] = [];
  private pickups: PickupEntity[] = [];

  // Shared particle/FX geometries & materials
  private sparkGeo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
  private sparkMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });
  private bloodMat = new THREE.MeshBasicMaterial({ color: 0xd62828 });
  private smokeMat = new THREE.MeshBasicMaterial({ color: 0x3f3f46, transparent: true, opacity: 0.72 });
  private grenadeGeo = new THREE.SphereGeometry(0.14, 8, 8);
  private grenadeMat = new THREE.MeshStandardMaterial({ color: 0x3f5036, roughness: 0.6, metalness: 0.4 });
  private rocketBodyGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.56, 8).rotateX(Math.PI / 2);
  private rocketTipGeo = new THREE.ConeGeometry(0.11, 0.24, 8).rotateX(Math.PI / 2);
  private rocketPlayerMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  private rocketTankMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  private rocketGlowMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });
  private tracerEnemyMat = new THREE.LineBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.9 });
  private tracerPlayerMat = new THREE.LineBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.92 });
  private tracerAllyMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });

  // Game configuration & persisted stats
  public stats: SavedStats;
  private screen: GameScreen = 'menu';
  private mode: GameMode = 'campaign';
  private timeOfDay: TimeOfDay = 'sunset';
  private quality: QualityPreset = 'high';
  private difficulty: Difficulty = 'normal';
  private sensitivity = 1.0;

  // Player state
  private px = PLAYER_SPAWN.x;
  private py = 0;
  private pz = PLAYER_SPAWN.z;
  private vy = 0;
  private grounded = true;
  private yaw = PLAYER_SPAWN.yaw;
  private pitch = 0;
  private health = 100;
  private maxHealth = 100;
  private isCrouching = false;
  private isSprinting = false;
  private isAiming = false;
  private eyeHeight = 1.72;
  private stepTimer = 0;
  private walkBob = 0;
  private screenShake = 0;
  private damageFlash = 0;
  private explosionFlash = 0;
  private hitMarker: 'none' | 'normal' | 'headshot' | 'kill' = 'none';
  private hitMarkerSeq = 0;
  private killFeedText: string | null = null;
  private killFeedTimer = 0;

  // Weapon state
  private weaponId: WeaponId = 'm4a1';
  private magAmmo: Record<WeaponId, number> = { m4a1: 30, mp5: 32, rpg: WEAPONS.rpg.magSize };
  private reserveAmmo: Record<WeaponId, number> = { m4a1: 120, mp5: 160, rpg: WEAPONS.rpg.reserveStart };
  private grenadesCount = 3;
  private fireCooldown = 0;
  private muzzleFlashTimer = 0;
  private recoilKickZ = 0;
  private recoilKickPitch = 0;
  private isReloading = false;
  private reloadTimer = 0;
  private firingHeld = false;

  // Mission / Wave state
  private campaignPhase: 1 | 2 | 3 | 4 = 1; // 4 = Extract at helipad
  private interactProgress = 0;
  private wave = 1;
  private waveBreakTimer = 0;
  private kills = 0;
  private headshots = 0;
  private score = 0;
  private elapsedMissionSec = 0;
  private heliOrbitAngle = 0.6;

  // Input state
  private keys = new Set<string>();
  private pointerLocked = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private isTouchDevice = false;

  // Menu camera tour
  private menuOrbit = 0;

  // Bound event listeners for clean teardown
  private boundKeyDown!: (e: KeyboardEvent) => void;
  private boundKeyUp!: (e: KeyboardEvent) => void;
  private boundMouseDown!: (e: MouseEvent) => void;
  private boundMouseUp!: (e: MouseEvent) => void;
  private boundMouseMove!: (e: MouseEvent) => void;
  private boundContextMenu!: (e: MouseEvent) => void;
  private boundPointerLockChange!: () => void;
  private boundResize!: () => void;
  private boundContextLost!: (e: Event) => void;

  constructor(container: HTMLElement, onHud: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHud = onHud;
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    this.stats = this.loadStats();
    this.timeOfDay = this.stats.timeOfDay;
    this.quality = 'high';
    this.difficulty = this.stats.difficulty;
    this.sensitivity = this.stats.sensitivity;
    this.audio.setMuted(this.stats.muted);

    this.initThree();
    this.buildSkyAndLights();
    this.buildMountainBase();
    this.buildObjectiveBeacon();
    this.bindEvents();
    this.applyTimeOfDay(this.timeOfDay);
    this.applyQuality(this.quality);

    // Pre-populate ambient patrol guards & friendly squad for live menu backdrop
    this.spawnCampaignPhase(1);
    this.spawnSquadAllies();
    this.emitHud();
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private loadStats(): SavedStats {
    const defaults: SavedStats = {
      bestCampaignTime: null,
      bestSurvivalWave: 0,
      bestScore: 0,
      totalKills: 0,
      sensitivity: 1.0,
      muted: false,
      quality: 'high',
      timeOfDay: 'sunset',
      difficulty: 'normal',
    };
    try {
      const raw = localStorage.getItem(STATS_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<SavedStats>;
      return { ...defaults, ...parsed };
    } catch {
      return defaults;
    }
  }

  private saveStats(): void {
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(this.stats));
    } catch {
      // ignore storage quota errors
    }
  }

  private initThree(): void {
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.scene = new THREE.Scene();
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(72, w / h, 0.1, 380);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    // Procedural Studio Environment Map for clean metallic reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.tex = createProceduralTextures(this.renderer);

    // Attach first-person weapon viewmodel to camera
    this.viewmodel = createWeaponViewmodel();
    this.viewmodel.container.position.set(0.22, -0.22, -0.44);
    this.viewmodel.container.visible = false;
    this.camera.add(this.viewmodel.container);

    this.muzzleLight = new THREE.PointLight(0xffb703, 0, 12, 2);
    this.muzzleLight.position.set(0.18, -0.08, -1.0);
    this.camera.add(this.muzzleLight);

    // Subtle cinematic post-processing (bloom on sun, muzzle flashes, beacons, lit windows) on hardware GPUs
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.24, 0.42, 0.92);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }
  }

  private buildSkyAndLights(): void {
    // Realistic atmospheric sky dome with procedural drifting sunset clouds & Mie scattering
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#1f2f57') },
        midColor: { value: new THREE.Color('#965056') },
        horizonColor: { value: new THREE.Color('#f5873d') },
        sunDir: { value: new THREE.Vector3(-0.36, 0.14, -0.92).normalize() },
        sunColor: { value: new THREE.Color('#ffecb3') },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += a * noise2(p);
            p = rot * p * 2.05;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.24, h));
          col = mix(col, topColor, smoothstep(0.18, 0.78, h));

          // Mie forward sun scattering & solar disc
          vec3 sDir = normalize(sunDir);
          float sunDot = max(dot(d, sDir), 0.0);
          float wideGlow = pow(sunDot, 5.0) * 0.28;
          float halo = pow(sunDot, 22.0) * 0.58;
          float core = smoothstep(0.9972, 0.9988, sunDot) * 1.65;
          col += sunColor * (wideGlow + halo + core);

          // Procedural volumetric-style drifting clouds backlit by the sun
          if (d.y > 0.02) {
            vec2 cloudUV = d.xz / (d.y + 0.16) * 1.15;
            cloudUV += vec2(uTime * 0.012, uTime * 0.005);
            float n = fbm(cloudUV);
            float cloudMask = smoothstep(0.46, 0.76, n) * smoothstep(0.02, 0.22, d.y) * smoothstep(0.96, 0.35, d.y);
            vec3 cloudShade = mix(midColor * 0.55, topColor * 0.82, smoothstep(0.45, 0.78, n));
            float rimLight = pow(sunDot, 6.0) * (1.0 - smoothstep(0.46, 0.85, n) * 0.45);
            vec3 cloudLit = cloudShade + sunColor * (0.28 + rimLight * 0.95);
            col = mix(col, cloudLit, cloudMask * 0.68);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(280, 48, 32), this.skyMat);
    this.scene.add(sky);

    // Horizon fog
    this.fog = new THREE.FogExp2(0x8a584f, 0.007);
    this.scene.fog = this.fog;

    // Cool sky / warm ground Hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(0x9ab3db, 0x614939, 0.88);
    this.scene.add(this.hemiLight);

    // Warm low sunset Directional key light (crisp 2048px shadows)
    this.sunLight = new THREE.DirectionalLight(0xffb470, 2.25);
    this.sunLight.position.set(-45, 38, -62);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 175;
    const d = 48;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    // Subtle cool rim light opposite the sun for stronger 3D depth on coats, armor, and buildings
    const rimLight = new THREE.DirectionalLight(0x7aa2f7, 0.55);
    rimLight.position.set(42, 24, 58);
    this.scene.add(rimLight);

    // Floating sunlit dust & warm ash motes for atmospheric volumetric depth
    const dustCount = 260;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 84;
      dustPositions[i * 3 + 1] = 0.6 + Math.random() * 14;
      dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 80;
    }
    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    this.dustMat = new THREE.PointsMaterial({
      color: 0xffd7a1,
      size: 0.14,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(this.dustGeo, this.dustMat);
    this.scene.add(this.dustPoints);
  }

  private buildMountainBase(): void {
    // 1. Extended rocky mountain valley terrain outside the base (natural outdoor horizon)
    const valleyMat = new THREE.MeshStandardMaterial({
      map: this.tex.groundDetail,
      bumpMap: this.tex.groundBump,
      bumpScale: 0.18,
      roughness: 0.94,
      metalness: 0.03,
    });
    const valley = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), valleyMat);
    valley.rotation.x = -Math.PI / 2;
    valley.position.y = -0.06;
    valley.receiveShadow = true;
    this.scene.add(valley);

    // 2. Realistic damp-evening base tarmac compound (roughnessMap creates slick wet puddle reflections!)
    const tarmacMat = new THREE.MeshStandardMaterial({
      map: this.tex.asphalt,
      bumpMap: this.tex.asphaltBump,
      bumpScale: 0.065,
      roughnessMap: this.tex.asphaltRough,
      roughness: 0.92,
      metalness: 0.14,
      envMapIntensity: 1.3,
    });
    const tarmac = new THREE.Mesh(new THREE.PlaneGeometry(92, 90), tarmacMat);
    tarmac.rotation.x = -Math.PI / 2;
    tarmac.position.set(0, 0, 1);
    tarmac.receiveShadow = true;
    this.scene.add(tarmac);
    this.solidRaycastMeshes.push(tarmac);

    // Paint subtle lane markings on main courtyard avenue
    const laneMat = new THREE.MeshBasicMaterial({
      color: 0xd9a036,
      transparent: true,
      opacity: 0.45,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    for (let z = -10; z <= 32; z += 6) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 3.0), laneMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.02, z);
      this.scene.add(dash);
    }

    // 3. Helipad 'H' decal (Zone C)
    const heliDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(13.5, 13.5),
      new THREE.MeshBasicMaterial({
        map: this.tex.helipad,
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    heliDecal.rotation.x = -Math.PI / 2;
    heliDecal.position.set(OBJECTIVES.helipadExtract.x, 0.03, OBJECTIVES.helipadExtract.z);
    this.scene.add(heliDecal);

    // 4. Perimeter concrete walls + Main Gate (A)
    const pWallMat = new THREE.MeshStandardMaterial({
      map: this.tex.concreteWall,
      bumpMap: this.tex.concreteWallBump,
      bumpScale: 0.06,
      roughness: 0.86,
      metalness: 0.08,
    });
    const makeWall = (x: number, z: number, w: number, d: number, h = 5.4) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pWallMat);
      mesh.position.set(x, h / 2, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.solidRaycastMeshes.push(mesh);
      addColliderBox(this.colliders, x, z, w, d, h);
    };
    makeWall(0, -39, 86, 1.8); // North wall
    makeWall(-43, 1, 1.8, 82); // West wall
    makeWall(43, 1, 1.8, 82); // East wall
    makeWall(-25.5, 41.5, 35, 1.8); // South-West wall
    makeWall(25.5, 41.5, 35, 1.8); // South-East wall

    // Main Gate Arch & Striped Barrier Arm (A)
    const gateLeft = new THREE.Mesh(new THREE.BoxGeometry(2.2, 6.2, 2.2), pWallMat);
    gateLeft.position.set(-8, 3.1, 41.5);
    this.scene.add(gateLeft);
    const gateRight = gateLeft.clone();
    gateRight.position.x = 8;
    this.scene.add(gateRight);
    const gateCross = new THREE.Mesh(
      new THREE.BoxGeometry(18.2, 1.35, 2.4),
      new THREE.MeshStandardMaterial({ map: this.tex.hazard, roughness: 0.72 }),
    );
    gateCross.position.set(0, 6.4, 41.5);
    this.scene.add(gateCross);

    // Guard booth near Main Gate
    const booth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.2, 3.4), pWallMat);
    booth.position.set(-7.5, 1.6, 31);
    booth.castShadow = true;
    this.scene.add(booth);
    this.solidRaycastMeshes.push(booth);
    addColliderBox(this.colliders, -7.5, 31, 3.4, 3.4, 3.2);
    const boothWin = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.9, 3.48),
      new THREE.MeshBasicMaterial({ color: 0xfcd34d }),
    );
    boothWin.position.set(-7.5, 2.1, 31);
    this.scene.add(boothWin);

    // Open security barrier arm (nod to PDF page 2!)
    const barArm = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.2, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 }),
    );
    barArm.position.set(-2.5, 1.45, 31);
    barArm.rotation.z = 0.22;
    this.scene.add(barArm);

    // 4 Corner Guard Towers
    for (const [tx, tz] of [
      [-40.5, -36.5],
      [40.5, -36.5],
      [-40.5, 39],
      [40.5, 39],
    ] as [number, number][]) {
      const tower = createGuardTower(this.tex);
      tower.position.set(tx, 0, tz);
      this.scene.add(tower);
      addColliderBox(this.colliders, tx, tz, 4.6, 4.6, 12);
    }

    // 5. Major Base Structures (Zones B, C, D, F)
    const cmd = createCommandCenter(this.tex);
    cmd.group.position.set(0, 0, -26);
    this.scene.add(cmd.group);
    this.solidRaycastMeshes.push(cmd.group);
    this.radarDish = cmd.radarDish;
    addColliderBox(this.colliders, 0, -26, 26, 14, 16);

    const hangar = createHangar(this.tex);
    hangar.position.set(-28, 0, -12);
    this.scene.add(hangar);
    this.solidRaycastMeshes.push(hangar);
    addColliderBox(this.colliders, -28, -18.9, 18, 1.2, 8.2);
    addColliderBox(this.colliders, -36.4, -12, 1.2, 15, 8.2);
    addColliderBox(this.colliders, -19.6, -12, 1.2, 15, 8.2);

    const barracks = createBarracks(this.tex);
    barracks.position.set(28, 0, 12);
    this.scene.add(barracks);
    this.solidRaycastMeshes.push(barracks);
    addColliderBox(this.colliders, 28, 12, 14, 20, 6.5);

    const comms = createCommsTower(this.tex);
    comms.group.position.set(26, 0, -26);
    this.scene.add(comms.group);
    this.solidRaycastMeshes.push(comms.group);
    this.commsBeacon = comms.beacon;
    addColliderBox(this.colliders, 26, -26, 13, 12, 6.5);

    // Central Training Watchtower scaffold (Zone E)
    const scafMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.6, metalness: 0.5 });
    const etx = -2, etz = 2;
    for (const sx of [-1.6, 1.6]) {
      for (const sz of [-1.6, 1.6]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 6.5, 0.24), scafMat);
        leg.position.set(etx + sx, 3.25, etz + sz);
        leg.castShadow = true;
        this.scene.add(leg);
      }
    }
    const plat = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.35, 3.8), pWallMat);
    plat.position.set(etx, 6.4, etz);
    this.scene.add(plat);
    addColliderBox(this.colliders, etx, etz, 3.5, 3.5, 6.5);

    // 6. Tactical Jersey Barriers & Crates
    for (const bp of BARRIER_PLACEMENTS) {
      const b = createJerseyBarrier(this.tex);
      b.position.set(bp.x, 0, bp.z);
      b.rotation.y = bp.rotY ?? 0;
      this.scene.add(b);
      this.solidRaycastMeshes.push(b);
      addColliderBox(this.colliders, bp.x, bp.z, bp.w * 0.9, Math.max(bp.d, 1.15), bp.h, 0, true);
    }

    for (const cp of CRATE_PLACEMENTS) {
      const c = createCrateStack(this.tex, Boolean(cp.stack));
      c.position.set(cp.x, 0, cp.z);
      c.rotation.y = cp.rotY ?? 0;
      this.scene.add(c);
      this.solidRaycastMeshes.push(c);
      addColliderBox(this.colliders, cp.x, cp.z, 2.2, 1.6, cp.stack ? 2.1 : 1.25, 0, true);
    }

    // 7. Armored Tactical Trucks
    for (const tp of TRUCK_PLACEMENTS) {
      const truck = createArmoredTruck();
      truck.position.set(tp.x, 0, tp.z);
      truck.rotation.y = tp.rotY;
      this.scene.add(truck);
      this.solidRaycastMeshes.push(truck);
      const isRotated = Math.abs(Math.sin(tp.rotY)) > 0.6;
      addColliderBox(this.colliders, tp.x, tp.z, isRotated ? 5.6 : 2.7, isRotated ? 2.7 : 5.6, 2.8);
    }

    // 8. Burning Fire Barrels (warm flicker accents)
    FIRE_BARREL_POSITIONS.forEach((fp, idx) => {
      const fb = createFireBarrel();
      fb.group.position.set(fp.x, 0, fp.z);
      this.scene.add(fb.group);
      this.fireBarrels.push({ flame: fb.flame, light: fb.light, phase: idx * 1.9 });
      addColliderBox(this.colliders, fp.x, fp.z, 0.95, 0.95, 1.2, 0, true);
    });

    // 9. Floodlight Poles
    for (const fl of FLOODLIGHT_POSITIONS) {
      const pole = createFloodlightPole();
      pole.position.set(fl.x, 0, fl.z);
      pole.lookAt(fl.targetX, 0, fl.targetZ);
      this.scene.add(pole);
    }

    // 10. Parked Helicopter inside Hangar C + Orbiting Patrol Helicopter
    const parked = createHelicopter();
    parked.group.position.set(-28, 0, -12);
    parked.group.rotation.y = 0.05;
    this.scene.add(parked.group);

    this.patrolHeli = createHelicopter();
    this.patrolHeli.group.position.set(22, 24, -18);
    this.scene.add(this.patrolHeli.group);

    // 11. Stylized Snow-Capped Mountain Silhouette Ring
    this.buildMountains();

    // 12. Instanced Pine Forest outside base walls
    this.buildPineForest();
  }

  private buildMountains(): void {
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x3b414e,
      roughness: 0.94,
      metalness: 0.04,
      flatShading: true,
    });
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.85,
      metalness: 0.05,
      flatShading: true,
    });

    const count = 20;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const dist = 118 + (i % 3) * 18;
      const height = 38 + (i % 4) * 14;
      const radius = 28 + (i % 3) * 9;

      const peak = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 6), rockMat);
      peak.position.set(Math.cos(angle) * dist, height / 2 - 2, Math.sin(angle) * dist);
      peak.rotation.y = i * 0.7;
      this.scene.add(peak);

      // Snow cap
      const cap = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.42, height * 0.36, 6), snowMat);
      cap.position.set(0, height * 0.34, 0);
      peak.add(cap);
    }
  }

  private buildPineForest(): void {
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.35, 3.0, 5);
    const foliageGeo = new THREE.ConeGeometry(2.1, 6.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.95 });
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2a4032, roughness: 0.9 });

    const spots: [number, number, number][] = [];
    for (let i = 0; i < 110; i++) {
      const angle = (i / 110) * Math.PI * 2 + Math.random() * 0.08;
      const dist = 54 + Math.random() * 44;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      // Keep southern road approach open
      if (z > 40 && Math.abs(x) < 13) continue;
      spots.push([x, z, 0.8 + Math.random() * 0.65]);
    }

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
    const crowns = new THREE.InstancedMesh(foliageGeo, foliageMat, spots.length);
    spots.forEach(([x, z, sc], i) => {
      _v3A.set(x, 1.5 * sc, z);
      _quat.identity();
      _v3B.set(sc, sc, sc);
      _mat4.compose(_v3A, _quat, _v3B);
      trunks.setMatrixAt(i, _mat4);

      _v3A.set(x, 4.9 * sc, z);
      _mat4.compose(_v3A, _quat, _v3B);
      crowns.setMatrixAt(i, _mat4);

      _color.setHSL(0.36 + Math.random() * 0.06, 0.25, 0.19 + Math.random() * 0.08);
      crowns.setColorAt(i, _color);
    });
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    this.scene.add(trunks);
    this.scene.add(crowns);
  }

  private buildObjectiveBeacon(): void {
    this.objectiveBeacon = new THREE.Group();
    this.objectiveRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.45, 28), this.objectiveRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    this.objectiveBeacon.add(ring);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 12, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beam.position.y = 6;
    this.objectiveBeacon.add(beam);

    this.objectiveBeacon.visible = false;
    this.scene.add(this.objectiveBeacon);
  }

  public applyTimeOfDay(tod: TimeOfDay): void {
    this.timeOfDay = tod;
    this.stats.timeOfDay = tod;
    this.saveStats();

    if (tod === 'sunset') {
      this.skyMat.uniforms.topColor.value.set('#1f2f57');
      this.skyMat.uniforms.midColor.value.set('#965056');
      this.skyMat.uniforms.horizonColor.value.set('#f5873d');
      this.skyMat.uniforms.sunDir.value.set(-0.36, 0.14, -0.92).normalize();
      this.skyMat.uniforms.sunColor.value.set('#ffecb3');
      this.fog.color.set('#8f5d52');
      this.fog.density = 0.0068;
      this.sunLight.color.set('#ffb876');
      this.sunLight.intensity = 2.25;
      this.hemiLight.color.set('#9ab3db');
      this.hemiLight.groundColor.set('#664e3a');
      this.hemiLight.intensity = 0.88;
      this.renderer.toneMappingExposure = 1.15;
    } else {
      this.skyMat.uniforms.topColor.value.set('#0b1328');
      this.skyMat.uniforms.midColor.value.set('#2a2e4d');
      this.skyMat.uniforms.horizonColor.value.set('#6b3f4d');
      this.skyMat.uniforms.sunDir.value.set(-0.36, 0.03, -0.93).normalize();
      this.skyMat.uniforms.sunColor.value.set('#ff9154');
      this.fog.color.set('#2c2a3a');
      this.fog.density = 0.0086;
      this.sunLight.color.set('#90aaf0');
      this.sunLight.intensity = 1.15;
      this.hemiLight.color.set('#55689c');
      this.hemiLight.groundColor.set('#29242e');
      this.hemiLight.intensity = 0.66;
      this.renderer.toneMappingExposure = 1.08;
    }
    this.emitHud();
  }

  public applyQuality(q: QualityPreset): void {
    this.quality = q;
    this.stats.quality = q;
    this.saveStats();
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
    } else if (q === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
    } else if (q === 'medium') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.35));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    this.emitHud();
  }

  public setDifficulty(d: Difficulty): void {
    this.difficulty = d;
    this.stats.difficulty = d;
    this.saveStats();
    if (this.screen === 'menu') {
      this.spawnSquadAllies();
    }
    this.emitHud();
  }

  public setSensitivity(s: number): void {
    this.sensitivity = THREE.MathUtils.clamp(s, 0.35, 2.4);
    this.stats.sensitivity = this.sensitivity;
    this.saveStats();
    this.emitHud();
  }

  public toggleMute(): void {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    this.stats.muted = next;
    this.saveStats();
    this.emitHud();
  }

  // === Game Lifecycle Commands ===

  public startGame(mode: GameMode): void {
    this.audio.unlock();
    this.mode = mode;
    this.screen = 'playing';
    this.resetMatchState();
    this.viewmodel.container.visible = true;
    this.requestLockIfDesktop();
    this.audio.playObjectiveBeep(false);
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.screen !== 'paused') return;
    this.audio.unlock();
    this.screen = 'playing';
    this.requestLockIfDesktop();
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.screen !== 'playing') return;
    this.screen = 'paused';
    this.firingHeld = false;
    this.isAiming = false;
    this.keys.clear();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.emitHud();
  }

  public returnToMenu(): void {
    this.screen = 'menu';
    this.firingHeld = false;
    this.isAiming = false;
    this.keys.clear();
    this.viewmodel.container.visible = false;
    this.objectiveBeacon.visible = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.clearDynamicEntities();
    this.spawnCampaignPhase(1);
    this.spawnSquadAllies();
    this.emitHud();
  }

  public setTouchMove(nx: number, ny: number): void {
    this.touchMoveX = nx;
    this.touchMoveY = ny;
  }

  public setTouchFire(active: boolean): void {
    this.audio.unlock();
    this.firingHeld = active;
  }

  public triggerReload(): void {
    this.startReload();
  }

  public triggerGrenade(): void {
    this.throwGrenade();
  }

  public toggleAim(): void {
    this.isAiming = !this.isAiming;
  }

  public toggleCrouch(): void {
    this.isCrouching = !this.isCrouching;
  }

  public switchWeapon(id: WeaponId): void {
    if (id === 'rpg' && !this.rpgUnlocked) return;
    if (this.weaponId === id) return;
    this.weaponId = id;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.viewmodel.setWeapon(id);
    this.viewmodel.rpgWarhead.visible = this.magAmmo.rpg > 0;
    this.audio.playReload('end');
    this.emitHud();
  }

  private requestLockIfDesktop(): void {
    if (this.isTouchDevice) return;
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Fallback drag-to-look handles non-pointerlock sandboxes
    }
  }

  private resetMatchState(): void {
    this.clearDynamicEntities();
    this.px = PLAYER_SPAWN.x;
    this.py = 0;
    this.pz = PLAYER_SPAWN.z;
    this.vy = 0;
    this.grounded = true;
    this.yaw = PLAYER_SPAWN.yaw;
    this.pitch = 0;
    this.health = this.maxHealth;
    this.isCrouching = false;
    this.isSprinting = false;
    this.isAiming = false;
    this.weaponId = 'm4a1';
    this.rpgUnlocked = false;
    this.viewmodel.setWeapon('m4a1');
    this.viewmodel.rpgWarhead.visible = true;
    this.magAmmo = { m4a1: WEAPONS.m4a1.magSize, mp5: WEAPONS.mp5.magSize, rpg: WEAPONS.rpg.magSize };
    this.reserveAmmo = {
      m4a1: WEAPONS.m4a1.reserveStart,
      mp5: WEAPONS.mp5.reserveStart,
      rpg: WEAPONS.rpg.reserveStart,
    };
    this.grenadesCount = 3;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.damageFlash = 0;
    this.explosionFlash = 0;
    this.screenShake = 0;
    this.killFeedText = null;
    this.killFeedTimer = 0;
    this.kills = 0;
    this.headshots = 0;
    this.score = 0;
    this.elapsedMissionSec = 0;
    this.interactProgress = 0;
    this.campaignPhase = 1;
    this.wave = 1;
    this.waveBreakTimer = 0;
    this.commanderFell = false;

    if (this.mode === 'campaign') {
      this.spawnCampaignPhase(1);
    } else {
      // Position player & squad forward guarding the Commander in front of Command Center (B)
      this.px = 0;
      this.pz = -3.5;
      this.yaw = Math.PI; // facing South (+Z) toward incoming assaults
      this.spawnCommanderVip();
      this.spawnCommanderAssaultWave(1);
    }
    this.spawnSquadAllies();
  }

  private clearDynamicEntities(): void {
    for (const e of this.enemies) {
      this.scene.remove(e.rig.root);
    }
    this.enemies = [];

    for (const a of this.allies) {
      this.scene.remove(a.rig.root);
    }
    this.allies = [];

    if (this.commander) {
      this.scene.remove(this.commander.rig.root);
      this.commander = null;
    }

    for (const t of this.tracers) {
      this.scene.remove(t.mesh);
      t.mesh.geometry.dispose();
    }
    this.tracers = [];

    for (const p of this.particles) {
      this.scene.remove(p.mesh);
    }
    this.particles = [];

    for (const g of this.grenades) {
      this.scene.remove(g.mesh);
    }
    this.grenades = [];

    for (const t of this.tanks) {
      this.scene.remove(t.rig.root);
    }
    this.tanks = [];

    for (const r of this.rockets) {
      this.scene.remove(r.mesh);
    }
    this.rockets = [];

    for (const pk of this.pickups) {
      this.scene.remove(pk.mesh);
    }
    this.pickups = [];
  }

  private difficultyScale(): { hpMult: number; dmgMult: number; rateMult: number } {
    if (this.difficulty === 'easy') return { hpMult: 0.78, dmgMult: 0.65, rateMult: 0.75 };
    if (this.difficulty === 'hard') return { hpMult: 1.25, dmgMult: 1.35, rateMult: 1.25 };
    return { hpMult: 1.0, dmgMult: 1.0, rateMult: 1.0 };
  }

  private spawnSquadAllies(): void {
    for (const a of this.allies) {
      this.scene.remove(a.rig.root);
    }
    this.allies = [];

    const allSpecs: { callsign: string; ox: number; oz: number }[] = [
      { callsign: 'شبح', ox: -3.6, oz: -2.2 },
      { callsign: 'عقاب', ox: 3.6, oz: -2.0 },
      { callsign: 'توفان', ox: -1.8, oz: 2.8 },
      { callsign: 'صاعقه', ox: 2.2, oz: 2.9 },
      { callsign: 'شهاب', ox: 0.0, oz: -4.0 },
    ];
    const allyCount = this.difficulty === 'easy' ? 5 : this.difficulty === 'hard' ? 1 : 3;
    const specs = allSpecs.slice(0, allyCount);
    specs.forEach((sp, idx) => {
      const rig = createAllySoldier(this.tex.contactShadow);
      const rawX = this.px + (this.mode === 'defend_commander' ? -sp.ox : sp.ox);
      const rawZ = this.pz + (this.mode === 'defend_commander' ? -sp.oz : sp.oz);
      const [sx, sz] = this.resolveHorizontal(rawX, rawZ, 0.55);
      rig.root.position.set(sx, 0, sz);
      rig.root.rotation.y = this.yaw + Math.PI;
      this.scene.add(rig.root);
      this.allies.push({
        id: idx + 1,
        callsign: sp.callsign,
        rig,
        x: sx,
        z: sz,
        hp: 150,
        maxHp: 150,
        alive: true,
        yaw: this.yaw + Math.PI,
        offsetX: sp.ox,
        offsetZ: sp.oz,
        fireCooldown: 0.6 + idx * 0.25,
        muzzleTimer: 0,
        hitFlash: 0,
        walkPhase: idx * 1.4,
        regenDelay: 0,
        deathTimer: 0,
      });
    });
  }

  private reinforceFallenAllies(): void {
    let revived = 0;
    for (const a of this.allies) {
      if (!a.alive) {
        a.alive = true;
        a.hp = a.maxHp;
        a.rig.body.rotation.x = 0;
        a.rig.body.position.y = 0;
        a.rig.hpBarBg.visible = false;
        a.rig.hpBarFill.visible = false;
        const [rx, rz] = this.resolveHorizontal(this.px + a.offsetX, this.pz + a.offsetZ, 0.55);
        a.x = rx;
        a.z = rz;
        a.rig.root.position.set(a.x, 0, a.z);
        if (!a.rig.root.parent) this.scene.add(a.rig.root);
        revived += 1;
      } else {
        a.hp = Math.min(a.maxHp, a.hp + 50);
      }
    }
    if (revived > 0) {
      this.showKillFeed('نیروهای کمکی به جوخه پیوستند');
    }
  }

  private spawnEnemy(
    x: number,
    z: number,
    role: 'rifleman' | 'flanker' | 'boss',
    patrol: [number, number][],
  ): void {
    const scale = this.difficultyScale();
    const baseHp = role === 'boss' ? 240 : role === 'flanker' ? 75 : 95;
    const maxHp = Math.round(baseHp * scale.hpMult);
    const rig = createEnemySoldier(role, this.tex.contactShadow);
    rig.root.position.set(x, 0, z);
    this.scene.add(rig.root);

    const hitMeshes: THREE.Object3D[] = [];
    rig.body.traverse((child) => {
      if ((child as THREE.Mesh).isMesh && child.userData.hitZone) {
        child.userData.enemyId = this.nextEnemyId;
        hitMeshes.push(child);
      }
    });

    this.enemies.push({
      id: this.nextEnemyId++,
      role,
      rig,
      x,
      z,
      hp: maxHp,
      maxHp,
      alive: true,
      yaw: Math.random() * Math.PI * 2,
      patrol,
      patrolIdx: 0,
      alerted: false,
      fireCooldown: 0.8 + Math.random() * 1.1,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      strafeTimer: 1.5 + Math.random() * 2,
      walkPhase: Math.random() * 6,
      hitFlash: 0,
      muzzleTimer: 0,
      deathTimer: 0,
      hitMeshes,
    });
  }

  private spawnCampaignPhase(phase: 1 | 2 | 3): void {
    const list = CAMPAIGN_SPAWNS.filter((s) => s.phase === phase);
    for (const s of list) {
      this.spawnEnemy(s.x, s.z, s.role, s.patrol);
    }
  }

  private spawnCommanderVip(): void {
    if (this.commander) {
      this.scene.remove(this.commander.rig.root);
    }
    const rig = createCommanderVip(this.tex.contactShadow);
    const cx = 0;
    const cz = -14;
    rig.root.position.set(cx, 0, cz);
    rig.root.rotation.y = 0; // facing South (+Z)
    this.scene.add(rig.root);
    this.commander = {
      rig,
      x: cx,
      z: cz,
      hp: this.commanderMaxHp,
      maxHp: this.commanderMaxHp,
      alive: true,
      yaw: 0,
      fireCooldown: 0.9,
      muzzleTimer: 0,
      hitFlash: 0,
    };
  }

  private spawnEnemyTank(x: number, z: number): void {
    const scale = this.difficultyScale();
    const id = this.nextTankId++;
    const rig = createEnemyTank(this.tex.contactShadow);
    const hitMeshes: THREE.Object3D[] = [];
    rig.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj !== rig.hpBarBg && obj !== rig.hpBarFill && obj !== rig.muzzleFlash) {
        obj.userData.tankId = id;
        obj.userData.hitZone = 'tank';
        hitMeshes.push(obj);
      }
    });
    const maxHp = Math.round(420 * scale.hpMult);
    const initYaw = Math.atan2(-x, -14 - z);
    rig.root.position.set(x, 0, z);
    rig.root.rotation.y = initYaw;
    this.scene.add(rig.root);
    this.tanks.push({
      id,
      rig,
      x,
      z,
      hp: maxHp,
      maxHp,
      alive: true,
      hullYaw: initYaw,
      turretYaw: initYaw,
      fireCooldown: 2.2 + Math.random() * 1.4,
      muzzleTimer: 0,
      hitFlash: 0,
      deathTimer: 4.5,
      hitMeshes,
    });
  }

  private spawnCommanderAssaultWave(wave: number): void {
    const assaultSpawns: [number, number][] = [
      [0, 26],
      [-14, 22],
      [14, 22],
      [-24, 10],
      [22, 10],
      [-18, 2],
      [18, 2],
      ...SURVIVAL_SPAWN_RING,
    ];
    const count =
      wave === 1 ? 6 : wave === 2 ? 8 : wave === 3 ? 10 : wave === 4 ? 7 : wave === 5 ? 9 : 10;
    for (let i = 0; i < count; i++) {
      const [sx, sz] = assaultSpawns[i % assaultSpawns.length];
      const jitterX = (Math.random() - 0.5) * 3.0;
      const jitterZ = (Math.random() - 0.5) * 3.0;
      const role: 'rifleman' | 'flanker' | 'boss' =
        (wave === 3 || wave === 6) && i === count - 1
          ? 'boss'
          : i % 3 === 0
            ? 'flanker'
            : 'rifleman';
      this.spawnEnemy(sx + jitterX, sz + jitterZ, role, [
        [0, -14],
        [sx * 0.4, sz * 0.4],
      ]);
      // Immediately alert assaulting enemies so they march on the Commander!
      const spawned = this.enemies[this.enemies.length - 1];
      if (spawned) spawned.alerted = true;
    }

    if (wave === 4) {
      this.rpgUnlocked = true;
      this.magAmmo.rpg = WEAPONS.rpg.magSize;
      this.reserveAmmo.rpg = WEAPONS.rpg.reserveStart;
      this.viewmodel.rpgWarhead.visible = true;
      this.switchWeapon('rpg');
      this.spawnEnemyTank(0, 28);
      this.showKillFeed('هشدار! تانک دشمن وارد شد — آرپی‌جی (کلید ۳) فعال شد!');
    } else if (wave === 5) {
      this.reserveAmmo.rpg = Math.min(14, this.reserveAmmo.rpg + 4);
      this.spawnEnemyTank(-12, 26);
      this.showKillFeed('موج ۵ از ۶: تانک دشمن و پیاده‌نظام سنگین در حال یورش!');
    } else if (wave === 6) {
      this.reserveAmmo.rpg = Math.min(16, this.reserveAmmo.rpg + 6);
      this.spawnEnemyTank(-12, 26);
      this.spawnEnemyTank(12, 26);
      this.showKillFeed('موج نهایی ۶ از ۶: دو تانک و فرمانده دشمن!');
    } else {
      this.showKillFeed(`موج حمله ${wave} از ۶ به سمت فرمانده آغاز شد!`);
    }
  }

  private spawnPickup(x: number, z: number, kind: 'health' | 'ammo'): void {
    const g = new THREE.Group();
    const boxMat = new THREE.MeshStandardMaterial({
      color: kind === 'health' ? 0x16a34a : 0xd97706,
      roughness: 0.45,
      metalness: 0.25,
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.36, 0.55), boxMat);
    box.position.y = 0.42;
    g.add(box);
    const crossMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.08), crossMat);
    bar1.position.set(0, 0.62, 0);
    g.add(bar1);
    if (kind === 'health') {
      const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.28), crossMat);
      bar2.position.set(0, 0.62, 0);
      g.add(bar2);
    }
    g.position.set(x, 0, z);
    this.scene.add(g);
    this.pickups.push({ kind, mesh: g, x, z, life: 28 });
  }

  private showKillFeed(msg: string): void {
    this.killFeedText = msg;
    this.killFeedTimer = 2.6;
  }

  // === Input Bindings ===

  private bindEvents(): void {
    this.boundKeyDown = (e: KeyboardEvent) => {
      if (this.screen === 'playing') {
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          e.preventDefault();
        }
      }
      this.keys.add(e.code);

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.screen === 'playing') this.pauseGame();
        else if (this.screen === 'paused') this.resumeGame();
      }
      if (this.screen !== 'playing') return;

      if (e.code === 'KeyR') this.startReload();
      if (e.code === 'KeyG') this.throwGrenade();
      if (e.code === 'Digit1') this.switchWeapon('m4a1');
      if (e.code === 'Digit2') this.switchWeapon('mp5');
      if (e.code === 'Digit3') this.switchWeapon('rpg');
      if (e.code === 'KeyC') this.isCrouching = !this.isCrouching;
      if (e.code === 'Space' && this.grounded) {
        this.vy = 6.9;
        this.grounded = false;
      }
      if (e.code === 'KeyF') this.firingHeld = true;
    };

    this.boundKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
      if (e.code === 'KeyF') this.firingHeld = false;
    };

    this.boundMouseDown = (e: MouseEvent) => {
      if (this.screen !== 'playing') return;
      if (e.target !== this.renderer.domElement) return;
      this.audio.unlock();

      if (e.button === 0) {
        if (!this.pointerLocked && !this.isTouchDevice) {
          this.requestLockIfDesktop();
        }
        this.firingHeld = true;
        this.isDraggingLook = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      } else if (e.button === 2) {
        this.isAiming = true;
      }
    };

    this.boundMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        this.firingHeld = false;
        this.isDraggingLook = false;
      } else if (e.button === 2) {
        this.isAiming = false;
      }
    };

    this.boundMouseMove = (e: MouseEvent) => {
      if (this.screen !== 'playing') return;
      const sens = 0.0022 * this.sensitivity * (this.isAiming ? 0.58 : 1.0);
      if (this.pointerLocked) {
        this.yaw -= e.movementX * sens;
        this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens, -1.25, 1.25);
      } else if (this.isDraggingLook) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.yaw -= dx * sens * 1.3;
        this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens * 1.3, -1.25, 1.25);
      }
    };

    this.boundContextMenu = (e: MouseEvent) => {
      if (e.target === this.renderer.domElement) e.preventDefault();
    };

    this.boundPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
      this.emitHud();
    };

    this.boundResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      if (this.composer) {
        this.composer.setSize(w, h);
      }
      if (this.bloomPass) {
        this.bloomPass.resolution.set(w, h);
      }
    };

    this.boundContextLost = (e: Event) => {
      e.preventDefault();
    };

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mouseup', this.boundMouseUp);
    window.addEventListener('mousemove', this.boundMouseMove);
    window.addEventListener('contextmenu', this.boundContextMenu);
    document.addEventListener('pointerlockchange', this.boundPointerLockChange);
    window.addEventListener('resize', this.boundResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);
  }

  public addLookDelta(dx: number, dy: number): void {
    const sens = 0.004 * this.sensitivity * (this.isAiming ? 0.58 : 1.0);
    this.yaw -= dx * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, -1.25, 1.25);
  }

  // === Weapons & Combat ===

  private startReload(): void {
    const spec = WEAPONS[this.weaponId];
    if (this.isReloading) return;
    if (this.magAmmo[this.weaponId] >= spec.magSize) return;
    if (this.reserveAmmo[this.weaponId] <= 0) return;
    this.isReloading = true;
    this.reloadTimer = spec.reloadTime;
    this.isAiming = false;
    this.audio.playReload('start');
  }

  private fireWeapon(): void {
    const spec = WEAPONS[this.weaponId];
    if (this.isReloading || this.fireCooldown > 0) return;

    const ammo = this.magAmmo[this.weaponId];
    if (ammo <= 0) {
      this.fireCooldown = 0.25;
      this.audio.playDryFire();
      this.startReload();
      return;
    }

    this.magAmmo[this.weaponId] = ammo - 1;
    this.fireCooldown = 1 / spec.fireRate;
    this.muzzleFlashTimer = 0.055;
    this.recoilKickZ = this.weaponId === 'rpg' ? 0.16 : 0.08;
    this.recoilKickPitch += spec.recoilPitch;
    this.yaw += (Math.random() - 0.5) * spec.recoilYaw * 2;
    this.screenShake = Math.max(this.screenShake, this.weaponId === 'rpg' ? 0.12 : 0.015);

    if (this.weaponId === 'rpg') {
      this.audio.playRocketLaunch();
      this.viewmodel.rpgWarhead.visible = false;
      this.camera.getWorldDirection(_dir);
      const origin = _v3A.set(
        this.px + _dir.x * 1.15,
        this.py + this.eyeHeight - 0.1 + _dir.y * 0.9,
        this.pz + _dir.z * 1.15,
      );
      this.spawnRocket(origin, _dir, 42, 'player');
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (Math.hypot(e.x - this.px, e.z - this.pz) < 55) e.alerted = true;
      }
      if (this.magAmmo.rpg === 0 && this.reserveAmmo.rpg > 0) {
        this.startReload();
      }
      return;
    }

    this.audio.playGunshot(this.weaponId);

    // Alert nearby enemies on gunfire
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dist = Math.hypot(e.x - this.px, e.z - this.pz);
      if (dist < 42) e.alerted = true;
    }

    // Raycast shot with slight spread
    const spread = this.isAiming ? spec.spreadAds : spec.spreadHip * (this.isSprinting ? 1.5 : 1.0);
    _ndcCenter.set((Math.random() - 0.5) * spread * 2, (Math.random() - 0.5) * spread * 2);
    _raycaster.setFromCamera(_ndcCenter, this.camera);
    _raycaster.near = 0.1;
    _raycaster.far = spec.range;

    // Collect enemy & tank hit meshes + solid world meshes
    const targets: THREE.Object3D[] = [...this.solidRaycastMeshes];
    for (const e of this.enemies) {
      if (e.alive) targets.push(...e.hitMeshes);
    }
    for (const t of this.tanks) {
      if (t.alive) targets.push(...t.hitMeshes);
    }

    const hits = _raycaster.intersectObjects(targets, true);
    let endPoint = _v3A.copy(_raycaster.ray.origin).addScaledVector(_raycaster.ray.direction, 65);

    if (hits.length > 0) {
      const hit = hits[0];
      endPoint = hit.point.clone();
      const enemyId = hit.object.userData.enemyId as number | undefined;
      const tankId = hit.object.userData.tankId as number | undefined;
      if (enemyId !== undefined) {
        const enemy = this.enemies.find((en) => en.id === enemyId && en.alive);
        if (enemy) {
          const isHead = hit.object.userData.hitZone === 'head';
          const dmg = spec.damage * (isHead ? spec.headshotMult : 1.0);
          this.damageEnemy(enemy, dmg, isHead, hit.point);
        }
      } else if (tankId !== undefined) {
        const tank = this.tanks.find((tk) => tk.id === tankId && tk.alive);
        if (tank) {
          this.damageTank(tank, spec.damage * 0.25, hit.point);
        }
      } else {
        this.spawnSparks(hit.point, 4, this.sparkMat);
      }
    }

    // Muzzle world origin for tracer line
    this.viewmodel.muzzleFlash.getWorldPosition(_v3B);
    this.spawnTracer(_v3B, endPoint, this.tracerPlayerMat, 0.065);

    if (this.magAmmo[this.weaponId] === 0 && this.reserveAmmo[this.weaponId] > 0) {
      this.startReload();
    }
  }

  private damageEnemy(enemy: EnemyEntity, dmg: number, isHead: boolean, hitPoint: THREE.Vector3): void {
    enemy.hp -= dmg;
    enemy.alerted = true;
    enemy.hitFlash = 0.1;
    this.spawnSparks(hitPoint, isHead ? 7 : 4, this.bloodMat);

    if (enemy.hp <= 0) {
      enemy.alive = false;
      enemy.hp = 0;
      enemy.deathTimer = 2.6;
      enemy.rig.hpBarBg.visible = false;
      enemy.rig.hpBarFill.visible = false;
      this.kills += 1;
      if (isHead) this.headshots += 1;
      this.score += enemy.role === 'boss' ? 500 : isHead ? 150 : 100;
      this.hitMarker = isHead ? 'headshot' : 'kill';
      this.hitMarkerSeq += 1;
      this.audio.playHitmarker(isHead ? 'headshot' : 'kill');
      this.showKillFeed(
        enemy.role === 'boss'
          ? 'فرمانده دشمن حذف شد (+۵۰۰)'
          : isHead
            ? 'شلیک دقیق به سر (+۱۵۰)'
            : 'نیروی دشمن حذف شد (+۱۰۰)',
      );

      // Chance to drop Health or Ammo pickup
      if (enemy.role === 'boss' || Math.random() < 0.45) {
        const dropKind = this.health < 65 ? 'health' : 'ammo';
        this.spawnPickup(enemy.x, enemy.z, dropKind);
      }
    } else {
      enemy.rig.hpBarBg.visible = true;
      enemy.rig.hpBarFill.visible = true;
      const ratio = Math.max(0.02, enemy.hp / enemy.maxHp);
      enemy.rig.hpBarFill.scale.x = ratio;
      this.hitMarker = isHead ? 'headshot' : 'normal';
      this.hitMarkerSeq += 1;
      this.audio.playHitmarker(isHead ? 'headshot' : 'normal');
    }
  }

  private throwGrenade(): void {
    if (this.grenadesCount <= 0) return;
    this.grenadesCount -= 1;
    this.audio.playReload('start');

    const mesh = new THREE.Mesh(this.grenadeGeo, this.grenadeMat);
    this.camera.getWorldDirection(_dir);
    mesh.position.set(
      this.px + _dir.x * 0.6,
      this.py + this.eyeHeight - 0.15 + _dir.y * 0.5,
      this.pz + _dir.z * 0.6,
    );
    this.scene.add(mesh);

    const speed = 18.5;
    this.grenades.push({
      mesh,
      vx: _dir.x * speed,
      vy: _dir.y * speed + 4.8,
      vz: _dir.z * speed,
      fuse: 1.65,
      bounces: 0,
    });
    this.emitHud();
  }

  private detonateGrenade(g: GrenadeEntity): void {
    const pos = g.mesh.position;
    const distToPlayer = Math.hypot(this.px - pos.x, this.pz - pos.z);
    this.audio.playExplosion(distToPlayer);
    this.screenShake = Math.max(this.screenShake, Math.min(0.42, 4.5 / (distToPlayer + 4)));
    if (distToPlayer < 14) {
      this.explosionFlash = Math.max(this.explosionFlash, Math.min(0.7, 1 - distToPlayer / 14));
    }

    // Visual blast particles
    this.spawnSparks(pos, 22, this.sparkMat, 9.5);
    this.spawnSparks(pos, 14, this.smokeMat, 5.0);

    // Damage enemies and tanks within radius
    const blastRadius = 9.5;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - pos.x, e.z - pos.z);
      if (d < blastRadius) {
        const falloff = 1 - d / blastRadius;
        this.damageEnemy(e, 145 * falloff, false, _v3C.set(e.x, 1.1, e.z));
      }
    }
    for (const t of this.tanks) {
      if (!t.alive) continue;
      const d = Math.hypot(t.x - pos.x, t.z - pos.z);
      if (d < blastRadius) {
        const falloff = 1 - d / blastRadius;
        this.damageTank(t, 150 * falloff, _v3C.set(t.x, 1.4, t.z));
      }
    }

    // Mild self-damage if too close
    if (distToPlayer < 6.0) {
      this.damagePlayer(Math.round(35 * (1 - distToPlayer / 6.0)));
    }
    this.scene.remove(g.mesh);
  }

  private damageTank(tank: TankEntity, dmg: number, hitPoint: THREE.Vector3): void {
    if (!tank.alive) return;
    tank.hp -= dmg;
    tank.hitFlash = 0.12;
    this.spawnSparks(hitPoint, 6, this.sparkMat, 6.5);

    if (tank.hp <= 0) {
      tank.alive = false;
      tank.hp = 0;
      tank.deathTimer = 4.2;
      tank.rig.hpBarBg.visible = false;
      tank.rig.hpBarFill.visible = false;
      tank.rig.muzzleFlash.visible = false;
      tank.rig.hullMat.color.setHex(0x1f1d1b);
      const distToPlayer = Math.hypot(this.px - tank.x, this.pz - tank.z);
      this.audio.playExplosion(distToPlayer);
      this.screenShake = Math.max(this.screenShake, Math.min(0.45, 5.5 / (distToPlayer + 5)));
      if (distToPlayer < 18) {
        this.explosionFlash = Math.max(this.explosionFlash, Math.min(0.75, 1 - distToPlayer / 18));
      }
      this.spawnSparks(_v3C.set(tank.x, 1.5, tank.z), 28, this.sparkMat, 11);
      this.spawnSparks(_v3C.set(tank.x, 1.8, tank.z), 18, this.smokeMat, 5.5);
      this.kills += 1;
      this.score += 600;
      this.hitMarker = 'kill';
      this.hitMarkerSeq += 1;
      this.audio.playHitmarker('kill');
      this.showKillFeed('تانک دشمن منهدم شد! (+۶۰۰)');
      this.spawnPickup(tank.x - 1.4, tank.z, 'ammo');
      this.spawnPickup(tank.x + 1.4, tank.z, 'health');
    } else {
      const ratio = Math.max(0.02, tank.hp / tank.maxHp);
      tank.rig.hpBarFill.scale.x = ratio;
      this.hitMarker = 'normal';
      this.hitMarkerSeq += 1;
      this.audio.playHitmarker('normal');
    }
  }

  private spawnRocket(origin: THREE.Vector3, dirVec: THREE.Vector3, speed: number, owner: 'player' | 'tank'): void {
    const g = new THREE.Group();
    const mat = owner === 'player' ? this.rocketPlayerMat : this.rocketTankMat;
    const body = new THREE.Mesh(this.rocketBodyGeo, mat);
    const tip = new THREE.Mesh(this.rocketTipGeo, mat);
    tip.position.z = 0.38;
    const glow = new THREE.Mesh(this.sparkGeo, this.rocketGlowMat);
    glow.position.z = -0.34;
    glow.scale.setScalar(owner === 'tank' ? 2.4 : 1.7);
    g.add(body, tip, glow);
    if (owner === 'tank') g.scale.setScalar(1.45);
    g.position.copy(origin);
    _v3B.copy(origin).add(dirVec);
    g.lookAt(_v3B);
    this.scene.add(g);
    this.rockets.push({
      mesh: g,
      owner,
      vx: dirVec.x * speed,
      vy: dirVec.y * speed,
      vz: dirVec.z * speed,
      life: 4.0,
      smokeTimer: 0,
    });
  }

  private detonateRocket(r: RocketEntity): void {
    const pos = r.mesh.position;
    const distToPlayer = Math.hypot(this.px - pos.x, this.pz - pos.z);
    this.audio.playExplosion(distToPlayer);
    this.screenShake = Math.max(this.screenShake, Math.min(0.42, 4.8 / (distToPlayer + 4.5)));
    if (distToPlayer < 15) {
      this.explosionFlash = Math.max(this.explosionFlash, Math.min(0.7, 1 - distToPlayer / 15));
    }

    this.spawnSparks(pos, 22, this.sparkMat, 9.8);
    this.spawnSparks(pos, 14, this.smokeMat, 4.8);

    if (r.owner === 'player') {
      const blastRadius = 9.2;
      for (const t of this.tanks) {
        if (!t.alive) continue;
        const d = Math.hypot(t.x - pos.x, t.z - pos.z);
        if (d < blastRadius) {
          const falloff = Math.max(0.45, 1 - d / blastRadius);
          this.damageTank(t, WEAPONS.rpg.damage * falloff, _v3C.set(t.x, 1.4, t.z));
        }
      }
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - pos.x, e.z - pos.z);
        if (d < blastRadius) {
          const falloff = 1 - d / blastRadius;
          this.damageEnemy(e, 240 * falloff, false, _v3C.set(e.x, 1.1, e.z));
        }
      }
      if (distToPlayer < 4.5) {
        this.damagePlayer(Math.round(28 * (1 - distToPlayer / 4.5)));
      }
    } else {
      const scale = this.difficultyScale();
      const blastRadius = 6.2;
      if (this.commander && this.commander.alive) {
        const dc = Math.hypot(this.commander.x - pos.x, this.commander.z - pos.z);
        if (dc < blastRadius) {
          const falloff = Math.max(0.35, 1 - dc / blastRadius);
          this.damageCommander(Math.round(28 * scale.dmgMult * falloff));
        }
      }
      if (distToPlayer < blastRadius) {
        const falloff = Math.max(0.3, 1 - distToPlayer / blastRadius);
        this.damagePlayer(Math.round(24 * scale.dmgMult * falloff));
      }
    }
    this.scene.remove(r.mesh);
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3, mat: THREE.LineBasicMaterial, duration: number): void {
    const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ mesh: line, life: duration, maxLife: duration });
  }

  private spawnSparks(origin: THREE.Vector3, count: number, mat: THREE.MeshBasicMaterial, speed = 5.5): void {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.sparkGeo, mat);
      m.position.copy(origin);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * speed * 2,
        vy: Math.random() * speed + 1.2,
        vz: (Math.random() - 0.5) * speed * 2,
        life: 0.25 + Math.random() * 0.35,
        maxLife: 0.6,
        gravity: mat === this.smokeMat ? -1.5 : 14,
      });
    }
  }

  private damagePlayer(dmg: number): void {
    if (this.screen !== 'playing') return;
    this.health = Math.max(0, this.health - dmg);
    this.damageFlash = Math.min(1, this.damageFlash + 0.55);
    this.screenShake = Math.max(this.screenShake, 0.085);
    this.audio.playPlayerHurt();
    if (this.health <= 0) {
      this.finishMatch('defeat');
    }
  }

  private finishMatch(result: 'victory' | 'defeat'): void {
    this.screen = result;
    this.firingHeld = false;
    this.isAiming = false;
    this.keys.clear();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.stats.totalKills += this.kills;
    if (this.score > this.stats.bestScore) this.stats.bestScore = this.score;
    if (result === 'victory' && this.mode === 'campaign') {
      if (this.stats.bestCampaignTime === null || this.elapsedMissionSec < this.stats.bestCampaignTime) {
        this.stats.bestCampaignTime = this.elapsedMissionSec;
      }
      this.audio.playObjectiveBeep(true);
    }
    if (this.mode === 'defend_commander' && this.wave > this.stats.bestSurvivalWave) {
      this.stats.bestSurvivalWave = this.wave;
    }
    this.saveStats();
    this.emitHud();
  }

  // === Collision Resolution ===

  private resolveHorizontal(x: number, z: number, radius: number): [number, number] {
    let rx = THREE.MathUtils.clamp(x, BASE_BOUNDS.minX + radius, BASE_BOUNDS.maxX - radius);
    let rz = THREE.MathUtils.clamp(z, BASE_BOUNDS.minZ + radius, BASE_BOUNDS.maxZ - radius);

    for (const box of this.colliders) {
      if (this.py > box.maxY - 0.15) continue;
      const closestX = THREE.MathUtils.clamp(rx, box.minX, box.maxX);
      const closestZ = THREE.MathUtils.clamp(rz, box.minZ, box.maxZ);
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          // Inside box — eject along nearest face
          const dLeft = Math.abs(rx - box.minX);
          const dRight = Math.abs(box.maxX - rx);
          const dFront = Math.abs(box.maxZ - rz);
          const dBack = Math.abs(rz - box.minZ);
          const m = Math.min(dLeft, dRight, dFront, dBack);
          if (m === dLeft) rx = box.minX - radius;
          else if (m === dRight) rx = box.maxX + radius;
          else if (m === dBack) rz = box.minZ - radius;
          else rz = box.maxZ + radius;
        }
      }
    }
    return [rx, rz];
  }

  private hasLineOfSight(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    _v3A.set(ax, ay, az);
    _v3B.set(bx - ax, by - ay, bz - az);
    const dist = _v3B.length();
    if (dist < 0.01) return true;
    _v3B.divideScalar(dist);
    _raycaster.set(_v3A, _v3B);
    _raycaster.near = 0.2;
    _raycaster.far = dist - 0.2;
    const hits = _raycaster.intersectObjects(this.solidRaycastMeshes, true);
    return hits.length === 0;
  }

  // === Main Simulation Tick ===

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsedClock += dt;

    this.updateEnvironment(dt);

    if (this.screen === 'menu') {
      // Sweeping scenic camera over Main Gate & Command Center (matches PDF page 2!)
      this.menuOrbit += dt * 0.14;
      const cx = Math.sin(this.menuOrbit) * 14;
      const cz = 32 + Math.cos(this.menuOrbit * 0.7) * 3;
      this.camera.position.set(cx, 5.2 + Math.sin(this.menuOrbit * 1.1) * 0.6, cz);
      this.camera.lookAt(0, 5.8, -18);
      this.camera.fov = 62;
      this.camera.updateProjectionMatrix();
      this.updateAmbientEnemies(dt);
      this.updateAmbientAllies(dt);
    } else if (this.screen === 'playing') {
      this.elapsedMissionSec += dt;
      this.updatePlayer(dt);
      this.updateWeapon(dt);
      this.updateAllies(dt);
      this.updateCommander(dt);
      this.updateEnemies(dt);
      this.updateTanks(dt);
      this.updateRockets(dt);
      this.updateProjectilesAndFX(dt);
      this.updatePickups(dt);
      this.updateObjectives(dt);
      this.hudTimer += dt;
      if (this.hudTimer >= 0.05) {
        this.hudTimer = 0;
        this.emitHud();
      }
    } else {
      // Paused / End screen: keep gentle rotor/fire alive
      this.updateProjectilesAndFX(dt);
    }

    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.scheduleNextFrame();
  }

  private updateEnvironment(dt: number): void {
    // Advance procedural clouds & gently drift atmospheric dust motes
    if (this.skyMat.uniforms.uTime) {
      this.skyMat.uniforms.uTime.value = this.elapsedClock;
    }
    if (this.dustPoints) {
      this.dustPoints.rotation.y += dt * 0.006;
      this.dustPoints.position.y = Math.sin(this.elapsedClock * 0.25) * 0.35;
    }

    // Flicker burning fire barrels
    for (const fb of this.fireBarrels) {
      const f = 0.85 + Math.sin(this.elapsedClock * 11 + fb.phase) * 0.18 + Math.sin(this.elapsedClock * 23 + fb.phase) * 0.08;
      fb.flame.scale.set(0.95 + (f - 0.9) * 0.5, f, 0.95 + (f - 0.9) * 0.5);
      fb.light.intensity = 7.5 + f * 3.5;
    }

    // Rotate Command Center radar dish
    if (this.radarDish) {
      this.radarDish.rotation.y += dt * 0.55;
    }

    // Blink red aviation beacon on Comms Tower
    if (this.commsBeacon) {
      this.commsBeacon.visible = Math.sin(this.elapsedClock * 4.5) > -0.15;
    }

    // Patrol helicopter orbit (or descend to Helipad C in Phase 4!)
    this.patrolHeli.mainRotor.rotation.y += dt * 22;
    this.patrolHeli.tailRotor.rotation.x += dt * 28;
    if (this.screen === 'playing' && this.mode === 'campaign' && this.campaignPhase === 4) {
      const ex = OBJECTIVES.helipadExtract.x;
      const ez = OBJECTIVES.helipadExtract.z;
      this.patrolHeli.group.position.x = THREE.MathUtils.damp(this.patrolHeli.group.position.x, ex, 1.4, dt);
      this.patrolHeli.group.position.y = THREE.MathUtils.damp(this.patrolHeli.group.position.y, 4.2, 1.2, dt);
      this.patrolHeli.group.position.z = THREE.MathUtils.damp(this.patrolHeli.group.position.z, ez, 1.4, dt);
      this.patrolHeli.group.rotation.z = THREE.MathUtils.damp(this.patrolHeli.group.rotation.z, 0, 2, dt);
    } else {
      this.heliOrbitAngle += dt * 0.22;
      const hx = Math.cos(this.heliOrbitAngle) * 34;
      const hz = Math.sin(this.heliOrbitAngle) * 26 - 8;
      this.patrolHeli.group.position.set(hx, 23 + Math.sin(this.elapsedClock * 0.9) * 1.2, hz);
      this.patrolHeli.group.rotation.y = -this.heliOrbitAngle;
      this.patrolHeli.group.rotation.z = 0.12;
    }
    if (this.screen === 'playing') {
      const hd = this.patrolHeli.group.position.distanceTo(this.camera.position);
      this.audio.tickHelicopter(dt, hd);
    }

    // Decay HUD flashes & killfeed
    this.damageFlash = Math.max(0, this.damageFlash - dt * 1.8);
    this.explosionFlash = Math.max(0, this.explosionFlash - dt * 2.2);
    this.screenShake = Math.max(0, this.screenShake - dt * 0.75);
    if (this.killFeedTimer > 0) {
      this.killFeedTimer -= dt;
      if (this.killFeedTimer <= 0) this.killFeedText = null;
    }
  }

  private updateAmbientEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (!e.alive || e.patrol.length < 2) continue;
      const [tx, tz] = e.patrol[e.patrolIdx];
      const dx = tx - e.x;
      const dz = tz - e.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.8) {
        e.patrolIdx = (e.patrolIdx + 1) % e.patrol.length;
      } else {
        const sp = 1.9;
        e.x += (dx / dist) * sp * dt;
        e.z += (dz / dist) * sp * dt;
        e.yaw = Math.atan2(dx, dz);
        e.walkPhase += dt * 5.2;
        e.rig.leftLeg.rotation.x = Math.sin(e.walkPhase) * 0.45;
        e.rig.rightLeg.rotation.x = -Math.sin(e.walkPhase) * 0.45;
      }
      e.rig.root.position.set(e.x, 0, e.z);
      e.rig.root.rotation.y = e.yaw;
    }
  }

  private updatePlayer(dt: number): void {
    const forward = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) - this.touchMoveY;
    const strafe = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) + this.touchMoveX;

    const moving = Math.abs(forward) > 0.05 || Math.abs(strafe) > 0.05;
    this.isSprinting = moving && forward > 0.2 && this.keys.has('ShiftLeft') && !this.isCrouching && !this.isAiming;

    const moveSpeed = this.isCrouching ? 4.3 : this.isAiming ? 4.8 : this.isSprinting ? 10.2 : 7.4;

    if (moving) {
      const len = Math.max(1, Math.hypot(forward, strafe));
      const nf = forward / len;
      const ns = strafe / len;
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      // Forward vector for yaw=0 is (0, 0, -1)
      const vx = (-sin * nf + cos * ns) * moveSpeed;
      const vz = (-cos * nf - sin * ns) * moveSpeed;
      [this.px, this.pz] = this.resolveHorizontal(this.px + vx * dt, this.pz + vz * dt, 0.52);

      this.walkBob += dt * (this.isSprinting ? 13.5 : this.isCrouching ? 6.5 : 9.5);
      this.stepTimer += dt;
      const stepInterval = this.isSprinting ? 0.31 : this.isCrouching ? 0.55 : 0.43;
      if (this.grounded && this.stepTimer >= stepInterval) {
        this.stepTimer = 0;
        this.audio.playFootstep(this.isSprinting);
      }
    }

    // Jump & Gravity
    this.vy -= 18.5 * dt;
    this.py += this.vy * dt;
    if (this.py <= 0) {
      this.py = 0;
      this.vy = 0;
      this.grounded = true;
    }

    // Smooth crouch eye height
    const targetEye = this.isCrouching ? 1.08 : 1.72;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 12, dt);

    // Recoil pitch recovery
    this.recoilKickPitch = THREE.MathUtils.damp(this.recoilKickPitch, 0, 12, dt);

    // Camera position + subtle bob & shake
    const bobY = moving && this.grounded && !this.isAiming ? Math.sin(this.walkBob * 2) * 0.04 : 0;
    const shakeX = (Math.random() - 0.5) * this.screenShake;
    const shakeY = (Math.random() - 0.5) * this.screenShake;
    this.camera.position.set(this.px + shakeX, this.py + this.eyeHeight + bobY + shakeY, this.pz);
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = THREE.MathUtils.clamp(this.pitch + this.recoilKickPitch, -1.35, 1.35);

    // Smooth FOV zoom (ADS vs Sprint vs Normal)
    const spec = WEAPONS[this.weaponId];
    const targetFov = this.isAiming ? spec.adsFov : this.isSprinting ? 79 : 72;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 13, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private updateWeapon(dt: number): void {
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.recoilKickZ = THREE.MathUtils.damp(this.recoilKickZ, 0, 16, dt);

    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const spec = WEAPONS[this.weaponId];
        const needed = spec.magSize - this.magAmmo[this.weaponId];
        const take = Math.min(needed, this.reserveAmmo[this.weaponId]);
        this.magAmmo[this.weaponId] += take;
        this.reserveAmmo[this.weaponId] -= take;
        this.isReloading = false;
        this.viewmodel.rpgWarhead.visible = this.magAmmo.rpg > 0;
        this.audio.playReload('end');
      } else if (this.weaponId === 'rpg' && this.reloadTimer < 0.6) {
        this.viewmodel.rpgWarhead.visible = true;
      }
    } else if (this.firingHeld) {
      this.fireWeapon();
    }

    // Muzzle flash sprite & light
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      this.viewmodel.muzzleFlash.visible = true;
      this.viewmodel.muzzleFlash.rotation.z = Math.random() * Math.PI;
      this.muzzleLight.intensity = 4.2;
    } else {
      this.viewmodel.muzzleFlash.visible = false;
      this.muzzleLight.intensity = 0;
    }

    // Smooth weapon ADS / sway / reload animation
    const targetX = this.isAiming ? 0 : 0.22;
    const targetY = this.isAiming ? -0.142 : this.isReloading ? -0.34 : -0.22;
    const targetZ = (this.isAiming ? -0.34 : -0.44) + this.recoilKickZ;
    const swayX = this.isAiming ? 0 : Math.cos(this.walkBob) * 0.009;
    const swayY = this.isAiming ? 0 : Math.abs(Math.sin(this.walkBob)) * 0.008;

    const vm = this.viewmodel.container;
    vm.position.x = THREE.MathUtils.damp(vm.position.x, targetX + swayX, 16, dt);
    vm.position.y = THREE.MathUtils.damp(vm.position.y, targetY - swayY, 16, dt);
    vm.position.z = THREE.MathUtils.damp(vm.position.z, targetZ, 20, dt);

    const targetRotX = this.isReloading ? -0.45 : this.isSprinting ? -0.18 : 0;
    const targetRotZ = this.isReloading ? 0.35 : this.isSprinting ? 0.14 : 0;
    vm.rotation.x = THREE.MathUtils.damp(vm.rotation.x, targetRotX, 10, dt);
    vm.rotation.z = THREE.MathUtils.damp(vm.rotation.z, targetRotZ, 10, dt);
  }

  private updateEnemies(dt: number): void {
    const scale = this.difficultyScale();
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        e.deathTimer -= dt;
        // Tip over cleanly onto ground
        e.rig.body.rotation.x = THREE.MathUtils.damp(e.rig.body.rotation.x, Math.PI * 0.48, 8, dt);
        e.rig.body.position.y = THREE.MathUtils.damp(e.rig.body.position.y, 0.18, 8, dt);
        if (e.deathTimer <= 0) {
          this.scene.remove(e.rig.root);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      // Hit flash feedback
      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        e.rig.bodyMat.emissive.setHex(0x881111);
        e.rig.bodyMat.emissiveIntensity = 1.2;
      } else {
        e.rig.bodyMat.emissive.setHex(0x000000);
        e.rig.bodyMat.emissiveIntensity = 0;
      }

      if (e.muzzleTimer > 0) {
        e.muzzleTimer -= dt;
        e.rig.muzzleFlash.visible = true;
      } else {
        e.rig.muzzleFlash.visible = false;
      }

      const dx = this.px - e.x;
      const dz = this.pz - e.z;
      const dist = Math.hypot(dx, dz);
      const canSee =
        dist < 52 && this.hasLineOfSight(e.x, 1.5, e.z, this.px, this.py + this.eyeHeight - 0.1, this.pz);

      if (canSee && dist < 38) e.alerted = true;

      if (e.alerted) {
        const cmd = this.mode === 'defend_commander' && this.commander?.alive ? this.commander : null;
        const distCmd = cmd ? Math.hypot(cmd.x - e.x, cmd.z - e.z) : Infinity;
        const focusCmd =
          cmd !== null &&
          (distCmd < 18 || distCmd < dist * 1.15);

        const moveTargetX = focusCmd && cmd ? cmd.x : this.px;
        const moveTargetZ = focusCmd && cmd ? cmd.z : this.pz;
        const mdx = moveTargetX - e.x;
        const mdz = moveTargetZ - e.z;
        const mDist = Math.hypot(mdx, mdz);
        const canSeeCmd =
          cmd !== null &&
          distCmd < 44 &&
          this.hasLineOfSight(e.x, 1.5, e.z, cmd.x, 1.4, cmd.z);

        // Face active target
        e.yaw = Math.atan2(mdx, mdz);

        // Tactical movement (approach if far, strafe at mid-range)
        e.strafeTimer -= dt;
        if (e.strafeTimer <= 0) {
          e.strafeTimer = 1.4 + Math.random() * 1.8;
          e.strafeDir = -e.strafeDir;
        }
        const preferredDist = e.role === 'flanker' ? 11 : e.role === 'boss' ? 16 : 19;
        const speed = e.role === 'flanker' ? 4.4 : e.role === 'boss' ? 2.8 : 3.2;
        const activeSee = focusCmd ? canSeeCmd : canSee;
        let mx = 0, mz = 0;
        if (!activeSee || mDist > preferredDist + 4) {
          mx = (mdx / Math.max(0.1, mDist)) * speed;
          mz = (mdz / Math.max(0.1, mDist)) * speed;
        } else {
          // Strafe perpendicular
          mx = (-mdz / Math.max(0.1, mDist)) * speed * 0.65 * e.strafeDir;
          mz = (mdx / Math.max(0.1, mDist)) * speed * 0.65 * e.strafeDir;
        }
        const [nx, nz] = this.resolveHorizontal(e.x + mx * dt, e.z + mz * dt, 0.55);
        const moved = Math.hypot(nx - e.x, nz - e.z);
        e.x = nx;
        e.z = nz;
        if (moved > 0.005) {
          e.walkPhase += dt * 7.5;
          e.rig.leftLeg.rotation.x = Math.sin(e.walkPhase) * 0.5;
          e.rig.rightLeg.rotation.x = -Math.sin(e.walkPhase) * 0.5;
        }

        // Fire when LOS is clear (Commander priority in defend_commander, else ally/player)
        e.fireCooldown -= dt * scale.rateMult;
        if ((canSee || canSeeCmd) && e.fireCooldown <= 0) {
          e.fireCooldown = e.role === 'boss' ? 0.55 : e.role === 'flanker' ? 0.85 : 1.15;
          e.muzzleTimer = 0.07;
          this.audio.playEnemyShot(dist);

          const from = _v3A.set(e.x, 1.32, e.z);

          if (focusCmd && cmd && canSeeCmd && Math.random() < 0.72) {
            e.yaw = Math.atan2(cmd.x - e.x, cmd.z - e.z);
            const to = _v3B.set(
              cmd.x + (Math.random() - 0.5) * 0.55,
              1.3 + (Math.random() - 0.5) * 0.4,
              cmd.z + (Math.random() - 0.5) * 0.55,
            );
            this.spawnTracer(from, to, this.tracerEnemyMat, 0.09);
            if (Math.random() < 0.44) {
              const rawDmg = e.role === 'boss' ? 14 : 7;
              this.damageCommander(Math.round(rawDmg * scale.dmgMult));
            }
          } else {
            // Check if an ally is closer to enemy and in sight
            let targetAlly: AllyEntity | null = null;
            let targetAllyDist = dist * 0.92;
            for (const al of this.allies) {
              if (!al.alive) continue;
              const ad = Math.hypot(al.x - e.x, al.z - e.z);
              if (ad < targetAllyDist && ad < 28 && Math.random() < 0.45) {
                targetAllyDist = ad;
                targetAlly = al;
              }
            }

            if (targetAlly) {
              e.yaw = Math.atan2(targetAlly.x - e.x, targetAlly.z - e.z);
              const to = _v3B.set(
                targetAlly.x + (Math.random() - 0.5) * 0.6,
                1.2 + (Math.random() - 0.5) * 0.4,
                targetAlly.z + (Math.random() - 0.5) * 0.6,
              );
              this.spawnTracer(from, to, this.tracerEnemyMat, 0.09);
              if (Math.random() < 0.36) {
                const rawDmg = e.role === 'boss' ? 14 : 8;
                targetAlly.hp -= Math.round(rawDmg * scale.dmgMult);
                targetAlly.hitFlash = 0.1;
                targetAlly.regenDelay = 4.5;
                if (targetAlly.hp <= 0) {
                  targetAlly.alive = false;
                  targetAlly.hp = 0;
                  targetAlly.deathTimer = 2.8;
                  targetAlly.rig.hpBarBg.visible = false;
                  targetAlly.rig.hpBarFill.visible = false;
                  this.showKillFeed(`هم‌رزم «${targetAlly.callsign}» زمین‌گیر شد`);
                } else {
                  targetAlly.rig.hpBarBg.visible = true;
                  targetAlly.rig.hpBarFill.visible = true;
                  targetAlly.rig.hpBarFill.scale.x = Math.max(0.02, targetAlly.hp / targetAlly.maxHp);
                }
              }
            } else if (canSee) {
              // Red enemy tracer bolt toward player
              const aimErr = (this.isCrouching ? 1.4 : 0.75) * (0.5 + dist / 45);
              const to = _v3B.set(
                this.px + (Math.random() - 0.5) * aimErr,
                this.py + this.eyeHeight - 0.25 + (Math.random() - 0.5) * 0.5,
                this.pz + (Math.random() - 0.5) * aimErr,
              );
              this.spawnTracer(from, to, this.tracerEnemyMat, 0.09);

              const hitProb = THREE.MathUtils.clamp((0.52 - dist * 0.009) * (this.isCrouching ? 0.68 : 1.0), 0.14, 0.52);
              if (Math.random() < hitProb) {
                const rawDmg = e.role === 'boss' ? 12 : e.role === 'flanker' ? 7 : 8;
                this.damagePlayer(Math.round(rawDmg * scale.dmgMult));
              }
            }
          }
        }
      } else if (e.patrol.length >= 2) {
        // Calm patrol
        const [tx, tz] = e.patrol[e.patrolIdx];
        const pdx = tx - e.x;
        const pdz = tz - e.z;
        const pDist = Math.hypot(pdx, pdz);
        if (pDist < 0.8) {
          e.patrolIdx = (e.patrolIdx + 1) % e.patrol.length;
        } else {
          const sp = 2.0;
          e.x += (pdx / pDist) * sp * dt;
          e.z += (pdz / pDist) * sp * dt;
          e.yaw = Math.atan2(pdx, pdz);
          e.walkPhase += dt * 4.8;
          e.rig.leftLeg.rotation.x = Math.sin(e.walkPhase) * 0.42;
          e.rig.rightLeg.rotation.x = -Math.sin(e.walkPhase) * 0.42;
        }
      }

      e.rig.root.position.set(e.x, 0, e.z);
      e.rig.root.rotation.y = e.yaw;
      // Keep floating HP bar facing player camera
      if (e.rig.hpBarBg.visible) {
        e.rig.hpBarBg.lookAt(this.camera.position);
        e.rig.hpBarFill.lookAt(this.camera.position);
      }
    }
  }

  private updateTanks(dt: number): void {
    const scale = this.difficultyScale();
    for (let i = this.tanks.length - 1; i >= 0; i--) {
      const t = this.tanks[i];
      if (!t.alive) {
        t.deathTimer -= dt;
        if (Math.random() < dt * 5.5) {
          this.spawnSparks(_v3A.set(t.x + (Math.random() - 0.5) * 1.4, 1.4, t.z + (Math.random() - 0.5) * 1.4), 1, this.smokeMat, 2.2);
        }
        t.rig.root.position.y = THREE.MathUtils.damp(t.rig.root.position.y, -0.35, 3, dt);
        if (t.deathTimer <= 0) {
          this.scene.remove(t.rig.root);
          this.tanks.splice(i, 1);
        }
        continue;
      }

      if (t.hitFlash > 0) {
        t.hitFlash -= dt;
        t.rig.hullMat.emissive.setHex(0x883300);
        t.rig.hullMat.emissiveIntensity = 1.0;
      } else {
        t.rig.hullMat.emissive.setHex(0x000000);
        t.rig.hullMat.emissiveIntensity = 0;
      }

      if (t.muzzleTimer > 0) {
        t.muzzleTimer -= dt;
        t.rig.muzzleFlash.visible = true;
      } else {
        t.rig.muzzleFlash.visible = false;
      }

      // Advance toward Commander stopping at firing standoff (~19m)
      const cmdX = this.commander ? this.commander.x : 0;
      const cmdZ = this.commander ? this.commander.z : -14;
      const dxCmd = cmdX - t.x;
      const dzCmd = cmdZ - t.z;
      const distCmd = Math.hypot(dxCmd, dzCmd);
      if (distCmd > 19.5) {
        const sp = 2.6;
        const desiredYaw = Math.atan2(dxCmd, dzCmd);
        const diff = Math.atan2(Math.sin(desiredYaw - t.hullYaw), Math.cos(desiredYaw - t.hullYaw));
        t.hullYaw += THREE.MathUtils.clamp(diff, -dt * 1.1, dt * 1.1);
        t.x += (dxCmd / distCmd) * sp * dt;
        t.z += (dzCmd / distCmd) * sp * dt;
        t.x = THREE.MathUtils.clamp(t.x, -26, 26);
        t.z = THREE.MathUtils.clamp(t.z, -10, 32);
      }

      // Target Commander by default, or Player if dangerously close
      const distPlayer = Math.hypot(this.px - t.x, this.pz - t.z);
      const aimX = distPlayer < 13 ? this.px : cmdX;
      const aimY = distPlayer < 13 ? this.py + 1.2 : 1.25;
      const aimZ = distPlayer < 13 ? this.pz : cmdZ;
      const desiredTurret = Math.atan2(aimX - t.x, aimZ - t.z);
      const tDiff = Math.atan2(Math.sin(desiredTurret - t.turretYaw), Math.cos(desiredTurret - t.turretYaw));
      t.turretYaw += THREE.MathUtils.clamp(tDiff, -dt * 1.35, dt * 1.35);

      t.rig.root.position.set(t.x, 0, t.z);
      t.rig.root.rotation.y = t.hullYaw;
      t.rig.turret.rotation.y = t.turretYaw - t.hullYaw;
      t.rig.hpBarBg.lookAt(this.camera.position);
      t.rig.hpBarFill.lookAt(this.camera.position);

      // Cannon fire
      t.fireCooldown -= dt;
      if (t.fireCooldown <= 0 && distCmd < 48) {
        t.fireCooldown = (3.8 + Math.random() * 0.9) / scale.rateMult;
        t.muzzleTimer = 0.14;
        t.rig.muzzlePoint.getWorldPosition(_v3A);
        _v3B.set(aimX - _v3A.x, aimY - _v3A.y, aimZ - _v3A.z).normalize();
        this.spawnRocket(_v3A, _v3B, 27, 'tank');
        this.audio.playRocketLaunch();
      }
    }
  }

  private updateRockets(dt: number): void {
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.life -= dt;
      r.smokeTimer -= dt;
      const pos = r.mesh.position;
      pos.x += r.vx * dt;
      pos.y += r.vy * dt;
      pos.z += r.vz * dt;

      if (r.smokeTimer <= 0) {
        r.smokeTimer = 0.032;
        this.spawnSparks(pos, 1, this.smokeMat, 0.7);
      }

      let hit = r.life <= 0 || pos.y <= 0.15 || Math.abs(pos.x) > 58 || Math.abs(pos.z) > 62;

      if (!hit) {
        for (const c of this.colliders) {
          if (
            pos.x >= c.minX &&
            pos.x <= c.maxX &&
            pos.z >= c.minZ &&
            pos.z <= c.maxZ &&
            pos.y <= c.maxY
          ) {
            hit = true;
            break;
          }
        }
      }

      if (!hit && r.owner === 'player') {
        for (const t of this.tanks) {
          if (!t.alive) continue;
          if (Math.hypot(pos.x - t.x, pos.z - t.z) < 2.6 && pos.y < 3.0) {
            hit = true;
            break;
          }
        }
        if (!hit) {
          for (const e of this.enemies) {
            if (!e.alive) continue;
            if (Math.hypot(pos.x - e.x, pos.z - e.z) < 1.1 && pos.y < 2.2) {
              hit = true;
              break;
            }
          }
        }
      } else if (!hit && r.owner === 'tank') {
        if (this.commander && this.commander.alive) {
          if (Math.hypot(pos.x - this.commander.x, pos.z - this.commander.z) < 1.5 && pos.y < 2.3) {
            hit = true;
          }
        }
        if (!hit && Math.hypot(pos.x - this.px, pos.z - this.pz) < 1.0 && Math.abs(pos.y - (this.py + 1.1)) < 1.3) {
          hit = true;
        }
      }

      if (hit) {
        this.detonateRocket(r);
        this.rockets.splice(i, 1);
      }
    }
  }

  private updateProjectilesAndFX(dt: number): void {
    // Tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        t.mesh.geometry.dispose();
        this.tracers.splice(i, 1);
      }
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      } else {
        p.vy -= p.gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
        p.mesh.position.z += p.vz * dt;
        const s = Math.max(0.1, p.life / p.maxLife);
        p.mesh.scale.setScalar(s);
      }
    }

    // Grenades physics
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      g.vy -= 18 * dt;
      g.mesh.position.x += g.vx * dt;
      g.mesh.position.y += g.vy * dt;
      g.mesh.position.z += g.vz * dt;
      g.mesh.rotation.x += dt * 7;

      if (g.mesh.position.y < 0.14) {
        g.mesh.position.y = 0.14;
        g.vy = Math.abs(g.vy) * 0.42;
        g.vx *= 0.65;
        g.vz *= 0.65;
        if (g.bounces < 3) {
          g.bounces += 1;
          this.audio.playGrenadeBounce();
        }
      }

      if (g.fuse <= 0) {
        this.detonateGrenade(g);
        this.grenades.splice(i, 1);
      }
    }
  }

  private updatePickups(dt: number): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      pk.mesh.rotation.y += dt * 1.8;
      pk.mesh.position.y = Math.sin(this.elapsedClock * 3.5 + i) * 0.08;

      const d = Math.hypot(this.px - pk.x, this.pz - pk.z);
      if (d < 2.2) {
        if (pk.kind === 'health' && this.health < this.maxHealth) {
          this.health = Math.min(this.maxHealth, this.health + 35);
          this.showKillFeed('+۳۵ سلامتی بازیابی شد');
          this.audio.playPickup();
          this.scene.remove(pk.mesh);
          this.pickups.splice(i, 1);
          continue;
        } else if (pk.kind === 'ammo') {
          this.reserveAmmo.m4a1 += 45;
          this.reserveAmmo.mp5 += 48;
          this.grenadesCount = Math.min(5, this.grenadesCount + 1);
          if (this.rpgUnlocked) {
            this.reserveAmmo.rpg = Math.min(16, this.reserveAmmo.rpg + 2);
            this.showKillFeed('+۴۵ مهمات، +۲ راکت آرپی‌جی و ۱ نارنجک');
          } else {
            this.showKillFeed('+۴۵ مهمات و ۱ نارنجک دریافت شد');
          }
          this.audio.playPickup();
          this.scene.remove(pk.mesh);
          this.pickups.splice(i, 1);
          continue;
        }
      }
      if (pk.life <= 0) {
        this.scene.remove(pk.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  private aliveEnemiesCount(): number {
    let c = 0;
    for (const e of this.enemies) if (e.alive) c += 1;
    for (const t of this.tanks) if (t.alive) c += 1;
    return c;
  }

  private aliveTanksCount(): number {
    let c = 0;
    for (const t of this.tanks) if (t.alive) c += 1;
    return c;
  }

  private updateObjectives(dt: number): void {
    if (this.mode === 'defend_commander') {
      if (this.commander && this.commander.alive) {
        this.objectiveBeacon.visible = true;
        this.objectiveBeacon.position.set(this.commander.x, 0, this.commander.z);
        this.objectiveRingMat.color.setHex(this.commander.hp < this.commander.maxHp * 0.35 ? 0xef4444 : 0xfacc15);
      } else {
        this.objectiveBeacon.visible = false;
      }
      if (this.aliveEnemiesCount() === 0 && this.commander?.alive) {
        if (this.wave >= 6) {
          this.score += 1000;
          this.finishMatch('victory');
          return;
        }
        this.waveBreakTimer += dt;
        if (this.waveBreakTimer >= 2.4) {
          this.waveBreakTimer = 0;
          this.wave += 1;
          this.health = Math.min(this.maxHealth, this.health + (this.wave >= 4 ? 35 : 25));
          this.grenadesCount = Math.min(5, this.grenadesCount + 1);
          if (this.commander) {
            this.commander.hp = Math.min(this.commander.maxHp, this.commander.hp + (this.wave >= 4 ? 55 : 45));
            this.commander.rig.hpBarFill.scale.x = Math.max(0.02, this.commander.hp / this.commander.maxHp);
          }
          this.spawnCommanderAssaultWave(this.wave);
          this.reinforceFallenAllies();
          this.audio.playObjectiveBeep(false);
        }
      }
      return;
    }

    // === Campaign 3-Phase + Extraction ===
    const alive = this.aliveEnemiesCount();
    if (this.campaignPhase === 1) {
      this.objectiveBeacon.visible = false;
      if (alive === 0) {
        this.campaignPhase = 2;
        this.health = Math.min(this.maxHealth, this.health + 25);
        this.spawnCampaignPhase(2);
        this.reinforceFallenAllies();
        this.audio.playObjectiveBeep(false);
        this.showKillFeed('مرحله ۲: نفوذ به مرکز مخابرات (F)');
      }
    } else if (this.campaignPhase === 2) {
      const target = OBJECTIVES.commsTerminal;
      this.objectiveBeacon.visible = true;
      this.objectiveBeacon.position.set(target.x, 0, target.z);
      this.objectiveRingMat.color.setHex(0xf59e0b);
      const dist = Math.hypot(this.px - target.x, this.pz - target.z);
      if (dist < 4.5 && (this.keys.has('KeyE') || dist < 3.2)) {
        this.interactProgress += dt * 0.65;
        if (this.interactProgress >= 1) {
          this.interactProgress = 0;
          this.score += 300;
          this.campaignPhase = 3;
          this.spawnCampaignPhase(3);
          this.reinforceFallenAllies();
          this.audio.playExplosion(12);
          this.audio.playObjectiveBeep(true);
          this.spawnSparks(_v3A.set(target.x, 2.0, target.z), 18, this.sparkMat, 7);
          this.showKillFeed('دکل مخابرات منهدم شد! مرحله ۳: مرکز فرماندهی (B)');
        }
      } else {
        this.interactProgress = Math.max(0, this.interactProgress - dt * 0.4);
      }
    } else if (this.campaignPhase === 3) {
      const target = OBJECTIVES.commandTerminal;
      this.objectiveBeacon.visible = alive === 0;
      this.objectiveBeacon.position.set(target.x, 0, target.z);
      this.objectiveRingMat.color.setHex(0xf59e0b);
      if (alive === 0) {
        const dist = Math.hypot(this.px - target.x, this.pz - target.z);
        if (dist < 5.0) {
          this.interactProgress += dt * 0.85;
          if (this.interactProgress >= 1) {
            this.interactProgress = 0;
            this.score += 400;
            this.campaignPhase = 4;
            this.audio.playObjectiveBeep(true);
            this.showKillFeed('مرکز فرماندهی تصرف شد! به باند هلیکوپتر (C) بروید');
          }
        } else {
          this.interactProgress = Math.max(0, this.interactProgress - dt * 0.4);
        }
      }
    } else if (this.campaignPhase === 4) {
      const target = OBJECTIVES.helipadExtract;
      this.objectiveBeacon.visible = true;
      this.objectiveBeacon.position.set(target.x, 0, target.z);
      this.objectiveRingMat.color.setHex(0x22c55e);
      const dist = Math.hypot(this.px - target.x, this.pz - target.z);
      if (dist < 5.8) {
        this.score += 500;
        this.finishMatch('victory');
      }
    }
  }

  private getObjectiveInfo(): { title: string; detail: string; target: { x: number; y: number; z: number } | null; interactPrompt: string | null } {
    const alive = this.aliveEnemiesCount();
    if (this.mode === 'defend_commander') {
      const target = this.commander ? { x: this.commander.x, y: 2.6, z: this.commander.z } : null;
      const tanksAlive = this.aliveTanksCount();
      return {
        title: `دفاع از فرمانده — موج ${this.wave} از ۶`,
        detail:
          alive > 0
            ? tanksAlive > 0
              ? `${alive} تهدید (شامل ${tanksAlive} تانک دشمن) در حال حمله`
              : `${alive} مهاجم در حال نزدیک شدن به فرمانده`
            : 'موج بعدی در راه است...',
        target,
        interactPrompt: null,
      };
    }

    if (this.campaignPhase === 1) {
      return {
        title: 'پاکسازی محوطه اصلی',
        detail: `${alive} نگهبان در دروازه (A) و میدان (E) باقی‌مانده`,
        target: this.getNearestEnemyPos(),
        interactPrompt: null,
      };
    }
    if (this.campaignPhase === 2) {
      const t = OBJECTIVES.commsTerminal;
      const dist = Math.hypot(this.px - t.x, this.pz - t.z);
      return {
        title: 'انهدام دکل مخابرات (F)',
        detail: 'به پایانه زرد رنگ نزدیک مرکز مخابرات بروید',
        target: { x: t.x, y: 2.2, z: t.z },
        interactPrompt: dist < 4.5 ? 'در حال کارگذاری بمب (E را نگه دارید)' : null,
      };
    }
    if (this.campaignPhase === 3) {
      const t = OBJECTIVES.commandTerminal;
      const dist = Math.hypot(this.px - t.x, this.pz - t.z);
      if (alive > 0) {
        return {
          title: 'تصرف مرکز فرماندهی (B)',
          detail: `${alive} مدافع و فرمانده دشمن را از بین ببرید`,
          target: this.getNearestEnemyPos() ?? { x: t.x, y: 2.2, z: t.z },
          interactPrompt: null,
        };
      }
      return {
        title: 'ایمن‌سازی مرکز فرماندهی (B)',
        detail: 'وارد حلقه فرماندهی در ورودی ساختمان شوید',
        target: { x: t.x, y: 2.2, z: t.z },
        interactPrompt: dist < 5 ? 'در حال تصرف پایانه فرماندهی...' : null,
      };
    }
    return {
      title: 'خروج از پایگاه با هلیکوپتر (C)',
      detail: 'به سمت باند سبز رنگ هلیکوپتر در غرب بدوید',
      target: { x: OBJECTIVES.helipadExtract.x, y: 2.2, z: OBJECTIVES.helipadExtract.z },
      interactPrompt: null,
    };
  }

  private getNearestEnemyPos(): { x: number; y: number; z: number } | null {
    let best: EnemyEntity | null = null;
    let bestD = Infinity;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - this.px, e.z - this.pz);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best ? { x: best.x, y: 2.4, z: best.z } : null;
  }

  private computeWorldMarker(target: { x: number; y: number; z: number } | null): WorldMarker {
    if (!target || this.screen !== 'playing') {
      return { visible: false, x: 0.5, y: 0.5, distance: 0, label: '' };
    }
    _v3A.set(target.x, target.y, target.z);
    const distance = Math.round(Math.hypot(target.x - this.px, target.z - this.pz));
    _v3A.project(this.camera);
    const inFront = _v3A.z < 1;
    let sx = (_v3A.x + 1) * 0.5;
    let sy = (1 - _v3A.y) * 0.5;
    if (!inFront) {
      sx = sx < 0.5 ? 0.94 : 0.06;
      sy = 0.5;
    } else {
      sx = THREE.MathUtils.clamp(sx, 0.06, 0.94);
      sy = THREE.MathUtils.clamp(sy, 0.12, 0.88);
    }
    return {
      visible: true,
      x: sx,
      y: sy,
      distance,
      label: this.campaignPhase === 4 ? 'خروج' : 'هدف',
    };
  }

  private updateAmbientAllies(dt: number): void {
    for (const a of this.allies) {
      if (!a.alive) continue;
      // Subtle ready stance sway on live menu screen
      a.walkPhase += dt * 1.4;
      a.rig.root.position.set(a.x, 0, a.z);
      a.rig.root.rotation.y = Math.PI + Math.sin(a.walkPhase) * 0.14;
      a.rig.leftLeg.rotation.x = 0;
      a.rig.rightLeg.rotation.x = 0;
    }
  }

  private updateAllies(dt: number): void {
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);

    for (const a of this.allies) {
      if (!a.alive) {
        if (a.deathTimer > 0) {
          a.deathTimer -= dt;
          a.rig.body.rotation.x = THREE.MathUtils.damp(a.rig.body.rotation.x, Math.PI * 0.48, 8, dt);
          a.rig.body.position.y = THREE.MathUtils.damp(a.rig.body.position.y, 0.18, 8, dt);
          if (a.deathTimer <= 0) {
            this.scene.remove(a.rig.root);
          }
        }
        continue;
      }

      if (a.hitFlash > 0) {
        a.hitFlash -= dt;
        a.rig.bodyMat.emissive.setHex(0x881111);
        a.rig.bodyMat.emissiveIntensity = 1.0;
      } else {
        a.rig.bodyMat.emissive.setHex(0x000000);
        a.rig.bodyMat.emissiveIntensity = 0;
      }

      if (a.muzzleTimer > 0) {
        a.muzzleTimer -= dt;
        a.rig.muzzleFlash.visible = true;
      } else {
        a.rig.muzzleFlash.visible = false;
      }

      // Passive squad health regeneration when out of combat
      if (a.regenDelay > 0) {
        a.regenDelay -= dt;
      } else if (a.hp < a.maxHp) {
        a.hp = Math.min(a.maxHp, a.hp + dt * 10);
        a.rig.hpBarFill.scale.x = Math.max(0.02, a.hp / a.maxHp);
        if (a.hp >= a.maxHp) {
          a.rig.hpBarBg.visible = false;
          a.rig.hpBarFill.visible = false;
        }
      }

      // Follow player in loose tactical formation relative to player yaw
      const desiredX = this.px + cos * a.offsetX + sin * a.offsetZ;
      const desiredZ = this.pz - sin * a.offsetX + cos * a.offsetZ;
      const fdx = desiredX - a.x;
      const fdz = desiredZ - a.z;
      const fDist = Math.hypot(fdx, fdz);

      // Avoid crowding directly inside player
      const pDist = Math.hypot(this.px - a.x, this.pz - a.z);
      if (fDist > 1.35 || pDist > 9.5) {
        const sp = fDist > 8 ? 7.8 : 5.4;
        const [nx, nz] = this.resolveHorizontal(
          a.x + (fdx / Math.max(0.1, fDist)) * sp * dt,
          a.z + (fdz / Math.max(0.1, fDist)) * sp * dt,
          0.52,
        );
        const moved = Math.hypot(nx - a.x, nz - a.z);
        a.x = nx;
        a.z = nz;
        if (moved > 0.005) {
          a.walkPhase += dt * 8.2;
          a.rig.leftLeg.rotation.x = Math.sin(a.walkPhase) * 0.48;
          a.rig.rightLeg.rotation.x = -Math.sin(a.walkPhase) * 0.48;
        }
      } else {
        a.rig.leftLeg.rotation.x = THREE.MathUtils.damp(a.rig.leftLeg.rotation.x, 0, 10, dt);
        a.rig.rightLeg.rotation.x = THREE.MathUtils.damp(a.rig.rightLeg.rotation.x, 0, 10, dt);
      }

      // Find nearest visible enemy to engage
      let target: EnemyEntity | null = null;
      let bestDist = 42;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - a.x, e.z - a.z);
        if (d < bestDist && this.hasLineOfSight(a.x, 1.45, a.z, e.x, 1.25, e.z)) {
          bestDist = d;
          target = e;
        }
      }

      if (target) {
        a.yaw = Math.atan2(target.x - a.x, target.z - a.z);
        a.fireCooldown -= dt;
        if (a.fireCooldown <= 0) {
          a.fireCooldown = 0.65 + Math.random() * 0.55;
          a.muzzleTimer = 0.06;
          this.audio.playEnemyShot(Math.hypot(a.x - this.px, a.z - this.pz) + 6);

          const from = _v3A.set(a.x, 1.32, a.z);
          const to = _v3B.set(
            target.x + (Math.random() - 0.5) * 0.45,
            1.2 + (Math.random() - 0.5) * 0.3,
            target.z + (Math.random() - 0.5) * 0.45,
          );
          this.spawnTracer(from, to, this.tracerAllyMat, 0.08);

          // Allies deal steady supportive damage so player still feels like the hero
          if (Math.random() < 0.62) {
            const allyDmg = 13;
            target.hp -= allyDmg;
            target.alerted = true;
            target.hitFlash = 0.08;
            this.spawnSparks(_v3C.set(target.x, 1.2, target.z), 2, this.bloodMat);
            if (target.hp <= 0) {
              target.alive = false;
              target.hp = 0;
              target.deathTimer = 2.4;
              target.rig.hpBarBg.visible = false;
              target.rig.hpBarFill.visible = false;
              this.score += target.role === 'boss' ? 300 : 60;
              this.showKillFeed(`هم‌رزم «${a.callsign}» دشمن را حذف کرد (+۶۰)`);
              if (Math.random() < 0.4) {
                this.spawnPickup(target.x, target.z, this.health < 65 ? 'health' : 'ammo');
              }
            } else {
              target.rig.hpBarBg.visible = true;
              target.rig.hpBarFill.visible = true;
              target.rig.hpBarFill.scale.x = Math.max(0.02, target.hp / target.maxHp);
            }
          }
        }
      } else if (fDist > 1.2) {
        a.yaw = Math.atan2(fdx, fdz);
      } else {
        // Face same direction as player when holding formation
        a.yaw = this.yaw + Math.PI;
      }

      a.rig.root.position.set(a.x, 0, a.z);
      a.rig.root.rotation.y = a.yaw;
      if (a.rig.hpBarBg.visible) {
        a.rig.hpBarBg.lookAt(this.camera.position);
        a.rig.hpBarFill.lookAt(this.camera.position);
      }
    }
  }

  private aliveAlliesCount(): number {
    let c = 0;
    for (const a of this.allies) if (a.alive) c += 1;
    return c;
  }

  private damageCommander(dmg: number): void {
    const cmd = this.commander;
    if (!cmd || !cmd.alive || this.screen !== 'playing') return;
    cmd.hp = Math.max(0, cmd.hp - dmg);
    cmd.hitFlash = 0.12;
    cmd.rig.hpBarFill.scale.x = Math.max(0.02, cmd.hp / cmd.maxHp);
    if (cmd.hp <= 0) {
      cmd.alive = false;
      this.commanderFell = true;
      cmd.rig.hpBarBg.visible = false;
      cmd.rig.hpBarFill.visible = false;
      cmd.rig.body.rotation.x = Math.PI * 0.48;
      cmd.rig.body.position.y = 0.18;
      this.showKillFeed('فرمانده پایگاه سقوط کرد!');
      this.finishMatch('defeat');
    }
  }

  private updateCommander(dt: number): void {
    const cmd = this.commander;
    if (!cmd || !cmd.alive) return;

    if (cmd.hitFlash > 0) {
      cmd.hitFlash -= dt;
      cmd.rig.bodyMat.emissive.setHex(0x881111);
      cmd.rig.bodyMat.emissiveIntensity = 1.1;
    } else {
      cmd.rig.bodyMat.emissive.setHex(0x000000);
      cmd.rig.bodyMat.emissiveIntensity = 0;
    }

    if (cmd.muzzleTimer > 0) {
      cmd.muzzleTimer -= dt;
      cmd.rig.muzzleFlash.visible = true;
    } else {
      cmd.rig.muzzleFlash.visible = false;
    }

    // Commander color-shifts HP bar on danger
    const ratio = cmd.hp / cmd.maxHp;
    const fillMat = cmd.rig.hpBarFill.material as THREE.MeshBasicMaterial;
    fillMat.color.setHex(ratio < 0.35 ? 0xef4444 : 0xfacc15);

    // Defensive self-fire toward nearest visible attacker
    let target: EnemyEntity | null = null;
    let bestDist = 34;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - cmd.x, e.z - cmd.z);
      if (d < bestDist && this.hasLineOfSight(cmd.x, 1.45, cmd.z, e.x, 1.25, e.z)) {
        bestDist = d;
        target = e;
      }
    }

    if (target) {
      cmd.yaw = Math.atan2(target.x - cmd.x, target.z - cmd.z);
      cmd.fireCooldown -= dt;
      if (cmd.fireCooldown <= 0) {
        cmd.fireCooldown = 1.05;
        cmd.muzzleTimer = 0.06;
        const from = _v3A.set(cmd.x, 1.38, cmd.z);
        const to = _v3B.set(target.x, 1.25, target.z);
        this.spawnTracer(from, to, this.tracerPlayerMat, 0.08);
        if (Math.random() < 0.5) {
          target.hp -= 10;
          target.hitFlash = 0.08;
          if (target.hp <= 0) {
            target.alive = false;
            target.deathTimer = 2.4;
            target.rig.hpBarBg.visible = false;
            target.rig.hpBarFill.visible = false;
            this.score += 50;
          } else {
            target.rig.hpBarBg.visible = true;
            target.rig.hpBarFill.visible = true;
            target.rig.hpBarFill.scale.x = Math.max(0.02, target.hp / target.maxHp);
          }
        }
      }
    }

    cmd.rig.root.position.set(cmd.x, 0, cmd.z);
    cmd.rig.root.rotation.y = cmd.yaw;
    cmd.rig.hpBarBg.lookAt(this.camera.position);
    cmd.rig.hpBarFill.lookAt(this.camera.position);
  }

  private emitHud(): void {
    const spec = WEAPONS[this.weaponId];
    const obj = this.getObjectiveInfo();
    // Compass degrees (0 = North/-Z, 90 = East/+X, 180 = South/+Z, 270 = West/-X)
    const compassDeg = (((-this.yaw * 180) / Math.PI) % 360 + 360) % 360;

    const snap: HudSnapshot = {
      screen: this.screen,
      mode: this.mode,
      timeOfDay: this.timeOfDay,
      quality: this.quality,
      difficulty: this.difficulty,
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      ammo: this.magAmmo[this.weaponId],
      magSize: spec.magSize,
      reserve: this.reserveAmmo[this.weaponId],
      grenades: this.grenadesCount,
      weaponId: this.weaponId,
      weaponLabel: spec.labelFa,
      rpgUnlocked: this.rpgUnlocked,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading ? 1 - this.reloadTimer / spec.reloadTime : 0,
      isAiming: this.isAiming,
      isCrouching: this.isCrouching,
      isSprinting: this.isSprinting,
      spreadFactor: this.isAiming ? 4 : this.isSprinting ? 18 : this.isCrouching ? 7 : 11,
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.yaw,
      compassDeg,
      zoneLabel: getZoneNameFa(this.px, this.pz),
      objectiveTitle: obj.title,
      objectiveDetail: obj.detail,
      objectiveProgress: this.interactProgress,
      interactPrompt: obj.interactPrompt,
      interactProgress: this.interactProgress,
      enemiesRemaining: this.aliveEnemiesCount(),
      alliesAlive: this.aliveAlliesCount(),
      alliesTotal: this.allies.length,
      commanderHealth: this.commander ? Math.round(this.commander.hp) : 0,
      commanderMaxHealth: this.commander ? this.commander.maxHp : this.commanderMaxHp,
      commanderAlive: this.commander ? this.commander.alive : !this.commanderFell,
      wave: this.wave,
      kills: this.kills,
      headshots: this.headshots,
      score: this.score,
      elapsedSec: this.elapsedMissionSec,
      hitMarker: this.hitMarker,
      hitMarkerSeq: this.hitMarkerSeq,
      damageFlash: this.damageFlash,
      explosionFlash: this.explosionFlash,
      pointerLocked: this.pointerLocked,
      isTouchDevice: this.isTouchDevice,
      muted: this.audio.isMuted(),
      sensitivity: this.sensitivity,
      minimapEnemies: [
        ...this.enemies
          .filter((e) => e.alive)
          .map((e) => ({ x: e.x, z: e.z, isBoss: e.role === 'boss', isTank: false })),
        ...this.tanks
          .filter((t) => t.alive)
          .map((t) => ({ x: t.x, z: t.z, isBoss: false, isTank: true })),
      ],
      minimapAllies: this.allies
        .filter((a) => a.alive)
        .map((a) => ({ x: a.x, z: a.z })),
      minimapCommander: this.commander && this.commander.alive ? { x: this.commander.x, z: this.commander.z } : null,
      minimapPickups: this.pickups.map((p) => ({ x: p.x, z: p.z, kind: p.kind })),
      objectiveMarker: this.computeWorldMarker(obj.target),
      killFeedText: this.killFeedText,
    };

    this.onHud(snap);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('mousedown', this.boundMouseDown);
    window.removeEventListener('mouseup', this.boundMouseUp);
    window.removeEventListener('mousemove', this.boundMouseMove);
    window.removeEventListener('contextmenu', this.boundContextMenu);
    document.removeEventListener('pointerlockchange', this.boundPointerLockChange);
    window.removeEventListener('resize', this.boundResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);

    this.clearDynamicEntities();
    this.tex.dispose();
    this.audio.dispose();
    this.sparkGeo.dispose();
    this.grenadeGeo.dispose();
    this.dustGeo?.dispose();
    this.dustMat?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export { BUILDING_FOOTPRINTS, OBJECTIVES };
