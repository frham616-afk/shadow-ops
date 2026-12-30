import { useEffect, useRef } from 'react';
import { BUILDING_FOOTPRINTS, OBJECTIVES } from '../game/levelData';
import { HudSnapshot } from '../game/types';

interface MinimapProps {
  hud: HudSnapshot;
}

/**
 * Tactical radar minimap (inspired by Shadow Ops PDF pages 2–5).
 * Drawn on a crisp 2D canvas — zero DOM churn per frame.
 */
export function Minimap({ hud }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 136;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Map bounds: base X in [-44, 44], Z in [-40, 42]
    const scale = size / 92;
    const toX = (wx: number) => size * 0.5 + wx * scale;
    const toY = (wz: number) => size * 0.5 + wz * scale;

    // Background
    ctx.fillStyle = 'rgba(13, 18, 26, 0.82)';
    ctx.fillRect(0, 0, size, size);

    // Subtle radar grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const p = (size / 4) * i;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    // Perimeter fence
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(toX(-42), toY(-38), 84 * scale, 79 * scale);

    // Buildings
    for (const b of BUILDING_FOOTPRINTS) {
      const bx = toX(b.x - b.w / 2);
      const by = toY(b.z - b.d / 2);
      ctx.fillStyle = 'rgba(71, 85, 105, 0.78)';
      ctx.fillRect(bx, by, b.w * scale, b.d * scale);
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
      ctx.lineWidth = 0.75;
      ctx.strokeRect(bx, by, b.w * scale, b.d * scale);
      if (b.label) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
        ctx.font = 'bold 9px Chakra Petch, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.label, toX(b.x), toY(b.z));
      }
    }

    // Helipad ring (C)
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(
      toX(OBJECTIVES.helipadExtract.x),
      toY(OBJECTIVES.helipadExtract.z),
      5.2 * scale,
      0,
      Math.PI * 2,
    );
    ctx.stroke();

    // Pickups
    for (const pk of hud.minimapPickups) {
      ctx.fillStyle = pk.kind === 'health' ? '#22c55e' : '#f59e0b';
      ctx.fillRect(toX(pk.x) - 2, toY(pk.z) - 2, 4, 4);
    }

    // Enemies (red blips, gold for boss, heavy box for tank)
    for (const en of hud.minimapEnemies) {
      const ex = toX(en.x);
      const ey = toY(en.z);
      if (en.isTank) {
        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.1;
        ctx.fillRect(ex - 4.5, ey - 4.5, 9, 9);
        ctx.strokeRect(ex - 4.5, ey - 4.5, 9, 9);
      } else {
        ctx.fillStyle = en.isBoss ? '#f59e0b' : '#ef4444';
        ctx.beginPath();
        ctx.arc(ex, ey, en.isBoss ? 3.8 : 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Friendly squadmates (cyan/sky blips)
    for (const al of hud.minimapAllies) {
      const ax = toX(al.x);
      const ay = toY(al.z);
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ax, ay, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // VIP Commander (gold diamond marker)
    if (hud.minimapCommander) {
      const cx = toX(hud.minimapCommander.x);
      const cy = toY(hud.minimapCommander.z);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 5.2);
      ctx.lineTo(cx + 4.8, cy);
      ctx.lineTo(cx, cy + 5.2);
      ctx.lineTo(cx - 4.8, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Player chevron (yellow/white arrow matching PDF page 2)
    const px = toX(hud.playerX);
    const py = toY(hud.playerZ);
    ctx.save();
    ctx.translate(px, py);
    // yaw=0 faces North (-Z, which is UP on minimap)
    ctx.rotate(-hud.playerYaw);
    // Subtle view cone
    ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 18, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();
    // Arrow triangle
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(4.2, 4.5);
    ctx.lineTo(0, 2.2);
    ctx.lineTo(-4.2, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Compass letters on border
    ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
    ctx.font = 'bold 8px Chakra Petch, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('N', size * 0.5, 3);
    ctx.textBaseline = 'bottom';
    ctx.fillText('S', size * 0.5, size - 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('W', 3, size * 0.5);
    ctx.textAlign = 'right';
    ctx.fillText('E', size - 3, size * 0.5);
  }, [hud]);

  return (
    <div
      dir="ltr"
      className="border border-white/20 bg-[#0d1117]/80 p-0.5 shadow-lg"
      style={{ width: 140, height: 140 }}
    >
      <canvas ref={canvasRef} style={{ width: 136, height: 136, display: 'block' }} />
    </div>
  );
}
