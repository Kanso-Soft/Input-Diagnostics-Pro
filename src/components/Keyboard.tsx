import React, { useEffect, useRef, useState } from 'react';
import { KeyState } from '../types';
import { useI18n } from '../i18n';

export const TOTAL_KEYS = 104; // Esc(1)+F1-F12(12)+PrtSc(1)+ScrLk(1)+Pause(1) = 16
// Row 1: 14 + Ins(1)+Home(1)+PgUp(1) + NumLock(1)+KpDiv(1)+KpMul(1)+KpMin(1) = 21
// Row 2: 14 + Del(1)+End(1)+PgDn(1) + Kp7(1)+Kp8(1)+Kp9(1)+KpPlus(1) = 21
// Row 3: 13 + Kp4(1)+Kp5(1)+Kp6(1) = 16
// Row 4: 12 + Up(1) + Kp1(1)+Kp2(1)+Kp3(1)+KpRet(1) = 17
// Row 5: 7 + Left(1)+Down(1)+Right(1) + Kp0(1)+KpDel(1) = 13
// Total: 104 keys

interface KeyboardProps {
  keyStates: Record<string, KeyState>;
}

interface KeyConfig {
  id: string;
  label: string;
  width: number;
  height?: number;
  gap?: number;
}

const row0: KeyConfig[] = [
  { id: 'Escape', label: 'Esc', width: 40 },
  { id: 'F1', label: 'F1', width: 40, gap: 24 },
  { id: 'F2', label: 'F2', width: 40 },
  { id: 'F3', label: 'F3', width: 40 },
  { id: 'F4', label: 'F4', width: 40 },
  { id: 'F5', label: 'F5', width: 40, gap: 12 },
  { id: 'F6', label: 'F6', width: 40 },
  { id: 'F7', label: 'F7', width: 40 },
  { id: 'F8', label: 'F8', width: 40 },
  { id: 'F9', label: 'F9', width: 40, gap: 12 },
  { id: 'F10', label: 'F10', width: 40 },
  { id: 'F11', label: 'F11', width: 40 },
  { id: 'F12', label: 'F12', width: 40 },
  { id: 'PrintScreen', label: 'PrtSc', width: 40, gap: 52 },
  { id: 'ScrollLock', label: 'ScrLk', width: 40 },
  { id: 'Pause', label: 'Pause', width: 40 },
];

const row1: KeyConfig[] = [
  { id: 'BackQuote', label: '~', width: 40 },
  { id: 'Digit1', label: '1', width: 40 },
  { id: 'Digit2', label: '2', width: 40 },
  { id: 'Digit3', label: '3', width: 40 },
  { id: 'Digit4', label: '4', width: 40 },
  { id: 'Digit5', label: '5', width: 40 },
  { id: 'Digit6', label: '6', width: 40 },
  { id: 'Digit7', label: '7', width: 40 },
  { id: 'Digit8', label: '8', width: 40 },
  { id: 'Digit9', label: '9', width: 40 },
  { id: 'Digit0', label: '0', width: 40 },
  { id: 'Minus', label: '-', width: 40 },
  { id: 'Equal', label: '=', width: 40 },
  { id: 'Backspace', label: '⌫', width: 84 },
  { id: 'Insert', label: 'Ins', width: 40, gap: 12 },
  { id: 'Home', label: 'Home', width: 40 },
  { id: 'PageUp', label: 'PgUp', width: 40 },
  { id: 'NumLock', label: 'Num', width: 40, gap: 12 },
  { id: 'KpDivide', label: '/', width: 40 },
  { id: 'KpMultiply', label: '*', width: 40 },
  { id: 'KpMinus', label: '-', width: 40 },
];

