import * as THREE from 'three';

/**
 * Procedural 2D Canvas texture library — medium-detail stylized tactical aesthetic.
 * Zero external image/404 dependencies.
 */
export interface ProceduralTextures {
  asphalt: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  asphaltRough: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  concreteWall: THREE.CanvasTexture;
  concreteWallBump: THREE.CanvasTexture;
  crate: THREE.CanvasTexture;
  crateBump: THREE.CanvasTexture;
  hazard: THREE.CanvasTexture;
  banner: THREE.CanvasTexture;
  helipad: THREE.CanvasTexture;
  corrugated: THREE.CanvasTexture;
  corrugatedBump: THREE.CanvasTexture;
  windowLit: THREE.CanvasTexture;
  groundDetail: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(16, maxAnisotropy);
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextures {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // 1. High-detail tactical base asphalt with damp patches, aggregate & crisp panel seams
  const [asphC, asph] = makeCanvas(1024, 1024);
  asph.fillStyle = '#383d44';
  asph.fillRect(0, 0, 1024, 1024);
  // Subtle damp/dry variation patches
  for (let i = 0; i < 68; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const r = 48 + Math.random() * 135;
    const g = asph.createRadialGradient(x, y, 4, x, y, r);
    const dark = Math.random() > 0.44;
    g.addColorStop(0, dark ? 'rgba(22,26,32,0.34)' : 'rgba(98,104,116,0.22)');
    g.addColorStop(1, 'rgba(56,61,68,0)');
    asph.fillStyle = g;
    asph.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Fine grit speckles
  for (let i = 0; i < 9500; i++) {
    const v = 40 + Math.floor(Math.random() * 48);
    asph.fillStyle = `rgba(${v},${v + 2},${v + 6},0.36)`;
    asph.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
  }
  // Subtle micro-cracks
  asph.strokeStyle = 'rgba(18,20,24,0.32)';
  asph.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) {
    let cx = Math.random() * 1024;
    let cy = Math.random() * 1024;
    asph.beginPath();
    asph.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (Math.random() - 0.5) * 60;
      cy += (Math.random() - 0.5) * 60;
      asph.lineTo(cx, cy);
    }
    asph.stroke();
  }
  // Slab expansion joints
  asph.strokeStyle = 'rgba(20,23,28,0.52)';
  asph.lineWidth = 3;
  asph.strokeRect(0, 0, 512, 512);
  asph.strokeRect(512, 0, 512, 512);
  asph.strokeRect(0, 512, 512, 512);
  asph.strokeRect(512, 512, 512, 512);
  const asphalt = finalizeTex(asphC, maxAniso, 16, 16);

  // 2. Concrete (barriers, bunkers)
  const [concC, conc] = makeCanvas(512, 512);
  conc.fillStyle = '#7e8388';
  conc.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const v = 104 + Math.floor(Math.random() * 48);
    conc.fillStyle = `rgba(${v},${v + 1},${v},0.28)`;
    conc.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  // Subtle weathered streaks
  for (let i = 0; i < 18; i++) {
    const sx = Math.random() * 512;
    const sw = 6 + Math.random() * 18;
    const sg = conc.createLinearGradient(0, 0, 0, 260 + Math.random() * 200);
    sg.addColorStop(0, 'rgba(38,40,42,0.18)');
    sg.addColorStop(1, 'rgba(38,40,42,0)');
    conc.fillStyle = sg;
    conc.fillRect(sx, 0, sw, 512);
  }
  // Panel bevel lines
  conc.strokeStyle = 'rgba(46,50,54,0.46)';
  conc.lineWidth = 5;
  conc.strokeRect(8, 8, 496, 240);
  conc.strokeRect(8, 264, 496, 240);
  // Subtle bottom grime
  const grime = conc.createLinearGradient(0, 330, 0, 512);
  grime.addColorStop(0, 'rgba(40,42,40,0)');
  grime.addColorStop(1, 'rgba(28,30,28,0.42)');
  conc.fillStyle = grime;
  conc.fillRect(0, 330, 512, 182);
  const concrete = finalizeTex(concC, maxAniso, 1, 1);

