import React, { useState } from 'react';
import {
  RotateCcw,
  Play,
  BookOpen,
  Gamepad2,
  Shield,
  Skull,
  Award,
  Home,
} from 'lucide-react';
import { ARMOR_SPECS, HudSnapshot } from '../game/types';

interface EndModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onBackTitle: () => void;
}

export const EndModal: React.FC<EndModalProps> = ({
  hud,
  onResume,
  onRestart,
  onBackTitle,
}) => {
  const [tab, setTab] = useState<'summary' | 'logs' | 'controls'>('summary');

  const isVictory = hud.phase === 'victory';
  const isGameOver = hud.phase === 'gameover';
  const isPaused = hud.phase === 'paused';

  if (!isVictory && !isGameOver && !isPaused) return null;

  const mins = Math.floor(hud.survivalTime / 60);
  const secs = hud.survivalTime % 60;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/88 p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-zinc-700/80 bg-zinc-900 p-6 shadow-2xl">
        {/* Header */}
        <div className="mb-5 flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-3">
            {isVictory ? (
              <Award className="h-7 w-7 text-emerald-400" />
            ) : isGameOver ? (
              <Skull className="h-7 w-7 text-red-500" />
            ) : (
              <Shield className="h-7 w-7 text-amber-400" />
            )}
            <div>
              <h2 className="text-2xl font-black text-white">
                {isVictory
                  ? 'نجوتَ من قطاع 51!'
                  : isGameOver
                    ? 'سقطتَ في قطاع 51'
                    : 'إيقاف مؤقت'}
              </h2>
              <p className="text-xs text-zinc-400">
                {isVictory
                  ? 'ضحّى صديقك كريم والعالم د. سامي لتصل إلى منصة الإخلاء بدعم القائد طارق.'
                  : isGameOver
                    ? 'اجتاحتك الكائنات المتحولة — أعد المحاولة واستخدم التكتيك والدروع.'
                    : `الطابق ${hud.currentFloor} · ${ARMOR_SPECS[hud.armorTier].nameAr}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-zinc-950 p-1">
            <button
              type="button"
              onClick={() => setTab('summary')}
              className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                tab === 'summary'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              التقرير
            </button>
            <button
              type="button"
              onClick={() => setTab('logs')}
              className={`flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                tab === 'logs'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>الملفات ({hud.discoveredLogs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('controls')}
              className={`flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                tab === 'controls'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              <span>التحكم</span>
            </button>
          </div>
        </div>

        {/* Body */}
        {tab === 'summary' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-zinc-950 p-3">
                <p className="text-xs text-zinc-400">القضاء على الزومبي</p>
                <p className="font-mono-num mt-1 text-2xl font-bold text-white">
                  {hud.kills}
                </p>
              </div>
              <div className="rounded-xl bg-zinc-950 p-3">
                <p className="text-xs text-zinc-400">إصابات الرأس</p>
                <p className="font-mono-num mt-1 text-2xl font-bold text-amber-400">
                  {hud.headshots}
                </p>
              </div>
              <div className="rounded-xl bg-zinc-950 p-3">
                <p className="text-xs text-zinc-400">زمن البقاء</p>
                <p className="font-mono-num mt-1 text-2xl font-bold text-sky-400">
                  {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                </p>
              </div>
              <div className="rounded-xl bg-zinc-950 p-3">
                <p className="text-xs text-zinc-400">الطابق الحالي</p>
                <p className="font-mono-num mt-1 text-2xl font-bold text-emerald-400">
                  {hud.currentFloor} / 4
                </p>
              </div>
            </div>

            {/* Hidden Missions Status */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
              <h3 className="mb-2.5 text-sm font-bold text-amber-400">
                المهام المخفية وتقدم القصة
              </h3>
              <div className="space-y-2 text-xs text-zinc-300">
                <div className="flex items-center justify-between">
                  <span>1. ملفات د. سامي السرية (كشف المتسبب بالوباء)</span>
                  <span className="font-mono-num font-bold text-amber-400">
                    {hud.hiddenMissions.samiFilesFound} / {hud.hiddenMissions.samiFilesTotal}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>2. دراسة وفهم سلالات الزومبي (بجهاز الفحص)</span>
                  <span className="font-mono-num font-bold text-sky-400">
                    {hud.hiddenMissions.zombiesScanned.length} / 3
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>3. فتح غرفة الترسانة السرية (الطابق 3)</span>
                  <span className="font-bold text-emerald-400">
                    {hud.hiddenMissions.armoryCageUnlocked ? 'مكتمل' : 'مقفل'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'logs' && (
          <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
            {hud.discoveredLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5"
              >
                <p className="text-sm font-bold text-amber-400">{log.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                  {log.body}
                </p>
              </div>
            ))}
          </div>
        )}

        {tab === 'controls' && (
          <div className="grid gap-3 text-xs sm:grid-cols-2">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5">
              <p className="mb-2 font-bold text-amber-400">تحكم الهاتف (أسلوب COD Mobile)</p>
              <ul className="space-y-1.5 text-zinc-300">
                <li>· اليسار: عصا الحركة (اسحب للأعلى للركض السريع)</li>
                <li>· اليمين: اسحب لتدوير الكاميرا والتصويب</li>
                <li>· أزرار القتال: إطلاق نار / تصويب ADS / تعبئة / قنبلة / فحص</li>
                <li>· الشريط السفلي: تبديل فوري بين المسدس والرشاش و AK-47</li>
              </ul>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5">
              <p className="mb-2 font-bold text-sky-400">تحكم الحاسوب (لوحة المفاتيح والفأرة)</p>
              <ul className="space-y-1.5 text-zinc-300">
                <li>· WASD: الحركة · Shift: ركض · Space: قفز · C: انحناء</li>
                <li>· زر الفأرة الأيسر: إطلاق نار · الأيمن: تصويب دقيق</li>
                <li>· R: تعبئة · G: قنبلة متفرقة · E: تفاعل / التقاط</li>
                <li>· F: جهاز دراسة الزومبي · H: إسعاف · 1/2/3: الأسلحة</li>
              </ul>
            </div>
          </div>
        )}

        {/* Footer Buttons */}
        <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-zinc-800 pt-4">
          <button
            type="button"
            onClick={onBackTitle}
            className="flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-sm font-bold text-zinc-300 hover:text-white"
          >
            <Home className="h-4 w-4" />
            <span>القائمة الرئيسية</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-zinc-700"
          >
            <RotateCcw className="h-4 w-4" />
            <span>إعادة اللعب</span>
          </button>

          {isPaused && (
            <button
              type="button"
              onClick={onResume}
              className="flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-extrabold text-zinc-950 hover:bg-amber-400"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>استكمال اللعب</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
