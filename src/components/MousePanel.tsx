import React, { useEffect, useRef, useState } from 'react';
import { MouseBtnState } from '../types';
import { useI18n } from '../i18n';
import { ChevronUp, ChevronDown, AlertTriangle, Clock } from 'lucide-react';

interface MousePanelProps {
  mouseStates: Record<string, MouseBtnState>;
  scrollActive: { up: boolean; down: boolean };
}

function formatMouseCount(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace('.0', '')}M`;
  if (val >= 10_000) return `${(val / 1_000).toFixed(1).replace('.0', '')}k`;
  return String(val);
}

export const MousePanel: React.FC<MousePanelProps> = React.memo(({ mouseStates, scrollActive }) => {
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      if (entries[0] && innerRef.current) {
        const { width, height } = entries[0].contentRect;
        const targetW = innerRef.current.offsetWidth;
        const targetH = innerRef.current.offsetHeight;

        if (targetW === 0 || targetH === 0) return;

        const scaleW = (width - 12) / targetW;
        const scaleH = (height - 12) / targetH;
        let newScale = Math.min(scaleW, scaleH);
        
        if (newScale > 2.5) newScale = 2.5;
        const roundedScale = Math.round(newScale * 1000) / 1000;
        setScale((prev) => (Math.abs(prev - roundedScale) < 0.005 ? prev : roundedScale));
      }
    });

    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const leftState = mouseStates['Left'] || { isPressed: false, clickCount: 0, doubleClickCount: 0 } as MouseBtnState;
  const rightState = mouseStates['Right'] || { isPressed: false, clickCount: 0, doubleClickCount: 0 } as MouseBtnState;
  const middleState = mouseStates['Middle'] || { isPressed: false, clickCount: 0, doubleClickCount: 0 } as MouseBtnState;
  const button4State = mouseStates['Button4'] || { isPressed: false, clickCount: 0, doubleClickCount: 0 } as MouseBtnState;
  const button5State = mouseStates['Button5'] || { isPressed: false, clickCount: 0, doubleClickCount: 0 } as MouseBtnState;

  const getBtnStyle = (state: MouseBtnState) => {
    let classes = "flex flex-col items-center justify-center transition-all duration-100 relative overflow-hidden select-none";
    const hasChatter = state.doubleClickCount > 0;
    
    if (state.isPressed) {
      if (state.isHolding) {
        classes += hasChatter 
          ? " mouse-chatter-holding" 
          : " bg-violet-600 text-white";
      } else {
        classes += hasChatter
          ? " bg-rose-600 text-white"
          : " bg-sky-600 text-white";
      }
    } else if (hasChatter && state.hasBeenHeld) {
      classes += " mouse-chatter-held-past";
    } else if (hasChatter) {
      classes += " bg-rose-500/25 text-rose-200";
    } else if (state.hasBeenHeld) {
      classes += " bg-violet-500/20 text-violet-200";
    } else if (state.clickCount > 0) {
      classes += " bg-[#0c2635] text-cyan-300";
    } else {
      classes += " bg-[#131a2e] text-slate-400 hover:text-slate-300";
    }
    
    return classes;
  };

  const getMiddleStyle = (state: MouseBtnState) => {
    const hasChatter = state.doubleClickCount > 0;
    if (state.isPressed) {
      if (state.isHolding) {
        return hasChatter 
          ? 'mouse-chatter-holding' 
          : 'bg-violet-600 text-white';
      }
      return hasChatter
        ? 'bg-rose-600 text-white'
        : 'bg-sky-600 text-white';
    }
    if (hasChatter && state.hasBeenHeld) return 'mouse-chatter-held-past';
    if (hasChatter) return 'bg-rose-500/25 text-rose-300';
    if (state.hasBeenHeld) return 'bg-violet-500/20 text-violet-200';
    if (state.clickCount > 0) return 'bg-[#0c2635] text-cyan-300';
    return 'bg-[#18213b] text-slate-400';
  };

  const getSideStyle = (state: MouseBtnState) => {
    const hasChatter = state.doubleClickCount > 0;
    if (state.isPressed) {
      if (state.isHolding) {
        return hasChatter 
          ? 'mouse-chatter-holding' 
          : 'bg-violet-600 text-white';
      }
      return hasChatter
        ? 'bg-rose-600 text-white'
        : 'bg-sky-600 text-white';
    }
    if (hasChatter && state.hasBeenHeld) return 'mouse-chatter-held-past';
    if (hasChatter) return 'bg-rose-500/25 text-rose-300';
    if (state.hasBeenHeld) return 'bg-violet-500/20 text-violet-200';
    if (state.clickCount > 0) return 'bg-[#0c2635] text-cyan-300';
    return 'bg-[#151c33] text-slate-400';
  };

  const hasDoubleClick = leftState.doubleClickCount > 0 || middleState.doubleClickCount > 0 || rightState.doubleClickCount > 0 || button4State.doubleClickCount > 0 || button5State.doubleClickCount > 0;
  const hasHold = leftState.hasBeenHeld || middleState.hasBeenHeld || rightState.hasBeenHeld || button4State.hasBeenHeld || button5State.hasBeenHeld;
  const isHolding = leftState.isHolding || middleState.isHolding || rightState.isHolding || button4State.isHolding || button5State.isHolding;
  const maxHoldMs = Math.max(leftState.holdDuration || 0, middleState.holdDuration || 0, rightState.holdDuration || 0, button4State.holdDuration || 0, button5State.holdDuration || 0);

  return (
    <div ref={containerRef} className="flex flex-col items-center justify-center w-full h-full relative z-10 overflow-hidden select-none p-2">
      <div 
        ref={innerRef}
        className="flex flex-col items-center justify-center w-max"
        style={{ transform: `scale(${scale})`, transformOrigin: 'center' }}
      >
        {/* Mouse Chassis */}
        <div 
          className="relative w-[210px] h-[290px] shrink-0 bg-[#090d18] overflow-hidden flex flex-col"
          style={{ borderRadius: '44% 44% 24% 24% / 32% 32% 18% 18%', border: 'none' }}
        >
          {/* Top Half: Primary Trigger Plates */}
          <div className="flex h-[45%] w-full relative">
            
            {/* Left Button Plate */}
            <div 
              className={`w-1/2 h-full relative group ${getBtnStyle(leftState)}`}
              style={{ borderTopLeftRadius: '44%' }} 
            >
              <span className="text-3xl font-extrabold font-mono tabular-nums tracking-tight">
                {leftState.clickCount > 0 ? (leftState.clickCount > 9999 ? formatMouseCount(leftState.clickCount) : leftState.clickCount) : 'L'}
              </span>
              <span className="text-xs uppercase font-bold text-slate-400 mt-1">LMB</span>
              {leftState.clickCount > 0 && (
                <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 px-2.5 py-1.5 rounded-lg bg-[#0e1424] text-xs font-mono tabular-nums text-slate-200 whitespace-nowrap hidden group-hover:flex flex-col items-center pointer-events-none z-[100]">
                  <span className="font-bold text-white mb-0.5">{t('leftClick')}</span>
                  <span className="text-cyan-300">{t('ttClicks')}{leftState.clickCount}</span>
                  {leftState.doubleClickCount > 0 && <span className="text-rose-400 font-bold">{t('ttDoubleClicks')}{leftState.doubleClickCount}</span>}
                  {Boolean(leftState.holdDuration && leftState.holdDuration > 0) && <span className="text-violet-300">{t('ttMaxHold')}{leftState.holdDuration}{t('ttMs')}</span>}
                </div>
              )}
            </div>

            {/* Right Button Plate */}
            <div 
              className={`w-1/2 h-full relative group ${getBtnStyle(rightState)}`}
              style={{ borderTopRightRadius: '44%' }} 
            >
              <span className="text-3xl font-extrabold font-mono tabular-nums tracking-tight">
                {rightState.clickCount > 0 ? (rightState.clickCount > 9999 ? formatMouseCount(rightState.clickCount) : rightState.clickCount) : 'R'}
              </span>
              <span className="text-xs uppercase font-bold text-slate-400 mt-1">RMB</span>
              {rightState.clickCount > 0 && (
                <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 px-2.5 py-1.5 rounded-lg bg-[#0e1424] text-xs font-mono tabular-nums text-slate-200 whitespace-nowrap hidden group-hover:flex flex-col items-center pointer-events-none z-[100]">
                  <span className="font-bold text-white mb-0.5">{t('rightClick')}</span>
                  <span className="text-cyan-300">{t('ttClicks')}{rightState.clickCount}</span>
                  {rightState.doubleClickCount > 0 && <span className="text-rose-400 font-bold">{t('ttDoubleClicks')}{rightState.doubleClickCount}</span>}
                  {Boolean(rightState.holdDuration && rightState.holdDuration > 0) && <span className="text-violet-300">{t('ttMaxHold')}{rightState.holdDuration}{t('ttMs')}</span>}
                </div>
              )}
            </div>
            
            {/* Middle Scroll Wheel Module */}
            <div 
              className={`absolute top-[12%] left-1/2 transform -translate-x-1/2 w-[22%] h-[56%] rounded-full flex flex-col items-center justify-between py-1.5 z-20 transition-all duration-100 group
                ${getMiddleStyle(middleState)}
                ${(scrollActive.up || scrollActive.down) ? 'bg-cyan-700 text-white' : ''}`} 
              style={{ border: 'none' }}
            >
              <ChevronUp size={14} className={`transition-opacity ${scrollActive.up ? 'opacity-100 text-white animate-bounce' : 'opacity-25'}`} />
              <span className="text-xs font-bold font-mono tabular-nums">
                {middleState.clickCount > 0 ? middleState.clickCount : 'M'}
              </span>
              <ChevronDown size={14} className={`transition-opacity ${scrollActive.down ? 'opacity-100 text-white animate-bounce' : 'opacity-25'}`} />
              {middleState.clickCount > 0 && (
                <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 px-2.5 py-1.5 rounded-lg bg-[#0e1424] text-xs font-mono tabular-nums text-slate-200 whitespace-nowrap hidden group-hover:flex flex-col items-center pointer-events-none z-[100]">
                  <span className="font-bold text-white mb-0.5">{t('middleClick')}</span>
                  <span className="text-cyan-300">{t('ttClicks')}{middleState.clickCount}</span>
                  {middleState.doubleClickCount > 0 && <span className="text-rose-400 font-bold">{t('ttDoubleClicks')}{middleState.doubleClickCount}</span>}
                  {Boolean(middleState.holdDuration && middleState.holdDuration > 0) && <span className="text-violet-300">{t('ttMaxHold')}{middleState.holdDuration}{t('ttMs')}</span>}
                </div>
              )}
            </div>
          </div>
          
          {/* Side Buttons (Mouse 5 Forward / Mouse 4 Back) on left flank */}
          <div
            className={`absolute top-[48%] left-0 w-[15%] h-[12%] rounded-r-lg flex items-center justify-center z-10 transition-colors duration-100 group ${getSideStyle(button5State)}`}
            style={{ border: 'none' }}
          >
            <span className="text-xs font-bold font-mono tabular-nums">{button5State.clickCount > 0 ? button5State.clickCount : 'M5'}</span>
            {button5State.clickCount > 0 && (
              <div className="absolute left-full ml-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-lg bg-[#0e1424] text-xs font-mono tabular-nums text-slate-200 whitespace-nowrap hidden group-hover:flex flex-col items-center pointer-events-none z-[100]">
                <span className="font-bold text-white mb-0.5">{t('mouse5')}</span>
                <span className="text-cyan-300">{t('ttClicks')}{button5State.clickCount}</span>
              </div>
            )}
          </div>
          <div
            className={`absolute top-[63%] left-0 w-[15%] h-[12%] rounded-r-lg flex items-center justify-center z-10 transition-colors duration-100 group ${getSideStyle(button4State)}`}
            style={{ border: 'none' }}
          >
            <span className="text-xs font-bold font-mono tabular-nums">{button4State.clickCount > 0 ? button4State.clickCount : 'M4'}</span>
            {button4State.clickCount > 0 && (
              <div className="absolute left-full ml-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-lg bg-[#0e1424] text-xs font-mono tabular-nums text-slate-200 whitespace-nowrap hidden group-hover:flex flex-col items-center pointer-events-none z-[100]">
                <span className="font-bold text-white mb-0.5">{t('mouse4')}</span>
                <span className="text-cyan-300">{t('ttClicks')}{button4State.clickCount}</span>
              </div>
            )}
          </div>
          
          {/* Bottom Half: Palm Rest */}
          <div className="flex-1 w-full flex flex-col items-center justify-center bg-gradient-to-b from-[#0f1526] to-[#070a13] relative">
            <div className="w-10 h-10 rounded-full flex items-center justify-center bg-cyan-500/5">
              <div className="w-3 h-3 rounded-full bg-cyan-500/30" />
            </div>
          </div>
        </div>
        
        {/* Bottom Telemetry Counters */}
        <div className="mt-4 px-4 py-2 rounded-xl bg-[#12182b] text-sm font-mono tabular-nums text-slate-300 flex flex-wrap gap-x-3 gap-y-1 items-center justify-center">
          <span title={`LMB: ${leftState.clickCount}`}><strong className="text-slate-100">L:</strong> {formatMouseCount(leftState.clickCount)}</span>
          <span className="text-slate-600">•</span>
          <span title={`MMB: ${middleState.clickCount}`}><strong className="text-slate-100">M:</strong> {formatMouseCount(middleState.clickCount)}</span>
          <span className="text-slate-600">•</span>
          <span title={`RMB: ${rightState.clickCount}`}><strong className="text-slate-100">R:</strong> {formatMouseCount(rightState.clickCount)}</span>
          <span className="text-slate-600">•</span>
          <span title={`M4: ${button4State.clickCount}`}><strong className="text-slate-100">M4:</strong> {formatMouseCount(button4State.clickCount)}</span>
          <span className="text-slate-600">•</span>
          <span title={`M5: ${button5State.clickCount}`}><strong className="text-slate-100">M5:</strong> {formatMouseCount(button5State.clickCount)}</span>
        </div>
        
        {/* Detection Status Badges */}
        <div className="mt-2.5 flex flex-col gap-1.5 items-center w-full">
          {hasDoubleClick && (
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 text-xs font-bold">
              <AlertTriangle size={15} className="text-rose-400" />
              {t('doubleClickDetect')}
            </div>
          )}
          
          {isHolding ? (
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-violet-500/20 text-violet-200 text-xs font-bold animate-pulse">
              <Clock size={15} className="text-violet-300" />
              {t('holdingActive')}
            </div>
          ) : hasHold ? (
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-violet-500/15 text-violet-300 text-xs font-semibold">
              <Clock size={15} className="text-violet-400" />
              {t('holdDetected')} {maxHoldMs > 0 && `(${maxHoldMs} ms)`}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
});
