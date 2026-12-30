import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { AABB, WeaponId } from './types';

/**
 * Helper to register an axis-aligned box collider matching a mesh's world footprint.
 */
export function addColliderBox(
  colliders: AABB[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  h: number,
  minY = 0,
  isCover = false,
): void {
  colliders.push({
    minX: cx - w / 2,
    maxX: cx + w / 2,
    minY,
    maxY: minY + h,
    minZ: cz - d / 2,
    maxZ: cz + d / 2,
    isCover,
  });
}

/**
 * Stylized low-to-mid poly concrete Jersey barrier (beveled trapezoidal cross section).
 */
export function createJerseyBarrier(tex: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.44, 0);
  shape.lineTo(0.44, 0);
  shape.lineTo(0.32, 0.34);
  shape.lineTo(0.2, 1.18);
  shape.lineTo(-0.2, 1.18);
  shape.lineTo(-0.32, 0.34);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 3.6,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 1,
  });
  geo.center();
  // Rotate so length aligns along X axis and bottom sits at y=0
  geo.rotateY(Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    map: tex.concrete,
    bumpMap: tex.concreteBump,
    bumpScale: 0.045,
    roughness: 0.88,
    metalness: 0.06,
  });
  const body = new THREE.Mesh(geo, mat);
  body.position.y = 0.6;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Subtle top wear stripe
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.85,
    metalness: 0.0,
  });
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.44), stripeMat);
  stripe.position.set(0, 1.19, 0);
  g.add(stripe);

  return g;
}

/**
 * Stacked wooden supply crate group.
 */
export function createCrateStack(tex: ProceduralTextures, stack: boolean): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.crate,
    bumpMap: tex.crateBump,
    bumpScale: 0.06,
    roughness: 0.78,
    metalness: 0.06,
  });
  const oliveMat = new THREE.MeshStandardMaterial({
    color: 0x4b5740,
    roughness: 0.72,
    metalness: 0.15,
  });

  const c1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 1.4), woodMat);
  c1.position.set(-0.2, 0.6, 0);
  c1.castShadow = true;
  c1.receiveShadow = true;
  g.add(c1);

  const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 1.15), oliveMat);
  c2.position.set(1.15, 0.475, 0.18);
  c2.rotation.y = 0.18;
  c2.castShadow = true;
  c2.receiveShadow = true;
  g.add(c2);

  if (stack) {
    const c3 = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.95, 1.05), woodMat);
    c3.position.set(-0.1, 1.675, -0.05);
    c3.rotation.y = -0.25;
    c3.castShadow = true;
    c3.receiveShadow = true;
    g.add(c3);
  }
  return g;
}

/**
 * Burning fire barrel (featured in PDF pages 3, 4, 5).
 */
export function createFireBarrel(): { group: THREE.Group; flame: THREE.Mesh; light: THREE.PointLight } {
  const g = new THREE.Group();
  const drumMat = new THREE.MeshStandardMaterial({
    color: 0x3b3532,
    roughness: 0.78,
    metalness: 0.48,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x5c3c28,
    roughness: 0.85,
    metalness: 0.35,
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.15, 12), drumMat);
  body.position.y = 0.575;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  for (const ry of [0.35, 0.78, 1.13]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.425, 0.025, 6, 12), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = ry;
    g.add(rim);
  }

  // Stylized warm flame cone
  const flameGeo = new THREE.ConeGeometry(0.32, 0.85, 7);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xff8c24,
    transparent: true,
    opacity: 0.92,
  });
  const flame = new THREE.Mesh(flameGeo, flameMat);
  flame.position.y = 1.48;
  g.add(flame);

  const innerFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.52, 6),
    new THREE.MeshBasicMaterial({ color: 0xffe066 }),
  );
  innerFlame.position.y = -0.14;
  flame.add(innerFlame);

  const light = new THREE.PointLight(0xff7b29, 9, 13, 1.8);
  light.position.y = 1.9;
  g.add(light);

  return { group: g, flame, light };
}

/**
 * Stylized tactical armored truck (composite multi-part vehicle).
 */
export function createArmoredTruck(): THREE.Group {
  const g = new THREE.Group();
  const oliveMat = new THREE.MeshStandardMaterial({
    color: 0x434a3f,
    roughness: 0.72,
    metalness: 0.25,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e2226,
    roughness: 0.55,
    metalness: 0.65,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x17181a,
    roughness: 0.92,
    metalness: 0.05,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x22303c,
    roughness: 0.2,
    metalness: 0.8,
  });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xffe4b5 });

  // Chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.75, 5.8), darkMetal);
  chassis.position.y = 0.88;
  chassis.castShadow = true;
  g.add(chassis);

  // Hood
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.9, 1.75), oliveMat);
  hood.position.set(0, 1.55, 1.9);
  hood.castShadow = true;
  g.add(hood);

  // Cab
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.42, 1.65, 2.0), oliveMat);
  cab.position.set(0, 2.0, 0.3);
  cab.castShadow = true;
  g.add(cab);

  // Windshield
  const shield = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.65, 0.12), glassMat);
  shield.position.set(0, 2.3, 1.3);
  shield.rotation.x = -0.15;
  g.add(shield);

  // Rear cargo canopy
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.75, 2.55), oliveMat);
  cargo.position.set(0, 2.05, -1.75);
  cargo.castShadow = true;
  g.add(cargo);

  // Roof hatch
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.18, 10), darkMetal);
  hatch.position.set(0, 2.9, 0.3);
  g.add(hatch);

  // 4 Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.42, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const sx of [-1.32, 1.32]) {
    for (const sz of [1.85, -1.65]) {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(sx, 0.62, sz);
      w.castShadow = true;
      g.add(w);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.45, 8).rotateZ(Math.PI / 2), darkMetal);
      hub.position.set(sx, 0.62, sz);
      g.add(hub);
    }
  }

  // Headlights
  for (const sx of [-0.78, 0.78]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), headMat);
    hl.position.set(sx, 1.5, 2.78);
    g.add(hl);
  }

  return g;
}

/**
 * Perimeter guard tower (corners of the mountain base).
 */
export function createGuardTower(tex: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const concMat = new THREE.MeshStandardMaterial({
    map: tex.concreteWall,
    bumpMap: tex.concreteWallBump,
    bumpScale: 0.055,
    roughness: 0.86,
    metalness: 0.08,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x2f353d,
    roughness: 0.55,
    metalness: 0.6,
  });
  const winMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

  // Tapered concrete shaft
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(4.4, 9.2, 4.4), concMat);
  shaft.position.y = 4.6;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  // Upper observation cabin
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.6, 5.8), concMat);
  deck.position.y = 9.4;
  g.add(deck);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.3, 4.8), concMat);
  cabin.position.y = 10.85;
  cabin.castShadow = true;
  g.add(cabin);

  // Slit windows (glowing amber)
  for (let i = 0; i < 4; i++) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 0.12), winMat);
    const angle = (i * Math.PI) / 2;
    w.position.set(Math.sin(angle) * 2.42, 11.1, Math.cos(angle) * 2.42);
    w.rotation.y = angle;
    g.add(w);
  }

  // Roof cap + antenna
  const roof = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.5, 6.2), metalMat);
  roof.position.y = 12.2;
  g.add(roof);

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 3.6, 6), metalMat);
  antenna.position.set(1.6, 14.2, -1.6);
  g.add(antenna);

  return g;
}

/**
 * Command Center (B) — iconic centerpiece with crimson winged banner & radar dish.
 */
