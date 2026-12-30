import React, { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Bomb,
  Plus,
} from 'lucide-react';
import { Minimap } from './components/Minimap';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ShadowOpsEngine } from './game/engine';
import {
  Difficulty,
  GameMode,
  HudSnapshot,
  TimeOfDay,
  WeaponId,
} from './game/types';

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function compassLabel(deg: number): string {
  const d = ((deg % 360) + 360) % 360;
  if (d === 0) return 'N';
  if (d === 45) return 'NE';
  if (d === 90) return 'E';
  if (d === 135) return 'SE';
  if (d === 180) return 'S';
  if (d === 225) return 'SW';
  if (d === 270) return 'W';
  if (d === 315) return 'NW';
  return String(d);
}

/** Crisp rifle silhouette SVG for top-right weapon HUD */
function WeaponIcon({ id }: { id: WeaponId }) {
  if (id === 'rpg') {
    return (
      <svg viewBox="0 0 128 32" className="h-6 w-28 text-amber-300" fill="currentColor" aria-hidden="true">
        <rect x="6" y="13" width="84" height="6" rx="1" />
        <rect x="34" y="10" width="22" height="12" rx="1" />
        <rect x="44" y="19" width="6" height="10" transform="rotate(14 44 19)" />
        <polygon points="90,11 116,16 90,21" />
        <rect x="86" y="10" width="6" height="12" />
        <rect x="70" y="6" width="3" height="8" />
      </svg>
    );
  }
  if (id === 'mp5') {
    return (
      <svg viewBox="0 0 100 32" className="h-6 w-20 text-slate-100" fill="currentColor" aria-hidden="true">
        <rect x="8" y="10" width="50" height="8" rx="1" />
        <rect x="58" y="12" width="22" height="4" rx="1" />
        <rect x="28" y="18" width="7" height="10" transform="rotate(14 28 18)" />
        <rect x="44" y="18" width="6" height="12" transform="rotate(-14 44 18)" />
        <rect x="24" y="6" width="12" height="4" rx="1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 32" className="h-6 w-24 text-slate-100" fill="currentColor" aria-hidden="true">
      <rect x="4" y="9" width="20" height="10" rx="1" />
      <rect x="24" y="10" width="44" height="8" rx="1" />
      <rect x="68" y="11" width="26" height="6" rx="1" />
      <rect x="94" y="12.5" width="22" height="3" />
      <rect x="34" y="18" width="7" height="11" transform="rotate(16 34 18)" />
      <rect x="54" y="18" width="7" height="12" transform="rotate(-18 54 18)" />
      <rect x="36" y="4" width="18" height="6" rx="1" />
    </svg>
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ShadowOpsEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [selectedMode, setSelectedMode] = useState<GameMode>('campaign');
  const [showControlsHint, setShowControlsHint] = useState(true);

  // Touch joystick / look state
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null);
  const lookTouchRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new ShadowOpsEngine(el, (snap) => setHud(snap));
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Auto-hide key hint after 12s of play
  useEffect(() => {
    if (hud?.screen !== 'playing') {
      setShowControlsHint(true);
      return;
    }
    const timer = window.setTimeout(() => setShowControlsHint(false), 12000);
    return () => window.clearTimeout(timer);
  }, [hud?.screen]);

  const handleStart = (mode: GameMode) => {
    setSelectedMode(mode);
    engineRef.current?.startGame(mode);
  };

  const handleJoyStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    joyOriginRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleJoyMove = (e: React.TouchEvent) => {
    const origin = joyOriginRef.current;
    if (!origin) return;
    const t = e.touches[0];
    const maxR = 40;
    const dx = Math.max(-maxR, Math.min(maxR, t.clientX - origin.x));
    const dy = Math.max(-maxR, Math.min(maxR, t.clientY - origin.y));
    setJoyKnob({ x: dx, y: dy });
    engineRef.current?.setTouchMove(dx / maxR, dy / maxR);
  };

  const handleJoyEnd = () => {
    joyOriginRef.current = null;
    setJoyKnob({ x: 0, y: 0 });
    engineRef.current?.setTouchMove(0, 0);
  };

  const handleLookStart = (e: React.TouchEvent) => {
    const t = e.changedTouches[0];
    lookTouchRef.current = { id: t.identifier, x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent) => {
    const cur = lookTouchRef.current;
    if (!cur) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === cur.id) {
        engineRef.current?.addLookDelta(t.clientX - cur.x, t.clientY - cur.y);
        lookTouchRef.current = { id: t.identifier, x: t.clientX, y: t.clientY };
        break;
      }
    }
  };

  const handleLookEnd = () => {
    lookTouchRef.current = null;
  };

  const stats = engineRef.current?.stats;

  // Build horizontal compass ticks
  const compassTicks: number[] = [];
  if (hud) {
    const center = Math.round(hud.compassDeg / 15) * 15;
    for (let off = -60; off <= 60; off += 15) {
      compassTicks.push(((center + off) % 360 + 360) % 360);
    }
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0d1117] text-slate-100 select-none">
      {/* Dedicated WebGL Mount Container — Never re-created on React HUD updates */}
      <div ref={mountRef} className="absolute inset-0 z-0 h-full w-full" />

      {/* Damage & Explosion Screen Flashes */}
      {hud && hud.screen === 'playing' && hud.damageFlash > 0.02 && (
        <div
          className="damage-vignette pointer-events-none fixed inset-0 z-10"
          style={{ opacity: hud.damageFlash }}
        />
      )}
      {hud && hud.screen === 'playing' && hud.health > 0 && hud.health <= 30 && (
        <div className="low-health-vignette pointer-events-none fixed inset-0 z-10" />
      )}
      {hud && hud.screen === 'playing' && hud.explosionFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 z-10 bg-amber-300"
          style={{ opacity: hud.explosionFlash * 0.45 }}
        />
      )}

      {/* === LIVE MENU / TITLE SCREEN === */}
      {hud && hud.screen === 'menu' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10">
          {/* Subtle left/bottom gradient scrim so 3D sunset mountain base stays vibrant */}
          <div className="pointer-events-none fixed inset-0 -z-10 bg-gradient-to-t from-[#0b0f16]/90 via-[#0b0f16]/35 to-transparent" />

          {/* Top bar: Brand + quick mute */}
          <div className="flex items-start justify-between">
            <div dir="ltr" className="text-left">
              <div className="font-display text-4xl font-bold tracking-wider text-white md:text-6xl" style={{ textShadow: '0 2px 16px rgba(0,0,0,0.65)' }}>
                SHADOW <span className="text-red-500">OPS</span>
              </div>
              <div className="font-display mt-1 text-sm font-semibold tracking-[0.28em] text-amber-300 md:text-base">
                OPERATION DARK STORM
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <span
                className="border border-white/20 bg-[#0d1117]/75 px-3 py-1.5 text-xs font-semibold text-amber-200 md:text-sm"
                style={{ textShadow: '0 1px 6px rgba(0,0,0,0.6)' }}
              >
                گروه سازنده: فری و شرکا
              </span>
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                className="pointer-events-auto flex h-10 w-10 items-center justify-center border border-white/20 bg-[#0d1117]/75 text-slate-200 transition-colors hover:border-amber-400 hover:text-white"
                aria-label={hud.muted ? 'فعال کردن صدا' : 'قطع صدا'}
              >
                {hud.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* Bottom compact launch dock */}
          <div className="pointer-events-auto flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="flex max-w-2xl flex-col gap-4 border border-white/15 bg-[#0d1117]/82 p-5">
              {/* Mode selector */}
              <div className="flex flex-col gap-2">
                <span className="text-xs text-slate-300">حالت بازی</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedMode('campaign')}
                    className={`cursor-pointer border px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                      selectedMode === 'campaign'
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/15 bg-white/5 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    عملیات پایگاه کوهستانی
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedMode('defend_commander')}
                    className={`cursor-pointer border px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                      selectedMode === 'defend_commander'
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/15 bg-white/5 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    دفاع از فرمانده
                  </button>
                </div>
              </div>

              {/* Compact settings strip: Time of Day & Difficulty */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs text-slate-400">زمان</span>
                  <div className="flex border border-white/15 bg-black/30">
                    {([
                      ['sunset', 'غروب'],
                      ['dusk', 'گرگ‌ومیش'],
                    ] as [TimeOfDay, string][]).map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => engineRef.current?.applyTimeOfDay(val)}
                        className={`flex-1 cursor-pointer py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                          hud.timeOfDay === val
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-400">سختی</span>
                    <span className="text-[11px] font-medium text-cyan-300">
                      {hud.difficulty === 'easy'
                        ? '۵ هم‌رزم'
                        : hud.difficulty === 'hard'
                          ? '۱ هم‌رزم'
                          : '۳ هم‌رزم'}
                    </span>
                  </div>
                  <div className="flex border border-white/15 bg-black/30">
                    {([
                      ['easy', 'آسان'],
                      ['normal', 'متوسط'],
                      ['hard', 'سخت'],
                    ] as [Difficulty, string][]).map(([val, lbl]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => engineRef.current?.setDifficulty(val)}
                        className={`flex-1 cursor-pointer py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                          hud.difficulty === val
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Action row + unboxed saved stats */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-3">
                <button
                  type="button"
                  onClick={() => handleStart(selectedMode)}
                  className="flex cursor-pointer items-center gap-2 bg-amber-500 px-7 py-2.5 text-sm font-bold text-slate-950 whitespace-nowrap transition-colors hover:bg-amber-400"
                >
                  <Play className="h-4 w-4 fill-current" />
                  شروع عملیات
                </button>

                <div className="flex items-center gap-2.5 text-xs text-slate-300">
                  <span>بهترین امتیاز: <strong className="font-tactical text-white">{stats?.bestScore ?? 0}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span>مجموع حذف: <strong className="font-tactical text-white">{stats?.totalKills ?? 0}</strong></span>
                  {stats?.bestCampaignTime !== null && stats?.bestCampaignTime !== undefined && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>رکورد زمان: <strong className="font-tactical text-white">{formatTime(stats.bestCampaignTime)}</strong></span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Quiet keyboard guide */}
            <div className="hidden max-w-xs border border-white/10 bg-[#0d1117]/70 p-3.5 text-xs text-slate-300 md:block">
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                <span><strong className="font-tactical text-amber-300">WASD</strong> حرکت</span>
                <span><strong className="font-tactical text-amber-300">Mouse</strong> هدف‌گیری</span>
                <span><strong className="font-tactical text-amber-300">LMB</strong> شلیک</span>
                <span><strong className="font-tactical text-amber-300">RMB</strong> زوم</span>
                <span><strong className="font-tactical text-amber-300">R</strong> خشاب‌گذاری</span>
                <span><strong className="font-tactical text-amber-300">G</strong> نارنجک</span>
                <span><strong className="font-tactical text-amber-300">C / Shift</strong> نشستن / دویدن</span>
                <span><strong className="font-tactical text-amber-300">1 / 2</strong> تعویض سلاح</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === ACTIVE GAMEPLAY HUD === */}
      {hud && hud.screen === 'playing' && (
        <div className="pointer-events-none fixed inset-0 z-20">
          {/* Top-Left: Minimap + Mission Objective (PDF pages 2–5) */}
          <div className="fixed left-4 top-4 flex flex-col items-start gap-2.5">
            <Minimap hud={hud} />
            <div className="max-w-[230px] bg-[#0d1117]/75 px-3 py-2 text-right" dir="rtl">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                <span className="inline-block h-2 w-2 rotate-45 bg-amber-400" />
                <span>ماموریت</span>
              </div>
              <div className="mt-0.5 text-xs font-semibold text-white">{hud.objectiveTitle}</div>
              <div className="mt-0.5 text-[11px] text-slate-300">{hud.objectiveDetail}</div>
              <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                <span>{hud.zoneLabel}</span>
                <span className="text-sky-300 font-semibold">
                  هم‌رزمان: <strong className="font-tactical">{hud.alliesAlive}/{hud.alliesTotal}</strong>
                </span>
              </div>
              {hud.mode === 'defend_commander' && (
                <div className="mt-2 border-t border-white/10 pt-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-amber-300">جان فرمانده</span>
                    <span className="font-tactical text-white">
                      {hud.commanderHealth} / {hud.commanderMaxHealth}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full bg-white/15">
                    <div
                      className={`h-full transition-[width] duration-100 ${
                        hud.commanderHealth < hud.commanderMaxHealth * 0.35
                          ? 'bg-red-500'
                          : 'bg-amber-400'
                      }`}
                      style={{
                        width: `${Math.max(0, (hud.commanderHealth / Math.max(1, hud.commanderMaxHealth)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Top-Center: Tactical Horizontal Compass (PDF page 4) */}
          <div dir="ltr" className="fixed left-1/2 top-3 hidden -translate-x-1/2 flex-col items-center sm:flex">
            <div className="flex w-72 items-center justify-between border-b border-white/25 bg-[#0d1117]/55 px-3 py-1 font-tactical text-[11px] text-slate-200">
              {compassTicks.map((deg, idx) => (
                <span
                  key={`${deg}-${idx}`}
                  className={idx === 4 ? 'font-bold text-amber-300' : 'text-slate-300/80'}
                >
                  {compassLabel(deg)}
                </span>
              ))}
            </div>
            <div className="mt-0.5 font-tactical text-[10px] text-amber-300">
              {Math.round(hud.compassDeg)}°
            </div>
          </div>

          {/* Top-Right: Weapon Silhouette, Ammo, Grenades & Controls */}
          <div dir="ltr" className="fixed right-4 top-4 flex flex-col items-end gap-2">
            <div className="flex items-center gap-3 border border-white/15 bg-[#0d1117]/78 px-3.5 py-2">
              <div className="flex flex-col items-end">
                <WeaponIcon id={hud.weaponId} />
                <div className="font-tactical mt-0.5 flex items-baseline gap-1.5">
                  <span className={`text-2xl font-bold leading-none ${hud.ammo <= 7 ? 'text-red-400' : 'text-white'}`}>
                    {hud.ammo}
                  </span>
                  <span className="text-sm text-slate-400">|</span>
                  <span className="text-sm text-slate-300">{hud.reserve}</span>
                </div>
              </div>

              <div className="h-9 w-px bg-white/15" />

              <div className="flex items-center gap-1.5 text-slate-100">
                <Bomb className="h-5 w-5 text-amber-300" />
                <span className="font-tactical text-xl font-bold">{hud.grenades}</span>
              </div>
            </div>

            {/* Compact action buttons + score */}
            <div className="pointer-events-auto flex items-center gap-2">
              <span className="font-tactical bg-[#0d1117]/65 px-2.5 py-1 text-xs text-slate-200">
                {formatTime(hud.elapsedSec)} · {hud.score} PTS
              </span>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-white/15 bg-[#0d1117]/75 text-slate-200 hover:border-amber-400"
                aria-label="صدا"
              >
                {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.pauseGame()}
                className="flex h-8 w-8 cursor-pointer items-center justify-center border border-white/15 bg-[#0d1117]/75 text-slate-200 hover:border-amber-400"
                aria-label="توقف"
              >
                <Pause className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* 3D World Objective Diamond Marker (PDF page 4: distance in meters) */}
          {hud.objectiveMarker.visible && (
            <div
              className="pointer-events-none fixed flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
              style={{
                left: `${hud.objectiveMarker.x * 100}%`,
                top: `${hud.objectiveMarker.y * 100}%`,
              }}
            >
              <div className="h-3.5 w-3.5 rotate-45 border-2 border-amber-400 bg-amber-500/30" />
              <span className="font-tactical mt-1 bg-[#0d1117]/75 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                {hud.objectiveMarker.distance} m
              </span>
            </div>
          )}

          {/* Kill / Event Feed */}
          {hud.killFeedText && (
            <div className="fixed left-1/2 top-20 -translate-x-1/2 bg-[#0d1117]/82 px-4 py-1.5 text-xs font-semibold text-amber-200 border border-amber-500/30">
              {hud.killFeedText}
            </div>
          )}

          {/* Interact Progress Bar (Sabotage C4 / Secure Command) */}
          {hud.interactPrompt && (
            <div className="fixed bottom-28 left-1/2 flex w-64 -translate-x-1/2 flex-col items-center gap-1.5 bg-[#0d1117]/85 px-4 py-2.5 border border-amber-400/50">
              <span className="text-xs font-semibold text-amber-200">{hud.interactPrompt}</span>
              <div className="h-2 w-full bg-white/15">
                <div
                  className="h-full bg-amber-400 transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.interactProgress * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Center Dynamic Crosshair & Hitmarker */}
          <div className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            {/* Crosshair ticks */}
            <div className="relative h-10 w-10">
              <span
                className="absolute left-1/2 top-1/2 h-[2px] w-2.5 -translate-y-1/2 bg-white/90"
                style={{ transform: `translate(${hud.spreadFactor}px, -50%)` }}
              />
              <span
                className="absolute left-1/2 top-1/2 h-[2px] w-2.5 -translate-y-1/2 bg-white/90"
                style={{ transform: `translate(calc(-100% - ${hud.spreadFactor}px), -50%)` }}
              />
              <span
                className="absolute left-1/2 top-1/2 h-2.5 w-[2px] -translate-x-1/2 bg-white/90"
                style={{ transform: `translate(-50%, ${hud.spreadFactor}px)` }}
              />
              <span
                className="absolute left-1/2 top-1/2 h-2.5 w-[2px] -translate-x-1/2 bg-white/90"
                style={{ transform: `translate(-50%, calc(-100% - ${hud.spreadFactor}px))` }}
              />
              <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300" />
            </div>

            {/* Reload radial indicator */}
            {hud.isReloading && (
              <div className="absolute left-1/2 top-12 -translate-x-1/2 flex flex-col items-center gap-1">
                <div className="h-1 w-16 bg-white/20">
                  <div
                    className="h-full bg-amber-400"
                    style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                  />
                </div>
                <span className="text-[10px] text-amber-200">خشاب‌گذاری...</span>
              </div>
            )}

            {/* Hitmarker X */}
            {hud.hitMarkerSeq > 0 && hud.hitMarker !== 'none' && (
              <div
                key={hud.hitMarkerSeq}
                className={`animate-hit-pop pointer-events-none fixed left-1/2 top-1/2 h-6 w-6 ${
                  hud.hitMarker === 'headshot'
                    ? 'text-red-500'
                    : hud.hitMarker === 'kill'
                      ? 'text-amber-400'
                      : 'text-white'
                }`}
              >
                <span className="absolute left-1/2 top-1/2 h-[2px] w-6 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-current" />
                <span className="absolute left-1/2 top-1/2 h-[2px] w-6 -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-current" />
              </div>
            )}
          </div>

          {/* Bottom-Left: Health Bar (+ 100) matching PDF pages 2–5 */}
          <div dir="ltr" className="fixed bottom-4 left-4 flex items-center gap-2.5 bg-[#0d1117]/75 px-3 py-2 border border-white/15">
            <Plus className={`h-5 w-5 stroke-[3] ${hud.health <= 30 ? 'text-red-500' : 'text-white'}`} />
            <div className="flex flex-col gap-1">
              <span className={`font-tactical text-lg font-bold leading-none ${hud.health <= 30 ? 'text-red-400' : 'text-white'}`}>
                {hud.health}
              </span>
              <div className="h-2 w-36 bg-white/20">
                <div
                  className={`h-full transition-[width] duration-100 ${
                    hud.health <= 30 ? 'bg-red-500' : hud.health <= 60 ? 'bg-amber-400' : 'bg-white'
                  }`}
                  style={{ width: `${Math.max(0, (hud.health / hud.maxHealth) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Bottom-Right: Weapon Switch & Stance Readout */}
          <div className="pointer-events-auto fixed bottom-4 right-4 hidden items-center gap-2 sm:flex">
            <button
              type="button"
              onClick={() => engineRef.current?.switchWeapon('m4a1')}
              className={`cursor-pointer border px-2.5 py-1.5 font-tactical text-xs transition-colors ${
                hud.weaponId === 'm4a1'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-white/15 bg-[#0d1117]/70 text-slate-400 hover:text-white'
              }`}
            >
              1 · M4A1
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.switchWeapon('mp5')}
              className={`cursor-pointer border px-2.5 py-1.5 font-tactical text-xs transition-colors ${
                hud.weaponId === 'mp5'
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-white/15 bg-[#0d1117]/70 text-slate-400 hover:text-white'
              }`}
            >
              2 · MP5
            </button>
            {hud.rpgUnlocked && (
              <button
                type="button"
                onClick={() => engineRef.current?.switchWeapon('rpg')}
                className={`cursor-pointer border px-2.5 py-1.5 font-tactical text-xs transition-colors ${
                  hud.weaponId === 'rpg'
                    ? 'border-amber-400 bg-amber-500/30 text-amber-200'
                    : 'border-amber-500/40 bg-[#0d1117]/70 text-amber-300 hover:text-amber-100'
                }`}
              >
                3 · RPG
              </button>
            )}
            <div className="border border-white/15 bg-[#0d1117]/70 px-2.5 py-1.5 text-xs text-slate-200">
              {hud.isCrouching ? 'نشسته' : hud.isSprinting ? 'دویدن' : hud.isAiming ? 'زوم' : 'ایستاده'}
            </div>
          </div>

          {/* Subtle Pointer-Lock / Drag-Look Hint on Desktop */}
          {!hud.isTouchDevice && showControlsHint && (
            <div className="pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 bg-[#0d1117]/70 px-3 py-1 text-[11px] text-slate-300">
              {hud.pointerLocked
                ? 'WASD حرکت · چپ‌کلیک شلیک · راست‌کلیک زوم · R خشاب · G نارنجک · Esc توقف'
                : 'روی تصویر کلیک کنید یا موس را بکشید تا هدف‌گیری کنید'}
            </div>
          )}

          {/* === TOUCH CONTROLS (Mobile / Tablet) === */}
          {hud.isTouchDevice && (
            <>
              {/* Right half invisible drag-to-look area */}
              <div
                className="pointer-events-auto fixed inset-y-20 right-0 left-1/2 z-10"
                onTouchStart={handleLookStart}
                onTouchMove={handleLookMove}
                onTouchEnd={handleLookEnd}
                onTouchCancel={handleLookEnd}
              />
              {/* Left virtual thumbstick */}
              <div
                className="pointer-events-auto fixed bottom-20 left-6 z-20 flex h-24 w-24 items-center justify-center rounded-full border border-white/25 bg-[#0d1117]/50"
                onTouchStart={handleJoyStart}
                onTouchMove={handleJoyMove}
                onTouchEnd={handleJoyEnd}
                onTouchCancel={handleJoyEnd}
              >
                <div
                  className="h-10 w-10 rounded-full bg-amber-400/80"
                  style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
                />
              </div>
              {/* Action Buttons */}
              <div className="pointer-events-auto fixed bottom-20 right-6 z-20 flex flex-col gap-2">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleAim()}
                    className={`flex h-12 w-12 items-center justify-center rounded-full border text-white ${
                      hud.isAiming ? 'border-amber-400 bg-amber-500/40' : 'border-white/25 bg-[#0d1117]/70'
                    }`}
                    aria-label="زوم"
                  >
                    <Crosshair className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.triggerReload()}
                    className="flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-[#0d1117]/70 font-tactical text-xs font-bold text-white"
                  >
                    R
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.triggerGrenade()}
                    className="flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-[#0d1117]/70 text-amber-300"
                    aria-label="نارنجک"
                  >
                    <Bomb className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onTouchStart={() => engineRef.current?.setTouchFire(true)}
                    onTouchEnd={() => engineRef.current?.setTouchFire(false)}
                    onTouchCancel={() => engineRef.current?.setTouchFire(false)}
                    className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-300 bg-amber-500/80 text-xs font-bold text-slate-950"
                  >
                    شلیک
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* === PAUSE OVERLAY === */}
      {hud && hud.screen === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090d14]/75 p-4">
          <div className="w-full max-w-sm border border-white/20 bg-[#111722] p-6">
            <h2 className="text-xl font-bold text-white">توقف بازی</h2>
            <div className="mt-4 flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>حساسیت موس</span>
                  <span className="font-tactical">{hud.sensitivity.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.2}
                  step={0.1}
                  value={hud.sensitivity}
                  onChange={(e) => engineRef.current?.setSensitivity(parseFloat(e.target.value))}
                  className="tactical-range w-full"
                />
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs text-slate-300">نورپردازی</span>
                <div className="flex border border-white/15 bg-black/30">
                  {([
                    ['sunset', 'غروب'],
                    ['dusk', 'گرگ‌ومیش'],
                  ] as [TimeOfDay, string][]).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => engineRef.current?.applyTimeOfDay(val)}
                      className={`flex-1 cursor-pointer py-1.5 text-xs font-medium ${
                        hud.timeOfDay === val ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => engineRef.current?.resumeGame()}
                className="mt-2 flex cursor-pointer items-center justify-center gap-2 bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                <Play className="h-4 w-4 fill-current" />
                ادامه عملیات
              </button>
              <button
                type="button"
                onClick={() => handleStart(hud.mode)}
                className="flex cursor-pointer items-center justify-center gap-2 border border-white/20 py-2 text-sm text-slate-200 hover:border-white/40"
              >
                <RotateCcw className="h-4 w-4" />
                شروع مجدد
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMenu()}
                className="cursor-pointer py-1.5 text-xs text-slate-400 hover:text-white"
              >
                بازگشت به منوی اصلی
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === VICTORY / DEFEAT SUMMARY === */}
      {hud && (hud.screen === 'victory' || hud.screen === 'defeat') && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090d14]/80 p-4">
          <div className="w-full max-w-md border border-white/20 bg-[#111722] p-6 text-center">
            <h2
              className={`text-2xl font-bold ${
                hud.screen === 'victory' ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {hud.screen === 'victory' ? 'عملیات با موفقیت انجام شد' : 'عملیات ناموفق'}
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              {hud.screen === 'victory'
                ? hud.mode === 'defend_commander'
                  ? 'همه موج‌های حمله دفع شد و فرمانده سالم ماند!'
                  : 'دکل مخابرات منهدم و خروج با هلیکوپتر تکمیل شد.'
                : hud.mode === 'defend_commander'
                  ? !hud.commanderAlive
                    ? 'فرمانده پایگاه در حمله دشمن سقوط کرد. دوباره تلاش کنید.'
                    : `در موج ${hud.wave} از ۶ از پای درآمدید. دوباره تلاش کنید.`
                  : 'نیروهای دشمن پایگاه را حفظ کردند. دوباره تلاش کنید.'}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3 border-y border-white/10 py-4 text-sm">
              <div>
                <div className="text-xs text-slate-400">امتیاز نهایی</div>
                <div className="font-tactical text-xl font-bold text-amber-300">{hud.score}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">زمان عملیات</div>
                <div className="font-tactical text-xl font-bold text-white">{formatTime(hud.elapsedSec)}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">دشمنان حذف‌شده</div>
                <div className="font-tactical text-xl font-bold text-white">{hud.kills}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">شلیک به سر</div>
                <div className="font-tactical text-xl font-bold text-white">{hud.headshots}</div>
              </div>
            </div>

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => handleStart(hud.mode)}
                className="flex flex-1 cursor-pointer items-center justify-center gap-2 bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                <RotateCcw className="h-4 w-4" />
                تکرار عملیات
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMenu()}
                className="flex-1 cursor-pointer border border-white/20 py-2.5 text-sm text-slate-200 hover:border-white/40"
              >
                منوی اصلی
              </button>
            </div>
          </div>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