const row2: KeyConfig[] = [
  { id: 'Tab', label: 'Tab', width: 62 },
  { id: 'KeyQ', label: 'Q', width: 40 },
  { id: 'KeyW', label: 'W', width: 40 },
  { id: 'KeyE', label: 'E', width: 40 },
  { id: 'KeyR', label: 'R', width: 40 },
  { id: 'KeyT', label: 'T', width: 40 },
  { id: 'KeyY', label: 'Y', width: 40 },
  { id: 'KeyU', label: 'U', width: 40 },
  { id: 'KeyI', label: 'I', width: 40 },
  { id: 'KeyO', label: 'O', width: 40 },
  { id: 'KeyP', label: 'P', width: 40 },
  { id: 'LeftBracket', label: '[', width: 40 },
  { id: 'RightBracket', label: ']', width: 40 },
  { id: 'BackSlash', label: '\\', width: 62 },
  { id: 'Delete', label: 'Del', width: 40, gap: 12 },
  { id: 'End', label: 'End', width: 40 },
  { id: 'PageDown', label: 'PgDn', width: 40 },
  { id: 'Kp7', label: '7', width: 40, gap: 12 },
  { id: 'Kp8', label: '8', width: 40 },
  { id: 'Kp9', label: '9', width: 40 },
  { id: 'KpPlus', label: '+', width: 40, height: 84 },
];

const row3: KeyConfig[] = [
  { id: 'CapsLock', label: 'Caps', width: 73 },
  { id: 'KeyA', label: 'A', width: 40 },
  { id: 'KeyS', label: 'S', width: 40 },
  { id: 'KeyD', label: 'D', width: 40 },
  { id: 'KeyF', label: 'F', width: 40 },
  { id: 'KeyG', label: 'G', width: 40 },
  { id: 'KeyH', label: 'H', width: 40 },
  { id: 'KeyJ', label: 'J', width: 40 },
  { id: 'KeyK', label: 'K', width: 40 },
  { id: 'KeyL', label: 'L', width: 40 },
  { id: 'SemiColon', label: ';', width: 40 },
  { id: 'Quote', label: '\'', width: 40 },
  { id: 'Return', label: 'Enter', width: 95 },
  { id: 'Kp4', label: '4', width: 40, gap: 156 },
  { id: 'Kp5', label: '5', width: 40 },
  { id: 'Kp6', label: '6', width: 40 },
];

const row4: KeyConfig[] = [
  { id: 'ShiftLeft', label: 'Shift', width: 95 },
  { id: 'KeyZ', label: 'Z', width: 40 },
  { id: 'KeyX', label: 'X', width: 40 },
  { id: 'KeyC', label: 'C', width: 40 },
  { id: 'KeyV', label: 'V', width: 40 },
  { id: 'KeyB', label: 'B', width: 40 },
  { id: 'KeyN', label: 'N', width: 40 },
  { id: 'KeyM', label: 'M', width: 40 },
  { id: 'Comma', label: ',', width: 40 },
  { id: 'Dot', label: '.', width: 40 },
  { id: 'Slash', label: '/', width: 40 },
  { id: 'ShiftRight', label: 'Shift', width: 117 },
  { id: 'UpArrow', label: '↑', width: 40, gap: 56 },
  { id: 'Kp1', label: '1', width: 40, gap: 56 },
  { id: 'Kp2', label: '2', width: 40 },
  { id: 'Kp3', label: '3', width: 40 },
  { id: 'KpReturn', label: 'Ent', width: 40, height: 84 },
];

const row5: KeyConfig[] = [
  { id: 'ControlLeft', label: 'Ctrl', width: 54 },
  { id: 'MetaLeft', label: 'Win', width: 54 },
  { id: 'Alt', label: 'Alt', width: 54 },
  { id: 'Space', label: '', width: 308 },
  { id: 'AltGr', label: 'AltGr', width: 54 },
  { id: 'ContextMenu', label: 'Menu', width: 54 },
  { id: 'ControlRight', label: 'Ctrl', width: 54 },
  { id: 'LeftArrow', label: '←', width: 40, gap: 12 },
  { id: 'DownArrow', label: '↓', width: 40 },
  { id: 'RightArrow', label: '→', width: 40 },
  { id: 'Kp0', label: '0', width: 84, gap: 12 },
  { id: 'KpDelete', label: '.', width: 40 },
];

const rows = [row0, row1, row2, row3, row4, row5];

interface KeyProps {
  config: KeyConfig;
  state?: KeyState;
}

