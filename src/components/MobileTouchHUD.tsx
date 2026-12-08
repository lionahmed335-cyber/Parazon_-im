import React, { useRef, useState } from 'react';
import {
  Crosshair,
  Pause,
  Volume2,
  VolumeX,
  RotateCw,
  Bomb,
  HeartPulse,
  ScanSearch,
  Hand,
  Smartphone,
  Shield,
  ArrowUp,
  ChevronDown,
} from 'lucide-react';
import { ARMOR_SPECS, HudSnapshot, WEAPON_SPECS, WeaponId } from '../game/types';

interface MobileTouchHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  showTouchControls: boolean;
  onToggleTouchControls: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onTouchMove: (x: number, y: number, sprint: boolean) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onSetFiring: (firing: boolean) => void;
  onToggleAds: () => void;
  onReload: () => void;
  onThrowGrenade: () => void;
  onUseMedkit: () => void;
  onInteract: () => void;
  onSetScanning: (active: boolean) => void;
  onSwitchWeapon: (id: WeaponId) => void;
  onJump: () => void;
  onToggleCrouch: () => void;
}

export const MobileTouchHUD: React.FC<MobileTouchHUDProps> = ({
  hud,
  muted,
  showTouchControls,
  onToggleTouchControls,
  onToggleMute,
  onPause,
  onTouchMove,
  onLookDelta,
  onSetFiring,
  onToggleAds,
  onReload,
  onThrowGrenade,
  onUseMedkit,
  onInteract,
  onSetScanning,
  onSwitchWeapon,
  onJump,
  onToggleCrouch,
}) => {
  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 });
  const stickPointerId = useRef<number | null>(null);
  const stickCenter = useRef({ x: 0, y: 0 });

  const lookPointerId = useRef<number | null>(null);
  const lastLook = useRef({ x: 0, y: 0 });

  const activeSpec = WEAPON_SPECS[hud.activeWeapon];
  const activeInv = hud.weapons[hud.activeWeapon];
  const armorSpec = ARMOR_SPECS[hud.armorTier];

  // Virtual Joystick Handlers
  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    stickPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    stickCenter.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    stickPointerId.current = null;
    setStickOffset({ x: 0, y: 0 });
    onTouchMove(0, 0, false);
  };

  const updateStick = (cx: number, cy: number) => {
    const maxR = 44;
    let dx = cx - stickCenter.current.x;
    let dy = cy - stickCenter.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setStickOffset({ x: dx, y: dy });
    const normX = dx / maxR;
    const normY = -dy / maxR; // Forward is positive
    const sprint = normY > 0.78;
    onTouchMove(normX, normY, sprint);
  };

  // Right Touch Look Zone Handlers
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    lookPointerId.current = e.pointerId;
    lastLook.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lastLook.current.x;
    const dy = e.clientY - lastLook.current.y;
    lastLook.current = { x: e.clientX, y: e.clientY };
    onLookDelta(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current === e.pointerId) {
      lookPointerId.current = null;
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {/* Damage Red Edge Vignette */}
      {hud.damageFlash > 0.02 && (
        <div
          className="pointer-events-none absolute inset-0 border-[18px] border-red-600/80 transition-opacity"
          style={{ opacity: hud.damageFlash * 0.75 }}
        />
      )}

      {/* Touch Look Pad (Right half background when touch controls visible) */}
      {showTouchControls && (
        <div
          onPointerDown={handleLookDown}
          onPointerMove={handleLookMove}
          onPointerUp={handleLookUp}
          onPointerCancel={handleLookUp}
          className="pointer-events-auto absolute inset-y-0 left-0 w-1/2"
          style={{ touchAction: 'none' }}
        />
      )}

      {/* TOP BAR CLUSTER: Minimap + Mission (Right in RTL) & Controls + Health/Armor (Left in RTL) */}
      <div className="relative z-10 flex items-start justify-between p-3 sm:p-4">
        {/* Right side in RTL: Compact Radar Minimap & Objective */}
        <div className="flex items-start gap-3">
          {/* CODM-style Tactical Square Radar */}
          <div className="relative h-24 w-24 overflow-hidden rounded-xl border border-zinc-700/90 bg-zinc-950/88 shadow-lg sm:h-28 sm:w-28">
            {/* Radar Cross Grid */}
            <div className="absolute inset-0 border border-zinc-800/70" />
            <div className="absolute top-1/2 left-0 right-0 h-px bg-zinc-800/80" />
            <div className="absolute left-1/2 top-0 bottom-0 w-px bg-zinc-800/80" />

            {/* Player Center Triangle */}
            <div
              className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-sky-400"
              aria-hidden="true"
            />

            {/* Blips rotated relative to player yaw */}
            {hud.radarBlips.slice(0, 16).map((b, idx) => {
              const cos = Math.cos(hud.playerYaw);
              const sin = Math.sin(hud.playerYaw);
              const rx = b.dx * cos - b.dz * sin;
              const rz = b.dx * sin + b.dz * cos;
              const scale = 2.6;
              const px = Math.max(-42, Math.min(42, rx * scale));
              const py = Math.max(-42, Math.min(42, rz * scale));
              return (
                <div
                  key={idx}
                  className={`absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-xs ${
                    b.kind === 'objective'
                      ? 'bg-amber-400'
                      : b.floorDiff === 0
                        ? 'bg-red-500'
                        : 'bg-red-500/40'
                  }`}
                  style={{
                    left: `calc(50% + ${px}px)`,
                    top: `calc(50% + ${py}px)`,
                  }}
                />
              );
            })}

            <div className="font-mono-num absolute bottom-1 right-1.5 rounded bg-zinc-900/90 px-1 text-[10px] font-bold text-amber-400">
              ط{hud.currentFloor}
            </div>
          </div>

          {/* Objective Text (Zero-pill clean card) */}
          <div className="hidden max-w-xs rounded-xl border border-zinc-800 bg-zinc-950/88 px-3.5 py-2.5 sm:block">
            <p className="text-xs font-extrabold text-amber-400">
              {hud.objectiveTitle}
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-zinc-300">
              {hud.objectiveDetail}
            </p>
            <div className="mt-1.5 flex items-center gap-2 text-[10px] text-zinc-400">
              <span>ملفات د. سامي: {hud.hiddenMissions.samiFilesFound}/3</span>
              <span>·</span>
              <span>فحص الزومبي: {hud.hiddenMissions.zombiesScanned.length}/3</span>
            </div>
          </div>
        </div>

        {/* Left side in RTL: Health, 3-Tier Armor & System Buttons */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleTouchControls}
              title="إظهار/إخفاء أزرار الهاتف"
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                showTouchControls
                  ? 'border-amber-500/70 bg-amber-500/20 text-amber-300'
                  : 'border-zinc-700 bg-zinc-950/88 text-zinc-300'
              }`}
            >
              <Smartphone className="h-4 w-4" />
              <span className="hidden sm:inline">أزرار الهاتف</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-950/88 text-zinc-200 hover:text-amber-400"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onPause}
              aria-label="إيقاف مؤقت"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-950/88 text-zinc-200 hover:text-amber-400"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {/* Health & Armor Bars */}
          <div className="w-48 rounded-xl border border-zinc-800 bg-zinc-950/88 p-2.5 sm:w-56">
            {/* Armor Tier */}
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1 font-bold" style={{ color: armorSpec.colorHex }}>
                <Shield className="h-3.5 w-3.5" />
                <span>{armorSpec.nameAr}</span>
              </span>
              <span className="font-mono-num font-bold text-zinc-200">
                {hud.armor}/{hud.maxArmor}
              </span>
            </div>
            <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${hud.maxArmor > 0 ? (hud.armor / hud.maxArmor) * 100 : 0}%`,
                  backgroundColor: armorSpec.colorHex,
                }}
              />
            </div>

            {/* Health */}
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="font-bold text-zinc-300">الصحة</span>
              <span
                className={`font-mono-num font-bold ${
                  hud.health <= 30 ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {hud.health}/{hud.maxHealth}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className={`h-full transition-all duration-150 ${
                  hud.health <= 30 ? 'bg-red-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${(hud.health / hud.maxHealth) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Story / Radio Notification Banner */}
      {hud.radioBanner && (
        <div className="mx-auto mt-1 max-w-lg px-4">
          <div
            className={`rounded-xl border px-4 py-2.5 text-center shadow-lg ${
              hud.radioBanner.tone === 'alert'
                ? 'border-red-500/60 bg-zinc-950/92 text-red-200'
                : hud.radioBanner.tone === 'ally'
                  ? 'border-emerald-500/60 bg-zinc-950/92 text-emerald-200'
                  : 'border-amber-500/60 bg-zinc-950/92 text-amber-100'
            }`}
          >
            <p className="text-xs font-extrabold">{hud.radioBanner.speaker}</p>
            <p className="mt-0.5 text-xs leading-snug">{hud.radioBanner.text}</p>
          </div>
        </div>
      )}

      {/* CENTER RETICLE + HITMARKER + BIO-SCANNER + INTERACT PROMPT */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="relative flex items-center justify-center">
          {/* Dynamic Reticle */}
          <div
            className={`relative transition-transform duration-100 ${
              hud.isAds ? 'scale-75' : 'scale-100'
            }`}
          >
            <div className="h-1.5 w-1.5 rounded-full bg-white shadow" />
            <div className="absolute -top-3.5 left-1/2 h-2 w-0.5 -translate-x-1/2 bg-white/85" />
            <div className="absolute -bottom-3.5 left-1/2 h-2 w-0.5 -translate-x-1/2 bg-white/85" />
            <div className="absolute top-1/2 -left-3.5 h-0.5 w-2 -translate-y-1/2 bg-white/85" />
            <div className="absolute top-1/2 -right-3.5 h-0.5 w-2 -translate-y-1/2 bg-white/85" />
          </div>

          {/* Hitmarker X */}
          {hud.hitMarker !== 'none' && (
            <div
              className={`absolute h-7 w-7 rotate-45 ${
                hud.hitMarker === 'kill'
                  ? 'text-red-500'
                  : hud.hitMarker === 'headshot'
                    ? 'text-amber-400'
                    : 'text-white'
              }`}
            >
              <span className="absolute left-1/2 top-0 h-2.5 w-0.5 -translate-x-1/2 bg-current" />
              <span className="absolute left-1/2 bottom-0 h-2.5 w-0.5 -translate-x-1/2 bg-current" />
              <span className="absolute top-1/2 left-0 h-0.5 w-2.5 -translate-y-1/2 bg-current" />
              <span className="absolute top-1/2 right-0 h-0.5 w-2.5 -translate-y-1/2 bg-current" />
            </div>
          )}

          {/* Bio-Scanner Progress */}
          {hud.isScanning && (
            <div className="absolute top-10 w-44 rounded-lg border border-sky-500/70 bg-zinc-950/90 px-3 py-1.5 text-center">
              <p className="text-[11px] font-bold text-sky-300">
                {hud.scanTargetName
                  ? `جاري فحص: ${hud.scanTargetName}`
                  : 'وجّه المؤشر نحو زومبي للفحص'}
              </p>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-sky-400"
                  style={{ width: `${Math.round(hud.scanProgress * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Reload Bar */}
          {hud.isReloading && (
            <div className="absolute -top-12 w-32 rounded bg-zinc-950/90 px-2.5 py-1 text-center">
              <p className="text-[10px] font-bold text-amber-400">جاري التلقيم...</p>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Contextual Interact Prompt Button */}
      {hud.interactPrompt && (
        <div className="pointer-events-auto absolute bottom-28 left-1/2 z-20 -translate-x-1/2">
          <button
            type="button"
            onClick={onInteract}
            className="flex items-center gap-2 rounded-xl border border-amber-400 bg-zinc-950/95 px-5 py-2.5 text-sm font-extrabold text-amber-300 shadow-xl transition-transform active:scale-95"
          >
            <Hand className="h-4 w-4 text-amber-400" />
            <span>{hud.interactPrompt}</span>
            <span className="font-mono-num hidden rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300 sm:inline">
              E
            </span>
          </button>
        </div>
      )}

      {/* MOBILE CODM LEFT & RIGHT TOUCH CONTROLS */}
      {showTouchControls && (
        <>
          {/* Right-side in RTL: Virtual Movement Joystick (on physical Left side of screen for standard dual-thumb CODM!) */}
          <div
            onPointerDown={handleStickDown}
            onPointerMove={handleStickMove}
            onPointerUp={handleStickUp}
            onPointerCancel={handleStickUp}
            className="pointer-events-auto fixed bottom-7 left-6 z-20 flex h-32 w-32 items-center justify-center rounded-full border-2 border-zinc-500/50 bg-zinc-950/55"
            style={{ touchAction: 'none' }}
          >
            <div className="pointer-events-none absolute top-2 text-[9px] font-bold text-amber-400/80">
              ركض
            </div>
            <div
              className="pointer-events-none h-13 w-13 rounded-full border-2 border-amber-400/90 bg-zinc-800/90 shadow-lg"
              style={{
                transform: `translate(${stickOffset.x}px, ${stickOffset.y}px)`,
              }}
            />
          </div>

          {/* Right-Thumb Ergonomic CODM Action Cluster (Fixed physical Right side of screen) */}
          <div className="pointer-events-auto fixed bottom-6 right-5 z-20 flex items-end gap-3">
            {/* Inner Arc: Crouch, Jump, Bio-Scan, Grenade, Reload */}
            <div className="flex flex-col items-end gap-2.5">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onToggleCrouch}
                  className={`flex h-11 w-11 items-center justify-center rounded-full border text-xs font-bold active:scale-90 ${
                    hud.isCrouching
                      ? 'border-amber-400 bg-amber-500/30 text-amber-200'
                      : 'border-zinc-600 bg-zinc-950/80 text-zinc-200'
                  }`}
                  aria-label="انحناء"
                >
                  <ChevronDown className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={onJump}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-zinc-600 bg-zinc-950/80 text-zinc-200 active:scale-90"
                  aria-label="قفز"
                >
                  <ArrowUp className="h-5 w-5" />
                </button>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onPointerDown={() => onSetScanning(true)}
                  onPointerUp={() => onSetScanning(false)}
                  onPointerCancel={() => onSetScanning(false)}
                  className="flex h-12 w-12 items-center justify-center rounded-full border border-sky-500/70 bg-zinc-950/85 text-sky-300 active:scale-90"
                  aria-label="فحص الزومبي"
                >
                  <ScanSearch className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={onThrowGrenade}
                  disabled={hud.grenades <= 0}
                  className="relative flex h-12 w-12 items-center justify-center rounded-full border border-red-500/70 bg-zinc-950/85 text-red-300 disabled:opacity-40 active:scale-90"
                  aria-label="قنبلة متفرقة"
                >
                  <Bomb className="h-5 w-5" />
                  <span className="font-mono-num absolute -top-1 -right-1 rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">
                    {hud.grenades}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onReload}
                  className="flex h-12 w-12 items-center justify-center rounded-full border border-zinc-600 bg-zinc-950/85 text-zinc-200 active:scale-90"
                  aria-label="تعبئة"
                >
                  <RotateCw className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Primary Thumb Column: ADS Scope + Large CODM Fire Button */}
            <div className="flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={onToggleAds}
                className={`flex h-14 w-14 items-center justify-center rounded-full border-2 transition-transform active:scale-90 ${
                  hud.isAds
                    ? 'border-amber-400 bg-amber-500 text-zinc-950'
                    : 'border-zinc-500 bg-zinc-950/85 text-zinc-100'
                }`}
                aria-label="تصويب دقيق"
              >
                <Crosshair className="h-6 w-6" />
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSetFiring(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  onSetFiring(false);
                }}
                onPointerCancel={() => onSetFiring(false)}
                className="flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-amber-400 bg-amber-500/90 text-zinc-950 shadow-2xl active:scale-95"
                style={{ touchAction: 'none' }}
              >
                <Crosshair className="h-7 w-7 stroke-[2.5]" />
                <span className="text-[11px] font-black">إطلاق</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* BOTTOM-CENTER: CODM WEAPON BAR & AMMO READOUT */}
      <div className="pointer-events-auto fixed bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/90 px-3 py-1.5 shadow-xl">
        {/* Ammo Counter */}
        <div className="border-l border-zinc-800 pl-3 text-left">
          <div className="flex items-baseline gap-1">
            <span className="font-mono-num text-xl font-bold text-amber-400">
              {activeInv.mag}
            </span>
            <span className="font-mono-num text-xs text-zinc-400">
              / {activeInv.reserve}
            </span>
          </div>
          <p className="text-[10px] font-bold text-zinc-300">
            {activeInv.proUpgraded && activeSpec.proModName
              ? activeSpec.proModName
              : activeSpec.nameAr}
          </p>
        </div>

        {/* 3 Weapon Switch Slots */}
        {(['pistol', 'smg', 'ak47'] as WeaponId[]).map((id, index) => {
          const unlocked = hud.weapons[id].unlocked;
          const active = hud.activeWeapon === id;
          return (
            <button
              key={id}
              type="button"
              disabled={!unlocked}
              onClick={() => onSwitchWeapon(id)}
              className={`flex h-10 min-w-14 flex-col items-center justify-center rounded-lg border px-2 text-[11px] font-bold transition-colors ${
                active
                  ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                  : unlocked
                    ? 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500'
                    : 'border-zinc-800/60 bg-zinc-950 text-zinc-600'
              }`}
            >
              <span className="font-tactical">{WEAPON_SPECS[id].shortName}</span>
              <span className="font-mono-num text-[9px] opacity-70">
                {unlocked ? index + 1 : 'مقفل'}
              </span>
            </button>
          );
        })}

        {/* Medkit Quick Use */}
        <button
          type="button"
          onClick={onUseMedkit}
          disabled={hud.medkits <= 0 || hud.health >= hud.maxHealth}
          className="flex h-10 items-center gap-1 rounded-lg border border-emerald-600/60 bg-emerald-950/60 px-2.5 text-xs font-bold text-emerald-300 disabled:opacity-40"
          title="استخدام إسعافات أولية (H)"
        >
          <HeartPulse className="h-4 w-4" />
          <span className="font-mono-num">{hud.medkits}</span>
        </button>
      </div>
    </div>
  );
};
