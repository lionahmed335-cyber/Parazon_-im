import React, { useRef, useState } from 'react';
import {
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

const CHAMFER_PANEL =
  'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)';
const OCTAGON_CLIP =
  'polygon(28% 0, 72% 0, 100% 28%, 100% 72%, 72% 100%, 28% 100%, 0 72%, 0 28%)';
const HEX_CLIP =
  'polygon(50% 0, 96% 24%, 96% 76%, 50% 100%, 4% 76%, 4% 24%)';

const WeaponSilhouette: React.FC<{ id: WeaponId }> = ({ id }) => {
  if (id === 'pistol') {
    return (
      <svg width="26" height="14" viewBox="0 0 36 20" fill="currentColor" aria-hidden="true">
        <path d="M4 4h26v5H16l-2 9H8l2-9H4V4zm27 1h2v3h-2V5z" />
      </svg>
    );
  }
  if (id === 'smg') {
    return (
      <svg width="32" height="14" viewBox="0 0 46 20" fill="currentColor" aria-hidden="true">
        <path d="M2 6h28v4h12v2H30v1h-6l-2 6h-4l2-6h-7l-2 5H7l2-5H2V6zm13-3h7v2h-7V3z" />
      </svg>
    );
  }
  return (
    <svg width="36" height="14" viewBox="0 0 54 20" fill="currentColor" aria-hidden="true">
      <path d="M1 8l9-2h22v2h18v2H32v2h-6c0 3 2 6 4 7l-4 1c-3-2-5-5-5-8h-7l-2 5H8l2-5H1V8zm20-4h4v2h-4V4z" />
    </svg>
  );
};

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
  const [isSprintingStick, setIsSprintingStick] = useState(false);
  const [isFirePressed, setIsFirePressed] = useState(false);
  const stickPointerId = useRef<number | null>(null);
  const stickCenter = useRef({ x: 0, y: 0 });

  const lookPointerId = useRef<number | null>(null);
  const lastLook = useRef({ x: 0, y: 0 });

  const firePointerId = useRef<number | null>(null);
  const lastFirePos = useRef({ x: 0, y: 0 });

  const activeSpec = WEAPON_SPECS[hud.activeWeapon];
  const activeInv = hud.weapons[hud.activeWeapon];
  const armorSpec = ARMOR_SPECS[hud.armorTier];

  // Physical Left Virtual Joystick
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
    setIsSprintingStick(false);
    onTouchMove(0, 0, false);
  };

  const updateStick = (cx: number, cy: number) => {
    const maxR = 48;
    let dx = cx - stickCenter.current.x;
    let dy = cy - stickCenter.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setStickOffset({ x: dx, y: dy });
    const normX = dx / maxR;
    const normY = -dy / maxR;
    const sprint = normY > 0.76;
    setIsSprintingStick(sprint);
    onTouchMove(normX, normY, sprint);
  };

  // Physical RIGHT Half Camera Look Surface Handlers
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

  // Fire Button with Drag-to-Aim Support
  const handleFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    firePointerId.current = e.pointerId;
    lastFirePos.current = { x: e.clientX, y: e.clientY };
    setIsFirePressed(true);
    onSetFiring(true);
  };

  const handleFireMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (firePointerId.current !== e.pointerId) return;
    const dx = e.clientX - lastFirePos.current.x;
    const dy = e.clientY - lastFirePos.current.y;
    lastFirePos.current = { x: e.clientX, y: e.clientY };
    onLookDelta(dx, dy);
  };

  const handleFireUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (firePointerId.current === e.pointerId) {
      firePointerId.current = null;
    }
    setIsFirePressed(false);
    onSetFiring(false);
  };

  const reloadStroke = 2 * Math.PI * 22;
  const scanStroke = 2 * Math.PI * 22;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {/* Damage Red Edge Vignette */}
      {hud.damageFlash > 0.02 && (
        <div
          className="pointer-events-none absolute inset-0 border-[18px] border-red-600/80 transition-opacity"
          style={{ opacity: hud.damageFlash * 0.75 }}
        />
      )}

      {/* PHYSICAL TOUCH LAYER (dir="ltr" locks Left=Move, Right=Camera Look + Combat for Lenovo Tab M10 3rd Gen!) */}
      {showTouchControls && (
        <div dir="ltr" className="pointer-events-none absolute inset-0">
          {/* RIGHT HALF OF SCREEN: Full Touch-Drag Camera Look Zone */}
          <div
            onPointerDown={handleLookDown}
            onPointerMove={handleLookMove}
            onPointerUp={handleLookUp}
            onPointerCancel={handleLookUp}
            className="pointer-events-auto absolute inset-y-0 right-0 w-1/2"
            style={{ touchAction: 'none' }}
          />

          {/* PHYSICAL LEFT: Precision Metallic Radar Joystick */}
          <div
            onPointerDown={handleStickDown}
            onPointerMove={handleStickMove}
            onPointerUp={handleStickUp}
            onPointerCancel={handleStickUp}
            className={`pointer-events-auto fixed bottom-6 left-6 z-20 flex h-36 w-36 items-center justify-center rounded-full border-2 shadow-2xl transition-colors md:bottom-8 md:left-8 ${
              isSprintingStick
                ? 'border-amber-400/85 bg-zinc-950/75'
                : 'border-zinc-500/55 bg-zinc-950/65'
            }`}
            style={{ touchAction: 'none' }}
          >
            <div className="pointer-events-none absolute inset-2 rounded-full border border-dashed border-zinc-600/55" />
            <div className="pointer-events-none absolute top-1.5 bottom-1.5 w-px bg-zinc-700/35" />
            <div className="pointer-events-none absolute left-1.5 right-1.5 h-px bg-zinc-700/35" />

            <div
              className={`pointer-events-none absolute top-2 px-2 py-0.5 text-[10px] font-black tracking-wide ${
                isSprintingStick ? 'text-amber-300' : 'text-zinc-400'
              }`}
            >
              ركض
            </div>

            {/* Metallic Octagon Thumb Knob */}
            <div
              className="pointer-events-none flex h-14 w-14 items-center justify-center bg-gradient-to-b from-amber-300 to-amber-600 p-[2px] shadow-xl"
              style={{
                clipPath: OCTAGON_CLIP,
                transform: `translate(${stickOffset.x}px, ${stickOffset.y}px)`,
              }}
            >
              <div
                className="flex h-full w-full items-center justify-center bg-gradient-to-b from-zinc-700 to-zinc-950"
                style={{ clipPath: OCTAGON_CLIP }}
              >
                <div className="h-3 w-3 rotate-45 bg-amber-400" />
              </div>
            </div>
          </div>

          {/* PHYSICAL RIGHT: Lenovo Tab M10 Curved CODM Metallic Combat Cluster */}
          <div className="pointer-events-auto fixed bottom-6 right-5 z-20 flex items-end gap-3.5 md:bottom-8 md:right-8">
            {/* Inner Tactical Arc: Posture + Bio-Scan + Frag Grenade + Reload */}
            <div className="flex flex-col items-end gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className={`p-[1.5px] shadow-lg ${
                    hud.isCrouching
                      ? 'bg-gradient-to-b from-amber-300 to-orange-600'
                      : 'bg-gradient-to-b from-zinc-400/70 to-zinc-800'
                  }`}
                  style={{ clipPath: OCTAGON_CLIP }}
                >
                  <button
                    type="button"
                    onClick={onToggleCrouch}
                    style={{ clipPath: OCTAGON_CLIP }}
                    className={`flex h-12 w-12 items-center justify-center transition-transform active:scale-90 ${
                      hud.isCrouching
                        ? 'bg-amber-950/90 text-amber-300'
                        : 'bg-gradient-to-b from-zinc-800 to-zinc-950 text-zinc-200'
                    }`}
                    aria-label="انحناء"
                  >
                    <ChevronDown className="h-5 w-5" />
                  </button>
                </div>

                <div
                  className="bg-gradient-to-b from-zinc-400/70 to-zinc-800 p-[1.5px] shadow-lg"
                  style={{ clipPath: OCTAGON_CLIP }}
                >
                  <button
                    type="button"
                    onClick={onJump}
                    style={{ clipPath: OCTAGON_CLIP }}
                    className="flex h-12 w-12 items-center justify-center bg-gradient-to-b from-zinc-800 to-zinc-950 text-zinc-200 transition-transform active:scale-90"
                    aria-label="قفز"
                  >
                    <ArrowUp className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {/* Bio-Scanner with Live Progress Ring */}
                <div className="relative">
                  <div
                    className={`p-[1.5px] shadow-lg ${
                      hud.isScanning
                        ? 'bg-gradient-to-b from-sky-300 to-cyan-600'
                        : 'bg-gradient-to-b from-sky-500/70 to-zinc-800'
                    }`}
                    style={{ clipPath: OCTAGON_CLIP }}
                  >
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onSetScanning(true);
                      }}
                      onPointerUp={() => onSetScanning(false)}
                      onPointerCancel={() => onSetScanning(false)}
                      style={{ clipPath: OCTAGON_CLIP }}
                      className={`relative flex h-13 w-13 items-center justify-center transition-transform active:scale-90 ${
                        hud.isScanning
                          ? 'bg-sky-950/90 text-sky-200'
                          : 'bg-gradient-to-b from-zinc-800 to-zinc-950 text-sky-300'
                      }`}
                      aria-label="فحص الزومبي"
                    >
                      <ScanSearch className="h-5 w-5" />
                    </button>
                  </div>
                  {hud.isScanning && (
                    <svg className="pointer-events-none absolute -inset-0.5 h-14 w-14 -rotate-90" viewBox="0 0 52 52">
                      <circle
                        cx="26"
                        cy="26"
                        r="22"
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="2.5"
                        strokeDasharray={scanStroke}
                        strokeDashoffset={scanStroke * (1 - hud.scanProgress)}
                      />
                    </svg>
                  )}
                </div>

                {/* Frag Grenade Metallic Octagon */}
                <div className="relative">
                  <div
                    className="bg-gradient-to-b from-red-400/80 to-red-900 p-[1.5px] shadow-lg"
                    style={{ clipPath: OCTAGON_CLIP }}
                  >
                    <button
                      type="button"
                      onClick={onThrowGrenade}
                      disabled={hud.grenades <= 0}
                      style={{ clipPath: OCTAGON_CLIP }}
                      className="flex h-13 w-13 items-center justify-center bg-gradient-to-b from-zinc-800 to-zinc-950 text-red-300 transition-transform disabled:opacity-40 active:scale-90"
                      aria-label="قنبلة متفرقة"
                    >
                      <Bomb className="h-5 w-5" />
                    </button>
                  </div>
                  <span className="font-mono-num pointer-events-none absolute -top-1.5 -right-1.5 border border-red-400/60 bg-red-600 px-1.5 py-0.5 text-[10px] font-black text-white shadow">
                    {hud.grenades}
                  </span>
                </div>

                {/* Reload Button with Radial Progress Ring */}
                <div className="relative">
                  <div
                    className={`p-[1.5px] shadow-lg ${
                      hud.isReloading
                        ? 'bg-gradient-to-b from-amber-300 to-orange-600'
                        : 'bg-gradient-to-b from-zinc-400/80 to-zinc-800'
                    }`}
                    style={{ clipPath: OCTAGON_CLIP }}
                  >
                    <button
                      type="button"
                      onClick={onReload}
                      style={{ clipPath: OCTAGON_CLIP }}
                      className="flex h-13 w-13 items-center justify-center bg-gradient-to-b from-zinc-800 to-zinc-950 text-zinc-100 transition-transform active:scale-90"
                      aria-label="تعبئة"
                    >
                      <RotateCw className={`h-5 w-5 ${hud.isReloading ? 'text-amber-400' : ''}`} />
                    </button>
                  </div>
                  {hud.isReloading && (
                    <svg className="pointer-events-none absolute -inset-0.5 h-14 w-14 -rotate-90" viewBox="0 0 52 52">
                      <circle
                        cx="26"
                        cy="26"
                        r="22"
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="2.5"
                        strokeDasharray={reloadStroke}
                        strokeDashoffset={reloadStroke * (1 - hud.reloadProgress)}
                      />
                    </svg>
                  )}
                </div>
              </div>
            </div>

            {/* Primary Thumb Column: Double-Rim ADS Scope + Hexagonal Metallic Fire Trigger */}
            <div className="flex flex-col items-center gap-3.5">
              <div
                className={`p-[2px] shadow-xl ${
                  hud.isAds
                    ? 'bg-gradient-to-b from-amber-200 via-amber-400 to-orange-600'
                    : 'bg-gradient-to-b from-zinc-300/80 to-zinc-700'
                }`}
                style={{ clipPath: OCTAGON_CLIP }}
              >
                <button
                  type="button"
                  onClick={onToggleAds}
                  style={{ clipPath: OCTAGON_CLIP }}
                  className={`flex h-15 w-15 items-center justify-center transition-transform active:scale-90 ${
                    hud.isAds
                      ? 'bg-gradient-to-b from-amber-400 to-orange-500 text-zinc-950'
                      : 'bg-gradient-to-b from-zinc-800 to-zinc-950 text-zinc-100'
                  }`}
                  aria-label="تصويب دقيق"
                >
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="7" stroke="currentColor" strokeWidth="2" />
                    <path
                      d="M12 2V6M12 18V22M2 12H6M18 12H22"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                    <circle cx="12" cy="12" r="1.5" fill="currentColor" />
                  </svg>
                </button>
              </div>

              {/* Double-Beveled Hexagonal Tactical Fire Button */}
              <div
                className={`p-[2.5px] shadow-2xl transition-transform ${
                  isFirePressed
                    ? 'scale-95 bg-gradient-to-b from-yellow-200 via-amber-400 to-red-600'
                    : 'bg-gradient-to-b from-amber-200 via-amber-500 to-orange-700'
                }`}
                style={{ clipPath: HEX_CLIP }}
              >
                <button
                  type="button"
                  onPointerDown={handleFireDown}
                  onPointerMove={handleFireMove}
                  onPointerUp={handleFireUp}
                  onPointerCancel={handleFireUp}
                  style={{ clipPath: HEX_CLIP, touchAction: 'none' }}
                  className={`flex h-22 w-22 flex-col items-center justify-center transition-colors ${
                    isFirePressed
                      ? 'bg-gradient-to-b from-orange-400 via-red-500 to-red-700 text-white'
                      : 'bg-gradient-to-b from-amber-400 via-amber-500 to-orange-600 text-zinc-950'
                  }`}
                  aria-label="إطلاق النار"
                >
                  <svg width="30" height="30" viewBox="0 0 28 28" fill="none">
                    <circle cx="14" cy="14" r="9" stroke="currentColor" strokeWidth="2.2" />
                    <path
                      d="M14 2V8M14 20V26M2 14H8M20 14H26"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    <circle cx="14" cy="14" r="2.5" fill="currentColor" />
                  </svg>
                  <span className="mt-0.5 text-[11px] font-black">إطلاق</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TOP BAR CLUSTER: Minimap + Mission (Right in RTL) & Controls + Health/Armor (Left in RTL) */}
      <div className="relative z-10 flex items-start justify-between p-3 sm:p-4">
        <div className="flex items-start gap-3">
          {/* CODM-style Tactical Chamfered Radar */}
          <div
            className="relative h-24 w-24 overflow-hidden border border-zinc-600/80 bg-zinc-950/90 shadow-lg sm:h-28 sm:w-28"
            style={{ clipPath: CHAMFER_PANEL }}
          >
            <div className="absolute inset-0 border border-zinc-800/70" />
            <div className="absolute top-1/2 left-0 right-0 h-px bg-zinc-800/80" />
            <div className="absolute left-1/2 top-0 bottom-0 w-px bg-zinc-800/80" />
            <div
              className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-sky-400"
              aria-hidden="true"
            />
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
            <div className="font-mono-num absolute bottom-1 right-2 bg-zinc-900/95 px-1.5 text-[10px] font-bold text-amber-400">
              ط{hud.currentFloor}
            </div>
          </div>

          <div
            className="hidden max-w-xs border border-zinc-700/80 bg-zinc-950/90 px-4 py-2.5 sm:block"
            style={{ clipPath: CHAMFER_PANEL }}
          >
            <p className="text-xs font-black text-amber-400">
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
              style={{ clipPath: CHAMFER_PANEL }}
              className={`flex h-9 items-center gap-1.5 border px-3 text-xs font-bold transition-colors ${
                showTouchControls
                  ? 'border-amber-500/80 bg-amber-500/20 text-amber-300'
                  : 'border-zinc-700 bg-zinc-950/90 text-zinc-300'
              }`}
            >
              <Smartphone className="h-4 w-4" />
              <span className="hidden sm:inline">تحكم التابلت</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              style={{ clipPath: CHAMFER_PANEL }}
              aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              className="flex h-9 w-9 items-center justify-center border border-zinc-700 bg-zinc-950/90 text-zinc-200 hover:text-amber-400"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onPause}
              style={{ clipPath: CHAMFER_PANEL }}
              aria-label="إيقاف مؤقت"
              className="flex h-9 w-9 items-center justify-center border border-zinc-700 bg-zinc-950/90 text-zinc-200 hover:text-amber-400"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          <div
            className="w-52 border border-zinc-700/80 bg-zinc-950/90 p-3 sm:w-60"
            style={{ clipPath: CHAMFER_PANEL }}
          >
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1 font-bold" style={{ color: armorSpec.colorHex }}>
                <Shield className="h-3.5 w-3.5" />
                <span>{armorSpec.nameAr}</span>
              </span>
              <span className="font-mono-num font-bold text-zinc-200">
                {hud.armor}/{hud.maxArmor}
              </span>
            </div>
            <div className="mb-2 h-1.5 w-full overflow-hidden bg-zinc-800">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${hud.maxArmor > 0 ? (hud.armor / hud.maxArmor) * 100 : 0}%`,
                  backgroundColor: armorSpec.colorHex,
                }}
              />
            </div>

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
            <div className="h-2 w-full overflow-hidden bg-zinc-800">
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
            style={{ clipPath: CHAMFER_PANEL }}
            className={`border px-5 py-2.5 text-center shadow-lg ${
              hud.radioBanner.tone === 'alert'
                ? 'border-red-500/70 bg-zinc-950/92 text-red-200'
                : hud.radioBanner.tone === 'ally'
                  ? 'border-emerald-500/70 bg-zinc-950/92 text-emerald-200'
                  : 'border-amber-500/70 bg-zinc-950/92 text-amber-100'
            }`}
          >
            <p className="text-xs font-black">{hud.radioBanner.speaker}</p>
            <p className="mt-0.5 text-xs leading-snug">{hud.radioBanner.text}</p>
          </div>
        </div>
      )}

      {/* CENTER RETICLE + HITMARKER + BIO-SCANNER + INTERACT PROMPT */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="relative flex items-center justify-center">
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

          {hud.isScanning && (
            <div
              className="absolute top-10 w-48 border border-sky-500/80 bg-zinc-950/92 px-3 py-1.5 text-center"
              style={{ clipPath: CHAMFER_PANEL }}
            >
              <p className="text-[11px] font-bold text-sky-300">
                {hud.scanTargetName
                  ? `جاري فحص: ${hud.scanTargetName}`
                  : 'وجّه المؤشر نحو زومبي للفحص'}
              </p>
              <div className="mt-1 h-1.5 w-full overflow-hidden bg-zinc-800">
                <div
                  className="h-full bg-sky-400"
                  style={{ width: `${Math.round(hud.scanProgress * 100)}%` }}
                />
              </div>
            </div>
          )}

          {hud.isReloading && (
            <div className="absolute -top-12 w-32 bg-zinc-950/90 px-2.5 py-1 text-center">
              <p className="text-[10px] font-bold text-amber-400">جاري التلقيم...</p>
              <div className="mt-1 h-1 w-full overflow-hidden bg-zinc-800">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Contextual Interact Prompt */}
      {hud.interactPrompt && (
        <div className="pointer-events-auto absolute bottom-24 left-1/2 z-20 -translate-x-1/2">
          <div
            className="bg-gradient-to-b from-amber-300 to-orange-600 p-[1.5px] shadow-2xl"
            style={{ clipPath: CHAMFER_PANEL }}
          >
            <button
              type="button"
              onClick={onInteract}
              style={{ clipPath: CHAMFER_PANEL }}
              className="flex items-center gap-2 bg-zinc-950 px-6 py-2.5 text-sm font-black text-amber-300 transition-transform active:scale-95"
            >
              <Hand className="h-4 w-4 text-amber-400" />
              <span>{hud.interactPrompt}</span>
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER: CODM CHAMFERED WEAPON SILHOUETTE DOCK */}
      <div
        className="pointer-events-auto fixed bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 border border-zinc-600/80 bg-zinc-950/94 px-3.5 py-1.5 shadow-2xl"
        style={{ clipPath: CHAMFER_PANEL }}
      >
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

        {(['pistol', 'smg', 'ak47'] as WeaponId[]).map((id) => {
          const unlocked = hud.weapons[id].unlocked;
          const active = hud.activeWeapon === id;
          return (
            <button
              key={id}
              type="button"
              disabled={!unlocked}
              onClick={() => onSwitchWeapon(id)}
              style={{ clipPath: CHAMFER_PANEL }}
              className={`flex h-11 min-w-16 flex-col items-center justify-center border px-2.5 text-[10px] font-bold transition-colors ${
                active
                  ? 'border-amber-400 bg-gradient-to-b from-amber-500/30 to-amber-950/50 text-amber-300'
                  : unlocked
                    ? 'border-zinc-700 bg-gradient-to-b from-zinc-800 to-zinc-950 text-zinc-300 hover:border-zinc-500'
                    : 'border-zinc-800/60 bg-zinc-950 text-zinc-600'
              }`}
            >
              <WeaponSilhouette id={id} />
              <span className="font-tactical mt-0.5 text-[9px]">
                {unlocked ? WEAPON_SPECS[id].shortName : 'مقفل'}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onUseMedkit}
          disabled={hud.medkits <= 0 || hud.health >= hud.maxHealth}
          style={{ clipPath: CHAMFER_PANEL }}
          className="flex h-11 items-center gap-1 border border-emerald-500/75 bg-gradient-to-b from-emerald-900/70 to-emerald-950 px-3 text-xs font-bold text-emerald-300 disabled:opacity-40"
          title="استخدام إسعافات أولية (H)"
        >
          <HeartPulse className="h-4 w-4" />
          <span className="font-mono-num">{hud.medkits}</span>
        </button>
      </div>
    </div>
  );
};