  // 3. Reinforced concrete building wall (high-res panels + tie holes + streaks)
  const [wallC, wall] = makeCanvas(1024, 1024);
  wall.fillStyle = '#6b7075';
  wall.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 1024; y += 256) {
    for (let x = 0; x < 1024; x += 256) {
      const shade = 98 + Math.floor(Math.random() * 16);
      wall.fillStyle = `rgb(${shade},${shade + 3},${shade + 6})`;
      wall.fillRect(x + 4, y + 4, 248, 248);
      // Highlight bevel edge
      wall.strokeStyle = 'rgba(220,226,232,0.12)';
      wall.lineWidth = 3;
      wall.strokeRect(x + 6, y + 6, 244, 244);
      // Recessed tie holes
      wall.fillStyle = 'rgba(36,40,44,0.6)';
      wall.fillRect(x + 28, y + 28, 10, 10);
      wall.fillRect(x + 218, y + 28, 10, 10);
      wall.fillRect(x + 28, y + 218, 10, 10);
      wall.fillRect(x + 218, y + 218, 10, 10);
    }
  }
  // Fine surface grain
  for (let i = 0; i < 6000; i++) {
    const v = 80 + Math.floor(Math.random() * 55);
    wall.fillStyle = `rgba(${v},${v + 2},${v + 4},0.14)`;
    wall.fillRect(Math.random() * 1024, Math.random() * 1024, 3, 3);
  }
  const wGrime = wall.createLinearGradient(0, 680, 0, 1024);
  wGrime.addColorStop(0, 'rgba(28,30,32,0)');
  wGrime.addColorStop(1, 'rgba(20,22,25,0.48)');
  wall.fillStyle = wGrime;
  wall.fillRect(0, 680, 1024, 344);
  const concreteWall = finalizeTex(wallC, maxAniso, 2, 1);

  // 4. Military wooden supply crate (higher detail wood grain + brackets)
  const [crateC, crate] = makeCanvas(512, 512);
  crate.fillStyle = '#8b6a46';
  crate.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    crate.fillStyle = y % 128 === 0 ? 'rgba(65,44,24,0.24)' : 'rgba(186,150,108,0.16)';
    crate.fillRect(0, y, 512, 60);
    // Subtle wood grain fibers
    for (let g = 0; g < 6; g++) {
      crate.fillStyle = 'rgba(54,36,18,0.14)';
      crate.fillRect(0, y + 8 + g * 8 + Math.random() * 4, 512, 2);
    }
    crate.strokeStyle = 'rgba(38,24,12,0.58)';
    crate.lineWidth = 4;
    crate.beginPath();
    crate.moveTo(0, y);
    crate.lineTo(512, y);
    crate.stroke();
  }
  crate.strokeStyle = '#5a4026';
  crate.lineWidth = 40;
  crate.strokeRect(20, 20, 472, 472);
  crate.beginPath();
  crate.moveTo(32, 32);
  crate.lineTo(480, 480);
  crate.stroke();
  // Corner steel brackets
  crate.fillStyle = '#2d3338';
  for (const [bx, by] of [[10, 10], [454, 10], [10, 454], [454, 454]]) {
    crate.fillRect(bx, by, 48, 48);
  }
  // Stencil mark
  crate.fillStyle = 'rgba(26,20,14,0.72)';
  crate.font = 'bold 52px sans-serif';
  crate.fillText('OPS-01', 156, 274);
  const crateTex = finalizeTex(crateC, maxAniso);

  // 5. Yellow-black hazard stripes
  const [hazC, haz] = makeCanvas(256, 128);
  haz.fillStyle = '#e5a01d';
  haz.fillRect(0, 0, 256, 128);
  haz.fillStyle = '#1b1d21';
  for (let x = -128; x < 384; x += 48) {
    haz.beginPath();
    haz.moveTo(x, 0);
    haz.lineTo(x + 24, 0);
    haz.lineTo(x + 72, 128);
    haz.lineTo(x + 48, 128);
    haz.closePath();
    haz.fill();
  }
  const hazard = finalizeTex(hazC, maxAniso, 2, 1);

  // 6. Crimson Shadow Ops Command Banner (inspired by PDF page 2 & 5)
  const [banC, ban] = makeCanvas(256, 512);
  ban.fillStyle = '#6f181c';
  ban.fillRect(0, 0, 256, 512);
  const bGrad = ban.createLinearGradient(0, 0, 256, 0);
  bGrad.addColorStop(0, 'rgba(0,0,0,0.32)');
  bGrad.addColorStop(0.5, 'rgba(255,140,120,0.12)');
  bGrad.addColorStop(1, 'rgba(0,0,0,0.32)');
  ban.fillStyle = bGrad;
  ban.fillRect(0, 0, 256, 512);
  // Stylized white winged emblem
  ban.strokeStyle = '#ece6de';
  ban.fillStyle = '#ece6de';
  ban.lineWidth = 4;
  ban.beginPath();
  ban.moveTo(128, 130);
  ban.lineTo(156, 200);
  ban.lineTo(128, 290);
  ban.lineTo(100, 200);
  ban.closePath();
  ban.fill();
  // Wings
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      ban.beginPath();
      ban.moveTo(128 + side * 26, 175 + i * 22);
      ban.lineTo(128 + side * (98 - i * 14), 146 + i * 24);
      ban.lineTo(128 + side * (90 - i * 14), 160 + i * 24);
      ban.lineTo(128 + side * 26, 189 + i * 22);
      ban.closePath();
      ban.fill();
    }
  }
  ban.fillStyle = '#ece6de';
  ban.fillRect(28, 46, 200, 6);
  ban.fillRect(28, 360, 200, 6);
  const banner = finalizeTex(banC, maxAniso);

  // 7. Helipad 'H' decal
  const [heliC, heli] = makeCanvas(512, 512);
  heli.clearRect(0, 0, 512, 512);
  heli.strokeStyle = '#eab308';
  heli.lineWidth = 22;
  heli.beginPath();
  heli.arc(256, 256, 210, 0, Math.PI * 2);
  heli.stroke();
  heli.fillStyle = 'rgba(241, 245, 249, 0.88)';
  heli.fillRect(160, 136, 42, 240);
  heli.fillRect(310, 136, 42, 240);
  heli.fillRect(160, 235, 192, 42);
  const helipad = finalizeTex(heliC, maxAniso);

  // 8. Corrugated hangar metal
  const [corrC, corr] = makeCanvas(256, 256);
  for (let x = 0; x < 256; x += 16) {
    corr.fillStyle = '#474f57';
    corr.fillRect(x, 0, 8, 256);
    corr.fillStyle = '#333940';
    corr.fillRect(x + 8, 0, 8, 256);
  }
  const corrugated = finalizeTex(corrC, maxAniso, 3, 2);

  // 9. Warm lit building window strip
  const [winC, win] = makeCanvas(256, 64);
  win.fillStyle = '#1b2026';
  win.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 4; i++) {
    const lit = i !== 2;
    if (lit) {
      const wg = win.createLinearGradient(i * 64, 8, i * 64, 56);
      wg.addColorStop(0, '#ffd27d');
      wg.addColorStop(1, '#d97706');
      win.fillStyle = wg;
    } else {
      win.fillStyle = '#2c3642';
    }
    win.fillRect(i * 64 + 8, 10, 48, 44);
  }
  const windowLit = finalizeTex(winC, maxAniso, 2, 1);

  // 10. Soft radial contact shadow
  const [shC, sh] = makeCanvas(128, 128);
  const sg = sh.createRadialGradient(64, 64, 4, 64, 64, 60);
  sg.addColorStop(0, 'rgba(0,0,0,0.6)');
  sg.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  sh.fillStyle = sg;
  sh.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeTex(shC, maxAniso);

  // 11. PBR Bump & Roughness maps for realistic evening wet tarmac
  const [asphBumpC, asphBump] = makeCanvas(512, 512);
  asphBump.fillStyle = '#808080';
  asphBump.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const v = 70 + Math.floor(Math.random() * 120);
    asphBump.fillStyle = `rgb(${v},${v},${v})`;
    asphBump.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  asphBump.strokeStyle = '#202020';
  asphBump.lineWidth = 3;
  asphBump.strokeRect(0, 0, 256, 256);
  asphBump.strokeRect(256, 0, 256, 256);
  asphBump.strokeRect(0, 256, 256, 256);
  asphBump.strokeRect(256, 256, 256, 256);
  const asphaltBump = finalizeTex(asphBumpC, maxAniso, 16, 16, false);

  const [asphRoughC, asphRough] = makeCanvas(512, 512);
  asphRough.fillStyle = '#cfcfcf';
  asphRough.fillRect(0, 0, 512, 512);
  // Damp reflective puddle patches (dark = slick glossy reflection, light = dry matte)
  for (let i = 0; i < 24; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const pr = 34 + Math.random() * 92;
    const pg = asphRough.createRadialGradient(px, py, 6, px, py, pr);
    pg.addColorStop(0, 'rgba(38,38,38,0.88)');
    pg.addColorStop(0.55, 'rgba(95,95,95,0.45)');
    pg.addColorStop(1, 'rgba(207,207,207,0)');
    asphRough.fillStyle = pg;
    asphRough.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }
  for (let i = 0; i < 3500; i++) {
    const v = 140 + Math.floor(Math.random() * 95);
    asphRough.fillStyle = `rgba(${v},${v},${v},0.25)`;
    asphRough.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const asphaltRough = finalizeTex(asphRoughC, maxAniso, 16, 16, false);

  // 12. Concrete bump (barriers)
  const [concBumpC, concBump] = makeCanvas(256, 256);
  concBump.fillStyle = '#808080';
  concBump.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const v = 78 + Math.floor(Math.random() * 105);
    concBump.fillStyle = `rgb(${v},${v},${v})`;
    concBump.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  concBump.strokeStyle = '#303030';
  concBump.lineWidth = 4;
  concBump.strokeRect(4, 4, 248, 120);
  concBump.strokeRect(4, 132, 248, 120);
  const concreteBump = finalizeTex(concBumpC, maxAniso, 1, 1, false);

  // 13. Concrete wall bump (architectural panels & tie-rod recesses)
  const [wallBumpC, wallBump] = makeCanvas(512, 512);
  wallBump.fillStyle = '#8a8a8a';
  wallBump.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      wallBump.strokeStyle = '#2a2a2a';
      wallBump.lineWidth = 3;
      wallBump.strokeRect(x + 1, y + 1, 126, 126);
      wallBump.fillStyle = '#202020';
      wallBump.fillRect(x + 14, y + 14, 5, 5);
      wallBump.fillRect(x + 109, y + 14, 5, 5);
      wallBump.fillRect(x + 14, y + 109, 5, 5);
      wallBump.fillRect(x + 109, y + 109, 5, 5);
    }
  }
  for (let i = 0; i < 4800; i++) {
    const v = 90 + Math.floor(Math.random() * 88);
    wallBump.fillStyle = `rgba(${v},${v},${v},0.35)`;
    wallBump.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const concreteWallBump = finalizeTex(wallBumpC, maxAniso, 2, 1, false);

  // 14. Wood crate bump (deep planks + cross braces)
  const [crBumpC, crBump] = makeCanvas(256, 256);
  crBump.fillStyle = '#888888';
  crBump.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    crBump.fillStyle = '#303030';
    crBump.fillRect(0, y, 256, 3);
    for (let g = 0; g < 4; g++) {
      crBump.fillStyle = 'rgba(110,110,110,0.45)';
      crBump.fillRect(0, y + 5 + g * 6, 256, 1.5);
    }
  }
  crBump.strokeStyle = '#d4d4d4';
  crBump.lineWidth = 20;
  crBump.strokeRect(10, 10, 236, 236);
  crBump.beginPath();
  crBump.moveTo(16, 16);
  crBump.lineTo(240, 240);
  crBump.stroke();
  const crateBump = finalizeTex(crBumpC, maxAniso, 1, 1, false);

  // 15. Corrugated hangar metal bump
  const [corrBumpC, corrBump] = makeCanvas(256, 256);
  for (let x = 0; x < 256; x += 16) {
    const cg = corrBump.createLinearGradient(x, 0, x + 16, 0);
    cg.addColorStop(0, '#2a2a2a');
    cg.addColorStop(0.5, '#ebebeb');
    cg.addColorStop(1, '#2a2a2a');
    corrBump.fillStyle = cg;
    corrBump.fillRect(x, 0, 16, 256);
  }
  const corrugatedBump = finalizeTex(corrBumpC, maxAniso, 3, 2, false);

  // 16. Rocky mountain earth detail & bump (for surrounding valley terrain)
  const [gDetC, gDet] = makeCanvas(512, 512);
  gDet.fillStyle = '#3c3e35';
  gDet.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    const gr = 18 + Math.random() * 64;
    const gg = gDet.createRadialGradient(gx, gy, 2, gx, gy, gr);
    const tone = i % 3 === 0 ? 'rgba(78,72,56,0.34)' : i % 3 === 1 ? 'rgba(42,48,38,0.4)' : 'rgba(66,68,58,0.3)';
    gg.addColorStop(0, tone);
    gg.addColorStop(1, 'rgba(60,62,53,0)');
    gDet.fillStyle = gg;
    gDet.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }
  for (let i = 0; i < 7000; i++) {
    const v = 35 + Math.floor(Math.random() * 48);
    gDet.fillStyle = `rgba(${v + 6},${v + 4},${v - 2},0.35)`;
    gDet.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 2, 2);
  }
  const groundDetail = finalizeTex(gDetC, maxAniso, 18, 18);

  const [gBumpC, gBump] = makeCanvas(256, 256);
  gBump.fillStyle = '#808080';
  gBump.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const v = 50 + Math.floor(Math.random() * 155);
    gBump.fillStyle = `rgb(${v},${v},${v})`;
    gBump.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 2, 2);
  }
  const groundBump = finalizeTex(gBumpC, maxAniso, 18, 18, false);

  // 17. Fine woven cloth bump (for tailored maroon coats and uniforms)
  const [fabC, fab] = makeCanvas(128, 128);
  fab.fillStyle = '#808080';
  fab.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const bright = (x + y) % 4 === 0 ? 152 : 104;
      fab.fillStyle = `rgb(${bright},${bright},${bright})`;
      fab.fillRect(x, y, 1.5, 1.5);
    }
  }
  const fabricBump = finalizeTex(fabC, maxAniso, 4, 4, false);

  return {
    asphalt,
    asphaltBump,
    asphaltRough,
    concrete,
    concreteBump,
    concreteWall,
    concreteWallBump,
    crate: crateTex,
    crateBump,
    hazard,
    banner,
    helipad,
    corrugated,
    corrugatedBump,
    windowLit,
    groundDetail,
    groundBump,
    fabricBump,
    contactShadow,
    dispose: () => {
      asphalt.dispose();
      asphaltBump.dispose();
      asphaltRough.dispose();
      concrete.dispose();
      concreteBump.dispose();
      concreteWall.dispose();
      concreteWallBump.dispose();
      crateTex.dispose();
      crateBump.dispose();
      hazard.dispose();
      banner.dispose();
      helipad.dispose();
      corrugated.dispose();
      corrugatedBump.dispose();
      windowLit.dispose();
      groundDetail.dispose();
      groundBump.dispose();
      fabricBump.dispose();
      contactShadow.dispose();
    },
  };
}
