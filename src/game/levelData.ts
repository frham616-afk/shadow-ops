import { ZoneDef } from './types';

/**
 * Spatial blueprint of the Shadow Ops Mountain Base (matches PDF page 6 Overview).
 * North = -Z, South = +Z, West = -X, East = +X.
 * Playable compound footprint: X in [-42, 42], Z in [-38, 42].
 */
export const BASE_BOUNDS = {
  minX: -41,
  maxX: 41,
  minZ: -37,
  maxZ: 40,
};

export const PLAYER_SPAWN = {
  x: 0,
  z: 34,
  yaw: 0, // facing North (-Z) toward Command Center
};

export const ZONES: ZoneDef[] = [
  { id: 'A', nameEn: 'Main Gate', nameFa: 'ورودی اصلی', x: 0, z: 32, radius: 13 },
  { id: 'B', nameEn: 'Command Center', nameFa: 'مرکز فرماندهی', x: 0, z: -24, radius: 16 },
  { id: 'C', nameEn: 'Helicopter Hangar', nameFa: 'آشیانه هلیکوپتر', x: -25, z: -2, radius: 14 },
  { id: 'D', nameEn: 'Barracks', nameFa: 'آسایشگاه', x: 25, z: 12, radius: 13 },
  { id: 'E', nameEn: 'Training Ground', nameFa: 'میدان تمرین', x: 0, z: 5, radius: 15 },
  { id: 'F', nameEn: 'Comms Center', nameFa: 'مرکز مخابرات', x: 25, z: -21, radius: 12 },
];

export const OBJECTIVES = {
  commsTerminal: { x: 21, y: 0, z: -18 },
  commandTerminal: { x: 0, y: 0, z: -15.5 },
  helipadExtract: { x: -24, y: 0, z: 5.5 },
};

export interface RectPlacement {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY?: number;
}

export const BUILDING_FOOTPRINTS: {
  id: string;
  label: string;
  x: number;
  z: number;
  w: number;
  d: number;
  color: string;
}[] = [
  // Command Center (B)
  { id: 'B', label: 'B', x: 0, z: -26, w: 26, d: 14, color: '#475569' },
  // Hangar (C)
  { id: 'C', label: 'C', x: -28, z: -12, w: 18, d: 15, color: '#3f4a56' },
  // Barracks (D)
  { id: 'D', label: 'D', x: 28, z: 12, w: 14, d: 20, color: '#475569' },
  // Comms Building (F)
  { id: 'F', label: 'F', x: 26, z: -26, w: 13, d: 12, color: '#434d59' },
  // Guard Booth at Main Gate (A)
  { id: 'A-booth', label: '', x: -7.5, z: 31, w: 3.4, d: 3.4, color: '#334155' },
  // Central Training Watchtower
  { id: 'E-tower', label: '', x: -2, z: 2, w: 3.8, d: 3.8, color: '#52525b' },
];

export const BARRIER_PLACEMENTS: RectPlacement[] = [
  // Main gate checkpoint line (A)
  { x: -11.5, z: 27, w: 3.6, h: 1.25, d: 0.9 },
  { x: 6.5, z: 27, w: 3.6, h: 1.25, d: 0.9 },
  { x: 11, z: 27, w: 3.6, h: 1.25, d: 0.9 },
  { x: -3.2, z: 23, w: 3.6, h: 1.25, d: 0.9 },
  { x: 3.8, z: 21, w: 3.6, h: 1.25, d: 0.9 },
  // Training ground tactical cover (E)
  { x: -9.5, z: 12, w: 4.0, h: 1.3, d: 0.9, rotY: 0.25 },
  { x: 8.5, z: 11, w: 4.0, h: 1.3, d: 0.9, rotY: -0.2 },
  { x: 4.5, z: 4, w: 4.0, h: 1.3, d: 0.9 },
  { x: -12, z: 1, w: 4.0, h: 1.3, d: 0.9, rotY: 0.4 },
  { x: -6.5, z: -6, w: 4.0, h: 1.3, d: 0.9 },
  { x: 6.5, z: -7, w: 4.0, h: 1.3, d: 0.9 },
  { x: 14, z: -5, w: 4.0, h: 1.3, d: 0.9, rotY: 0.35 },
  // Command approach cover
  { x: -11, z: -15, w: 4.0, h: 1.3, d: 0.9 },
  { x: 11, z: -15, w: 4.0, h: 1.3, d: 0.9 },
  { x: 0, z: -10.5, w: 4.2, h: 1.25, d: 0.9 },
  // Helipad flank cover
  { x: -16, z: 15, w: 4.0, h: 1.3, d: 0.9, rotY: -0.2 },
  { x: -33, z: 13, w: 3.8, h: 1.3, d: 0.9 },
];