export function createCommandCenter(tex: ProceduralTextures): { group: THREE.Group; radarDish: THREE.Group } {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.concreteWall,
    bumpMap: tex.concreteWallBump,
    bumpScale: 0.06,
    roughness: 0.84,
    metalness: 0.09,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x353c45,
    roughness: 0.6,
    metalness: 0.45,
  });
  const winMat = new THREE.MeshBasicMaterial({ map: tex.windowLit });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: tex.banner,
    roughness: 0.9,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  // Main ground structure
  const main = new THREE.Mesh(new THREE.BoxGeometry(26, 9.5, 14), wallMat);
  main.position.y = 4.75;
  main.castShadow = true;
  main.receiveShadow = true;
  g.add(main);

  // Upper central tower block
  const upper = new THREE.Mesh(new THREE.BoxGeometry(12, 6.5, 10), wallMat);
  upper.position.set(0, 12.75, -0.5);
  upper.castShadow = true;
  g.add(upper);

  // Roof cornice trim
  const trim1 = new THREE.Mesh(new THREE.BoxGeometry(26.8, 0.6, 14.8), trimMat);
  trim1.position.y = 9.5;
  g.add(trim1);
  const trim2 = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.55, 10.8), trimMat);
  trim2.position.set(0, 16.0, -0.5);
  g.add(trim2);

  // Glowing front windows
  for (const wx of [-8.8, 8.8]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.8, 0.2), winMat);
    w.position.set(wx, 5.6, 7.05);
    g.add(w);
    const w2 = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.5, 0.2), winMat);
    w2.position.set(wx, 2.6, 7.05);
    g.add(w2);
  }

  // Entrance recessed overhang + warm door light
  const portico = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.55, 3.0), trimMat);
  portico.position.set(0, 3.6, 8.2);
  g.add(portico);
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 3.2, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.4, metalness: 0.7 }),
  );
  door.position.set(0, 1.6, 7.02);
  g.add(door);

  // Huge Crimson Winged Banner (matches PDF pages 2 & 5!)
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 9.2), bannerMat);
  banner.position.set(0, 10.2, 4.75);
  g.add(banner);

  // Rotating satellite radar dish on roof
  const radarDish = new THREE.Group();
  radarDish.position.set(-4.2, 16.4, -0.5);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, 2.2, 8), trimMat);
  mast.position.y = 1.1;
  radarDish.add(mast);
  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 0.4, 0.9, 14),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45, metalness: 0.5 }),
  );
  dish.position.set(0, 2.8, 0.45);
  dish.rotation.x = Math.PI * 0.34;
  radarDish.add(dish);
  g.add(radarDish);

  // Side antenna mast
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.28, 7.5, 6), trimMat);
  spire.position.set(4.5, 19.6, -1.5);
  g.add(spire);

  return { group: g, radarDish };
}

/**
 * Helicopter Hangar (C) on West flank with open arch bay.
 */
export function createHangar(tex: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    map: tex.corrugated,
    bumpMap: tex.corrugatedBump,
    bumpScale: 0.09,
    roughness: 0.48,
    metalness: 0.62,
    envMapIntensity: 1.25,
  });
  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.concreteWall,
    bumpMap: tex.concreteWallBump,
    bumpScale: 0.055,
    roughness: 0.84,
    metalness: 0.08,
  });
  const darkInterior = new THREE.MeshStandardMaterial({
    color: 0x1e242b,
    roughness: 0.9,
  });

  // Left, right & back walls
  const back = new THREE.Mesh(new THREE.BoxGeometry(18, 8.2, 1.2), wallMat);
  back.position.set(0, 4.1, -6.9);
  back.castShadow = true;
  back.receiveShadow = true;
  g.add(back);

  const left = new THREE.Mesh(new THREE.BoxGeometry(1.2, 8.2, 15), wallMat);
  left.position.set(-8.4, 4.1, 0);
  left.castShadow = true;
  g.add(left);

  const right = new THREE.Mesh(new THREE.BoxGeometry(1.2, 8.2, 15), wallMat);
  right.position.set(8.4, 4.1, 0);
  right.castShadow = true;
  g.add(right);

  // Sloped corrugated roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(19.6, 1.1, 16.4), metalMat);
  roof.position.set(0, 8.75, 0);
  roof.castShadow = true;
  g.add(roof);

  // Front fascia stripe
  const fascia = new THREE.Mesh(
    new THREE.BoxGeometry(19.6, 1.2, 0.5),
    new THREE.MeshStandardMaterial({ map: tex.hazard, roughness: 0.7, metalness: 0.1 }),
  );
  fascia.position.set(0, 8.1, 8.05);
  g.add(fascia);

  // Interior dark floor accent
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), darkInterior);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.03;
  g.add(floor);

  // Warm hangar overhead light
  const bulb = new THREE.Mesh(
    new THREE.BoxGeometry(6, 0.25, 0.6),
    new THREE.MeshBasicMaterial({ color: 0xffd27d }),
  );
  bulb.position.set(0, 7.9, 1);
  g.add(bulb);

  return g;
}

/**
 * Communications Center (F) — building + tall steel lattice antenna tower + blinking beacon.
 */
export function createCommsTower(tex: ProceduralTextures): { group: THREE.Group; beacon: THREE.Mesh } {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.concreteWall,
    bumpMap: tex.concreteWallBump,
    bumpScale: 0.055,
    roughness: 0.84,
    metalness: 0.08,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3a4048,
    roughness: 0.5,
    metalness: 0.65,
  });
  const dishMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.4,
    metalness: 0.5,
  });

  // Base bunker
  const base = new THREE.Mesh(new THREE.BoxGeometry(13, 6.2, 12), wallMat);
  base.position.y = 3.1;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const win = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 1.4, 0.2),
    new THREE.MeshBasicMaterial({ map: tex.windowLit }),
  );
  win.position.set(0, 3.8, 6.08);
  g.add(win);

  // Steel lattice tower frame (4 tapered legs + cross rings)
  const towerH = 22;
  const baseY = 6.2;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, towerH, 6), steelMat);
      leg.position.set(sx * 1.4, baseY + towerH / 2, sz * 1.4);
      leg.rotation.z = sx * 0.055;
      leg.rotation.x = -sz * 0.055;
      g.add(leg);
    }
  }
  for (let i = 0; i < 5; i++) {
    const ry = baseY + 3 + i * 4.2;
    const w = 3.1 - i * 0.36;
    const ring = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, w), steelMat);
    ring.position.y = ry;
    g.add(ring);
  }

  // Satellite dishes attached to mast
  for (const [dx, dy, dz, rotY] of [
    [-2.0, 14.2, 1.2, -0.5],
    [1.8, 19.5, 1.1, 0.6],
    [0, 23.8, -1.6, Math.PI],
  ] as [number, number, number, number][]) {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 0.25, 0.55, 12), dishMat);
    d.position.set(dx, dy, dz);
    d.rotation.x = Math.PI * 0.42;
    d.rotation.z = rotY;
    g.add(d);
  }

  // Top spire & red aviation beacon
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 4.5, 6), steelMat);
  spire.position.y = baseY + towerH + 2.25;
  g.add(spire);

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
  );
  beacon.position.y = baseY + towerH + 4.55;
  g.add(beacon);

  return { group: g, beacon };
}

/**
 * Utility Barracks building (D).
 */
