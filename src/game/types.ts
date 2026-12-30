export type GameScreen = 'menu' | 'playing' | 'paused' | 'victory' | 'defeat';

export type GameMode = 'campaign' | 'defend_commander';

export type TimeOfDay = 'sunset' | 'dusk';

export type QualityPreset = 'low' | 'medium' | 'high';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type WeaponId = 'm4a1' | 'mp5' | 'rpg';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  labelFa: string;
  damage: number;
  headshotMult: number;
  fireRate: number; // shots per second
  magSize: number;
  reserveStart: number;
  reloadTime: number; // seconds
  spreadHip: number;
  spreadAds: number;
  recoilPitch: number;
  recoilYaw: number;
  range: number;
  adsFov: number;
  automatic: boolean;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  m4a1: {
    id: 'm4a1',
    name: 'M4A1 Tactical',
    labelFa: 'تفنگ M4A1',
    damage: 28,
    headshotMult: 2.2,
    fireRate: 8.5,
    magSize: 30,
    reserveStart: 120,
    reloadTime: 1.75,
    spreadHip: 0.018,
    spreadAds: 0.0035,
    recoilPitch: 0.011,
    recoilYaw: 0.004,
    range: 140,
    adsFov: 44,
    automatic: true,
  },
  mp5: {
    id: 'mp5',
    name: 'MP5 Compact',
    labelFa: 'مسلسل MP5',
    damage: 21,
    headshotMult: 1.9,
    fireRate: 12.2,
    magSize: 32,
    reserveStart: 160,
    reloadTime: 1.4,
    spreadHip: 0.026,
    spreadAds: 0.0085,
    recoilPitch: 0.008,
    recoilYaw: 0.0055,
    range: 95,
    adsFov: 52,
    automatic: true,
  },
  rpg: {
    id: 'rpg',
    name: 'RPG-7 Launcher',
    labelFa: 'آر پی جی RPG-7',
    damage: 230,
    headshotMult: 1.2,
    fireRate: 0.9,
    magSize: 1,
    reserveStart: 7,
    reloadTime: 2.1,
    spreadHip: 0.006,
    spreadAds: 0.002,
    recoilPitch: 0.045,
    recoilYaw: 0.008,
    range: 160,
    adsFov: 55,
    automatic: false,
  },
};

export interface MinimapEnemy {
  x: number;
  z: number;
  isBoss: boolean;
  isTank?: boolean;
}

export interface MinimapAlly {
  x: number;
  z: number;
}

export interface MinimapPickup {
  x: number;
  z: number;
  kind: 'health' | 'ammo';
}

export interface WorldMarker {
  visible: boolean;
  x: number; // 0..1 screen normalized
  y: number;
  distance: number;
  label: string;
}

export interface HudSnapshot {
  screen: GameScreen;
  mode: GameMode;
  timeOfDay: TimeOfDay;
  quality: QualityPreset;
  difficulty: Difficulty;
  health: number;
  maxHealth: number;
  ammo: number;
  magSize: number;
  reserve: number;
  grenades: number;
  weaponId: WeaponId;
  weaponLabel: string;
  rpgUnlocked: boolean;
  isReloading: boolean;
  reloadProgress: number;
  isAiming: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  spreadFactor: number; // pixels for crosshair gap
  playerX: number;
  playerZ: number;
  playerYaw: number; // radians
  compassDeg: number; // 0..360 (0 = North/-Z)
  zoneLabel: string;
  objectiveTitle: string;
  objectiveDetail: string;
  objectiveProgress: number; // 0..1
  interactPrompt: string | null;
  interactProgress: number; // 0..1
  enemiesRemaining: number;
  alliesAlive: number;
  alliesTotal: number;
  commanderHealth: number;
  commanderMaxHealth: number;
  commanderAlive: boolean;
  wave: number;
  kills: number;
  headshots: number;
  score: number;
  elapsedSec: number;
  hitMarker: 'none' | 'normal' | 'headshot' | 'kill';
  hitMarkerSeq: number;
  damageFlash: number; // 0..1
  explosionFlash: number; // 0..1
  pointerLocked: boolean;
  isTouchDevice: boolean;
  muted: boolean;
  sensitivity: number;
  minimapEnemies: MinimapEnemy[];
  minimapAllies: MinimapAlly[];
  minimapCommander: { x: number; z: number } | null;
  minimapPickups: MinimapPickup[];
  objectiveMarker: WorldMarker;
  killFeedText: string | null;
}

export interface SavedStats {
  bestCampaignTime: number | null;
  bestSurvivalWave: number;
  bestScore: number;
  totalKills: number;
  sensitivity: number;
  muted: boolean;
  quality: QualityPreset;
  timeOfDay: TimeOfDay;
  difficulty: Difficulty;
}

export interface ZoneDef {
  id: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
  nameEn: string;
  nameFa: string;
  x: number;
  z: number;
  radius: number;
}

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isCover?: boolean;
}
