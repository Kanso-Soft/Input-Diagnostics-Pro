import { useI18n } from "../i18n";
import React, { useMemo, useCallback, useState, useRef } from 'react';
import { LogEntry } from '../types';
import { Download, Upload, Trash2, Search, AlertTriangle, Clock, Keyboard, Mouse, ListFilter, MoreHorizontal } from 'lucide-react';
import { Virtuoso } from 'react-virtuoso';
import { open, save } from '@tauri-apps/plugin-dialog';
import { readTextFile, writeTextFile } from '@tauri-apps/plugin-fs';

interface EventLogProps {
  entries: LogEntry[];
  onClear: () => void;
  onImport: (entries: LogEntry[]) => void;
}

function formatTime(timestamp: number) {
  const d = new Date(timestamp);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const ms = String(d.getMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

export const EventLog: React.FC<EventLogProps> = React.memo(({ entries, onClear, onImport }) => {
  const { t } = useI18n();
  const [filterMode, setFilterMode] = useState<'all' | 'keyboard' | 'mouse' | 'warnings'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filteredEntries = useMemo(() => {
    let list = [...entries].reverse();
    if (filterMode === 'keyboard') {
      list = list.filter((e) => e.device === 'keyboard');
    } else if (filterMode === 'mouse') {
      list = list.filter((e) => e.device === 'mouse');
    } else if (filterMode === 'warnings') {
      list = list.filter((e) => e.warning !== undefined);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((e) => 
        e.displayName.toLowerCase().includes(q) || 
        e.eventType.toLowerCase().includes(q) || 
        (e.warning && e.warning.toLowerCase().includes(q))
      );
    }
    return list;
  }, [entries, filterMode, searchQuery]);

  const exportLog = useCallback(async () => {
    if (entries.length === 0) return;
    const header = "Time,Device,Action,Button,Duration(ms),Warning,RawTimestamp\n";
    const csv = [...entries].reverse().map(e => {
      const time = formatTime(e.timestamp);
      const dur = e.duration || "";
      const warn = e.warning || "";
      return `${time},${e.device},${e.eventType},${e.displayName},${dur},${warn},${e.timestamp}`;
    }).join("\n");

    try {
      const filePath = await save({
        filters: [{
          name: 'CSV Files',
          extensions: ['csv']
        }],
        defaultPath: `input_diagnostics_log_${Date.now()}.csv`
      });
      
      if (filePath) {
        await writeTextFile(filePath, header + csv);
      }
    } catch (e) {
      console.error(e);
    }
  }, [entries]);

  const importLog = useCallback(async () => {
    try {
      const selected = await open({
        multiple: false,
        filters: [{
          name: 'CSV Files',
          extensions: ['csv']
        }]
      });
      
      if (!selected) return;
      
      const text = await readTextFile(selected as string);
      const lines = text.split('\n').filter(l => l.trim() !== '');
      if (lines.length <= 1) return;
      
      const imported: LogEntry[] = [];
      let id = 1;
      for (let i = 1; i < lines.length; i++) {
        const parts = lines[i].split(',');
        if (parts.length >= 7) {
          imported.push({
            id: id++,
            timestamp: parseInt(parts[6], 10),
            device: parts[1] as "keyboard" | "mouse",
            eventType: parts[2] as any,
            displayName: parts[3],
            keyOrButton: parts[3],
            duration: parts[4] ? parseInt(parts[4], 10) : undefined,
            warning: parts[5] ? (parts[5] as any) : undefined
          });
        }
      }
      onImport(imported.reverse());
    } catch (e) {
      console.error(e);
    }
  }, [onImport]);

  const renderItem = useCallback((idx: number, entry: LogEntry) => {
    const isWarning = entry.warning !== undefined;
    const rowClass = `flex items-center text-sm font-mono tabular-nums py-2.5 px-3.5 rounded-xl my-0.5 transition-colors select-none ${
      isWarning 
        ? 'bg-rose-500/15 text-rose-200' 
        : (idx % 2 === 0 ? 'bg-[#12182b]/60' : 'bg-transparent hover:bg-[#161e36]/60')
    }`;
    
    return (
      <div className={rowClass}>
        <span className="text-slate-400 w-[110px] flex-shrink-0 text-[13px]">
          {formatTime(entry.timestamp)}
        </span>

        <span className="w-[32px] flex-shrink-0 flex items-center justify-center">
          {entry.device === 'keyboard' ? (
            <Keyboard size={16} className="text-cyan-400" />
          ) : (
            <Mouse size={16} className="text-violet-400" />
          )}
        </span>

        <span className="text-slate-100 w-[125px] font-bold text-[14px] truncate flex-shrink-0 px-1" title={entry.displayName}>
          {entry.displayName}
        </span>

        <span className={`w-[105px] flex-shrink-0 text-[13px] font-medium ${
          entry.eventType === 'press' ? 'text-cyan-300' :
          entry.eventType === 'release' ? 'text-slate-400' :
          entry.eventType.includes('up') ? 'text-emerald-400' : 'text-amber-400'
        }`}>
          {entry.eventType === 'press' ? t('pressed') : 
           entry.eventType === 'release' ? t('released') : 
           entry.eventType === 'scroll-up' ? t('scrollUp') : 
           entry.eventType === 'scroll-down' ? t('scrollDown') : entry.eventType}
        </span>

        <span className="text-emerald-400 font-bold text-[13px] w-[80px] flex-shrink-0 text-right pr-2">
          {entry.duration !== undefined ? `${entry.duration}ms` : ''}
        </span>

        {/* Warning / Hold Badge */}
        {isWarning && (
          <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ml-auto shrink-0 ${
            entry.warning === 'chatter' ? 'text-rose-200 bg-rose-500/25' :
            entry.warning === 'double-click' ? 'text-amber-200 bg-amber-500/25' :
            entry.warning === 'hold' ? 'text-violet-200 bg-violet-500/25' :
            'text-slate-200 bg-slate-600/30'
          }`}>
            {entry.warning === 'hold' ? <Clock size={13} className="text-violet-300" /> : <AlertTriangle size={13} />}
            {entry.warning}
          </span>
        )}
      </div>
    );
  }, [t]);

  return (
    <div className="luma-card flex flex-col h-full rounded-2xl bg-[#0e1424] overflow-hidden shadow-lg select-none">
      
      {/* ── Header & Toolbar with Content > Chrome ────────────── */}
      <div 
        className="p-3.5 border-b border-white/5 flex flex-col gap-2.5 bg-[#0e1424]"
        onScroll={(e) => { (e.currentTarget as HTMLElement).scrollLeft = 0; }}
      >
        <div className="flex items-center justify-between min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <ListFilter size={16} className="text-cyan-400 shrink-0" />
            <h3 className="text-xs font-bold text-slate-200 uppercase tracking-widest truncate">{t('eventLog')}</h3>
            <span className="text-xs font-mono tabular-nums font-semibold text-slate-400 bg-[#161e33] px-2.5 py-0.5 rounded-full shrink-0">
              {filteredEntries.length} {t('entriesCount')}
            </span>
          </div>

          {/* Action buttons + Overflow Menu */}
          <div className="flex items-center gap-2 shrink-0 relative">
            <button 
              onClick={exportLog}
              disabled={entries.length === 0}
              title={t('exportLog')}
              className="flex items-center gap-1.5 text-xs px-3.5 py-1.5 rounded-xl bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-bold"
            >
              <Download size={14} className="text-cyan-400" />
              <span className="hidden sm:inline">{t('exportLog')}</span>
            </button>

            {/* Overflow "•••" Menu */}
            <div className="relative">
              <button
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                title="More Actions"
                aria-label="More log options"
                className="w-8 h-8 flex items-center justify-center rounded-xl bg-[#141b2f] hover:bg-[#1a233d] text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <MoreHorizontal size={16} />
              </button>

              {isMenuOpen && (
                <div 
                  className="absolute right-0 top-full mt-1.5 w-48 rounded-xl bg-[#141b2f] shadow-2xl p-1.5 z-50 flex flex-col gap-1 text-xs select-none"
                  style={{ border: 'none' }}
                >
                  {/* RECOVERY TRAMPOLINE: ImportLog -> importLog() */}
                  <button
                    onClick={() => { setIsMenuOpen(false); importLog(); }}
                    className="flex items-center gap-2 w-full px-2.5 py-2 rounded-lg text-slate-200 hover:bg-[#1c253f] hover:text-white transition-colors cursor-pointer"
                  >
                    <Upload size={14} className="text-emerald-400" />
                    <span>{t('importLog')}</span>
                  </button>

                  {/* RECOVERY TRAMPOLINE: ClearLog -> onClear() */}
                  <button
                    onClick={() => { setIsMenuOpen(false); onClear(); }}
                    className="flex items-center gap-2 w-full px-2.5 py-2 rounded-lg text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} className="text-rose-400" />
                    <span>{t('clearLog')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Filters and Collapsible Search */}
        <div className="flex items-center gap-2 min-w-0">
          
          {/* Segmented Filter Control - Filled Tonal Style */}
          <div className="flex bg-[#141b2f] p-1 rounded-xl shrink-0 gap-1">
            <button
              onClick={() => setFilterMode('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filterMode === 'all' 
                  ? 'bg-cyan-500/20 text-cyan-300' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              {t('filterAll')}
            </button>
            <button
              onClick={() => setFilterMode('keyboard')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filterMode === 'keyboard' 
                  ? 'bg-cyan-500/20 text-cyan-300' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              {t('filterKeyboard')}
            </button>
            <button
              onClick={() => setFilterMode('mouse')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filterMode === 'mouse' 
                  ? 'bg-violet-500/20 text-violet-300' 
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              {t('filterMouse')}
            </button>
            <button
              onClick={() => setFilterMode('warnings')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filterMode === 'warnings' 
                  ? 'bg-rose-500/20 text-rose-300' 
                  : 'text-slate-400 hover:text-rose-300 hover:bg-white/5'
              }`}
            >
              {t('filterWarnings')}
            </button>
          </div>

          {/* Content > Chrome: Collapsible Search Input */}
          <div 
            className={`flex items-center transition-all duration-200 ${
              isSearchExpanded || searchQuery ? 'flex-1 min-w-[140px]' : 'w-8 shrink-0'
            }`}
          >
            {isSearchExpanded || searchQuery ? (
              <div className="w-full flex items-center bg-[#141b2f] rounded-lg px-2.5 py-1 focus-within:ring-2 focus-within:ring-cyan-500/40">
                <Search size={14} className="text-slate-400 mr-2 shrink-0" />
                <input 
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onBlur={() => { if (!searchQuery) setIsSearchExpanded(false); }}
                  placeholder={t('searchLogPlaceholder')}
                  className="w-full bg-transparent text-xs text-slate-100 placeholder-slate-400 focus:outline-none font-mono tabular-nums"
                  style={{ border: 'none' }}
                />
                {searchQuery && (
                  <button 
                    onClick={() => { setSearchQuery(''); setIsSearchExpanded(false); }}
                    className="text-xs text-slate-400 hover:text-slate-200 ml-1 cursor-pointer shrink-0"
                  >
                    ✕
                  </button>
                )}
              </div>
            ) : (
              <button
                onClick={() => {
                  setIsSearchExpanded(true);
                  setTimeout(() => searchInputRef.current?.focus(), 50);
                }}
                title={t('searchLogPlaceholder')}
                className="w-8 h-7 flex items-center justify-center rounded-lg bg-[#141b2f] hover:bg-[#1a233d] text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer"
              >
                <Search size={14} />
              </button>
            )}
          </div>

        </div>

      </div>
      
      {/* ── Virtualized Item List ────────────────────────────── */}
      <div className="flex-1 overflow-hidden flex flex-col p-2">
        {filteredEntries.length === 0 ? (
          <div className="text-slate-400 text-center py-10 text-xs m-auto flex flex-col items-center gap-2">
            <ListFilter size={24} className="text-slate-600 mb-1" />
            <span>{t('noEvents')}</span>
          </div>
        ) : (
          <Virtuoso
            style={{ height: '100%' }}
            data={filteredEntries}
            itemContent={renderItem}
          />
        )}
      </div>
    </div>
  );
});
