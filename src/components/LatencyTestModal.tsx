import React, { useState, useEffect, useRef } from 'react';
import { Activity, RotateCcw, Check, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n';
import { ModalShell } from './ModalShell';

interface LatencyTestModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface TestRecord {
  id: number;
  name: string;
  duration: number;
}

export const LatencyTestModal: React.FC<LatencyTestModalProps> = React.memo(({ isOpen, onClose }) => {
  const { t } = useI18n();
  const [mode, setMode] = useState<'keyboard' | 'mouse'>('keyboard');
  const [avgCount, setAvgCount] = useState<number>(5);
  const [records, setRecords] = useState<TestRecord[]>([]);
  
  const activeKeys = useRef<Record<string, number>>({});
  const activeButtons = useRef<Record<number, number>>({});
  const recordId = useRef(0);

  useEffect(() => {
    if (!isOpen) {
      setRecords([]);
      activeKeys.current = {};
      activeButtons.current = {};
      return;
    }

    const addRecord = (name: string, duration: number) => {
      setRecords(prev => {
        const next = [{ id: ++recordId.current, name, duration }, ...prev];
        return next.slice(0, 100); // keep last 100
      });
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (mode !== 'keyboard') return;
      if (e.target instanceof HTMLInputElement) return;
      if (e.repeat) return;
      activeKeys.current[e.code] = performance.now();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (mode !== 'keyboard') return;
      if (e.target instanceof HTMLInputElement) return;
      const start = activeKeys.current[e.code];
      if (start) {
        const duration = Math.round(performance.now() - start);
        const name = e.key === ' ' || e.code === 'Space' ? 'Space' : e.key && e.key.length === 1 ? e.key.toUpperCase() : e.key || e.code;
        addRecord(name, duration);
        delete activeKeys.current[e.code];
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (mode !== 'mouse') return;
      activeButtons.current[e.button] = performance.now();
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (mode !== 'mouse') return;
      const start = activeButtons.current[e.button];
      if (start) {
        const duration = Math.round(performance.now() - start);
        const name = e.button === 0 ? 'Left' : e.button === 1 ? 'Middle' : e.button === 2 ? 'Right' : e.button === 3 ? 'Mouse 4' : e.button === 4 ? 'Mouse 5' : `Btn${e.button}`;
        addRecord(name, duration);
        delete activeButtons.current[e.button];
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);
    window.addEventListener('mousedown', handleMouseDown, true);
    window.addEventListener('mouseup', handleMouseUp, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
      window.removeEventListener('mousedown', handleMouseDown, true);
      window.removeEventListener('mouseup', handleMouseUp, true);
    };
  }, [isOpen, mode]);

  if (!isOpen) return null;

  const validRecords = records.filter(r => r.duration > 0);
  const min = validRecords.length > 0 ? Math.min(...validRecords.map(r => r.duration)) : 0;
  const max = validRecords.length > 0 ? Math.max(...validRecords.map(r => r.duration)) : 0;
  
  const recentForAvg = validRecords.slice(0, avgCount);
  const avg = recentForAvg.length > 0 
    ? Math.round(recentForAvg.reduce((sum, r) => sum + r.duration, 0) / recentForAvg.length) 
    : 0;

  const scanRate = min > 0 ? (1000 / min).toFixed(1) : '0.0';

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={t('latencyTest')}
      subtitle="Real-time mechanical switch & microswitch responsiveness"
      icon={<Activity size={18} />}
      maxWidthClass="max-w-3xl"
      footer={
        <div className="flex items-center justify-between w-full select-none">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Sparkles size={14} className="text-cyan-400" />
            <span>{records.length} samples captured</span>
          </div>

          <button
            onClick={onClose}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 hover:text-cyan-200 transition-all cursor-pointer"
          >
            <Check size={14} />
            <span>{t('done')}</span>
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-5 select-none">
        
        {/* Controls Bar */}
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#12182b]">
          <div className="flex bg-[#161e34] p-1 rounded-xl gap-1">
            <button
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mode === 'keyboard' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
              onClick={() => { setMode('keyboard'); setRecords([]); }}
            >
              {t('latencyKeyboard')}
            </button>
            <button
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mode === 'mouse' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
              onClick={() => { setMode('mouse'); setRecords([]); }}
            >
              {t('latencyMouse')}
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400 font-medium">{t('latencyAverageOver')}</span>
            <div className="flex items-center bg-[#161e34] rounded-lg p-0.5">
              <button
                onClick={() => setAvgCount(Math.max(2, avgCount - 1))}
                className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer"
              >
                -
              </button>
              <input
                type="number"
                min={2}
                max={100}
                value={avgCount}
                onChange={(e) => {
                  const val = parseInt(e.target.value) || 2;
                  setAvgCount(Math.max(2, Math.min(100, val)));
                }}
                className="w-10 h-7 bg-transparent text-center text-cyan-300 font-mono tabular-nums text-xs font-bold focus:outline-none"
                style={{ border: 'none' }}
              />
              <button
                onClick={() => setAvgCount(Math.min(100, avgCount + 1))}
                className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer"
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* Big Telemetry Bento Cards */}
        <div className="grid grid-cols-4 gap-3">
          <div className="bg-[#12182b] rounded-xl p-3.5 flex flex-col items-center justify-center shadow-sm">
            <div className="text-xs text-slate-400 uppercase font-semibold tracking-wider mb-1.5">{t('latencyShortest')}</div>
            <div className="text-2xl font-mono tabular-nums font-bold text-emerald-400">{min > 0 ? `${min}ms` : '—'}</div>
          </div>
          <div className="bg-[#12182b] rounded-xl p-3.5 flex flex-col items-center justify-center shadow-sm">
            <div className="text-xs text-slate-400 uppercase font-semibold tracking-wider mb-1.5">{t('latencyLongest')}</div>
            <div className="text-2xl font-mono tabular-nums font-bold text-rose-400">{max > 0 ? `${max}ms` : '—'}</div>
          </div>
          <div className="bg-[#12182b] rounded-xl p-3.5 flex flex-col items-center justify-center shadow-sm">
            <div className="text-xs text-slate-400 uppercase font-semibold tracking-wider mb-1.5 truncate max-w-full">
              {t('latencyAverage').replace('{n}', avgCount.toString())}
            </div>
            <div className="text-2xl font-mono tabular-nums font-bold text-amber-400">{avg > 0 ? `${avg}ms` : '—'}</div>
          </div>
          <div className="bg-[#12182b] rounded-xl p-3.5 flex flex-col items-center justify-center shadow-sm">
            <div className="text-xs text-slate-400 uppercase font-semibold tracking-wider mb-1.5">{t('latencyScanRate')}</div>
            <div className="text-2xl font-mono tabular-nums font-bold text-cyan-400">{min > 0 ? `${scanRate}Hz` : '—'}</div>
          </div>
        </div>

        {/* History Stream */}
        <div className="flex-1 min-h-[220px] max-h-[300px] flex flex-col rounded-xl bg-[#090e1a] overflow-hidden shadow-inner">
          <div className="px-4 py-2.5 bg-[#12182b] flex justify-between items-center text-xs font-semibold text-slate-300">
            <span>{t('latencyHistory')} {records.length === 0 && <span className="text-slate-500 ml-1">{t('latencyPressAnyKey')}</span>}</span>
            {records.length > 0 && (
              <button
                onClick={() => setRecords([])}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#161e34] hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition-colors text-xs cursor-pointer"
              >
                <RotateCcw size={12} />
                <span>{t('clearLog')}</span>
              </button>
            )}
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-1">
            {records.map((r, i) => (
              <div key={r.id} className="flex items-center justify-between text-xs font-mono tabular-nums px-2.5 py-1 rounded-md bg-[#12182b]/50 hover:bg-[#151c32] transition-colors">
                <div className="flex items-center gap-3">
                  <span className="text-slate-400 font-bold w-20 truncate">{r.name}</span>
                  <span className="text-emerald-400 font-bold">{r.duration} ms</span>
                </div>
                {i < avgCount && <span className="text-slate-500 text-xs">{t('latencyIncludedInAvg')}</span>}
              </div>
            ))}
          </div>
        </div>

      </div>
    </ModalShell>
  );
});