export function createBarracks(tex: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.concreteWall,
    bumpMap: tex.concreteWallBump,
    bumpScale: 0.055,
    roughness: 0.84,
    metalness: 0.08,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x373e47,
    roughness: 0.72,
    metalness: 0.3,
  });
  const winMat = new THREE.MeshBasicMaterial({ map: tex.windowLit });

  const body = new THREE.Mesh(new THREE.BoxGeometry(14, 6.2, 20), wallMat);
  body.position.y = 3.1;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.55, 20.6), roofMat);
  roof.position.y = 6.35;
  g.add(roof);

  // West-facing windows toward courtyard
  for (const wz of [-5.5, 0, 5.5]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.35, 3.8), winMat);
    w.position.set(-7.05, 3.6, wz);
    g.add(w);
  }
  // Rooftop AC units
  for (const az of [-5, 4]) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 2.2), roofMat);
    ac.position.set(1.2, 7.1, az);
    g.add(ac);
  }
  return g;
}

/**
 * Stylized tactical helicopter (UH-60 silhouette) for patrol & extraction!
 */
export function createHelicopter(): { group: THREE.Group; mainRotor: THREE.Group; tailRotor: THREE.Group } {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x2c3430,
    roughness: 0.62,
    metalness: 0.42,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x16191b,
    roughness: 0.45,
    metalness: 0.65,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1d2b3a,
    roughness: 0.18,
    metalness: 0.85,
  });

  // Fuselage
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.1, 6.8), bodyMat);
  hull.position.y = 1.6;
  hull.castShadow = true;
  g.add(hull);

  // Nose
  const nose = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.5, 2.0), bodyMat);
  nose.position.set(0, 1.25, 4.1);
  g.add(nose);

  // Cockpit glass
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.05, 1.65), glassMat);
  canopy.position.set(0, 1.95, 3.6);
  canopy.rotation.x = 0.25;
  g.add(canopy);

  // Tail boom
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.9, 6.8), bodyMat);
  tail.position.set(0, 2.1, -6.5);
  g.add(tail);

  // Vertical tail fin
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.6, 1.6), bodyMat);
  fin.position.set(0, 2.95, -9.8);
  fin.rotation.x = -0.2;
  g.add(fin);

  // Skids
  for (const sx of [-1.45, 1.45]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 5.2, 8).rotateX(Math.PI / 2), darkMat);
    skid.position.set(sx, 0.15, 0.4);
    g.add(skid);
    for (const sz of [-1.1, 1.6]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 6), darkMat);
      strut.position.set(sx * 0.86, 0.72, sz);
      strut.rotation.z = sx > 0 ? 0.24 : -0.24;
      g.add(strut);
    }
  }

  // Main rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 3.1, 0.3);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.7, 8), darkMat);
  hub.position.y = -0.2;
  mainRotor.add(hub);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 6.2), darkMat);
    blade.rotation.y = (i * Math.PI) / 2;
    blade.position.set(Math.sin(blade.rotation.y) * 3.1, 0.1, Math.cos(blade.rotation.y) * 3.1);
    mainRotor.add(blade);
  }
  g.add(mainRotor);

  // Tail rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.36, 3.3, -9.9);
  for (let i = 0; i < 2; i++) {
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 0.22), darkMat);
    tb.rotation.x = (i * Math.PI) / 2;
    tailRotor.add(tb);
  }
  g.add(tailRotor);

  // Navigation beacon lights
  const greenNav = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  greenNav.position.set(1.38, 1.4, 2.2);
  g.add(greenNav);
  const redNav = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  redNav.position.set(-1.38, 1.4, 2.2);
  g.add(redNav);

  return { group: g, mainRotor, tailRotor };
}

/**
 * Floodlight pole for golden/dusk atmosphere.
 */
export function createFloodlightPole(): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x323840, roughness: 0.55, metalness: 0.65 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 9.5, 8), poleMat);
  pole.position.y = 4.75;
  g.add(pole);

  const head = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 0.45), poleMat);
  head.position.set(0, 9.6, 0.15);
  head.rotation.x = 0.28;
  g.add(head);

  const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.34, 0.1), bulbMat);
  lamp.position.set(0, 9.56, 0.4);
  lamp.rotation.x = 0.28;
  g.add(lamp);

  return g;
}

// === Shared Realistic Human Operator Builders ===

let _sharedFabricBump: THREE.CanvasTexture | null = null;
function getSharedFabricBump(): THREE.CanvasTexture {
  if (_sharedFabricBump) return _sharedFabricBump;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      ctx.fillStyle = (x + y) % 4 === 0 ? '#9e9e9e' : '#626262';
      ctx.fillRect(x, y, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  _sharedFabricBump = tex;
  return tex;
}

function buildRealisticLeg(
  pantsMat: THREE.Material,
  padMat: THREE.Material,
  bootMat: THREE.Material,
  isEnemy: boolean,
): THREE.Mesh {
  const thighGeo = new THREE.CylinderGeometry(0.102, 0.084, 0.4, 12);
  thighGeo.translate(0, -0.2, 0);
  const leg = new THREE.Mesh(thighGeo, pantsMat);
  leg.castShadow = true;
  leg.receiveShadow = true;
  if (isEnemy) leg.userData.hitZone = 'body';

  // Sculpted tactical knee pad
  const knee = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), padMat);
  knee.scale.set(0.95, 1.05, 0.72);
  knee.position.set(0, -0.39, 0.045);
  knee.castShadow = true;
  if (isEnemy) knee.userData.hitZone = 'body';
  leg.add(knee);

  // Tapered calf / shin
  const shinGeo = new THREE.CylinderGeometry(0.082, 0.064, 0.36, 12);
  const shin = new THREE.Mesh(shinGeo, pantsMat);
  shin.position.set(0, -0.56, -0.005);
  shin.castShadow = true;
  shin.receiveShadow = true;
  if (isEnemy) shin.userData.hitZone = 'body';
  leg.add(shin);

  // Molded lace-up combat boot (ankle cuff + rounded sole/toe box)
  const bootAnkle = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.068, 0.14, 10), bootMat);
  bootAnkle.position.set(0, -0.71, 0);
  if (isEnemy) bootAnkle.userData.hitZone = 'body';
  leg.add(bootAnkle);

  const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.085, 0.25), bootMat);
  bootFoot.position.set(0, -0.758, 0.055);
  bootFoot.castShadow = true;
  if (isEnemy) bootFoot.userData.hitZone = 'body';
  leg.add(bootFoot);

  const bootToe = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), bootMat);
  bootToe.scale.set(1.02, 0.62, 1.0);
  bootToe.position.set(0, -0.76, 0.165);
  if (isEnemy) bootToe.userData.hitZone = 'body';
  leg.add(bootToe);

  return leg;
}

