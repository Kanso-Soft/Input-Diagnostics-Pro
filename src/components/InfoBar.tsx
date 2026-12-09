import React from 'react';
import { useI18n } from '../i18n';
import { Keyboard, Mouse, Hash, Sparkles } from 'lucide-react';

interface InfoBarProps {
  currentKey: string;
  scanCode: number;
  kbHoldStats: { min: number; max: number; last: number };
  mouseHoldStats: { min: number; max: number; last: number };
  numLock: boolean;
  capsLock: boolean;
  scrollLock: boolean;
}

export const InfoBar: React.FC<InfoBarProps> = React.memo(({
  currentKey,
  scanCode,
  kbHoldStats,
  mouseHoldStats,
  numLock,
  capsLock,
  scrollLock,
}) => {
  const { t } = useI18n();

  return (
    <div className="luma-card flex items-center justify-between px-6 py-3 rounded-2xl bg-[#0e1424] shadow-md select-none">
      
      {/* ── Left: Active Key & Telemetry ──────────────────────── */}
      <div className="flex items-center gap-6 min-w-0">
        
        {/* Active Key Display */}
        <div className="flex items-center gap-3.5 pr-6 border-r border-white/5 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-[#151c32] flex items-center justify-center relative overflow-hidden shrink-0 shadow-inner">
            <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/10 to-violet-500/10 pointer-events-none" />
            <span className="text-xl font-extrabold font-mono tabular-nums text-white relative z-10 truncate px-1">
              {currentKey === "—" || !currentKey ? "—" : currentKey.length > 3 ? currentKey.slice(0, 3) : currentKey}
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400 uppercase tracking-wider">
              <Sparkles size={14} className="text-cyan-400 shrink-0" />
              <span className="truncate">{t('infoCurrentKey')}</span>
            </div>
            <div className="text-base font-bold text-slate-100 tracking-tight max-w-[200px] truncate">
              {currentKey || '—'}
            </div>
          </div>
        </div>

        {/* Scan Code Pill */}
        <div className="flex items-center gap-3 pr-6 border-r border-white/5 shrink-0">
          <div className="p-2 rounded-xl bg-[#151c32] text-slate-400">
            <Hash size={16} />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              {t('infoScanCode')}
            </div>
            <div className="text-sm font-mono tabular-nums font-bold text-cyan-400">
              {scanCode > 0 ? (
                <span>
                  0x{scanCode.toString(16).toUpperCase().padStart(2, '0')}{' '}
                  <span className="text-slate-400 font-normal">({scanCode})</span>
                </span>
              ) : (
                <span className="text-slate-500">—</span>
              )}
            </div>
          </div>
        </div>

        {/* Keyboard Hold Stats */}
        <div className="flex items-center gap-3 pr-6 border-r border-white/5 shrink-0">
          <div className="p-2 rounded-xl bg-[#151c32] text-emerald-400">
            <Keyboard size={16} />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              {t('infoKbHold')}
            </div>
            <div className="text-sm font-mono tabular-nums font-semibold text-emerald-400 flex items-center">
              <span title="Min">{kbHoldStats.min}</span>
              <span className="text-slate-600 mx-1">/</span>
              <span title="Max" className="text-emerald-300 font-bold">{kbHoldStats.max}</span>
              <span className="text-slate-600 mx-1">/</span>
              <span title="Last" className="text-slate-300">{kbHoldStats.last}</span>
              <span className="text-xs text-slate-400 font-normal ml-1">ms</span>
            </div>
          </div>
        </div>

        {/* Mouse Hold Stats */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="p-2 rounded-xl bg-[#151c32] text-violet-400">
            <Mouse size={16} />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              {t('infoMouseHold')}
            </div>
            <div className="text-sm font-mono tabular-nums font-semibold text-violet-400 flex items-center">
              <span title="Min">{mouseHoldStats.min}</span>
              <span className="text-slate-600 mx-1">/</span>
              <span title="Max" className="text-violet-300 font-bold">{mouseHoldStats.max}</span>
              <span className="text-slate-600 mx-1">/</span>
              <span title="Last" className="text-slate-300">{mouseHoldStats.last}</span>
              <span className="text-xs text-slate-400 font-normal ml-1">ms</span>
            </div>
          </div>
        </div>

      </div>

      {/* ── Right: Hardware LED Indicators ────────────────────── */}
      <div className="flex items-center gap-2 shrink-0">
        <div className={`hud-led ${numLock ? 'active' : ''}`}>
          <div className="led-dot" />
          <span>NUM</span>
        </div>
        <div className={`hud-led ${capsLock ? 'active' : ''}`}>
          <div className="led-dot" />
          <span>CAPS</span>
        </div>
        <div className={`hud-led ${scrollLock ? 'active' : ''}`}>
          <div className="led-dot" />
          <span>SCRL</span>
        </div>
      </div>

    </div>
  );
});
