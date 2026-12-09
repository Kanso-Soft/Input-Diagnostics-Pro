import React from 'react';
import { DiagStats } from '../types';
import { useI18n } from '../i18n';
import { Layers, AlertCircle, ShieldCheck, Keyboard, Mouse, Clock } from 'lucide-react';

interface StatsPanelProps {
  stats: DiagStats;
}

function formatLargeNumber(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace('.0', '')}M`;
  if (val >= 100_000) return `${(val / 1_000).toFixed(1).replace('.0', '')}k`;
  if (val >= 10_000) return val.toLocaleString('ru-RU');
  return String(val);
}

export const StatsPanel: React.FC<StatsPanelProps> = React.memo(({ stats }) => {
  const { t } = useI18n();
  const testedKeys = stats.testedKeys || 0;
  const totalKeys = stats.totalKeys || 104;
  const progressPercent = Math.min(100, Math.max(0, Math.round((testedKeys / totalKeys) * 100)));
  const hasErrors = stats.chatterEvents > 0 || stats.doubleClickEvents > 0;

  return (
    <div className="luma-card rounded-2xl p-3.5 sm:p-4 bg-[#0e1424] flex flex-col gap-2.5 sm:gap-3 relative overflow-hidden h-full select-none">
      
      {/* ── Top Header & Progress (shrink-0, pinned to top) ─────── */}
      <div className="flex flex-col gap-2 shrink-0">
        <div className="flex items-center justify-between pb-1.5 border-b border-white/5">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
            <h3 className="text-xs font-bold text-slate-200 uppercase tracking-widest">{t('diagnostics')}</h3>
          </div>
          <span className="text-xs font-mono tabular-nums font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full">
            {progressPercent}%
          </span>
        </div>

        {/* Coverage Progress Bar */}
        <div>
          <div className="flex justify-between items-center text-xs mb-1">
            <span className="text-slate-300 font-medium">{t('statsKeysTested')}</span>
            <span className="text-xs sm:text-sm font-mono tabular-nums font-bold text-slate-200">
              <span className="text-cyan-400">{testedKeys}</span> / {totalKeys}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#151c32] overflow-hidden p-[1px]">
            <div 
              className="h-full rounded-full bg-gradient-to-r from-cyan-500 via-emerald-400 to-violet-500 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* ── Metric Bento Cards (snug layout pulled up, no dead void) ── */}
      <div className="flex flex-col gap-2 shrink-0">
        
        {/* Row 1: Key Presses & Mouse Clicks */}
        <div className="grid grid-cols-2 gap-2">
          {/* Key Presses */}
          <div className="p-2.5 sm:p-3 rounded-xl bg-[#141b2f] flex items-center justify-between min-w-0">
            <div className="flex items-center gap-2 min-w-0 pr-1">
              <div className="p-1.5 rounded-lg bg-[#1a233d] text-cyan-400 shrink-0">
                <Keyboard size={16} />
              </div>
              <span className="text-xs text-slate-200 font-bold truncate min-w-0" title={t('keyboard')}>
                {t('keyboard')}
              </span>
            </div>
            <span 
              className={`font-mono tabular-nums font-extrabold text-cyan-300 shrink-0 ml-1 ${
                stats.totalKeyPresses >= 10000 ? 'text-xs' : 'text-sm'
              }`}
              title={stats.totalKeyPresses.toLocaleString()}
            >
              {formatLargeNumber(stats.totalKeyPresses)}
            </span>
          </div>

          {/* Mouse Clicks */}
          <div className="p-2.5 sm:p-3 rounded-xl bg-[#141b2f] flex items-center justify-between min-w-0">
            <div className="flex items-center gap-2 min-w-0 pr-1">
              <div className="p-1.5 rounded-lg bg-[#1a233d] text-violet-400 shrink-0">
                <Mouse size={16} />
              </div>
              <span className="text-xs text-slate-200 font-bold truncate min-w-0" title={t('mouse')}>
                {t('mouse')}
              </span>
            </div>
            <span 
              className={`font-mono tabular-nums font-extrabold text-violet-300 shrink-0 ml-1 ${
                stats.totalMouseClicks >= 10000 ? 'text-xs' : 'text-sm'
              }`}
              title={stats.totalMouseClicks.toLocaleString()}
            >
              {formatLargeNumber(stats.totalMouseClicks)}
            </span>
          </div>
        </div>

        {/* Row 2: N-Key Rollover (KRO) Full-Width Card (Never truncated) */}
        <div className="p-2.5 sm:p-3 rounded-xl bg-[#141b2f] flex items-center justify-between min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-1.5 rounded-lg bg-[#1a233d] text-emerald-400 shrink-0">
              <Layers size={16} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-200 uppercase tracking-wider truncate">
                {t('statsRollover')}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {t('kroBuffer')}
              </div>
            </div>
          </div>
          <div className="flex items-baseline gap-2 shrink-0 ml-2">
            <span className="text-2xl font-mono tabular-nums font-extrabold text-emerald-300">
              {stats.currentRollover}
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-400 bg-[#0e1424] px-2 py-0.5 rounded-md">
              {t('kroMaxPrefix')} <strong className="text-emerald-400 font-bold">{stats.maxRollover}</strong>
            </span>
          </div>
        </div>

      </div>

      {/* ── Switch Health & Holds Banner (Snug under cards, shrink-0: NEVER cut off!) ─ */}
      <div className={`shrink-0 p-3 rounded-xl flex flex-col gap-2 transition-colors ${
        hasErrors 
          ? 'bg-rose-500/15 text-rose-200' 
          : 'bg-emerald-500/10 text-slate-200'
      }`}>
        <div className="flex items-center justify-between min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            {hasErrors ? (
              <AlertCircle size={15} className="text-rose-400 shrink-0" />
            ) : (
              <ShieldCheck size={15} className="text-emerald-400 shrink-0" />
            )}
            <span className="text-xs font-semibold truncate">
              {hasErrors ? (
                <span>
                  {t('chatterLabel')} <strong className="text-rose-300 font-mono tabular-nums">{formatLargeNumber(stats.chatterEvents)}</strong> • {t('dcLabel')} <strong className="text-rose-300 font-mono tabular-nums">{formatLargeNumber(stats.doubleClickEvents)}</strong>
                </span>
              ) : (
                t('cleanSwitches')
              )}
            </span>
          </div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 shrink-0 ml-2">
            {t('switchHealth')}
          </div>
        </div>

        {/* Holds Counter Row: Vector SVG Lucide icons instead of pixelated emojis */}
        <div className="flex items-center justify-between pt-1.5 border-t border-white/5 text-xs font-mono tabular-nums">
          <div className="flex items-center gap-1.5 text-slate-400 shrink-0">
            <Clock size={13} className="text-violet-400" />
            <span className="font-medium">{t('holdsLabel')}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="flex items-center gap-1.5 text-slate-300" title={`${t('keyboardHoldsTooltip')}: ${stats.kbHoldEvents || 0}`}>
              <Keyboard size={14} className="text-cyan-400" />
              <strong className="text-violet-300 font-bold font-mono">{formatLargeNumber(stats.kbHoldEvents || 0)}</strong>
            </span>
            <span className="text-slate-600">•</span>
            <span className="flex items-center gap-1.5 text-slate-300" title={`${t('mouseHoldsTooltip')}: ${stats.mouseHoldEvents || 0}`}>
              <Mouse size={14} className="text-violet-400" />
              <strong className="text-violet-300 font-bold font-mono">{formatLargeNumber(stats.mouseHoldEvents || 0)}</strong>
            </span>
          </div>
        </div>
      </div>

    </div>
  );
});