export const CRATE_PLACEMENTS: { x: number; z: number; stack?: boolean; rotY?: number }[] = [
  { x: -9, z: 22.5, stack: true },
  { x: 12.5, z: 21, stack: false, rotY: 0.2 },
  { x: 14.5, z: 16, stack: true },
  { x: -15.5, z: 8.5, stack: true, rotY: -0.15 },
  { x: 16.5, z: 3, stack: false, rotY: 0.1 },
  { x: 19, z: -11, stack: true },
  { x: -17, z: -16, stack: true, rotY: 0.2 },
  { x: 12, z: -18, stack: false },
  { x: -29, z: 22, stack: true },
];

export const FIRE_BARREL_POSITIONS: { x: number; z: number }[] = [
  { x: -5.2, z: 25.2 },
  { x: 9.2, z: 19 },
  { x: -13.2, z: 3.5 },
  { x: 12.8, z: -8.8 },
  { x: 17.5, z: -16.2 },
  { x: -11.5, z: -17.8 },
];

export const TRUCK_PLACEMENTS: { x: number; z: number; rotY: number }[] = [
  { x: 16.5, z: 26, rotY: Math.PI * 0.48 },
  { x: -29, z: 27, rotY: 0.18 },
  { x: -13.5, z: -22, rotY: -0.35 },
  { x: 16.5, z: -2.5, rotY: Math.PI * 0.92 },
];

export const FLOODLIGHT_POSITIONS: { x: number; z: number; targetX: number; targetZ: number }[] = [
  { x: -14, z: 25, targetX: -2, targetZ: 14 },
  { x: 15, z: 22, targetX: 4, targetZ: 10 },
  { x: -15, z: -9, targetX: -24, targetZ: 4 },
  { x: 16, z: -13, targetX: 24, targetZ: -20 },
  { x: 0, z: -14, targetX: 0, targetZ: -22 },
];

export interface SpawnPoint {
  x: number;
  z: number;
  phase: 1 | 2 | 3;
  role: 'rifleman' | 'flanker' | 'boss';
  patrol: [number, number][];
}

export const CAMPAIGN_SPAWNS: SpawnPoint[] = [
  // Phase 1: Main Gate & Training Ground defenders (5)
  { x: -4.5, z: 18, phase: 1, role: 'rifleman', patrol: [[-6, 18], [2, 16]] },
  { x: 8, z: 15, phase: 1, role: 'rifleman', patrol: [[9, 15], [14, 8]] },
  { x: -11, z: 6, phase: 1, role: 'flanker', patrol: [[-14, 6], [-5, 9]] },
  { x: 5.5, z: -1, phase: 1, role: 'rifleman', patrol: [[5, -1], [12, 3]] },
  { x: 1, z: -7, phase: 1, role: 'rifleman', patrol: [[-4, -7], [5, -7]] },

  // Phase 2: Communications Center defenders (5)
  { x: 18, z: -11, phase: 2, role: 'flanker', patrol: [[14, -10], [21, -15]] },
  { x: 26, z: -15, phase: 2, role: 'rifleman', patrol: [[24, -14], [30, -18]] },
  { x: 22, z: -19, phase: 2, role: 'rifleman', patrol: [[18, -19], [28, -19]] },
  { x: 15, z: -2, phase: 2, role: 'flanker', patrol: [[14, 4], [19, -8]] },
  { x: 31, z: -10, phase: 2, role: 'rifleman', patrol: [[30, -2], [32, -16]] },

  // Phase 3: Command Center & Extraction defenders (5 + 1 Boss)
  { x: -8, z: -15, phase: 3, role: 'rifleman', patrol: [[-12, -14], [-3, -14]] },
  { x: 8, z: -15, phase: 3, role: 'rifleman', patrol: [[3, -14], [12, -14]] },
  { x: -16, z: -3, phase: 3, role: 'flanker', patrol: [[-16, -9], [-18, 4]] },
  { x: -24, z: 10, phase: 3, role: 'flanker', patrol: [[-29, 10], [-18, 12]] },
  { x: 0, z: -16, phase: 3, role: 'boss', patrol: [[-5, -16.5], [5, -16.5]] },
];

export const SURVIVAL_SPAWN_RING: [number, number][] = [
  [-18, -12],
  [18, -14],
  [-28, 16],
  [18, 18],
  [0, -16],
  [-12, 2],
  [13, 1],
  [26, -15],
  [-22, 6],
];

export function getZoneNameFa(x: number, z: number): string {
  let best = ZONES[0];
  let bestDist = Infinity;
  for (const zDef of ZONES) {
    const dx = x - zDef.x;
    const dz = z - zDef.z;
    const d = dx * dx + dz * dz;
    if (d < bestDist) {
      bestDist = d;
      best = zDef;
    }
  }
  return `${best.id} · ${best.nameFa}`;
}