function buildRealisticHead(
  body: THREE.Group,
  skinMat: THREE.Material,
  helmetMat: THREE.Material,
  visorMat: THREE.Material,
  maskMat: THREE.Material | null,
  gearMat: THREE.Material,
  isEnemy: boolean,
  crestMat?: THREE.Material,
): THREE.Mesh {
  // Natural neck connecting torso collar to head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.14, 10), maskMat || skinMat);
  neck.position.set(0, 1.51, 0);
  if (isEnemy) neck.userData.hitZone = 'head';
  body.add(neck);

  // Sculpted anatomical oval head
  const headGeo = new THREE.SphereGeometry(0.142, 16, 14);
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.scale.set(0.9, 1.08, 0.98);
  headMesh.position.set(0, 1.66, 0.01);
  headMesh.castShadow = true;
  if (isEnemy) headMesh.userData.hitZone = 'head';
  body.add(headMesh);

  // Lower tactical face mask / balaclava for gritty military realism
  if (maskMat) {
    const mask = new THREE.Mesh(
      new THREE.SphereGeometry(0.146, 14, 10, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.46),
      maskMat,
    );
    mask.scale.set(0.91, 1.02, 0.99);
    mask.position.set(0, 1.645, 0.014);
    if (isEnemy) mask.userData.hitZone = 'head';
    body.add(mask);
  }

  // Rounded ballistic FAST combat helmet dome
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.162, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    helmetMat,
  );
  dome.scale.set(0.96, 1.02, 1.08);
  dome.position.set(0, 1.7, -0.01);
  dome.castShadow = true;
  if (isEnemy) dome.userData.hitZone = 'head';
  body.add(dome);

  // Subtle helmet brim edge & NVG mount shroud
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.156, 0.016, 6, 18), gearMat);
  brim.rotation.x = Math.PI / 2 - 0.14;
  brim.scale.set(0.96, 1.08, 1);
  brim.position.set(0, 1.675, -0.006);
  if (isEnemy) brim.userData.hitZone = 'head';
  body.add(brim);

  const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.056, 0.036), gearMat);
  nvgMount.position.set(0, 1.77, 0.158);
  nvgMount.rotation.x = -0.22;
  body.add(nvgMount);

  // Comms ear-pro headset cups + mic boom
  for (const sx of [-0.145, 0.145]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.042, 10).rotateZ(Math.PI / 2), gearMat);
    ear.position.set(sx, 1.65, -0.015);
    body.add(ear);
  }
  const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.11, 6).rotateZ(Math.PI / 2), gearMat);
  mic.position.set(-0.085, 1.6, 0.12);
  mic.rotation.y = 0.55;
  body.add(mic);

  // Curved tactical goggles / glowing visor
  const goggleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.072, 0.07), gearMat);
  goggleFrame.position.set(0, 1.68, 0.126);
  if (isEnemy) goggleFrame.userData.hitZone = 'head';
  body.add(goggleFrame);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.046, 0.025), visorMat);
  visor.position.set(0, 1.68, 0.158);
  if (isEnemy) visor.userData.hitZone = 'head';
  body.add(visor);

  // Optional officer gold crest along helmet crown
  if (crestMat) {
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.048, 0.28), crestMat);
    crest.position.set(0, 1.855, -0.01);
    body.add(crest);
  }

  return headMesh;
}

function buildRealisticArmPair(
  body: THREE.Group,
  sleeveMat: THREE.Material,
  cuffMat: THREE.Material,
  gloveMat: THREE.Material,
  isEnemy: boolean,
): void {
  // Right arm gripping rear pistol grip
  const rShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), sleeveMat);
  rShoulder.position.set(0.28, 1.38, 0.01);
  rShoulder.castShadow = true;
  if (isEnemy) rShoulder.userData.hitZone = 'body';
  body.add(rShoulder);

  const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.3, 10), sleeveMat);
  rUpper.position.set(0.29, 1.24, 0.07);
  rUpper.rotation.set(-0.48, 0, -0.1);
  rUpper.castShadow = true;
  if (isEnemy) rUpper.userData.hitZone = 'body';
  body.add(rUpper);

  const rFore = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.056, 0.26, 10), sleeveMat);
  rFore.position.set(0.265, 1.16, 0.21);
  rFore.rotation.set(-1.35, 0, 0.08);
  rFore.castShadow = true;
  body.add(rFore);

  const rCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.058, 0.048, 10), cuffMat);
  rCuff.position.set(0.255, 1.18, 0.31);
  rCuff.rotation.set(-1.35, 0, 0.08);
  body.add(rCuff);

  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), gloveMat);
  rHand.scale.set(0.95, 0.88, 1.15);
  rHand.position.set(0.245, 1.19, 0.34);
  body.add(rHand);

  // Left support arm reaching across to rifle forend
  const lShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), sleeveMat);
  lShoulder.position.set(-0.28, 1.38, 0.02);
  lShoulder.castShadow = true;
  if (isEnemy) lShoulder.userData.hitZone = 'body';
  body.add(lShoulder);

  const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.3, 10), sleeveMat);
  lUpper.position.set(-0.25, 1.24, 0.14);
  lUpper.rotation.set(-0.78, -0.35, 0.18);
  lUpper.castShadow = true;
  if (isEnemy) lUpper.userData.hitZone = 'body';
  body.add(lUpper);

  const lFore = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.054, 0.34, 10), sleeveMat);
  lFore.position.set(-0.04, 1.19, 0.36);
  lFore.rotation.set(0.18, -0.92, Math.PI / 2 - 0.14);
  lFore.castShadow = true;
  body.add(lFore);

  const lCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.056, 0.048, 10), cuffMat);
  lCuff.position.set(0.14, 1.2, 0.45);
  lCuff.rotation.set(0.18, -0.92, Math.PI / 2 - 0.14);
  body.add(lCuff);

  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), gloveMat);
  lHand.scale.set(0.95, 0.85, 1.15);
  lHand.position.set(0.21, 1.21, 0.48);
  body.add(lHand);
}

function buildRealisticRifle(gunMat: THREE.Material, flashColor: number): { gunGroup: THREE.Group; muzzleFlash: THREE.Mesh } {
  const gunGroup = new THREE.Group();
  gunGroup.position.set(0.24, 1.24, 0.2);

  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.72, metalness: 0.25 });

  // Adjustable stock
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.115, 0.22), darkMat);
  stock.position.set(0, 0.01, -0.1);
  gunGroup.add(stock);

  // Upper & lower receiver
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.105, 0.3), gunMat);
  receiver.position.set(0, 0.025, 0.14);
  gunGroup.add(receiver);

  // Pistol grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.11, 0.058), darkMat);
  grip.position.set(0, -0.055, 0.08);
  grip.rotation.x = 0.26;
  gunGroup.add(grip);

  // Curved PMAG magazine
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.15, 0.068), darkMat);
  mag.position.set(0, -0.075, 0.23);
  mag.rotation.x = -0.22;
  gunGroup.add(mag);

  // Slotted handguard rail
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.078, 0.28), darkMat);
  rail.position.set(0, 0.025, 0.41);
  gunGroup.add(rail);

  // Compact holographic optic on top rail
  const optic = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.058, 0.085), darkMat);
  optic.position.set(0, 0.102, 0.15);
  gunGroup.add(optic);

  // Fluted steel barrel & muzzle brake
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.32, 8).rotateX(Math.PI / 2), gunMat);
  barrel.position.set(0, 0.028, 0.67);
  gunGroup.add(barrel);

  const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.065, 8).rotateX(Math.PI / 2), darkMat);
  brake.position.set(0, 0.028, 0.84);
  gunGroup.add(brake);

  // Front iron sight post
  const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.052, 0.02), darkMat);
  frontSight.position.set(0, 0.075, 0.56);
  gunGroup.add(frontSight);

  // Crisp glowing muzzle flash star
  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    new THREE.MeshBasicMaterial({ color: flashColor, transparent: true, opacity: 0.94 }),
  );
  muzzleFlash.position.set(0, 0.028, 0.93);
  muzzleFlash.visible = false;
  gunGroup.add(muzzleFlash);

  return { gunGroup, muzzleFlash };
}

/**
 * Realistic anatomically proportioned enemy tactical operator (rifleman, flanker, boss).
 */
