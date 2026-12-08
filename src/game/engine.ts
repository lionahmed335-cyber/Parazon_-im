import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { soundEngine } from './audio';
import { createMaterialPalette, MaterialPalette } from './materials';
import {
  animateCharacterRig,
  ArticulatedRig,
  createArticulatedCharacter,
  createFragGrenadeMesh,
  createWeaponViewModel,
  WeaponViewRig,
} from './models';
import {
  ARMOR_SPECS,
  ArmorTier,
  GamePhase,
  HiddenMissionProgress,
  HudSnapshot,
  IntroStage,
  RadarBlip,
  STORY_LOGS,
  StoryDialogue,
  WEAPON_SPECS,
  WeaponId,
  WeaponInventoryItem,
  ZombieVariant,
} from './types';
import {
  buildArea51World,
  BuiltWorld,
  FLOOR_HEIGHT,
  resolveCircleWallCollisions,
  resolveFloorHeight,
} from './world';

interface ZombieEntity {
  id: string;
  variant: ZombieVariant;
  floorIndex: number;
  rig: ArticulatedRig;
  position: THREE.Vector3;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  state: 'idle' | 'chase' | 'attack' | 'dead';
  attackTimer: number;
  phaseOffset: number;
  hitFlash: number;
  deathTimer: number;
  scanned: boolean;
}

interface ActiveGrenade {
  mesh: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  fuse: number;
}

interface ParticleSpark {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
}

// Pre-allocated math helpers (zero-GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

const INTRO_DIALOGUES: Record<IntroStage, StoryDialogue> = {
  waking_memory: {
    speaker: 'الراوي (أنت)',
    roleColor: '#38bdf8',
    text: 'بعد نوبة عمل شاقة في معامل المنطقة 51، استلقيتُ على فراشي منهكاً... لكني تذكرتُ تصرفات صديقي كريم الغريبة اليوم: عطش مفرط وقيء مفاجئ، فتجاهلت الأمر ونمت.',
    subtext: 'الطابق الأول — عنابر الباحثين',
    actionLabel: 'استيقظ على الصوت',
  },
  gunshot_alert: {
    speaker: 'إنذار القاعدة',
    roleColor: '#ef4444',
    text: 'فجأة دوّى صوت إطلاق نار في الممر! انطلقت صفارات الخطر الحمراء، وقفزتُ مذعوراً نحو باب الغرفة.',
    subtext: 'اضغط لفتح الباب واستطلاع الممر',
    actionLabel: 'افتح الباب',
  },
  corridor_attack: {
    speaker: 'الراوي (أنت)',
    roleColor: '#f59e0b',
    text: 'يا إلهي! كائن زومبي متوحش ينهش أحد موظفي المعمل أمامي! أغلقتُ الباب فوراً بكل قوتي!',
    subtext: 'تراجع سريعاً وابحث عن حماية تحت سريرك',
    actionLabel: 'أغلق الباب وابحث تحت السرير',
  },
  search_under_bed: {
    speaker: 'الراوي (أنت)',
    roleColor: '#22c55e',
    text: 'تذكرتُ صندوق الطوارئ تحت الفراش... وجدتُ مسدسي التكتيكي ودرعاً واقياً عادياً! يجب أن أتفقد غرفة كريم فوراً!',
    subtext: 'تم تجهيز: مسدس 9 ملم + درع عادي (50)',
    actionLabel: 'انطلق إلى غرفة كريم',
  },
  karim_room_shock: {
    speaker: 'الراوي (أنت)',
    roleColor: '#ef4444',
    text: 'فتحتُ باب غرفته وكانت الصدمة... صديقي كريم تحوّل إلى زومبي بالكامل! نظرتُ إليه ويدي ترتجف، لم أستطع قتله... خرجتُ مسرعاً وأغلقتُ الباب!',
    subtext: 'سأبحث عن ترياق في الطوابق العليا لإنقاذه',
    actionLabel: 'اهرب إلى الدرج العلوي',
  },
  staircase_zombie: {
    speaker: 'تنبيه قتالي',
    roleColor: '#f97316',
    text: 'في منتصف الدرج المؤدي إلى طابق المعدات والأسلحة، اندفع زومبي نحوي! صوبّتُ مسدسي وأطلقتُ النار!',
    subtext: 'أطلق النار للقضاء على زومبي الدرج والدخول في منظور الشخص الأول',
    actionLabel: 'أطلق النار وابدأ البقاء',
  },
  fps_transition: {
    speaker: 'بداية التحكم الكامل',
    roleColor: '#38bdf8',
    text: 'تم تأمين الدرج! تحوّل المنظور الآن إلى الشخص الأول — قاتل للنجاة عبر 4 طوابق واكشف سر الوباء.',
    actionLabel: 'انطلاق',
  },
};

