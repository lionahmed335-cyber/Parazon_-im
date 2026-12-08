import React, { useEffect, useState } from 'react';
import { ChevronLeft, FastForward, Radio } from 'lucide-react';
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

const CHAMFER_BTN_CLIP =
  'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)';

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
      {/* Top Cinematic Letterbox Bar */}
      <div className="flex items-center justify-between bg-gradient-to-b from-black/90 via-black/65 to-transparent px-4 py-3 sm:px-8 sm:py-4">
        <div
          className="flex items-center gap-2.5 border border-zinc-700/80 bg-zinc-950/90 px-4 py-2 text-xs text-zinc-200"
          style={{ clipPath: CHAMFER_BTN_CLIP }}
        >
          <Radio className="h-3.5 w-3.5 text-amber-400" />
          <span className="font-bold">المشهد السينمائي</span>
          <span className="text-zinc-600">·</span>
          <span className="font-mono-num font-bold text-amber-400">
            {stepIndex + 1} / {STAGES_ORDER.length}
          </span>
        </div>

        <button
          type="button"
          onClick={onSkip}
          style={{ clipPath: CHAMFER_BTN_CLIP }}
          className="pointer-events-auto flex items-center gap-2 border border-zinc-600/80 bg-zinc-950/90 px-4 py-2 text-xs font-bold text-zinc-200 transition-colors hover:border-amber-400 hover:text-amber-300 active:scale-95"
        >
          <span>تخطي إلى منظور الشخص الأول</span>
          <FastForward className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Bottom Cinematic Subtitle Stage */}
      <div className="bg-gradient-to-t from-black/95 via-black/75 to-transparent px-4 pb-4 pt-10 sm:px-8 sm:pb-6">
        <div
          onClick={() => {
            if (isTyping) setRevealedCount(fullText.length);
          }}
          className="pointer-events-auto mx-auto w-full max-w-4xl border border-zinc-700/75 bg-zinc-950/90 p-5 shadow-2xl"
          style={{
            clipPath:
              'polygon(16px 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%, 0 16px)',
          }}
        >
          {/* Speaker Header */}
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/90 pb-2">
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-2.5 w-2.5 rotate-45"
                style={{ backgroundColor: dialogue.roleColor }}
                aria-hidden="true"
              />
              <span
                className="text-sm font-black tracking-wide sm:text-base"
                style={{ color: dialogue.roleColor }}
              >
                {dialogue.speaker}
              </span>
            </div>
            {dialogue.subtext && (
              <span className="text-xs font-semibold text-zinc-400">
                {dialogue.subtext}
              </span>
            )}
          </div>

          {/* Typewriter Cinematic Subtitle */}
          <p className="min-h-[3.5rem] text-base font-bold leading-relaxed text-zinc-100 sm:text-xl">
            {visibleText}
            {isTyping && (
              <span className="mr-1 inline-block h-4 w-1.5 bg-amber-400 align-middle" />
            )}
          </p>

          {/* Progress & Chamfered CTA */}
          <div className="mt-4 flex items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-1.5">
              {STAGES_ORDER.map((s, idx) => (
                <span
                  key={s}
                  className={`h-1.5 transition-all duration-300 ${
                    idx < stepIndex
                      ? 'w-5 bg-amber-500/80'
                      : idx === stepIndex
                        ? 'w-9 bg-amber-400'
                        : 'w-3 bg-zinc-800'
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
              style={{ clipPath: CHAMFER_BTN_CLIP }}
              className="flex items-center gap-2 bg-gradient-to-l from-amber-500 to-orange-500 px-6 py-2.5 text-sm font-black text-zinc-950 shadow-lg transition-transform hover:brightness-110 active:scale-95"
            >
              <span>{dialogue.actionLabel || 'التالي'}</span>
              <ChevronLeft className="h-4 w-4 stroke-[2.75]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