export interface EnemyRig {
  root: THREE.Group;
  body: THREE.Group;
  headMesh: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  gunGroup: THREE.Group;
  muzzleFlash: THREE.Mesh;
  bodyMat: THREE.MeshStandardMaterial;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
}

export function createEnemySoldier(role: 'rifleman' | 'flanker' | 'boss', contactTex: THREE.CanvasTexture): EnemyRig {
  const root = new THREE.Group();
  const scale = role === 'boss' ? 1.18 : 1.0;
  root.scale.setScalar(scale);

  const fabBump = getSharedFabricBump();
  const primaryColor = role === 'boss' ? 0x4b1d1d : role === 'flanker' ? 0x2c383b : 0x3b4437;
  const armorColor = role === 'boss' ? 0x1e1818 : 0x202429;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    bumpMap: fabBump,
    bumpScale: 0.016,
    roughness: 0.84,
    metalness: 0.06,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: armorColor,
    roughness: 0.48,
    metalness: 0.56,
    envMapIntensity: 1.25,
  });
  const pouchMat = new THREE.MeshStandardMaterial({
    color: role === 'boss' ? 0x2e2121 : 0x2a2f2a,
    bumpMap: fabBump,
    bumpScale: 0.014,
    roughness: 0.82,
    metalness: 0.08,
  });
  const maskMat = new THREE.MeshStandardMaterial({
    color: 0x16191d,
    bumpMap: fabBump,
    bumpScale: 0.015,
    roughness: 0.9,
    metalness: 0.04,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.72, metalness: 0.16 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb08a6c, roughness: 0.76, metalness: 0.04 });
  const visorColor = role === 'boss' ? 0xff2a2a : role === 'flanker' ? 0xf59e0b : 0xef4444;
  const visorMat = new THREE.MeshBasicMaterial({ color: visorColor });
  const gunMat = new THREE.MeshStandardMaterial({ color: 0x252a32, roughness: 0.3, metalness: 0.84, envMapIntensity: 1.45 });

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.6 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const body = new THREE.Group();
  root.add(body);

  // Realistic articulated legs with knee pads & combat boots
  const leftLeg = buildRealisticLeg(bodyMat, armorMat, bootMat, true);
  leftLeg.position.set(-0.135, 0.8, 0);
  body.add(leftLeg);

  const rightLeg = buildRealisticLeg(bodyMat, armorMat, bootMat, true);
  rightLeg.position.set(0.135, 0.8, 0);
  body.add(rightLeg);

  // Pelvis + tactical utility belt + buckle
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.19, 0.16, 12), bodyMat);
  pelvis.scale.set(1.12, 1, 0.74);
  pelvis.position.set(0, 0.84, 0);
  pelvis.userData.hitZone = 'body';
  body.add(pelvis);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.065, 0.29), bootMat);
  belt.position.set(0, 0.91, 0);
  belt.userData.hitZone = 'body';
  body.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.04), armorMat);
  buckle.position.set(0, 0.91, 0.15);
  body.add(buckle);

  // Sculpted athletic V-taper torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.192, 0.56, 14), bodyMat);
  torso.scale.set(1.14, 1, 0.68);
  torso.position.set(0, 1.19, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  torso.userData.hitZone = 'body';
  body.add(torso);

  // Ballistic plate carrier vest + diagonal straps + 3 front mag pouches + rear pack
  const carrier = new THREE.Mesh(new THREE.CylinderGeometry(0.248, 0.215, 0.44, 12), armorMat);
  carrier.scale.set(1.12, 1, 0.76);
  carrier.position.set(0, 1.21, 0);
  carrier.castShadow = true;
  carrier.userData.hitZone = 'body';
  body.add(carrier);

  for (const px of [-0.11, 0, 0.11]) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.13, 0.065), pouchMat);
    pouch.position.set(px, 1.09, 0.18);
    pouch.userData.hitZone = 'body';
    body.add(pouch);
  }

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.16), pouchMat);
  backpack.position.set(0, 1.22, -0.2);
  backpack.castShadow = true;
  body.add(backpack);

  // Shoulder radio + whip antenna on left chest
  const radio = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.13, 0.048), bootMat);
  radio.position.set(-0.15, 1.32, 0.16);
  body.add(radio);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.28, 6), bootMat);
  antenna.position.set(-0.15, 1.5, 0.15);
  body.add(antenna);

  // Boss heavy ballistic pauldrons & neck guard
  if (role === 'boss') {
    for (const sx of [-0.32, 0.32]) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), armorMat);
      p.scale.set(0.85, 1.0, 1.15);
      p.position.set(sx, 1.39, 0);
      p.castShadow = true;
      p.userData.hitZone = 'body';
      body.add(p);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.18), visorMat);
      stripe.position.set(sx + (sx > 0 ? 0.09 : -0.09), 1.39, 0);
      body.add(stripe);
    }
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.1, 12), armorMat);
    collar.position.set(0, 1.48, 0);
    body.add(collar);
  }

  // Realistic rounded head, balaclava, FAST helmet, comms headset & tactical goggles
  const headMesh = buildRealisticHead(body, skinMat, armorMat, visorMat, maskMat, bootMat, true);

  // Articulated arms holding contoured rifle
  buildRealisticArmPair(body, bodyMat, armorMat, bootMat, true);
  const { gunGroup, muzzleFlash } = buildRealisticRifle(gunMat, 0xffd166);
  body.add(gunGroup);

  // Minimal floating HP bar (shown only once damaged or for boss)
  const hpBarBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.085),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }),
  );
  hpBarBg.position.set(0, 2.18, 0);
  hpBarBg.visible = role === 'boss';
  root.add(hpBarBg);

  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.71, 0.055),
    new THREE.MeshBasicMaterial({ color: role === 'boss' ? 0xf59e0b : 0xef4444, side: THREE.DoubleSide }),
  );
  hpBarFill.position.set(0, 2.18, 0.005);
  hpBarFill.visible = role === 'boss';
  root.add(hpBarFill);

  return {
    root,
    body,
    headMesh,
    leftLeg,
    rightLeg,
    gunGroup,
    muzzleFlash,
    bodyMat,
    hpBarBg,
    hpBarFill,
  };
}

/**
 * Realistic anatomically proportioned friendly squadmate wearing the signature tailored burgundy/maroon coat (کت جگری).
 * Keeps cyan visor, green ID shoulder patches, and floating cyan diamond for instant friend/foe readability.
 */
