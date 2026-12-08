/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { EndModal } from './components/EndModal';
import { IntroOverlay } from './components/IntroOverlay';
import { MobileTouchHUD } from './components/MobileTouchHUD';
import { TitleScreen } from './components/TitleScreen';
import { Sector51Engine } from './game/engine';
import { HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  introStage: 'waking_memory',
  introDialogue: null,
  introCanAdvance: true,
  health: 100,
  maxHealth: 100,
  armor: 0,
  maxArmor: 0,
  armorTier: 'none',
  currentFloor: 1,
  activeWeapon: 'pistol',
  weapons: {
    pistol: { unlocked: true, mag: 15, reserve: 75, proUpgraded: false },
    smg: { unlocked: false, mag: 32, reserve: 96, proUpgraded: false },
    ak47: { unlocked: false, mag: 30, reserve: 90, proUpgraded: false },
  },
  grenades: 1,
  medkits: 1,
  hasKeycard: false,
  hasAntidote: false,
  antidoteInjected: false,
  karimSacrificed: false,
  samiSacrificed: false,
  commanderBuffed: false,
  isReloading: false,
  reloadProgress: 0,
  isAds: false,
  isCrouching: false,
  isScanning: false,
  scanProgress: 0,
  scanTargetName: null,
  objectiveTitle: '',
  objectiveDetail: '',
  interactPrompt: null,
  hitMarker: 'none',
  damageFlash: 0,
  radioBanner: null,
  hiddenMissions: {
    samiFilesFound: 0,
    samiFilesTotal: 3,
    zombiesScanned: [],
    armoryCageUnlocked: false,
  },
  discoveredLogs: [],
  kills: 0,
  headshots: 0,
  radarBlips: [],
  playerYaw: 0,
  survivalTime: 0,
  pointerLocked: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Sector51Engine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [showTouchControls, setShowTouchControls] = useState(() => {
    if (typeof window === 'undefined') return true;
    return (
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches ||
      window.innerWidth <= 1280
    );
  });

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new Sector51Engine(mountRef.current, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.setMuted(next);
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-zinc-950">
      {/* Isolated WebGL Mount Container — never torn down on React state updates */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {hud.phase === 'title' && (
        <TitleScreen
          muted={muted}
          onToggleMute={handleToggleMute}
          onStartStory={() => engineRef.current?.startStory(false)}
          onStartDirectFps={() => engineRef.current?.startStory(true)}
        />
      )}

      {hud.phase === 'intro' && (
        <IntroOverlay
          stage={hud.introStage}
          dialogue={hud.introDialogue}
          onAdvance={() => engineRef.current?.advanceIntro()}
          onSkip={() => engineRef.current?.startStory(true)}
        />
      )}

      {hud.phase === 'playing' && (
        <MobileTouchHUD
          hud={hud}
          muted={muted}
          showTouchControls={showTouchControls}
          onToggleTouchControls={() => setShowTouchControls((v) => !v)}
          onToggleMute={handleToggleMute}
          onPause={() => engineRef.current?.togglePause()}
          onTouchMove={(x, y, sprint) =>
            engineRef.current?.setTouchMove(x, y, sprint)
          }
          onLookDelta={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
          onSetFiring={(f) => engineRef.current?.setFiring(f)}
          onToggleAds={() => engineRef.current?.toggleAds()}
          onReload={() => engineRef.current?.reload()}
          onThrowGrenade={() => engineRef.current?.throwGrenade()}
          onUseMedkit={() => engineRef.current?.useMedkit()}
          onInteract={() => engineRef.current?.interact()}
          onSetScanning={(a) => engineRef.current?.setScanning(a)}
          onSwitchWeapon={(id) => engineRef.current?.switchWeapon(id)}
          onJump={() => engineRef.current?.jump()}
          onToggleCrouch={() => engineRef.current?.toggleCrouch()}
        />
      )}

      {(hud.phase === 'paused' ||
        hud.phase === 'victory' ||
        hud.phase === 'gameover') && (
        <EndModal
          hud={hud}
          onResume={() => engineRef.current?.togglePause()}
          onRestart={() => engineRef.current?.startStory(false)}
          onBackTitle={() => window.location.reload()}
        />
      )}
    </main>
  );
}
