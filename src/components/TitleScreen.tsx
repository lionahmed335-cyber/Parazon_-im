import React from 'react';
import { Volume2, VolumeX, Play, Crosshair } from 'lucide-react';

interface TitleScreenProps {
  muted: boolean;
  onToggleMute: () => void;
  onStartStory: () => void;
  onStartDirectFps: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  muted,
  onToggleMute,
  onStartStory,
  onStartDirectFps,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden bg-zinc-950">
      {/* Generated Area 51 Key Art Backdrop with Measured Scrim */}
      <img
        src="/src/assets/images/sector51_title_art_1796756610591.jpg"
        alt="منشأة المنطقة 51 المحصنة ليلاً"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover opacity-80"
      />
      <div className="absolute inset-0 bg-gradient-to-l from-zinc-950 via-zinc-950/75 to-zinc-950/30" />
      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-transparent to-zinc-950/60" />

      {/* Minimal Top Bar */}
      <div className="relative z-10 flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3 text-xs tracking-wider text-zinc-400">
          <span>المنطقة 51</span>
          <span aria-hidden="true">·</span>
          <span>4 طوابق محصنة</span>
          <span aria-hidden="true">·</span>
          <span>منظور الشخص الأول ثلاثي الأبعاد</span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-700/80 bg-zinc-900/90 text-zinc-200 transition-colors hover:border-amber-500/70 hover:text-amber-400"
        >
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
      </div>

      {/* Main Title Lockup over right-side calm negative space */}
      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-6 md:px-12">
        <div className="max-w-xl space-y-6">
          {/* Bespoke Inline SVG Biohazard & Perimeter Crest */}
          <div className="flex items-center gap-4">
            <svg
              width="52"
              height="52"
              viewBox="0 0 64 64"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <polygon
                points="32,4 58,18 58,46 32,60 6,46 6,18"
                stroke="#f59e0b"
                strokeWidth="2.5"
                fill="rgba(24,24,27,0.85)"
              />
              <circle cx="32" cy="32" r="14" stroke="#ef4444" strokeWidth="2" />
              <circle cx="32" cy="32" r="4" fill="#f59e0b" />
              <path
                d="M32 14V23M17 41L24 36M47 41L40 36"
                stroke="#f59e0b"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
            <div>
              <p className="font-tactical text-sm font-bold tracking-widest text-amber-500">
                SECTOR 51 · BIO-CONTAINMENT BREACH
              </p>
              <h1 className="text-4xl font-black leading-tight text-white md:text-6xl">
                قطاع 51: الناجي الأخير
              </h1>
            </div>
          </div>

          <p className="text-base leading-relaxed text-zinc-300 md:text-lg">
            استيقظتَ على صوت الرصاص داخل معامل المنطقة 51 لتجد زميلك قد تحوّل إلى زومبي.
            قاتل عبر 4 طوابق محاطة بسور ضخم، اصنع الترياق المؤقت، واكشف خيانة قدوتك العلمية
            لتنجو بمساعدة القائد العسكري.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onStartStory}
              className="flex items-center gap-2.5 rounded-lg bg-amber-500 px-7 py-3.5 text-base font-extrabold text-zinc-950 shadow-lg transition-transform hover:bg-amber-400 active:scale-95"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>ابدأ القصة (المقدمة ثلاثية الأبعاد)</span>
            </button>

            <button
              type="button"
              onClick={onStartDirectFps}
              className="flex items-center gap-2 rounded-lg border border-zinc-600 bg-zinc-900/90 px-5 py-3.5 text-sm font-bold text-zinc-100 transition-colors hover:border-zinc-400 hover:bg-zinc-800 active:scale-95"
            >
              <Crosshair className="h-4 w-4 text-sky-400" />
              <span>دخول مباشر لمنظور الشخص الأول</span>
            </button>
          </div>
        </div>
      </div>

      {/* Single Flat Control Hint Line */}
      <div className="relative z-10 border-t border-zinc-800/80 bg-zinc-950/90 px-6 py-3 text-center text-xs text-zinc-400">
        <span>الهاتف: عصا الحركة يساراً · التوجيه وإطلاق النار والتصويب يميناً · </span>
        <span className="font-mono-num text-zinc-300">WASD</span>
        <span> حركة · </span>
        <span className="font-mono-num text-zinc-300">Mouse</span>
        <span> تصويب · </span>
        <span className="font-mono-num text-zinc-300">G</span>
        <span> قنبلة · </span>
        <span className="font-mono-num text-zinc-300">F</span>
        <span> فحص الزومبي</span>
      </div>
    </div>
  );
};