const Key = React.memo(function Key({ config, state }: KeyProps) {
  const { t } = useI18n();
  let classNames = 'key-base relative group';
  let tooltipTitle = config.label || config.id;
  const hasHistory = Boolean(state && state.pressCount > 0);

  if (state && state.pressCount > 0) {
    const parts = [tooltipTitle, `${t('ttPresses')}${state.pressCount}`];
    if (state.chatterCount && state.chatterCount > 0) parts.push(`${t('ttDoubleClicks')}${state.chatterCount}`);
    if (state.holdDuration && state.holdDuration > 0) parts.push(`${t('ttMaxHold')}${state.holdDuration}${t('ttMs')}`);
    tooltipTitle = parts.join('\n');
  }

  if (!state || state.pressCount === 0) {
    classNames += ' key-untested';
  } else if (state.isPressed) {
    const hasChatter = state.chatterCount && state.chatterCount > 0;
    if (state.isHolding) {
      classNames += hasChatter ? ' key-chatter-holding' : ' key-holding';
    } else {
      classNames += hasChatter ? ' key-chatter-pressed' : ' key-pressed';
    }
  } else {
    const hasChatter = state.chatterCount && state.chatterCount > 0;
    if (hasChatter && state.hasBeenHeld) {
      classNames += ' key-chatter-held-past';
    } else if (hasChatter) {
      classNames += ' key-chatter';
    } else if (state.hasBeenHeld) {
      classNames += ' key-held-past';
    } else {
      classNames += ' key-tested';
    }
  }

  const isModifier = config.width > 50 || config.id.startsWith('F') || config.id === 'Escape' || config.id === 'PrintScreen' || config.id === 'ScrollLock' || config.id === 'Pause';

  const style: React.CSSProperties = {
    width: `${config.width}px`,
    height: `${config.height || 40}px`,
    marginLeft: config.gap ? `${config.gap}px` : undefined,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: 'none',
    ...(config.height && config.height > 40 ? { position: 'absolute', zIndex: 10 } : {})
  };

  const containerStyle: React.CSSProperties = {
    position: 'relative',
    width: `${config.width}px`,
    height: '40px',
    marginLeft: config.gap ? `${config.gap}px` : undefined,
  };

  const labelContent = (
    <>
      {config.id === 'Space' ? (
        <span className="w-16 h-[2px] rounded-full bg-slate-600/50" />
      ) : (
        <span className={`${isModifier ? 'text-xs font-semibold' : 'text-[13px] font-bold'} tracking-tight`}>
          {config.label}
        </span>
      )}
      {hasHistory && state && (
        <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 px-2.5 py-1.5 rounded-lg bg-[#0e1424] text-xs font-mono tabular-nums text-slate-200 whitespace-nowrap hidden group-hover:flex flex-col items-center pointer-events-none z-[100] shadow-[0_8px_24px_rgba(0,0,0,0.85)]">
          <span className="font-bold text-white mb-0.5">{config.label || config.id}</span>
          <span className="text-cyan-300">{t('ttPresses')}{state.pressCount}</span>
          {Boolean(state.chatterCount && state.chatterCount > 0) && (
            <span className="text-rose-400 font-bold">{t('ttDoubleClicks')}{state.chatterCount}</span>
          )}
          {Boolean(state.holdDuration && state.holdDuration > 0) && (
            <span className="text-violet-300">{t('ttMaxHold')}{state.holdDuration}{t('ttMs')}</span>
          )}
        </div>
      )}
    </>
  );

  if (config.height && config.height > 40) {
    style.marginLeft = '0px';
    return (
      <div style={containerStyle}>
        <div className={classNames} style={style}>
          {labelContent}
        </div>
      </div>
    );
  }

  return (
    <div className={classNames} style={style}>
      {labelContent}
    </div>
  );
});

export const Keyboard = React.memo(function Keyboard({ keyStates }: KeyboardProps) {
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

        const scaleW = (width - 16) / targetW;
        const scaleH = (height - 16) / targetH;
        let newScale = Math.min(scaleW, scaleH) * 0.96;
        
        if (newScale > 2.5) newScale = 2.5;
        const roundedScale = Math.round(newScale * 1000) / 1000;
        setScale((prev) => (Math.abs(prev - roundedScale) < 0.005 ? prev : roundedScale));
      }
    });

    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="w-full h-full flex items-center justify-center overflow-hidden relative select-none">
      <div 
        ref={innerRef}
        className="flex flex-col gap-[4.5px] select-none w-max relative"
        style={{ transform: `scale(${scale})`, transformOrigin: 'center' }}
      >
        {rows.map((row, i) => (
          <div key={`row-${i}`} className="flex flex-row gap-[4.5px] relative">
            {row.map((config) => (
              <Key key={config.id} config={config} state={keyStates[config.id]} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
});