export class Sector51Engine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private cinemaPass: ShaderPass | null = null;
  private dustPoints: THREE.Points | null = null;
  private mats: MaterialPalette;
  private world: BuiltWorld;
  private isSoftwareGl: boolean;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private elapsed = 0;
  private perfTimer = 0;
  private perfFrames = 0;
  private qualityTier: 2 | 1 | 0 = 2;

  // Game State
  private phase: GamePhase = 'title';
  private introStage: IntroStage = 'waking_memory';
  private introStageTime = 0;
  private introPlayerRig: ArticulatedRig;
  private introVictimRig: ArticulatedRig;
  private introHallZombieRig: ArticulatedRig;
  private karimRig: ArticulatedRig;
  private drSamiRig: ArticulatedRig;
  private commanderRig: ArticulatedRig;
  private stairZombieId = 'z_stair_intro';

  // Player Physics & Camera
  private playerPos = new THREE.Vector3(11.5, 2.2, 1.5);
  private playerVelY = 0;
  private onGround = true;
  private yaw = Math.PI;
  private pitch = 0;
  private currentFloor = 0;
  private isCrouching = false;
  private eyeHeight = 1.66;
  private stepDistAccum = 0;

  // Combat & Inventory
  private health = 100;
  private maxHealth = 100;
  private armor = 0;
  private armorTier: ArmorTier = 'none';
  private activeWeapon: WeaponId = 'pistol';
  private weapons: Record<WeaponId, WeaponInventoryItem> = {
    pistol: { unlocked: true, mag: 15, reserve: 60, proUpgraded: false },
    smg: { unlocked: false, mag: 32, reserve: 96, proUpgraded: false },
    ak47: { unlocked: false, mag: 30, reserve: 90, proUpgraded: false },
  };
  private grenades = 1;
  private medkits = 1;
  private hasKeycard = false;
  private hasAntidote = false;
  private antidoteInjected = false;
  private karimSacrificed = false;
  private samiSacrificed = false;
  private commanderBuffed = false;

  private isFiring = false;
  private fireCooldown = 0;
  private isReloading = false;
  private reloadTimer = 0;
  private isAds = false;
  private recoilPitch = 0;
  private recoilZ = 0;
  private muzzleFlashTimer = 0;
  private screenShake = 0;
  private hitstopTimer = 0;
  private hitMarker: HudSnapshot['hitMarker'] = 'none';
  private hitMarkerTimer = 0;
  private damageFlash = 0;

  // Bio-Scanner & Quests
  private isScanning = false;
  private scanProgress = 0;
  private scanTarget: ZombieEntity | null = null;
  private hiddenMissions: HiddenMissionProgress = {
    samiFilesFound: 0,
    samiFilesTotal: 3,
    zombiesScanned: [],
    armoryCageUnlocked: false,
  };
  private discoveredLogIds = new Set<string>(['log_1']);
  private radioBanner: HudSnapshot['radioBanner'] = null;
  private radioTimer = 0;
  private kills = 0;
  private headshots = 0;
  private survivalTime = 0;

  // Viewmodel
  private weaponRig: WeaponViewRig | null = null;
  private viewModelGroup = new THREE.Group();

  // Dynamic Entities
  private zombies: ZombieEntity[] = [];
  private activeGrenades: ActiveGrenade[] = [];
  private particles: ParticleSpark[] = [];
  private hitMeshes: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();

  // Inputs (Keyboard + Touch)
  private keys = new Set<string>();
  private touchMove = { x: 0, y: 0 };
  private touchSprint = false;
  private pointerLocked = false;
  private hudSyncTimer = 0;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    // Software WebGL guard
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070a10);
    // Dense cinematic bio-horror fog blending corridors & Nevada perimeter
    this.scene.fog = new THREE.FogExp2(0x070a10, 0.024);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(72, w / h, 0.08, 220);
    this.scene.add(this.camera);
    this.camera.add(this.viewModelGroup);
    this.viewModelGroup.visible = false;

    this.mats = createMaterialPalette(this.renderer, this.isSoftwareGl);
    this.setupLighting();
    this.setupAtmosphericDust();
    this.world = buildArea51World(this.mats);
    this.scene.add(this.world.group);

    if (!this.isSoftwareGl) {
      this.setupPostProcessing(w, h);
    }

    // Story NPC Rigs
    this.introPlayerRig = createArticulatedCharacter('player_cutscene', this.mats);
    this.introPlayerRig.root.position.set(-12.6, 0.25, 9.6);
    this.scene.add(this.introPlayerRig.root);

    this.introVictimRig = createArticulatedCharacter('employee_victim', this.mats);
    this.introVictimRig.root.position.set(-2.5, 0, 5.2);
    this.scene.add(this.introVictimRig.root);

    this.introHallZombieRig = createArticulatedCharacter('zombie_researcher', this.mats);
    this.introHallZombieRig.root.position.set(-1.5, 0, 4.4);
    this.introHallZombieRig.root.rotation.y = -Math.PI * 0.65;
    this.scene.add(this.introHallZombieRig.root);

    this.karimRig = createArticulatedCharacter('karim_zombie', this.mats, 'karim_npc');
    this.karimRig.root.position.copy(this.world.karimRoomPos);
    this.karimRig.root.rotation.y = Math.PI * 0.5;
    this.scene.add(this.karimRig.root);

    this.drSamiRig = createArticulatedCharacter('dr_sami', this.mats);
    this.drSamiRig.root.position.set(5.4, FLOOR_HEIGHT * 3, 0.5);
    this.drSamiRig.root.rotation.y = -Math.PI * 0.5;
    this.scene.add(this.drSamiRig.root);

    this.commanderRig = createArticulatedCharacter('commander_tariq', this.mats);
    this.commanderRig.root.position.set(-2.2, FLOOR_HEIGHT * 3, -5.2);
    this.commanderRig.root.rotation.y = 0.35;
    this.scene.add(this.commanderRig.root);

    this.spawnInitialZombies();
    this.rebuildWeaponViewModel();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private setupLighting() {
    const hemi = new THREE.HemisphereLight(0x7daae0, 0x241b15, 0.78);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe7cf, 1.48);
    keyLight.position.set(28, 44, 22);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.radius = 3.2;
    keyLight.shadow.camera.near = 5;
    keyLight.shadow.camera.far = 115;
    const d = 34;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    // Cool Rim Backlight to sculpt character & zombie silhouettes against dark corridors
    const rimLight = new THREE.DirectionalLight(0x5288d6, 0.62);
    rimLight.position.set(-24, 18, -26);
    this.scene.add(rimLight);

    // Player tactical weapon flashlight attached to camera
    const flashlight = new THREE.SpotLight(0xfff1dc, 2.75, 32, Math.PI / 4.6, 0.52, 1.35);
    flashlight.position.set(0, -0.08, 0);
    flashlight.target.position.set(0, -0.1, -10);
    this.camera.add(flashlight);
    this.camera.add(flashlight.target);
  }

  private setupAtmosphericDust() {
    const count = 240;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 30;
      positions[i * 3 + 1] = 0.3 + Math.random() * 17.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 26;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xd8e6f5,
      size: 0.075,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
  }

  private setupPostProcessing(w: number, h: number) {
    const composer = new EffectComposer(this.renderer);
    composer.addPass(new RenderPass(this.scene, this.camera));

    // Half-resolution bloom keeps Lenovo Tab M10 GPU cool while lighting emissive sirens & muzzle flashes
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5))),
      0.42,
      0.48,
      0.84,
    );
    composer.addPass(bloom);

    const CinemaGradeShader = {
      uniforms: {
        tDiffuse: { value: null },
        vignetteStrength: { value: 0.38 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float vignetteStrength;
        varying vec2 vUv;
        void main() {
          vec4 col = texture2D(tDiffuse, vUv);
          vec2 uv = vUv - 0.5;
          float dist = dot(uv, uv);
          float vig = 1.0 - smoothstep(0.18, 0.72, dist) * vignetteStrength;
          // Subtle cinematic contrast & cold shadow tint
          col.rgb = pow(max(col.rgb, vec3(0.0)), vec3(1.03));
          col.rgb *= vig;
          gl_FragColor = vec4(col.rgb, col.a);
        }
      `,
    };
    const cinema = new ShaderPass(CinemaGradeShader);
    composer.addPass(cinema);
    composer.addPass(new OutputPass());

    this.composer = composer;
    this.bloomPass = bloom;
    this.cinemaPass = cinema;
  }

  private spawnInitialZombies() {
    // Clear existing
    this.zombies.forEach((z) => this.scene.remove(z.rig.root));
    this.zombies = [];
    this.hitMeshes = [];

    const addZ = (
      id: string,
      variant: ZombieVariant,
      floorIndex: number,
      x: number,
      z: number,
    ) => {
      const role =
        variant === 'security'
          ? 'zombie_security'
          : variant === 'mutant'
            ? 'zombie_mutant'
            : 'zombie_researcher';
      const rig = createArticulatedCharacter(role, this.mats, id);
      const baseFloorY = floorIndex * FLOOR_HEIGHT;
      const surface = resolveFloorHeight(x, z, baseFloorY, this.world.ramps);
      rig.root.position.set(x, surface.y, z);
      this.scene.add(rig.root);

      const maxHp =
        variant === 'mutant' ? 230 : variant === 'security' ? 145 : 95;
      const speed =
        variant === 'mutant' ? 3.55 : variant === 'security' ? 2.5 : 2.85;
      const damage =
        variant === 'mutant' ? 28 : variant === 'security' ? 18 : 14;

      const entity: ZombieEntity = {
        id,
        variant,
        floorIndex: surface.floorIndex,
        rig,
        position: rig.root.position,
        hp: maxHp,
        maxHp,
        speed,
        damage,
        state: 'idle',
        attackTimer: 0,
        phaseOffset: Math.random() * Math.PI * 2,
        hitFlash: 0,
        deathTimer: 0,
        scanned: false,
      };
      this.zombies.push(entity);
      this.hitMeshes.push(rig.headHitMesh, rig.bodyHitMesh);
    };

    // Staircase intro zombie standing cleanly ON TOP of the staircase steps
    addZ(this.stairZombieId, 'researcher', 0, 11.8, 3.5);

    // Floor 1 zombies
    addZ('z_f1_1', 'researcher', 0, 1.5, -5.0);
    addZ('z_f1_2', 'security', 0, 4.5, 4.5);

    // Floor 2 bio-lab zombies (all 3 variants present so Bio-Scan hidden mission is achievable!)
    addZ('z_f2_1', 'researcher', 1, -2.5, 2.0);
    addZ('z_f2_2', 'security', 1, 3.0, -3.5);
    addZ('z_f2_3', 'mutant', 1, -5.5, -8.5);
    addZ('z_f2_4', 'researcher', 1, 5.2, 6.5);

    // Floor 3 armory zombies
    addZ('z_f3_1', 'security', 2, -2.0, 6.0);
    addZ('z_f3_2', 'mutant', 2, 4.0, 2.0);
    addZ('z_f3_3', 'security', 2, 0.5, -2.5);

    // Floor 4 rooftop final threat
    addZ('z_f4_1', 'mutant', 3, 6.5, -7.0);
    addZ('z_f4_2', 'security', 3, 8.5, 6.0);
    addZ('z_f4_3', 'mutant', 3, -1.5, 8.5);
  }

  private rebuildWeaponViewModel() {
    if (this.weaponRig) {
      this.viewModelGroup.remove(this.weaponRig.root);
    }
    this.weaponRig = createWeaponViewModel(
      this.activeWeapon,
      this.armorTier,
      this.mats,
    );
    this.weaponRig.root.position.set(0.22, -0.22, -0.34);
    this.viewModelGroup.add(this.weaponRig.root);
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
  }

  private onContextMenu = (e: MouseEvent) => e.preventDefault();

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    }
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private onBlur = () => {
    this.keys.clear();
    this.isFiring = false;
    this.touchMove.x = 0;
    this.touchMove.y = 0;
  };

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    if (this.phase === 'intro' && (e.code === 'Space' || e.code === 'Enter')) {
      this.advanceIntro();
      return;
    }
    if (this.phase !== 'playing') return;

    if (e.code === 'KeyR') this.reload();
    if (e.code === 'KeyG') this.throwGrenade();
    if (e.code === 'KeyE') this.interact();
    if (e.code === 'KeyF') this.setScanning(true);
    if (e.code === 'KeyH') this.useMedkit();
    if (e.code === 'KeyC') this.toggleCrouch();
    if (e.code === 'Space') this.jump();
    if (e.code === 'Digit1') this.switchWeapon('pistol');
    if (e.code === 'Digit2') this.switchWeapon('smg');
    if (e.code === 'Digit3') this.switchWeapon('ak47');
    if (e.code === 'Escape') this.togglePause();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'KeyF') this.setScanning(false);
  };

  private onMouseDown = (e: MouseEvent) => {
    soundEngine.unlock();
    if (this.phase !== 'playing') return;

    if (!this.pointerLocked && window.matchMedia('(pointer: fine)').matches) {
      this.renderer.domElement.requestPointerLock?.();
    }
    if (e.button === 0) {
      this.setFiring(true);
    } else if (e.button === 2) {
      this.isAds = true;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.setFiring(false);
    if (e.button === 2) this.isAds = false;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing' || !this.pointerLocked) return;
    const sens = this.isAds ? 0.0014 : 0.0022;
    this.yaw -= e.movementX * sens;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch - e.movementY * sens,
      -Math.PI * 0.44,
      Math.PI * 0.44,
    );
  };

  // =====================================================
  // PUBLIC CONTROLS API (FOR MOBILE CODM HUD & UI)
  // =====================================================
  public startStory(skipIntro = false) {
    soundEngine.unlock();
    this.resetRunState();
    if (skipIntro) {
      this.enterFirstPersonAtStairs();
    } else {
      this.phase = 'intro';
      this.introStage = 'waking_memory';
      this.introStageTime = 0;
      this.viewModelGroup.visible = false;
      this.introPlayerRig.root.visible = true;
      this.introVictimRig.root.visible = true;
      this.introHallZombieRig.root.visible = true;
      this.emitHud();
    }
  }

  private resetRunState() {
    this.health = 100;
    this.maxHealth = 100;
    this.armor = 0;
    this.armorTier = 'none';
    this.activeWeapon = 'pistol';
    this.weapons = {
      pistol: { unlocked: true, mag: 15, reserve: 75, proUpgraded: false },
      smg: { unlocked: false, mag: 32, reserve: 96, proUpgraded: false },
      ak47: { unlocked: false, mag: 30, reserve: 90, proUpgraded: false },
    };
    this.grenades = 1;
    this.medkits = 1;
    this.hasKeycard = false;
    this.hasAntidote = false;
    this.antidoteInjected = false;
    this.karimSacrificed = false;
    this.samiSacrificed = false;
    this.commanderBuffed = false;
    this.hiddenMissions = {
      samiFilesFound: 0,
      samiFilesTotal: 3,
      zombiesScanned: [],
      armoryCageUnlocked: false,
    };
    this.discoveredLogIds = new Set(['log_1']);
    this.kills = 0;
    this.headshots = 0;
    this.survivalTime = 0;
    this.isReloading = false;
    this.isAds = false;
    this.isCrouching = false;

    // Reset doors & pickups
    Object.values(this.world.doors).forEach((d) => {
      d.isOpen = false;
      d.progress = 0;
      d.collider.active = true;
      d.mesh.position.set(d.closedX, d.mesh.position.y, d.closedZ);
      if (d.id === 'armory_cage') d.locked = true;
    });
    this.world.pickups.forEach((p) => {
      p.collected = false;
      p.mesh.visible = p.kind !== 'karim_door_trigger';
    });

    this.drSamiRig.root.visible = true;
    this.karimRig.root.visible = true;
    this.spawnInitialZombies();
    this.rebuildWeaponViewModel();
  }

  public advanceIntro() {
    soundEngine.unlock();
    if (this.phase !== 'intro') return;

    const order: IntroStage[] = [
      'waking_memory',
      'gunshot_alert',
      'corridor_attack',
      'search_under_bed',
      'karim_room_shock',
      'staircase_zombie',
      'fps_transition',
    ];
    const idx = order.indexOf(this.introStage);
    if (idx < order.length - 1) {
      const next = order[idx + 1];
      this.introStage = next;
      this.introStageTime = 0;

      if (next === 'gunshot_alert') {
        soundEngine.playGunshot('ak47');
        soundEngine.playAlarmPulse();
        soundEngine.playHeartbeat();
      } else if (next === 'corridor_attack') {
        this.world.doors.player_door.isOpen = true;
        soundEngine.playDoorSlam();
        soundEngine.playZombieGroan(true);
        soundEngine.playCinematicSting(true);
      } else if (next === 'search_under_bed') {
        this.world.doors.player_door.isOpen = false;
        soundEngine.playDoorSlam();
        this.equipArmor('basic');
        soundEngine.playPickup();
      } else if (next === 'karim_room_shock') {
        this.world.doors.player_door.isOpen = true;
        this.world.doors.karim_door.isOpen = true;
        soundEngine.playDoorSlam();
        soundEngine.playZombieGroan(true);
        soundEngine.playHeartbeat();
        soundEngine.playCinematicSting(true);
      } else if (next === 'staircase_zombie') {
        this.world.doors.karim_door.isOpen = false;
        soundEngine.playDoorSlam();
        soundEngine.playZombieGroan(true);
      } else if (next === 'fps_transition') {
        // Shoot & eliminate staircase zombie dramatically!
        soundEngine.playGunshot('pistol');
        const stairZ = this.zombies.find((z) => z.id === this.stairZombieId);
        if (stairZ) {
          stairZ.hp = 0;
          stairZ.state = 'dead';
          this.kills += 1;
          this.headshots += 1;
          const szPos = stairZ.rig.root.position;
          this.spawnSparks(
            new THREE.Vector3(szPos.x, szPos.y + 1.5, szPos.z),
            0x880808,
            16,
          );
        }
        this.enterFirstPersonAtStairs();
      }
      this.emitHud();
    }
  }

  private enterFirstPersonAtStairs() {
    this.phase = 'playing';
    this.introPlayerRig.root.visible = false;
    this.introVictimRig.root.visible = false;
    this.introHallZombieRig.root.visible = false;
    this.world.doors.player_door.isOpen = true;
    this.world.doors.karim_door.isOpen = false;

    if (this.armorTier === 'none') {
      this.equipArmor('basic');
    }
    const startSurf = resolveFloorHeight(11.8, 6.2, 0, this.world.ramps);
    this.playerPos.set(11.8, startSurf.y, 6.2);
    this.currentFloor = startSurf.floorIndex;
    this.yaw = 0; // Facing up the stairs toward Floor 2!
    this.pitch = 0.1;
    this.viewModelGroup.visible = true;
    soundEngine.playWeaponSwitch();
    this.showBanner(
      'مهمة النجاة',
      'اصعد إلى الطابق الثاني لدراسة الزومبي وتحضير الترياق المؤقت لصديقك كريم!',
      'story',
    );
    this.emitHud();
  }

  public togglePause() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      document.exitPointerLock?.();
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.emitHud();
    }
  }

  public setTouchMove(x: number, y: number, sprint: boolean) {
    this.touchMove.x = x;
    this.touchMove.y = y;
    this.touchSprint = sprint;
  }

  public addLookDelta(dx: number, dy: number) {
    if (this.phase !== 'playing') return;
    const sens = this.isAds ? 0.0032 : 0.0048;
    this.yaw -= dx * sens;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch - dy * sens,
      -Math.PI * 0.44,
      Math.PI * 0.44,
    );
  }

  public setFiring(firing: boolean) {
    soundEngine.unlock();
    this.isFiring = firing;
    if (firing && this.phase === 'playing') {
      this.tryShoot();
    }
  }

  public toggleAds() {
    this.isAds = !this.isAds;
    this.emitHud();
  }

  public toggleCrouch() {
    this.isCrouching = !this.isCrouching;
    this.emitHud();
  }

  public jump() {
    if (this.onGround && this.phase === 'playing') {
      this.playerVelY = 5.4;
      this.onGround = false;
    }
  }

  public switchWeapon(id: WeaponId) {
    if (!this.weapons[id].unlocked || this.activeWeapon === id) return;
    this.activeWeapon = id;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.rebuildWeaponViewModel();
    soundEngine.playWeaponSwitch();
    this.emitHud();
  }

  public reload() {
    if (this.isReloading || this.phase !== 'playing') return;
    const inv = this.weapons[this.activeWeapon];
    const spec = WEAPON_SPECS[this.activeWeapon];
    if (inv.mag >= spec.magSize || inv.reserve <= 0) return;
    this.isReloading = true;
    this.reloadTimer = spec.reloadTime;
    soundEngine.playReload();
    this.emitHud();
  }

  public throwGrenade() {
    if (this.phase !== 'playing' || this.grenades <= 0) return;
    this.grenades -= 1;
    const mesh = createFragGrenadeMesh(this.mats);
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(
      new THREE.Euler(this.pitch + 0.16, this.yaw, 0, 'YXZ'),
    );
    const startPos = this.playerPos
      .clone()
      .add(new THREE.Vector3(0, this.eyeHeight - 0.15, 0))
      .addScaledVector(dir, 0.7);
    mesh.position.copy(startPos);
    this.scene.add(mesh);

    this.activeGrenades.push({
      mesh,
      position: startPos,
      velocity: dir.multiplyScalar(14.5).add(new THREE.Vector3(0, 2.4, 0)),
      fuse: 1.85,
    });
    soundEngine.playPickup();
    this.emitHud();
  }

  public useMedkit() {
    if (this.phase !== 'playing' || this.medkits <= 0 || this.health >= this.maxHealth)
      return;
    this.medkits -= 1;
    this.health = Math.min(this.maxHealth, this.health + 55);
    soundEngine.playPickup();
    this.showBanner('إسعاف ميداني', 'تم استخدام حقيبة الإسعافات (+55 صحة)', 'ally');
    this.emitHud();
  }

  public setScanning(active: boolean) {
    this.isScanning = active;
    soundEngine.setScannerHum(active);
    if (!active) {
      this.scanProgress = 0;
      this.scanTarget = null;
    }
  }

  public interact() {
    if (this.phase !== 'playing') return;

    // Check locked armory door on Floor 3
    const cageDoor = this.world.doors.armory_cage;
    if (
      cageDoor &&
      cageDoor.locked &&
      this.currentFloor === 2 &&
      Math.hypot(this.playerPos.x - cageDoor.closedX, this.playerPos.z - cageDoor.closedZ) < 3.6
    ) {
      if (this.hasKeycard) {
        cageDoor.locked = false;
        cageDoor.isOpen = true;
        this.hiddenMissions.armoryCageUnlocked = true;
        soundEngine.playDoorSlam();
        this.showBanner(
          'مهمة مخفية مكتملة',
          'تم فتح غرفة الترسانة المغلقة! التقط الذخيرة والملف السري بالداخل.',
          'ally',
        );
        this.emitHud();
        return;
      } else {
        this.showBanner(
          'باب مقفل إلكترونياً',
          'ابحث عن بطاقة رئيس الأمن في الطابق الثاني لفتح هذا القفص.',
          'alert',
        );
        return;
      }
    }

    // Check nearest pickup
    const nearest = this.findNearestPickup();
    if (!nearest) return;

    nearest.collected = true;
    nearest.mesh.visible = false;
    soundEngine.playPickup();

    switch (nearest.kind) {
      case 'medkit':
        this.medkits += 1;
        this.showBanner('إمدادات طبية', 'حصلت على حقيبة إسعافات (+1)', 'ally');
        break;
      case 'keycard':
        this.hasKeycard = true;
        this.showBanner(
          'بطاقة أمنية',
          'حصلت على بطاقة مخزن السلاح السري في الطابق الثالث!',
          'ally',
        );
        break;
      case 'smg':
        this.weapons.smg.unlocked = true;
        this.weapons.smg.mag = WEAPON_SPECS.smg.magSize;
        this.weapons.smg.reserve = Math.min(
          WEAPON_SPECS.smg.reserveMax,
          this.weapons.smg.reserve + 64,
        );
        this.switchWeapon('smg');
        this.showBanner('سلاح جديد', 'تم التقاط رشاش MP-51 السريع!', 'ally');
        break;
      case 'ak47':
        this.weapons.ak47.unlocked = true;
        this.weapons.ak47.mag = WEAPON_SPECS.ak47.magSize;
        this.weapons.ak47.reserve = Math.min(
          WEAPON_SPECS.ak47.reserveMax,
          this.weapons.ak47.reserve + 90,
        );
        this.switchWeapon('ak47');
        this.showBanner('سلاح هجومي', 'تم التقاط بندقية AK-47!', 'ally');
        break;
      case 'grenades':
        this.grenades += 3;
        this.showBanner('متفجرات', 'حصلت على 3 قنابل متفرقة!', 'ally');
        break;
      case 'armor_soldier':
        this.equipArmor('soldier');
        this.showBanner(
          'تحديث الدرع',
          'تم ارتداء درع جندي عادي (100 نقطة حماية)',
          'ally',
        );
        break;
      case 'ammo':
        (['pistol', 'smg', 'ak47'] as WeaponId[]).forEach((w) => {
          this.weapons[w].reserve = WEAPON_SPECS[w].reserveMax;
        });
        this.medkits += 1;
        this.grenades += 1;
        this.showBanner('ترسانة الطابق الثالث', 'امتلاء كامل للذخيرة + قنبلة + إسعاف!', 'ally');
        break;
      case 'file_1':
        this.hiddenMissions.samiFilesFound += 1;
        this.discoveredLogIds.add('log_2');
        this.showBanner(
          'كشف مؤامرة',
          'الملف السري 01: د. سامي قدوتك هو من حقن سلالة باثوجين-51!',
          'alert',
        );
        break;
      case 'file_2':
        this.hiddenMissions.samiFilesFound += 1;
        this.discoveredLogIds.add('log_3');
        this.showBanner(
          'تحذير طبي',
          'الملف السري 02: الترياق يعيد الوعي لدقائق ثم يسبب نزيفاً داخلياً قاتلاً!',
          'alert',
        );
        break;
      case 'file_3':
        this.hiddenMissions.samiFilesFound += 1;
        this.discoveredLogIds.add('log_4');
        this.showBanner(
          'ملف سري مكتمل',
          'تم كشف كافة ملفات د. سامي وبروتوكول القائد طارق!',
          'story',
        );
        break;
      case 'antidote_console': {
        this.hasAntidote = true;
        // Enable Karim antidote door trigger back on Floor 1
        const karimTrigger = this.world.pickups.find(
          (p) => p.kind === 'karim_door_trigger',
        );
        if (karimTrigger) {
          karimTrigger.collected = false;
          karimTrigger.mesh.visible = true;
        }
        this.showBanner(
          'تم تحضير الترياق المؤقت',
          'يمكنك العودة لغرفة كريم (ط1) لحقنه بالترياق، أو التوجه للطابق 3 و 4 للتسليح ومواجهة النهاية!',
          'story',
        );
        break;
      }
      case 'karim_door_trigger':
        this.triggerKarimSacrifice();
        break;
      case 'sami_terminal':
        this.triggerSamiSacrifice();
        break;
      case 'armor_commander':
        this.equipArmor('commander');
        this.commanderBuffed = true;
        (['pistol', 'smg', 'ak47'] as WeaponId[]).forEach((w) => {
          this.weapons[w].unlocked = true;
          this.weapons[w].proUpgraded = true;
          this.weapons[w].mag = WEAPON_SPECS[w].magSize;
          this.weapons[w].reserve = WEAPON_SPECS[w].reserveMax;
        });
        this.grenades += 2;
        this.medkits += 2;
        this.health = this.maxHealth;
        this.rebuildWeaponViewModel();
        this.showBanner(
          'القائد طارق',
          'خذ درع القائد العسكري المحترف وهذه الأسلحة المطوّرة... اصمد واهرب عبر منصة الإخلاء!',
          'ally',
        );
        break;
      case 'extraction_pad':
        if (!this.samiSacrificed) {
          nearest.collected = false;
          nearest.mesh.visible = true;
          this.showBanner(
            'الإخلاء مقفل',
            'تحدث مع القائد طارق (درع القائد) وشغّل محطة د. سامي لإغلاق البؤرة السفلية أولاً!',
            'alert',
          );
        } else {
          this.phase = 'victory';
          document.exitPointerLock?.();
        }
        break;
      default:
        break;
    }

    this.emitHud();
  }

  private triggerKarimSacrifice() {
    this.antidoteInjected = true;
    this.karimSacrificed = true;
    this.world.doors.karim_door.isOpen = true;
    soundEngine.playDoorSlam();
    // Switch Karim model visually to cured stance briefly then sacrifice
    this.karimRig.root.position.set(-2.5, 0, -4.5);
    this.showBanner(
      'تضحية كريم',
      'أفاق كريم لدقائق رغم النزيف الداخلي القاتل: "لن أسمح لهم بإيذائك... اهرب إلى السطح الآن!" — وقاتل حتى لفظ أنفاسه لحمايتك.',
      'story',
    );
    // Eliminate remaining Floor 1 zombies in Karim's heroic stand
    this.zombies.forEach((z) => {
      if (z.floorIndex === 0 && z.state !== 'dead') {
        z.hp = 0;
        z.state = 'dead';
        this.kills += 1;
      }
    });
  }

  private triggerSamiSacrifice() {
    this.samiSacrificed = true;
    this.drSamiRig.root.visible = false;
    soundEngine.playExplosion();
    this.screenShake = 0.35;
    this.showBanner(
      'تضحية د. سامي',
      '"أنا من تسبب بهذه الكارثة... سامحني يا بني، سأفجّر قلب الاحتواء لأحرق الطوابق السفلية وتنجو أنت!"',
      'alert',
    );
    // If player hasn't injected Karim yet, mark Karim's tragic sacrifice in the containment wave
    if (!this.karimSacrificed) {
      this.karimSacrificed = true;
    }
  }

  private equipArmor(tier: ArmorTier) {
    this.armorTier = tier;
    this.armor = ARMOR_SPECS[tier].maxArmor;
    soundEngine.playArmorEquip();
    if (this.phase === 'playing') {
      this.rebuildWeaponViewModel();
    }
  }

  public setMuted(muted: boolean) {
    soundEngine.muted = muted;
  }

  private showBanner(
    speaker: string,
    text: string,
    tone: 'alert' | 'story' | 'ally',
  ) {
    this.radioBanner = { speaker, text, tone };
    this.radioTimer = 6.5;
  }

  private tryShoot() {
    if (this.isReloading || this.fireCooldown > 0) return;
    const inv = this.weapons[this.activeWeapon];
    const spec = WEAPON_SPECS[this.activeWeapon];
    if (inv.mag <= 0) {
      soundEngine.playEmptyClick();
      this.fireCooldown = 0.22;
      this.reload();
      return;
    }

    inv.mag -= 1;
    this.fireCooldown = 1 / spec.fireRate;
    soundEngine.playGunshot(this.activeWeapon);

    // Recoil & muzzle flash
    const kick = spec.recoilKick * (this.isAds ? 0.55 : 1.0);
    this.recoilPitch += kick;
    this.recoilZ = 0.06;
    this.muzzleFlashTimer = 0.055;
    this.screenShake = Math.max(this.screenShake, kick * 0.35);

    // Raycast bullet from camera center with weapon spread
    const spread = this.isAds ? spec.adsSpread : spec.spread;
    const rx = (Math.random() - 0.5) * spread;
    const ry = (Math.random() - 0.5) * spread;
    this.raycaster.setFromCamera(new THREE.Vector2(rx, ry), this.camera);
    this.raycaster.far = spec.range;

    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    if (hits.length > 0) {
      const hit = hits[0];
      const { entityId, hitZone } = hit.object.userData as {
        entityId?: string;
        hitZone?: 'head' | 'body';
      };
      const zombie = this.zombies.find(
        (z) => z.id === entityId && z.state !== 'dead',
      );
      if (zombie) {
        const isHead = hitZone === 'head';
        const researchBonus =
          this.hiddenMissions.zombiesScanned.length >= 3 ? 2.6 : 2.0;
        const proMult = inv.proUpgraded ? 1.45 : 1.0;
        const dmg =
          spec.damage * proMult * (isHead ? researchBonus : 1.0);

        zombie.hp -= dmg;
        zombie.hitFlash = 0.12;
        this.spawnSparks(hit.point, 0x991b1b, isHead ? 12 : 7);

        if (zombie.hp <= 0) {
          zombie.hp = 0;
          zombie.state = 'dead';
          this.kills += 1;
          if (isHead) this.headshots += 1;
          this.hitMarker = 'kill';
          this.hitstopTimer = 0.038; // 38ms crisp hitstop
          soundEngine.playHitMarker(true);
        } else {
          this.hitMarker = isHead ? 'headshot' : 'normal';
          soundEngine.playHitMarker(isHead);
        }
        this.hitMarkerTimer = 0.16;
      }
    }

    this.emitHud();
  }

  private spawnSparks(pos: THREE.Vector3, colorHex: number, count: number) {
    const geo = new THREE.SphereGeometry(0.038, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          Math.random() * 4.5,
          (Math.random() - 0.5) * 6,
        ),
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
      });
    }
  }

  private findNearestPickup() {
    let best: BuiltWorld['pickups'][number] | null = null;
    let bestDist = Infinity;
    for (const p of this.world.pickups) {
      if (p.collected) continue;
      if (p.floorIndex !== this.currentFloor) continue;
      if (p.kind === 'karim_door_trigger' && !this.hasAntidote) continue;
      const dist = Math.hypot(
        this.playerPos.x - p.position.x,
        this.playerPos.z - p.position.z,
      );
      if (dist <= p.radius && dist < bestDist) {
        best = p;
        bestDist = dist;
      }
    }
    return best;
  }

  // =====================================================
  // MAIN SIMULATION & RENDER LOOP
  // =====================================================
  private startLoop() {
    const tick = () => {
      if (this.disposed) return;

      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);

      // Adaptive Performance Scaler for Android tablets (Lenovo Tab M10 3rd Gen)
      if (!this.isSoftwareGl) {
        this.perfTimer += rawDt;
        this.perfFrames += 1;
        if (this.perfTimer >= 2.2 && this.perfFrames > 8) {
          const avgMs = (this.perfTimer / this.perfFrames) * 1000;
          if (avgMs > 34 && this.qualityTier > 0) {
            this.qualityTier = 0;
            this.renderer.setPixelRatio(1);
            if (this.bloomPass) this.bloomPass.enabled = false;
          } else if (avgMs > 24 && this.qualityTier === 2) {
            this.qualityTier = 1;
            this.renderer.setPixelRatio(1.15);
            if (this.bloomPass) this.bloomPass.strength = 0.28;
          }
          this.perfTimer = 0;
          this.perfFrames = 0;
        }
      }

      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.elapsed += dt;
        this.updateWorldAnimations(dt);
        if (this.dustPoints) {
          this.dustPoints.rotation.y = this.elapsed * 0.018;
        }
        if (this.phase === 'title') {
          this.updateTitleCamera(dt);
        } else if (this.phase === 'intro') {
          this.updateIntroSequence(dt);
        } else if (this.phase === 'playing') {
          this.updatePlaying(dt);
        }
      }

      if (this.composer && !this.isSoftwareGl && this.qualityTier > 0) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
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

  private updateTitleCamera(dt: number) {
    const a = this.elapsed * 0.14;
    this.camera.position.set(
      Math.cos(a) * 34,
      20 + Math.sin(a * 0.7) * 2.5,
      Math.sin(a) * 34,
    );
    this.camera.lookAt(0, 8, 0);
    void dt;
  }

  private updateWorldAnimations(dt: number) {
    // Rotate searchlights atop 4 corner perimeter towers
    this.world.searchlights.forEach((sl, idx) => {
      sl.rotation.y += dt * (idx % 2 === 0 ? 0.35 : -0.28);
    });

    // Pulse red emergency lights on Floor 1
    this.world.emergencyLights.forEach((light, i) => {
      if (i === 0) {
        light.intensity = 2.6 + Math.sin(this.elapsed * 6.5) * 1.4;
      }
    });

    // Animate sliding doors smoothly
    Object.values(this.world.doors).forEach((d) => {
      const target = d.isOpen ? 1 : 0;
      d.progress = THREE.MathUtils.damp(d.progress, target, 8, dt);
      d.mesh.position.x = d.closedX + d.openOffsetX * d.progress;
      d.mesh.position.z = d.closedZ + d.openOffsetZ * d.progress;
      d.collider.active = d.progress < 0.65;
    });

    // Rotate pickup beacons
    this.world.pickups.forEach((p, idx) => {
      if (!p.collected && p.mesh.visible) {
        p.mesh.rotation.y = this.elapsed * 1.8 + idx;
        p.mesh.position.y =
          p.floorIndex * FLOOR_HEIGHT + 0.88 + Math.sin(this.elapsed * 2.6 + idx) * 0.1;
      }
    });
  }

  private updateIntroSequence(dt: number) {
    this.introStageTime += dt;
    const t = this.elapsed;
    const st = this.introStageTime;

    // Animate intro hallway characters
    animateCharacterRig(this.introVictimRig, 'wounded_sit', t);
    animateCharacterRig(this.introHallZombieRig, 'zombie_attack', t);
    animateCharacterRig(this.karimRig, 'zombie_shamble', t, 1.2);

    const stairZ = this.zombies.find((z) => z.id === this.stairZombieId);
    if (stairZ && stairZ.state !== 'dead') {
      animateCharacterRig(stairZ.rig, 'zombie_shamble', t, 0.5);
    }

    // 3D Third-Person Cinematic Camera Choreography with dynamic orbital/dolly motion
    if (this.introStage === 'waking_memory') {
      // Body rests cleanly ON TOP of the mattress & blanket (y = 0.72 > 0.58)
      this.introPlayerRig.root.position.set(-12.8, 0.72, 9.75);
      this.introPlayerRig.root.rotation.y = 0;
      animateCharacterRig(this.introPlayerRig, 'lying', t);
      const orbit = st * 0.22;
      _v1.set(
        -10.4 + Math.sin(orbit) * 1.1,
        2.15 + Math.cos(orbit * 0.8) * 0.25,
        11.2 - Math.min(2.6, st * 0.32),
      );
      _v2.set(-12.8, 0.78, 9.5);
    } else if (this.introStage === 'gunshot_alert') {
      this.introPlayerRig.root.position.set(-10.2, 0, 7.6);
      this.introPlayerRig.root.rotation.y = Math.PI * 0.5;
      animateCharacterRig(this.introPlayerRig, 'idle', t);
      _v1.set(
        -13.2 + Math.sin(st * 0.6) * 0.55,
        1.95 + Math.sin(st * 1.4) * 0.08,
        8.6 - Math.min(1.2, st * 0.25),
      );
      _v2.set(-7.5, 1.45, 6.6);
    } else if (this.introStage === 'corridor_attack') {
      this.introPlayerRig.root.position.set(-7.6, 0, 6.4);
      this.introPlayerRig.root.rotation.y = -Math.PI * 0.55;
      animateCharacterRig(this.introPlayerRig, 'idle', t);
      const pushIn = Math.min(2.0, st * 0.45);
      _v1.set(
        -9.5 + pushIn,
        1.9 + Math.sin(t * 2.5) * 0.04,
        7.1 - pushIn * 0.3,
      );
      _v2.set(-2.0, 1.05, 4.8);
    } else if (this.introStage === 'search_under_bed') {
      this.introPlayerRig.root.position.set(-11.2, 0, 9.4);
      this.introPlayerRig.root.rotation.y = Math.PI;
      animateCharacterRig(this.introPlayerRig, 'wounded_sit', t);
      _v1.set(
        -9.4 - Math.sin(st * 0.45) * 0.75,
        1.25 + Math.cos(st * 0.45) * 0.2,
        7.9 + Math.sin(st * 0.35) * 0.5,
      );
      _v2.set(-12.4, 0.38, 9.6);
    } else if (this.introStage === 'karim_room_shock') {
      this.introPlayerRig.root.position.set(-5.0, 0, -6.5);
      this.introPlayerRig.root.rotation.y = Math.PI * 0.5;
      animateCharacterRig(this.introPlayerRig, 'idle', t);
      const dolly = Math.min(1.4, st * 0.32);
      _v1.set(
        -3.2 - dolly,
        1.82 + Math.sin(t * 3.1) * 0.04,
        -5.3 - Math.sin(st * 0.5) * 0.4,
      );
      _v2.set(-10.5, 1.32, -7.5);
    } else {
      // staircase_zombie — third-person over-the-shoulder standing ON TOP of the stairs!
      const playerStairY = resolveFloorHeight(11.8, 7.6, 0, this.world.ramps).y;
      this.introPlayerRig.root.position.set(11.8, playerStairY, 7.6);
      this.introPlayerRig.root.rotation.y = Math.PI;
      animateCharacterRig(this.introPlayerRig, 'walk', t * 0.45);
      _v1.set(
        12.55 + Math.sin(st * 0.5) * 0.35,
        playerStairY + 1.85,
        10.0 - Math.min(0.8, st * 0.25),
      );
      const szPos = stairZ ? stairZ.rig.root.position : _v3.set(11.8, 1.6, 3.5);
      _v2.set(szPos.x, szPos.y + 1.35, szPos.z);
    }

    this.camera.position.lerp(_v1, 1 - Math.exp(-4.8 * dt));
    _v3.copy(_v2);
    this.camera.lookAt(_v3);
  }

  private updatePlaying(dt: number) {
    this.survivalTime += dt;

    // 1. Continuous Fire & Cooldowns
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.isFiring && WEAPON_SPECS[this.activeWeapon].automatic) {
      this.tryShoot();
    }

    // 2. Reloading
    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const inv = this.weapons[this.activeWeapon];
        const spec = WEAPON_SPECS[this.activeWeapon];
        const need = spec.magSize - inv.mag;
        const load = Math.min(need, inv.reserve);
        inv.mag += load;
        inv.reserve -= load;
        this.isReloading = false;
      }
    }

    // 3. Movement Input (WASD + Mobile Touch Thumbstick)
    let moveRight =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    let moveForward =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);

    moveRight += this.touchMove.x;
    moveForward += this.touchMove.y;

    const mag = Math.hypot(moveRight, moveForward);
    if (mag > 1) {
      moveRight /= mag;
      moveForward /= mag;
    }

    const sprinting =
      (this.keys.has('ShiftLeft') || this.touchSprint) &&
      moveForward > 0.3 &&
      !this.isAds &&
      !this.isCrouching;

    const speed = this.isCrouching
      ? 2.8
      : this.isAds
        ? 3.4
        : sprinting
          ? 6.6
          : 4.8;

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    // Forward is (-sinY, -cosY), Right is (cosY, -sinY)
    const vx = (-sinY * moveForward + cosY * moveRight) * speed;
    const vz = (-cosY * moveForward - sinY * moveRight) * speed;

    const nextX = this.playerPos.x + vx * dt;
    const nextZ = this.playerPos.z + vz * dt;

    // Resolve floor / ramp Y + wall sliding collisions
    const floorInfo = resolveFloorHeight(
      nextX,
      nextZ,
      this.playerPos.y,
      this.world.ramps,
    );
    this.currentFloor = floorInfo.floorIndex;

    const resolved = resolveCircleWallCollisions(
      nextX,
      nextZ,
      0.42,
      this.currentFloor,
      this.world.colliders,
    );
    this.playerPos.x = THREE.MathUtils.clamp(resolved.x, -15.3, 15.3);
    this.playerPos.z = THREE.MathUtils.clamp(resolved.z, -13.3, 13.3);

    // Vertical jump & ramp tracking
    if (!this.onGround) {
      this.playerVelY -= 16.5 * dt;
      this.playerPos.y += this.playerVelY * dt;
      if (this.playerPos.y <= floorInfo.y) {
        this.playerPos.y = floorInfo.y;
        this.playerVelY = 0;
        this.onGround = true;
      }
    } else {
      this.playerPos.y = THREE.MathUtils.damp(
        this.playerPos.y,
        floorInfo.y,
        18,
        dt,
      );
    }

    // Footstep cadence
    const planarSpeed = Math.hypot(vx, vz);
    if (this.onGround && planarSpeed > 0.6) {
      this.stepDistAccum += planarSpeed * dt;
      if (this.stepDistAccum > (sprinting ? 1.8 : 2.1)) {
        this.stepDistAccum = 0;
        soundEngine.playFootstep();
      }
    }

    // Auto-open unlocked doors when close
    (['player_door', 'karim_door'] as const).forEach((id) => {
      const door = this.world.doors[id];
      if (!door || door.locked) return;
      if (id === 'karim_door' && !this.hasAntidote) return;
      const dist = Math.hypot(
        this.playerPos.x - door.closedX,
        this.playerPos.z - door.closedZ,
      );
      if (dist < 2.8 && this.currentFloor === 0 && !door.isOpen) {
        door.isOpen = true;
        soundEngine.playDoorSlam();
      }
    });

    // 4. Camera Eye, ADS FOV, Recoil & Screen Shake
    const targetEye = this.isCrouching ? 1.12 : 1.66;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 14, dt);

    this.recoilPitch = THREE.MathUtils.damp(this.recoilPitch, 0, 14, dt);
    this.recoilZ = THREE.MathUtils.damp(this.recoilZ, 0, 16, dt);
    this.screenShake = THREE.MathUtils.damp(this.screenShake, 0, 12, dt);

    const shakeX = (Math.random() - 0.5) * this.screenShake * 0.14;
    const shakeY = (Math.random() - 0.5) * this.screenShake * 0.14;

    const bob =
      this.onGround && planarSpeed > 0.5
        ? Math.sin(this.elapsed * (sprinting ? 12 : 8.5)) * 0.032
        : 0;

    this.camera.position.set(
      this.playerPos.x + shakeX,
      this.playerPos.y + this.eyeHeight + bob + shakeY,
      this.playerPos.z,
    );
    _euler.set(
      THREE.MathUtils.clamp(this.pitch + this.recoilPitch, -1.4, 1.4),
      this.yaw,
      0,
      'YXZ',
    );
    this.camera.quaternion.setFromEuler(_euler);

    const targetFov = this.isAds ? 48 : sprinting ? 78 : 72;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
      this.camera.updateProjectionMatrix();
    }

    // Viewmodel ADS & Reload & Sway
    if (this.weaponRig) {
      const targetX = this.isAds ? 0.0 : 0.22;
      const targetY = this.isReloading ? -0.38 : this.isAds ? -0.165 : -0.22;
      const targetZ = (this.isAds ? -0.24 : -0.34) + this.recoilZ;
      this.weaponRig.root.position.x = THREE.MathUtils.damp(
        this.weaponRig.root.position.x,
        targetX + Math.cos(this.elapsed * 4.2) * 0.004 * (planarSpeed / 5),
        16,
        dt,
      );
      this.weaponRig.root.position.y = THREE.MathUtils.damp(
        this.weaponRig.root.position.y,
        targetY + Math.abs(bob) * 0.35,
        16,
        dt,
      );
      this.weaponRig.root.position.z = THREE.MathUtils.damp(
        this.weaponRig.root.position.z,
        targetZ,
        18,
        dt,
      );

      if (this.muzzleFlashTimer > 0) {
        this.muzzleFlashTimer -= dt;
        this.weaponRig.muzzleFlash.visible = true;
        this.weaponRig.muzzleFlash.rotation.z += dt * 40;
      } else {
        this.weaponRig.muzzleFlash.visible = false;
      }
    }

    // 5. Update Zombies AI & Logical Movement
    this.updateZombies(dt);

    // 6. Update Frag Grenades & Particles
    this.updateGrenades(dt);
    this.updateParticles(dt);

    // 7. Update Bio-Scanner
    this.updateBioScanner(dt);

    // 8. NPC idle animations
    animateCharacterRig(this.karimRig, 'zombie_shamble', this.elapsed, 1.2);
    if (this.drSamiRig.root.visible) {
      animateCharacterRig(this.drSamiRig, 'idle', this.elapsed, 0.4);
    }
    animateCharacterRig(this.commanderRig, 'idle', this.elapsed, 2.0);

    // Timers
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.hitMarker = 'none';
    }
    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    }
    if (this.radioTimer > 0) {
      this.radioTimer -= dt;
      if (this.radioTimer <= 0) this.radioBanner = null;
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updateZombies(dt: number) {
    for (const z of this.zombies) {
      if (z.state === 'dead') {
        z.deathTimer += dt;
        animateCharacterRig(z.rig, 'dead', this.elapsed, z.phaseOffset);
        continue;
      }

      const sameFloor = z.floorIndex === this.currentFloor;
      const dx = this.playerPos.x - z.rig.root.position.x;
      const dz = this.playerPos.z - z.rig.root.position.z;
      const dist = Math.hypot(dx, dz);

      if (sameFloor && dist < 20) {
        if (z.state === 'idle' && dist < 16) {
          z.state = 'chase';
          soundEngine.playZombieGroan(false);
        }

        // Face player smoothly
        const targetYaw = Math.atan2(dx, dz);
        z.rig.root.rotation.y = targetYaw;

        if (dist > 1.35) {
          z.state = 'chase';
          const stepX = (dx / dist) * z.speed * dt;
          const stepZ = (dz / dist) * z.speed * dt;
          const res = resolveCircleWallCollisions(
            z.rig.root.position.x + stepX,
            z.rig.root.position.z + stepZ,
            0.44,
            z.floorIndex,
            this.world.colliders,
          );
          const nx = THREE.MathUtils.clamp(res.x, -15.2, 15.2);
          const nz = THREE.MathUtils.clamp(res.z, -13.2, 13.2);
          const surf = resolveFloorHeight(
            nx,
            nz,
            z.rig.root.position.y,
            this.world.ramps,
          );
          z.rig.root.position.set(nx, surf.y, nz);
          z.floorIndex = surf.floorIndex;
          animateCharacterRig(z.rig, 'zombie_shamble', this.elapsed, z.phaseOffset);
        } else {
          z.state = 'attack';
          animateCharacterRig(z.rig, 'zombie_attack', this.elapsed, z.phaseOffset);
          z.attackTimer -= dt;
          if (z.attackTimer <= 0) {
            z.attackTimer = 1.05;
            this.damagePlayer(z.damage);
            soundEngine.playZombieGroan(true);
          }
        }
      } else {
        const surf = resolveFloorHeight(
          z.rig.root.position.x,
          z.rig.root.position.z,
          z.rig.root.position.y,
          this.world.ramps,
        );
        z.rig.root.position.y = surf.y;
        animateCharacterRig(z.rig, 'idle', this.elapsed, z.phaseOffset);
      }
    }
  }

  private damagePlayer(rawDmg: number) {
    if (this.phase !== 'playing') return;
    const spec = ARMOR_SPECS[this.armorTier];
    let hpDmg = rawDmg;

    if (this.armor > 0 && spec.reduction > 0) {
      const absorbed = Math.min(this.armor, rawDmg * spec.reduction);
      this.armor -= absorbed;
      hpDmg = rawDmg - absorbed;
      if (this.armor <= 0) {
        this.armor = 0;
        this.armorTier = 'none';
        this.rebuildWeaponViewModel();
      }
    }

    this.health = Math.max(0, this.health - hpDmg);
    this.damageFlash = 0.85;
    this.screenShake = Math.max(this.screenShake, 0.25);
    soundEngine.playPlayerHurt();

    if (this.health <= 0) {
      this.phase = 'gameover';
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  private updateGrenades(dt: number) {
    for (let i = this.activeGrenades.length - 1; i >= 0; i--) {
      const g = this.activeGrenades[i];
      g.fuse -= dt;
      g.velocity.y -= 15.0 * dt;
      g.position.addScaledVector(g.velocity, dt);

      const floorY =
        Math.max(0, Math.round(g.position.y / FLOOR_HEIGHT)) * FLOOR_HEIGHT;
      if (g.position.y < floorY + 0.08) {
        g.position.y = floorY + 0.08;
        g.velocity.y = Math.abs(g.velocity.y) * 0.42;
        g.velocity.x *= 0.72;
        g.velocity.z *= 0.72;
      }

      g.mesh.position.copy(g.position);
      g.mesh.rotation.x += dt * 8;
      g.mesh.rotation.z += dt * 6;

      if (g.fuse <= 0) {
        this.detonateGrenade(g.position);
        this.scene.remove(g.mesh);
        this.activeGrenades.splice(i, 1);
      }
    }
  }

  private detonateGrenade(pos: THREE.Vector3) {
    soundEngine.playExplosion();
    this.spawnSparks(pos, 0xf97316, 26);
    this.spawnSparks(pos, 0xfacc15, 16);
    const distToPlayer = this.playerPos.distanceTo(pos);
    this.screenShake = Math.max(
      this.screenShake,
      THREE.MathUtils.clamp(1.2 - distToPlayer * 0.08, 0.15, 0.8),
    );
    this.hitstopTimer = 0.045;

    for (const z of this.zombies) {
      if (z.state === 'dead') continue;
      const d = z.rig.root.position.distanceTo(pos);
      if (d < 6.8) {
        const dmg = (1 - d / 6.8) * 280;
        z.hp -= dmg;
        if (z.hp <= 0) {
          z.hp = 0;
          z.state = 'dead';
          this.kills += 1;
          this.hitMarker = 'kill';
          this.hitMarkerTimer = 0.22;
        }
      }
    }
    this.emitHud();
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.velocity.y -= 9.8 * dt;
      p.mesh.position.addScaledVector(p.velocity, dt);
      const s = Math.max(0.01, p.life / p.maxLife);
      p.mesh.scale.setScalar(s);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  private updateBioScanner(dt: number) {
    if (!this.isScanning) return;
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    this.raycaster.far = 14;
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    if (hits.length > 0) {
      const { entityId } = hits[0].object.userData as { entityId?: string };
      const z = this.zombies.find((item) => item.id === entityId);
      if (z) {
        this.scanTarget = z;
        this.scanProgress += dt / 1.15;
        if (this.scanProgress >= 1) {
          this.scanProgress = 1;
          z.scanned = true;
          if (!this.hiddenMissions.zombiesScanned.includes(z.variant)) {
            this.hiddenMissions.zombiesScanned.push(z.variant);
            soundEngine.playPickup();
            this.showBanner(
              'دراسة الزومبي',
              `تم تحليل سلالة (${z.variant === 'mutant' ? 'متحور حيوي' : z.variant === 'security' ? 'حارس مصاب' : 'باحث مصاب'}). (${this.hiddenMissions.zombiesScanned.length}/3)`,
              'story',
            );
          }
          this.isScanning = false;
          this.scanProgress = 0;
        }
        return;
      }
    }
    this.scanTarget = null;
    this.scanProgress = Math.max(0, this.scanProgress - dt * 1.5);
  }

  private computeObjective(): { title: string; detail: string; targetPos: THREE.Vector3; targetFloor: number } {
    if (!this.hasAntidote) {
      return {
        title: 'الطابق الثاني: تحضير الترياق ودراسة الزومبي',
        detail: 'اصعد الدرج الشرقي إلى الطابق 2 لتحضير الترياق المؤقت والبحث عن بطاقة الأمن.',
        targetPos: new THREE.Vector3(-0.5, FLOOR_HEIGHT, -10.2),
        targetFloor: 1,
      };
    }
    if (!this.weapons.ak47.unlocked || this.armorTier === 'basic') {
      return {
        title: 'الطابق الثالث: مخزن الأسلحة والعتاد',
        detail: 'اصعد للطابق 3 لالتقاط الـ AK-47 والرشاش والقنابل المتفرقة ودرع الجندي (ويمكنك حقن كريم في ط1).',
        targetPos: new THREE.Vector3(1.5, FLOOR_HEIGHT * 2, 5.2),
        targetFloor: 2,
      };
    }
    if (!this.commanderBuffed) {
      return {
        title: 'الطابق الرابع: القائد العسكري طارق',
        detail: 'اصعد إلى السطح المحصن في الطابق 4 للحصول على درع القائد والأسلحة المحترفة.',
        targetPos: new THREE.Vector3(-5.8, FLOOR_HEIGHT * 3, -7.5),
        targetFloor: 3,
      };
    }
    if (!this.samiSacrificed) {
      return {
        title: 'الطابق الرابع: مواجهة حقيقة د. سامي',
        detail: 'تفاعل مع محطة د. سامي لإغلاق بؤرة الوباء قبل الإخلاء.',
        targetPos: new THREE.Vector3(4.5, FLOOR_HEIGHT * 3, 0.5),
        targetFloor: 3,
      };
    }
    return {
      title: 'النهاية: التوجه إلى منصة الإخلاء',
      detail: 'اركض نحو منصة الهليكوبتر في الطابق الرابع للنجاة من المنطقة 51!',
      targetPos: new THREE.Vector3(-9.5, FLOOR_HEIGHT * 3, 6.5),
      targetFloor: 3,
    };
  }

  private emitHud() {
    const obj = this.computeObjective();
    const nearest = this.findNearestPickup();
    const cageDoor = this.world.doors.armory_cage;
    let prompt: string | null = nearest ? nearest.labelAr : null;
    if (
      !prompt &&
      cageDoor &&
      cageDoor.locked &&
      this.currentFloor === 2 &&
      Math.hypot(this.playerPos.x - cageDoor.closedX, this.playerPos.z - cageDoor.closedZ) < 3.6
    ) {
      prompt = this.hasKeycard
        ? 'فتح قفص الترسانة السري بالبطاقة'
        : 'مقفل — يتطلب بطاقة الأمن (طابق 2)';
    }

    const blips: RadarBlip[] = [];
    for (const z of this.zombies) {
      if (z.state === 'dead') continue;
      blips.push({
        dx: z.rig.root.position.x - this.playerPos.x,
        dz: z.rig.root.position.z - this.playerPos.z,
        kind: 'zombie',
        floorDiff: z.floorIndex - this.currentFloor,
      });
    }
    blips.push({
      dx: obj.targetPos.x - this.playerPos.x,
      dz: obj.targetPos.z - this.playerPos.z,
      kind: 'objective',
      floorDiff: obj.targetFloor - this.currentFloor,
    });

    const spec = WEAPON_SPECS[this.activeWeapon];
    const discoveredLogs = STORY_LOGS.filter((l) =>
      this.discoveredLogIds.has(l.id),
    );

    this.onHudUpdate({
      phase: this.phase,
      introStage: this.introStage,
      introDialogue: INTRO_DIALOGUES[this.introStage],
      introCanAdvance: true,
      health: Math.ceil(this.health),
      maxHealth: this.maxHealth,
      armor: Math.ceil(this.armor),
      maxArmor: ARMOR_SPECS[this.armorTier].maxArmor,
      armorTier: this.armorTier,
      currentFloor: this.currentFloor + 1,
      activeWeapon: this.activeWeapon,
      weapons: {
        pistol: { ...this.weapons.pistol },
        smg: { ...this.weapons.smg },
        ak47: { ...this.weapons.ak47 },
      },
      grenades: this.grenades,
      medkits: this.medkits,
      hasKeycard: this.hasKeycard,
      hasAntidote: this.hasAntidote,
      antidoteInjected: this.antidoteInjected,
      karimSacrificed: this.karimSacrificed,
      samiSacrificed: this.samiSacrificed,
      commanderBuffed: this.commanderBuffed,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading
        ? 1 - Math.max(0, this.reloadTimer / spec.reloadTime)
        : 0,
      isAds: this.isAds,
      isCrouching: this.isCrouching,
      isScanning: this.isScanning,
      scanProgress: this.scanProgress,
      scanTargetName: this.scanTarget
        ? this.scanTarget.variant === 'mutant'
          ? 'متحور حيوي'
          : this.scanTarget.variant === 'security'
            ? 'حارس مصاب'
            : 'باحث مصاب'
        : null,
      objectiveTitle: obj.title,
      objectiveDetail: obj.detail,
      interactPrompt: prompt,
      hitMarker: this.hitMarker,
      damageFlash: this.damageFlash,
      radioBanner: this.radioBanner,
      hiddenMissions: {
        ...this.hiddenMissions,
        zombiesScanned: [...this.hiddenMissions.zombiesScanned],
      },
      discoveredLogs,
      kills: this.kills,
      headshots: this.headshots,
      radarBlips: blips,
      playerYaw: this.yaw,
      survivalTime: Math.floor(this.survivalTime),
      pointerLocked: this.pointerLocked,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    if (this.dustPoints) {
      this.dustPoints.geometry.dispose();
      (this.dustPoints.material as THREE.Material).dispose();
    }
    this.composer?.dispose();
    this.mats.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