export function createAllySoldier(contactTex: THREE.CanvasTexture): EnemyRig {
  const root = new THREE.Group();
  const fabBump = getSharedFabricBump();

  // Deep burgundy / maroon wool coat (کت جگری)
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x6f1626,
    bumpMap: fabBump,
    bumpScale: 0.02,
    roughness: 0.78,
    metalness: 0.05,
    envMapIntensity: 0.9,
  });
  const coatTrimMat = new THREE.MeshStandardMaterial({
    color: 0x430b15,
    bumpMap: fabBump,
    bumpScale: 0.015,
    roughness: 0.66,
    metalness: 0.08,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1e242d,
    bumpMap: fabBump,
    bumpScale: 0.014,
    roughness: 0.84,
    metalness: 0.06,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x1b222c,
    roughness: 0.38,
    metalness: 0.64,
    envMapIntensity: 1.35,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.68, metalness: 0.18 });
  const buttonMat = new THREE.MeshStandardMaterial({
    color: 0xd9a74a,
    roughness: 0.22,
    metalness: 0.92,
    envMapIntensity: 1.6,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb89274, roughness: 0.76, metalness: 0.04 });
  const visorMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const badgeMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const gunMat = new THREE.MeshStandardMaterial({ color: 0x252a32, roughness: 0.28, metalness: 0.86, envMapIntensity: 1.5 });

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.6 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const body = new THREE.Group();
  root.add(body);

  // Dark tailored trousers with knee pads & combat boots
  const leftLeg = buildRealisticLeg(pantsMat, armorMat, bootMat, false);
  leftLeg.position.set(-0.135, 0.8, 0);
  body.add(leftLeg);

  const rightLeg = buildRealisticLeg(pantsMat, armorMat, bootMat, false);
  rightLeg.position.set(0.135, 0.8, 0);
  body.add(rightLeg);

  // Sculpted tailored maroon coat torso (کت جگری) + flared lower coat skirt
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.194, 0.56, 14), bodyMat);
  torso.scale.set(1.16, 1, 0.72);
  torso.position.set(0, 1.19, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  const coatSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.265, 0.36, 14), bodyMat);
  coatSkirt.scale.set(1.18, 1, 0.76);
  coatSkirt.position.set(0, 0.77, 0);
  coatSkirt.castShadow = true;
  coatSkirt.receiveShadow = true;
  body.add(coatSkirt);

  // Dark belt & brass buckle cinching the coat waist
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.206, 0.206, 0.055, 14), bootMat);
  belt.scale.set(1.16, 1, 0.74);
  belt.position.set(0, 0.94, 0);
  body.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.052, 0.036), buttonMat);
  buckle.position.set(0, 0.94, 0.158);
  body.add(buckle);

  // Notched dark wine lapels, upturned collar, inner dark shirt & brass coat buttons
  const lapelLeft = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.36, 0.042), coatTrimMat);
  lapelLeft.position.set(-0.085, 1.29, 0.168);
  lapelLeft.rotation.z = -0.24;
  body.add(lapelLeft);

  const lapelRight = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.36, 0.042), coatTrimMat);
  lapelRight.position.set(0.085, 1.29, 0.168);
  lapelRight.rotation.z = 0.24;
  body.add(lapelRight);

  const collarBack = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.18, 0.11, 12, 1, true), coatTrimMat);
  collarBack.position.set(0, 1.46, -0.01);
  body.add(collarBack);

  const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.3, 0.03), armorMat);
  innerShirt.position.set(0, 1.31, 0.158);
  body.add(innerShirt);

  for (const by of [1.13, 1.04, 0.85]) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), buttonMat);
    btn.position.set(0.028, by, by < 0.9 ? 0.18 : 0.165);
    body.add(btn);
  }

  // Friendly shoulder ID beacons
  for (const sx of [-0.355, 0.355]) {
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.085, 0.12), badgeMat);
    patch.position.set(sx, 1.39, 0.02);
    body.add(patch);
  }

  // Realistic head, ballistic FAST helmet, comms headset & glowing cyan goggles
  const headMesh = buildRealisticHead(body, skinMat, armorMat, visorMat, null, bootMat, false);

  // Floating cyan diamond marker above helmet for instant friendly recognition
  const diamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.1, 0),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  );
  diamond.position.set(0, 2.09, 0);
  root.add(diamond);

  // Articulated maroon coat arms holding contoured rifle
  buildRealisticArmPair(body, bodyMat, coatTrimMat, bootMat, false);
  const { gunGroup, muzzleFlash } = buildRealisticRifle(gunMat, 0x7dd3fc);
  body.add(gunGroup);

  // Subtle HP bar (shown when damaged)
  const hpBarBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.075),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }),
  );
  hpBarBg.position.set(0, 2.28, 0);
  hpBarBg.visible = false;
  root.add(hpBarBg);

  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.66, 0.048),
    new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide }),
  );
  hpBarFill.position.set(0, 2.28, 0.005);
  hpBarFill.visible = false;
  root.add(hpBarFill);

  return {
    root,
    body,
    headMesh,
    leftLeg,
    rightLeg,
    gunGroup,
    muzzleFlash,
    bodyMat,
    hpBarBg,
    hpBarFill,
  };
}

/**
 * Realistic anatomically proportioned VIP Commander officer for "Defend the Commander".
 * Naval-slate officer trench coat, braided gold epaulets, rank medals, gold-crested ballistic helmet & gold beacon.
 */
export function createCommanderVip(contactTex: THREE.CanvasTexture): EnemyRig {
  const root = new THREE.Group();
  root.scale.setScalar(1.12);
  const fabBump = getSharedFabricBump();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x243447,
    bumpMap: fabBump,
    bumpScale: 0.018,
    roughness: 0.74,
    metalness: 0.1,
    envMapIntensity: 0.95,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x131c28,
    bumpMap: fabBump,
    bumpScale: 0.014,
    roughness: 0.62,
    metalness: 0.14,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x161f29,
    roughness: 0.36,
    metalness: 0.68,
    envMapIntensity: 1.4,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf5b324,
    roughness: 0.22,
    metalness: 0.92,
    envMapIntensity: 1.6,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.64, metalness: 0.2 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb89274, roughness: 0.76, metalness: 0.04 });
  const visorMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const gunMat = new THREE.MeshStandardMaterial({ color: 0x252a32, roughness: 0.28, metalness: 0.86, envMapIntensity: 1.5 });

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.62 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const body = new THREE.Group();
  root.add(body);

  const leftLeg = buildRealisticLeg(trimMat, armorMat, bootMat, false);
  leftLeg.position.set(-0.135, 0.8, 0);
  body.add(leftLeg);

  const rightLeg = buildRealisticLeg(trimMat, armorMat, bootMat, false);
  rightLeg.position.set(0.135, 0.8, 0);
  body.add(rightLeg);

  // Tailored naval officer trench coat
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.252, 0.198, 0.57, 14), bodyMat);
  torso.scale.set(1.16, 1, 0.73);
  torso.position.set(0, 1.19, 0);
  torso.castShadow = true;
  body.add(torso);

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.214, 0.275, 0.4, 14), bodyMat);
  skirt.scale.set(1.18, 1, 0.76);
  skirt.position.set(0, 0.76, 0);
  skirt.castShadow = true;
  body.add(skirt);

  // Leather belt & gold buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 14), bootMat);
  belt.scale.set(1.16, 1, 0.75);
  belt.position.set(0, 0.94, 0);
  body.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.056, 0.04), goldMat);
  buckle.position.set(0, 0.94, 0.16);
  body.add(buckle);

  // Gold officer epaulets + chest rank bar + buttons
  for (const sx of [-0.285, 0.285]) {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.045, 0.16), goldMat);
    ep.position.set(sx, 1.465, 0);
    ep.rotation.z = sx > 0 ? -0.18 : 0.18;
    body.add(ep);
  }
  const rankBar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.042, 0.03), goldMat);
  rankBar.position.set(-0.09, 1.32, 0.175);
  body.add(rankBar);

  for (const by of [1.2, 1.09, 1.0]) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), goldMat);
    btn.position.set(0, by, 0.168);
    body.add(btn);
  }

  // Realistic head + gold-crested ballistic helmet + amber visor
  const headMesh = buildRealisticHead(body, skinMat, armorMat, visorMat, null, bootMat, false, goldMat);

  // Floating gold beacon diamond
  const beacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.15, 0),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
  );
  beacon.position.set(0, 2.22, 0);
  root.add(beacon);

  // Articulated officer arms holding contoured tactical rifle
  buildRealisticArmPair(body, bodyMat, goldMat, bootMat, false);
  const { gunGroup, muzzleFlash } = buildRealisticRifle(gunMat, 0xfde047);
  body.add(gunGroup);

  // Always-visible VIP health bar above head
  const hpBarBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.1),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }),
  );
  hpBarBg.position.set(0, 2.48, 0);
  root.add(hpBarBg);

  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.068),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
  );
  hpBarFill.position.set(0, 2.48, 0.005);
  root.add(hpBarFill);

  return {
    root,
    body,
    headMesh,
    leftLeg,
    rightLeg,
    gunGroup,
    muzzleFlash,
    bodyMat,
    hpBarBg,
    hpBarFill,
  };
}

