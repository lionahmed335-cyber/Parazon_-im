export type GamePhase =
  | 'title'
  | 'intro'
  | 'playing'
  | 'paused'
  | 'victory'
  | 'gameover';

export type IntroStage =
  | 'waking_memory'
  | 'gunshot_alert'
  | 'corridor_attack'
  | 'search_under_bed'
  | 'karim_room_shock'
  | 'staircase_zombie'
  | 'fps_transition';

export type WeaponId = 'pistol' | 'smg' | 'ak47';

export type ArmorTier = 'none' | 'basic' | 'soldier' | 'commander';

export type ZombieVariant =
  | 'researcher'
  | 'security'
  | 'mutant'
  | 'karim';

export interface WeaponSpec {
  id: WeaponId;
  nameAr: string;
  shortName: string;
  damage: number;
  fireRate: number; // shots per second
  magSize: number;
  reserveMax: number;
  reloadTime: number; // seconds
  spread: number;
  adsSpread: number;
  recoilKick: number;
  range: number;
  automatic: boolean;
  proModName?: string;
}

export interface ArmorSpec {
  tier: ArmorTier;
  nameAr: string;
  maxArmor: number;
  reduction: number; // fraction absorbed by armor before HP
  colorHex: string;
}

export interface WeaponInventoryItem {
  unlocked: boolean;
  mag: number;
  reserve: number;
  proUpgraded: boolean;
}

export interface StoryDialogue {
  speaker: string;
  roleColor: string;
  text: string;
  subtext?: string;
  actionLabel?: string;
}

export interface RadarBlip {
  dx: number;
  dz: number;
  kind: 'zombie' | 'objective' | 'ally' | 'pickup';
  floorDiff: number;
}

export interface HiddenMissionProgress {
  samiFilesFound: number;
  samiFilesTotal: number;
  zombiesScanned: ZombieVariant[];
  armoryCageUnlocked: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  introStage: IntroStage;
  introDialogue: StoryDialogue | null;
  introCanAdvance: boolean;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  armorTier: ArmorTier;
  currentFloor: number;
  activeWeapon: WeaponId;
  weapons: Record<WeaponId, WeaponInventoryItem>;
  grenades: number;
  medkits: number;
  hasKeycard: boolean;
  hasAntidote: boolean;
  antidoteInjected: boolean;
  karimSacrificed: boolean;
  samiSacrificed: boolean;
  commanderBuffed: boolean;
  isReloading: boolean;
  reloadProgress: number;
  isAds: boolean;
  isCrouching: boolean;
  isScanning: boolean;
  scanProgress: number;
  scanTargetName: string | null;
  objectiveTitle: string;
  objectiveDetail: string;
  interactPrompt: string | null;
  hitMarker: 'none' | 'normal' | 'headshot' | 'kill';
  damageFlash: number;
  radioBanner: { speaker: string; text: string; tone: 'alert' | 'story' | 'ally' } | null;
  hiddenMissions: HiddenMissionProgress;
  discoveredLogs: { id: string; title: string; body: string }[];
  kills: number;
  headshots: number;
  radarBlips: RadarBlip[];
  playerYaw: number;
  survivalTime: number;
  pointerLocked: boolean;
}

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  pistol: {
    id: 'pistol',
    nameAr: 'مسدس تكتيكي 9 ملم',
    shortName: 'M9',
    damage: 34,
    fireRate: 4.5,
    magSize: 15,
    reserveMax: 90,
    reloadTime: 1.35,
    spread: 0.018,
    adsSpread: 0.004,
    recoilKick: 0.032,
    range: 55,
    automatic: false,
    proModName: 'مسدس تكتيكي خارق',
  },
  smg: {
    id: 'smg',
    nameAr: 'رشاش سريع MP-51',
    shortName: 'SMG',
    damage: 24,
    fireRate: 11.5,
    magSize: 32,
    reserveMax: 192,
    reloadTime: 1.75,
    spread: 0.032,
    adsSpread: 0.011,
    recoilKick: 0.019,
    range: 48,
    automatic: true,
    proModName: 'رشاش النخبة المعدّل',
  },
  ak47: {
    id: 'ak47',
    nameAr: 'بندقية AK-47 هجومية',
    shortName: 'AK-47',
    damage: 44,
    fireRate: 8.2,
    magSize: 30,
    reserveMax: 180,
    reloadTime: 2.1,
    spread: 0.028,
    adsSpread: 0.008,
    recoilKick: 0.036,
    range: 75,
    automatic: true,
    proModName: 'AK-47 ذخيرة خارقة للدروع',
  },
};

export const ARMOR_SPECS: Record<ArmorTier, ArmorSpec> = {
  none: {
    tier: 'none',
    nameAr: 'بلا درع',
    maxArmor: 0,
    reduction: 0,
    colorHex: '#71717a',
  },
  basic: {
    tier: 'basic',
    nameAr: 'درع عادي (سترة المختبر)',
    maxArmor: 50,
    reduction: 0.45,
    colorHex: '#38bdf8',
  },
  soldier: {
    tier: 'soldier',
    nameAr: 'درع جندي عادي',
    maxArmor: 100,
    reduction: 0.65,
    colorHex: '#22c55e',
  },
  commander: {
    tier: 'commander',
    nameAr: 'درع قائد عسكري محترف',
    maxArmor: 175,
    reduction: 0.82,
    colorHex: '#f59e0b',
  },
};

export const STORY_LOGS: { id: string; title: string; body: string }[] = [
  {
    id: 'log_1',
    title: 'تقرير السكن — أعراض كريم الأولى',
    body: 'لاحظت اليوم أن كريم يستهلك كميات غير طبيعية من الماء ويعاني من قيء متكرر وشحوب حاد بعد عودته من الجناح المحظور تحت إشراف د. سامي.',
  },
  {
    id: 'log_2',
    title: 'ملف سري 01 — مشروع د. سامي المحظور',
    body: 'د. سامي المنصور، العالم الذي كنا نراه قدوة لنا، استبدل المصل المناعي بسلالة "باثوجين-51" لرفع القوة العضلية. النتيجة كانت تآكلاً عصبياً وتحولاً عدائياً.',
  },
  {
    id: 'log_3',
    title: 'ملف سري 02 — تحذير الترياق المؤقت',
    body: 'التركيبة التجريبية تعيد الوعي البشري لدقائق معدودة فقط، ثم تتسبب بنزيف داخلي قاتل عند انهيار الأنسجة. لا يوجد علاج دائم بعد.',
  },
  {
    id: 'log_4',
    title: 'ملف سري 03 — بروتوكول القائد طارق',
    body: 'أمر القائد طارق بتحصين الطابق الرابع وإغلاق البوابات الخارجية للقاعدة خلف السور الضخم لمنع تسرب العدوى إلى صحراء نيفادا، مع تجهيز طقم النجاة للنخبة.',
  },
];
