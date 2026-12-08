import React, { useEffect, useState } from 'react';
import { ChevronLeft, FastForward } from 'lucide-react';
import { IntroStage, StoryDialogue } from '../game/types';

interface IntroOverlayProps {
  stage: IntroStage;
  dialogue: StoryDialogue | null;
  onAdvance: () => void;
  onSkip: () => void;
}

const STAGES_ORDER: IntroStage[] = [
  'waking_memory',
  'gunshot_alert',
  'corridor_attack',
  'search_under_bed',
  'karim_room_shock',
  'staircase_zombie',
];

export const IntroOverlay: React.FC<IntroOverlayProps> = ({
  stage,
  dialogue,
  onAdvance,
  onSkip,
}) => {
  const [revealedCount, setRevealedCount] = useState(0);
  const fullText = dialogue?.text ?? '';

  useEffect(() => {
    setRevealedCount(0);
    if (!fullText) return;
    const id = window.setInterval(() => {
      setRevealedCount((prev) => {
        if (prev >= fullText.length) {
          window.clearInterval(id);
          return prev;
        }
        return prev + 2;
      });
    }, 18);
    return () => window.clearInterval(id);
  }, [stage, fullText]);

  if (!dialogue) return null;
  const stepIndex = Math.max(0, STAGES_ORDER.indexOf(stage));
  const isTyping = revealedCount < fullText.length;
  const visibleText = fullText.slice(0, revealedCount);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Top 2.39:1 Widescreen Cinema Letterbox Bar + Location Lower-Third */}
      <div className="bg-black">
        <div className="flex h-12 items-center justify-between px-5 sm:h-14 sm:px-10">
          <div className="flex items-center gap-3 text-xs tracking-wide text-zinc-300">
            <span className="font-tactical font-bold text-amber-400">
              قطاع 51
            </span>
            <span className="text-zinc-600" aria-hidden="true">
              ·
            </span>
            <span className="font-mono-num text-zinc-400">
              {stepIndex + 1} / {STAGES_ORDER.length}
            </span>
            {dialogue.subtext && (
              <>
                <span className="hidden text-zinc-600 sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden text-zinc-400 sm:inline">
                  {dialogue.subtext}
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onSkip}
            className="pointer-events-auto flex items-center gap-2 border-b border-zinc-700/80 pb-0.5 text-xs font-bold text-zinc-300 transition-colors hover:border-amber-400 hover:text-amber-300 active:scale-95"
          >
            <span>تخطي إلى منظور الشخص الأول</span>
            <FastForward className="h-3.5 w-3.5" />
          </button>
        </div>
        {/* Subtle fade below top bar */}
        <div className="h-5 bg-gradient-to-b from-black/80 to-transparent" />
      </div>

      {/* Pure Film Subtitles (No Box / No Card — Cinema Scrim + Crisp Drop Shadow) */}
      <div
        onClick={() => {
          if (isTyping) {
            setRevealedCount(fullText.length);
          } else {
            onAdvance();
          }
        }}
        className="pointer-events-auto cursor-pointer bg-gradient-to-t from-black via-black/85 to-transparent px-6 pb-4 pt-20 sm:px-12 sm:pb-6"
      >
        <div className="mx-auto max-w-4xl text-center">
          {/* Speaker Credit Hairline */}
          <div className="mb-2 flex items-center justify-center gap-3">
            <span className="h-px w-8 bg-zinc-600/80" aria-hidden="true" />
            <span
              className="text-xs font-black tracking-widest sm:text-sm"
              style={{
                color: dialogue.roleColor,
                textShadow: '0 2px 8px rgba(0,0,0,0.95)',
              }}
            >
              {dialogue.speaker}
            </span>
            <span className="h-px w-8 bg-zinc-600/80" aria-hidden="true" />
          </div>

          {/* Pure Film Subtitle Text */}
          <p
            className="mx-auto min-h-[3.75rem] max-w-3xl text-lg font-bold leading-relaxed text-zinc-50 sm:text-2xl sm:leading-relaxed"
            style={{
              textShadow:
                '0 2px 12px rgba(0,0,0,0.98), 0 1px 3px rgba(0,0,0,1), 0 0 24px rgba(0,0,0,0.85)',
            }}
          >
            {visibleText}
            {isTyping && (
              <span className="mr-1 inline-block h-5 w-1 bg-amber-400 align-middle" />
            )}
          </p>

          {/* Bottom Letterbox Action & Minimalist Film Timeline */}
          <div className="mt-5 flex items-center justify-between gap-4 border-t border-zinc-800/70 pt-3">
            <div className="flex items-center gap-1.5">
              {STAGES_ORDER.map((s, idx) => (
                <span
                  key={s}
                  className={`h-1 transition-all duration-300 ${
                    idx < stepIndex
                      ? 'w-5 bg-amber-500/75'
                      : idx === stepIndex
                        ? 'w-10 bg-amber-400'
                        : 'w-3 bg-zinc-700'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (isTyping) {
                  setRevealedCount(fullText.length);
                } else {
                  onAdvance();
                }
              }}
              style={{
                clipPath:
                  'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)',
              }}
              className="flex items-center gap-2 border border-amber-300/60 bg-gradient-to-l from-amber-500 to-orange-500 px-6 py-2 text-sm font-black text-zinc-950 shadow-xl transition-transform hover:brightness-110 active:scale-95"
            >
              <span>{dialogue.actionLabel || 'متابعة المشهد'}</span>
              <ChevronLeft className="h-4 w-4 stroke-[2.75]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