/**
 * Composite stylized enemy battle tank (hull, armored treads, rotating turret, cannon barrel, beacon, HP bar).
 */
export interface EnemyTankRig {
  root: THREE.Group;
  turret: THREE.Group;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  hullMat: THREE.MeshStandardMaterial;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
}

export function createEnemyTank(contactTex: THREE.CanvasTexture): EnemyTankRig {
  const root = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x3f3c36,
    roughness: 0.48,
    metalness: 0.62,
    envMapIntensity: 1.25,
  });
  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x1d2024,
    roughness: 0.38,
    metalness: 0.84,
    envMapIntensity: 1.4,
  });
  const trackMat = new THREE.MeshStandardMaterial({
    color: 0x16171a,
    roughness: 0.92,
    metalness: 0.15,
  });
  const redStripeMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.6,
    metalness: 0.15,
  });

  // Ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 6.6),
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.68 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  // Left & Right Armored Treads
  for (const sx of [-1.42, 1.42]) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.05, 5.2), trackMat);
    tread.position.set(sx, 0.52, 0);
    tread.castShadow = true;
    tread.receiveShadow = true;
    root.add(tread);

    // Side reactive armor skirt
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 4.9), hullMat);
    skirt.position.set(sx + (sx > 0 ? 0.38 : -0.38), 0.92, 0);
    skirt.castShadow = true;
    root.add(skirt);
  }

  // Main Hull body
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.05, 4.8), hullMat);
  hull.position.set(0, 1.0, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  hull.userData.hitZone = 'tank';
  root.add(hull);

  // Red faction armor stripe on front glacis
  const glacis = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 0.6), redStripeMat);
  glacis.position.set(0, 1.32, 2.25);
  glacis.rotation.x = 0.45;
  root.add(glacis);

  // Rotating Turret Group
  const turret = new THREE.Group();
  turret.position.set(0, 1.52, -0.15);
  root.add(turret);

  const turretBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.92, 2.55), hullMat);
  turretBody.position.set(0, 0.46, 0);
  turretBody.castShadow = true;
  turretBody.userData.hitZone = 'tank';
  turret.add(turretBody);

  // Turret rear bustle rack
  const bustle = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.55, 0.85), darkSteel);
  bustle.position.set(0, 0.52, -1.55);
  turret.add(bustle);

  // Commander cupola + red beacon
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.22, 10), darkSteel);
  hatch.position.set(-0.45, 0.98, -0.2);
  turret.add(hatch);

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
  );
  beacon.position.set(0.6, 1.05, -0.45);
  turret.add(beacon);

  // Main Cannon Barrel (+Z)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 3.8, 10).rotateX(Math.PI / 2), darkSteel);
  barrel.position.set(0, 0.48, 2.9);
  barrel.castShadow = true;
  turret.add(barrel);

  const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 8).rotateX(Math.PI / 2), darkSteel);
  brake.position.set(0, 0.48, 4.7);
  turret.add(brake);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.48, 5.05);
  turret.add(muzzlePoint);

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffb703, transparent: true, opacity: 0.95 }),
  );
  muzzleFlash.position.set(0, 0.48, 5.1);
  muzzleFlash.visible = false;
  turret.add(muzzleFlash);

  // Always-visible heavy tank HP bar
  const hpBarBg = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.22),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }),
  );
  hpBarBg.position.set(0, 3.25, 0);
  root.add(hpBarBg);

  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 0.15),
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }),
  );
  hpBarFill.position.set(0, 3.25, 0.01);
  root.add(hpBarFill);

  return {
    root,
    turret,
    muzzlePoint,
    muzzleFlash,
    hullMat,
    hpBarBg,
    hpBarFill,
  };
}

/**
 * First-person weapon viewmodel (M4A1 Tactical Rifle with Optic + MP5 + RPG-7!).
 */
export interface WeaponViewmodel {
  container: THREE.Group;
  m4Group: THREE.Group;
  mp5Group: THREE.Group;
  rpgGroup: THREE.Group;
  rpgWarhead: THREE.Mesh;
  muzzleFlash: THREE.Mesh;
  setWeapon: (id: WeaponId) => void;
}

