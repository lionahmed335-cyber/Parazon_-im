import React from 'react';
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
  if (!dialogue) return null;
  const stepIndex = Math.max(0, STAGES_ORDER.indexOf(stage));

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 md:p-8">
      {/* Top Cinematic Letterbox Bar */}
      <div className="flex items-center justify-between">
        <div className="rounded-lg border border-zinc-800 bg-zinc-950/85 px-4 py-2 text-xs text-zinc-300">
          <span>مقدمة القصة ثلاثية الأبعاد</span>
          <span className="mx-2 text-zinc-600">·</span>
          <span className="font-mono-num text-amber-400">
            {stepIndex + 1} / {STAGES_ORDER.length}
          </span>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950/90 px-3.5 py-2 text-xs font-bold text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white"
        >
          <span>تخطي إلى منظور الشخص الأول</span>
          <FastForward className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Bottom Cinematic Subtitle Card */}
      <div className="mx-auto w-full max-w-3xl">
        <div className="pointer-events-auto rounded-xl border border-zinc-700/80 bg-zinc-950/92 p-5 shadow-2xl">
          <div className="mb-2 flex items-center justify-between gap-4">
            <span
              className="text-sm font-extrabold"
              style={{ color: dialogue.roleColor }}
            >
              {dialogue.speaker}
            </span>
            {dialogue.subtext && (
              <span className="text-xs text-zinc-400">{dialogue.subtext}</span>
            )}
          </div>

          <p className="text-base font-medium leading-relaxed text-zinc-100 md:text-lg">
            {dialogue.text}
          </p>

          <div className="mt-4 flex items-center justify-between border-t border-zinc-800 pt-3">
            <div className="flex items-center gap-1.5">
              {STAGES_ORDER.map((s, idx) => (
                <span
                  key={s}
                  className={`h-1.5 rounded-sm transition-all ${
                    idx <= stepIndex ? 'w-6 bg-amber-500' : 'w-3 bg-zinc-800'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={onAdvance}
              className="flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-extrabold text-zinc-950 transition-transform hover:bg-amber-400 active:scale-95"
            >
              <span>{dialogue.actionLabel || 'التالي'}</span>
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