export function createWeaponViewmodel(): WeaponViewmodel {
  const container = new THREE.Group();

  const receiverMat = new THREE.MeshStandardMaterial({
    color: 0x22262d,
    roughness: 0.28,
    metalness: 0.86,
    envMapIntensity: 1.5,
  });
  const polymerMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c20,
    roughness: 0.68,
    metalness: 0.2,
    envMapIntensity: 1.1,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x525d6b,
    roughness: 0.2,
    metalness: 0.92,
    envMapIntensity: 1.65,
  });
  // Player's matching maroon/burgundy coat sleeve (کت جگری) with woven texture
  const vmFabCanvas = document.createElement('canvas');
  vmFabCanvas.width = 64;
  vmFabCanvas.height = 64;
  const vfCtx = vmFabCanvas.getContext('2d')!;
  vfCtx.fillStyle = '#808080';
  vfCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      vfCtx.fillStyle = (x + y) % 4 === 0 ? '#a0a0a0' : '#626262';
      vfCtx.fillRect(x, y, 1, 1);
    }
  }
  const vmFabBump = new THREE.CanvasTexture(vmFabCanvas);
  vmFabBump.wrapS = THREE.RepeatWrapping;
  vmFabBump.wrapT = THREE.RepeatWrapping;
  vmFabBump.repeat.set(4, 4);

  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x6f1626,
    bumpMap: vmFabBump,
    bumpScale: 0.014,
    roughness: 0.78,
    metalness: 0.05,
    envMapIntensity: 0.85,
  });
  const coatCuffMat = new THREE.MeshStandardMaterial({
    color: 0x430b15,
    bumpMap: vmFabBump,
    bumpScale: 0.012,
    roughness: 0.68,
    metalness: 0.08,
  });
  const watchBandMat = new THREE.MeshStandardMaterial({
    color: 0x151719,
    roughness: 0.5,
    metalness: 0.38,
  });
  const handGloveMat = new THREE.MeshStandardMaterial({
    color: 0x1c1e22,
    roughness: 0.82,
    metalness: 0.1,
  });
  const brassButtonMat = new THREE.MeshStandardMaterial({
    color: 0xd9a74a,
    roughness: 0.28,
    metalness: 0.8,
  });
  const opticGlassMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.85,
  });

  // === M4A1 Tactical Rifle ===
  const m4Group = new THREE.Group();
  // Upper & lower receiver
  const m4Recv = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.095, 0.34), receiverMat);
  m4Group.add(m4Recv);
  // Handguard rail
  const m4Hand = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.072, 0.28), polymerMat);
  m4Hand.position.set(0, 0.004, -0.3);
  m4Group.add(m4Hand);
  // Barrel
  const m4Barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.22, 8).rotateX(Math.PI / 2), steelMat);
  m4Barrel.position.set(0, 0.012, -0.52);
  m4Group.add(m4Barrel);
  // Stock
  const m4Stock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.1, 0.22), polymerMat);
  m4Stock.position.set(0, -0.01, 0.26);
  m4Group.add(m4Stock);
  // Magazine
  const m4Mag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.16, 0.072), receiverMat);
  m4Mag.position.set(0, -0.11, -0.11);
  m4Mag.rotation.x = 0.22;
  m4Group.add(m4Mag);
  // Tactical ACOG/Holo Optic housing on top rail
  const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.036, 0.12), receiverMat);
  opticBase.position.set(0, 0.064, 0.02);
  m4Group.add(opticBase);
  const opticHood = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.07), steelMat);
  opticHood.position.set(0, 0.092, 0.02);
  m4Group.add(opticHood);
  // Glowing red dot sight inside optic
  const redDot = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), opticGlassMat);
  redDot.position.set(0, 0.094, 0.0);
  m4Group.add(redDot);
  // Left maroon coat sleeve (کت جگری) + dark cuff + brass button + gloved hand + tactical wristwatch
  const lForearm = new THREE.Group();
  const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.088, 0.28), gloveMat);
  lForearm.add(lSleeve);
  const lCuff = new THREE.Mesh(new THREE.BoxGeometry(0.099, 0.092, 0.048), coatCuffMat);
  lCuff.position.set(0, 0, -0.12);
  lForearm.add(lCuff);
  const lBtn = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), brassButtonMat);
  lBtn.position.set(-0.05, 0.012, -0.11);
  lForearm.add(lBtn);
  const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.074, 0.08), handGloveMat);
  lHand.position.set(0.008, 0.004, -0.165);
  lForearm.add(lHand);
  lForearm.position.set(-0.092, -0.078, -0.17);
  lForearm.rotation.set(0.28, -0.44, 0.18);
  m4Group.add(lForearm);

  // Subtle right maroon coat sleeve gripping the rear grip
  const rForearm = new THREE.Group();
  const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.084, 0.22), gloveMat);
  rForearm.add(rSleeve);
  const rCuff = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.088, 0.044), coatCuffMat);
  rCuff.position.set(0, 0, -0.1);
  rForearm.add(rCuff);
  const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.07, 0.07), handGloveMat);
  rHand.position.set(0, 0.004, -0.14);
  rForearm.add(rHand);
  rForearm.position.set(0.068, -0.12, 0.18);
  rForearm.rotation.set(0.22, 0.12, -0.12);
  m4Group.add(rForearm);

  const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.02, 12), watchBandMat);
  watch.position.set(-0.102, -0.042, -0.155);
  watch.rotation.z = 0.55;
  m4Group.add(watch);
  const watchFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.026, 12),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
  );
  watchFace.position.set(-0.109, -0.032, -0.154);
  watchFace.rotation.set(-0.7, -0.4, 0.2);
  m4Group.add(watchFace);

  container.add(m4Group);

  // === MP5 Compact SMG ===
  const mp5Group = new THREE.Group();
  mp5Group.visible = false;
  const smgRecv = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.088, 0.28), receiverMat);
  mp5Group.add(smgRecv);
  const smgHand = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.2, 8).rotateX(Math.PI / 2), polymerMat);
  smgHand.position.set(0, 0.0, -0.2);
  mp5Group.add(smgHand);
  const smgBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 8).rotateX(Math.PI / 2), steelMat);
  smgBarrel.position.set(0, 0.01, -0.34);
  mp5Group.add(smgBarrel);
  const smgMag = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.15, 0.045), receiverMat);
  smgMag.position.set(0, -0.1, -0.1);
  smgMag.rotation.x = 0.28;
  mp5Group.add(smgMag);
  const smgSight = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.038, 0.06), steelMat);
  smgSight.position.set(0, 0.062, 0.02);
  mp5Group.add(smgSight);
  const smgDot = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 6, 6), opticGlassMat);
  smgDot.position.set(0, 0.068, 0.01);
  mp5Group.add(smgDot);
  const lArm2 = lForearm.clone();
  lArm2.position.set(-0.082, -0.072, -0.13);
  mp5Group.add(lArm2);
  const rArm2 = rForearm.clone();
  rArm2.position.set(0.062, -0.115, 0.14);
  mp5Group.add(rArm2);
  container.add(mp5Group);

  // === RPG-7 Anti-Tank Launcher ===
  const rpgGroup = new THREE.Group();
  rpgGroup.visible = false;
  const tubeMat = new THREE.MeshStandardMaterial({
    color: 0x3b4432,
    roughness: 0.62,
    metalness: 0.45,
  });
  const woodHeatMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a26,
    roughness: 0.78,
    metalness: 0.08,
  });
  const warheadMat = new THREE.MeshStandardMaterial({
    color: 0x4b553b,
    roughness: 0.55,
    metalness: 0.3,
  });
  // Main launch tube
  const rpgTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.048, 0.88, 12).rotateX(Math.PI / 2),
    tubeMat,
  );
  rpgTube.position.set(0, 0.01, -0.05);
  rpgGroup.add(rpgTube);
  // Wood heat shield wrap
  const shield = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.34, 12).rotateX(Math.PI / 2),
    woodHeatMat,
  );
  shield.position.set(0, 0.01, 0.08);
  rpgGroup.add(shield);
  // Flared muzzle collar
  const flare = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.048, 0.08, 12).rotateX(Math.PI / 2),
    steelMat,
  );
  flare.position.set(0, 0.01, -0.5);
  rpgGroup.add(flare);
  // Front iron sight frame
  const rpgSight = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.075, 0.02), steelMat);
  rpgSight.position.set(0, 0.082, -0.34);
  rpgGroup.add(rpgSight);
  // Pistol grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.045), woodHeatMat);
  grip.position.set(0, -0.085, -0.18);
  grip.rotation.x = 0.25;
  rpgGroup.add(grip);
  // Protruding conical warhead
  const rpgWarhead = new THREE.Mesh(
    new THREE.ConeGeometry(0.068, 0.26, 10).rotateX(-Math.PI / 2),
    warheadMat,
  );
  rpgWarhead.position.set(0, 0.01, -0.64);
  const warTip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.028, 0.08, 8).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
  );
  warTip.position.set(0, 0, -0.14);
  rpgWarhead.add(warTip);
  rpgGroup.add(rpgWarhead);
  // Left & right maroon coat sleeves gripping the RPG-7
  const lArm3 = lForearm.clone();
  lArm3.position.set(-0.088, -0.085, -0.05);
  rpgGroup.add(lArm3);
  const rArm3 = rForearm.clone();
  rArm3.position.set(0.058, -0.118, 0.12);
  rpgGroup.add(rArm3);
  container.add(rpgGroup);

  // Shared muzzle flash star
  const flashGroup = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.085, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd56b, transparent: true, opacity: 0.92 }),
  );
  flashGroup.position.set(0, 0.015, -0.66);
  flashGroup.visible = false;
  container.add(flashGroup);

  return {
    container,
    m4Group,
    mp5Group,
    rpgGroup,
    rpgWarhead,
    muzzleFlash: flashGroup,
    setWeapon: (id: WeaponId) => {
      m4Group.visible = id === 'm4a1';
      mp5Group.visible = id === 'mp5';
      rpgGroup.visible = id === 'rpg';
      flashGroup.position.z = id === 'm4a1' ? -0.66 : id === 'rpg' ? -0.8 : -0.45;
    },
  };
}
