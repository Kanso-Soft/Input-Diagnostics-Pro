import { useI18n } from "./i18n";
import React, { useState, useEffect, useRef, useCallback } from "react";
import { load } from "@tauri-apps/plugin-store";
import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import "./App.css";
import { Keyboard, TOTAL_KEYS } from "./components/Keyboard";
import { InfoBar } from "./components/InfoBar";
import { MousePanel } from "./components/MousePanel";
import { StatsPanel } from "./components/StatsPanel";
import { EventLog } from "./components/EventLog";
import { Settings } from "./components/Settings";
import { LatencyTestModal } from "./components/LatencyTestModal";
import {
  KeyState,
  MouseBtnState,
  DiagStats,
  LogEntry,
  KeyEventPayload,
  MouseEventPayload,
  MouseScrollPayload,
  emptyKeyState,
  emptyMouseBtnState,
} from "./types";
import { 
  RotateCcw, 
  Settings as SettingsIcon, 
  Activity, 
  LayoutGrid, 
  Keyboard as KeyboardIcon, 
  Mouse as MouseIcon,
  Volume2,
  VolumeX,
  MoreVertical,
  Radio
} from "lucide-react";

let logIdCounter = 0;

// Display-friendly name for keys
const FRIENDLY_NAMES: Record<string, string> = {
  'BackQuote': '` / ~',
  'Digit1': '1',
  'Digit2': '2',
  'Digit3': '3',
  'Digit4': '4',
  'Digit5': '5',
  'Digit6': '6',
  'Digit7': '7',
  'Digit8': '8',
  'Digit9': '9',
  'Digit0': '0',
  'Minus': '-',
  'Equal': '=',
  'Backspace': 'Backspace',
  'LeftBracket': '[',
  'RightBracket': ']',
  'BackSlash': '\\',
  'SemiColon': ';',
  'Quote': "'",
  'Comma': ',',
  'Dot': '.',
  'Slash': '/',
  'ControlLeft': 'L-Ctrl',
  'ControlRight': 'R-Ctrl',
  'ShiftLeft': 'L-Shift',
  'ShiftRight': 'R-Shift',
  'Alt': 'L-Alt',
  'AltGr': 'R-Alt',
  'MetaLeft': 'L-Win',
  'MetaRight': 'R-Win',
  'ContextMenu': 'Menu',
  'Space': 'Space',
  'Return': 'Enter',
  'Escape': 'Esc',
  'PrintScreen': 'PrtSc',
  'ScrollLock': 'ScrLk',
  'Pause': 'Pause',
  'Insert': 'Ins',
  'Delete': 'Del',
  'PageUp': 'PgUp',
  'PageDown': 'PgDn',
  'UpArrow': '↑',
  'DownArrow': '↓',
  'LeftArrow': '←',
  'RightArrow': '→',
  'KpDivide': 'Num /',
  'KpMultiply': 'Num *',
  'KpMinus': 'Num -',
  'KpPlus': 'Num +',
  'KpReturn': 'Num Enter',
  'KpDelete': 'Num .',
  'Kp0': 'Num 0',
  'Kp1': 'Num 1',
  'Kp2': 'Num 2',
  'Kp3': 'Num 3',
  'Kp4': 'Num 4',
  'Kp5': 'Num 5',
  'Kp6': 'Num 6',
  'Kp7': 'Num 7',
  'Kp8': 'Num 8',
  'Kp9': 'Num 9',
};

function displayName(rdevName: string): string {
  if (FRIENDLY_NAMES[rdevName]) return FRIENDLY_NAMES[rdevName];
  if (rdevName.startsWith("Key")) return rdevName.slice(3);
  if (rdevName.startsWith("Kp")) return "Num " + rdevName.slice(2);
  return rdevName;
}

const CODE_MAPPING: Record<string, string> = {
  'Backquote': 'BackQuote',
  'NumpadDivide': 'KpDivide',
  'NumpadMultiply': 'KpMultiply',
  'NumpadSubtract': 'KpMinus',
  'BracketLeft': 'LeftBracket',
  'BracketRight': 'RightBracket',
  'Backslash': 'BackSlash',
  'Numpad7': 'Kp7',
  'Numpad8': 'Kp8',
  'Numpad9': 'Kp9',
  'NumpadAdd': 'KpPlus',
  'Semicolon': 'SemiColon',
  'Enter': 'Return',
  'Numpad4': 'Kp4',
  'Numpad5': 'Kp5',
  'Numpad6': 'Kp6',
  'Period': 'Dot',
  'ArrowUp': 'UpArrow',
  'Numpad1': 'Kp1',
  'Numpad2': 'Kp2',
  'Numpad3': 'Kp3',
  'NumpadEnter': 'KpReturn',
  'AltLeft': 'Alt',
  'AltRight': 'AltGr',
  'ContextMenu': 'ContextMenu',
  'ArrowLeft': 'LeftArrow',
  'ArrowDown': 'DownArrow',
  'ArrowRight': 'RightArrow',
  'Numpad0': 'Kp0',
  'NumpadDecimal': 'KpDelete',
  'OSLeft': 'MetaLeft',
  'OSRight': 'MetaRight',
};

const BUTTON_MAP = ['Left', 'Middle', 'Right', 'Button4', 'Button5'] as const;

function mapCode(code: string): string {
  return CODE_MAPPING[code] || code;
}

function mapButton(btn: number): string {
  return BUTTON_MAP[btn] || `Button${btn}`;
}

function emptyStats(total: number): DiagStats {
  return {
    totalKeyPresses: 0,
    totalMouseClicks: 0,
    currentRollover: 0,
    maxRollover: 0,
    chatterEvents: 0,
    doubleClickEvents: 0,
    kbHoldEvents: 0,
    mouseHoldEvents: 0,
    testedKeys: 0,
    totalKeys: total,
    shortestKeyPress: 0,
  };
}

// ── Audio Feedback Synthesizer ─────────────────────────────────
class SoundSynth {
  private ctx: AudioContext | null = null;
  private init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playKey() {
    try {
      this.init();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const now = this.ctx.currentTime;
      osc.frequency.setValueAtTime(750, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.02);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.02);
    } catch {}
  }

  playClick() {
    try {
      this.init();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const now = this.ctx.currentTime;
      osc.frequency.setValueAtTime(1100, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.015);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.015);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.015);
    } catch {}
  }
}

const synth = new SoundSynth();

type AppViewMode = 'bento' | 'keyboard' | 'mouse';

function App() {
  const { t, lang, setLang } = useI18n();
  const [viewMode, setViewMode] = useState<AppViewMode>('bento');
  const [keyStates, setKeyStates] = useState<Record<string, KeyState>>({});
  const [mouseStates, setMouseStates] = useState<Record<string, MouseBtnState>>({
    Left: emptyMouseBtnState(),
    Right: emptyMouseBtnState(),
    Middle: emptyMouseBtnState(),
  });
  const [stats, setStats] = useState<DiagStats>(emptyStats(TOTAL_KEYS));
  const [eventLog, setEventLog] = useState<LogEntry[]>([]);

  // Telemetry HUD states
  const [currentKey, setCurrentKey] = useState<string>("—");
  const [scanCode, setScanCode] = useState<number>(0);
  const [kbHoldStats, setKbHoldStats] = useState({ min: 0, max: 0, last: 0 });
  const [mouseHoldStats, setMouseHoldStats] = useState({ min: 0, max: 0, last: 0 });
  const [scrollActive, setScrollActive] = useState({ up: false, down: false });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLatencyTestOpen, setIsLatencyTestOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);

  // Diagnostic thresholds
  const [chatterThreshold, setChatterThreshold] = useState(25);
  const [doubleClickThreshold, setDoubleClickThreshold] = useState(25);
  const [kbHoldThreshold, setKbHoldThreshold] = useState(500);
  const [mouseHoldThreshold, setMouseHoldThreshold] = useState(500);
  
  // Background Global Capture
  const [alwaysCapture, setAlwaysCapture] = useState(false);

  // Hardware Lock LEDs
  const [numLock, setNumLock] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [scrollLockState, setScrollLockState] = useState(false);

  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastScrollLogTimeRef = useRef(0);

  const addLogEntry = useCallback((entry: Omit<LogEntry, "id">) => {
    setEventLog((prev) => {
      const newEntry = { ...entry, id: ++logIdCounter };
      const all = [newEntry, ...prev];
      if (all.length <= 400) return all;

      const mustKeepIds = new Set<number>();
      const maxHoldPerKey = new Map<string, { id: number; duration: number }>();
      const hasDcPerKey = new Set<string>();
      const hasNormalPerKey = new Set<string>();

      for (let i = 0; i < all.length; i++) {
        const e = all[i];
        const key = e.keyOrButton || e.displayName;
        const isDc = e.warning === 'double-click' || e.warning === 'chatter';
        const isHold = !isDc && e.eventType === 'release' && e.duration !== undefined;
        const isNormal = !isDc && !isHold;

        if (isHold) {
          const currentMax = maxHoldPerKey.get(key);
          if (!currentMax || e.duration! > currentMax.duration) {
            maxHoldPerKey.set(key, { id: e.id, duration: e.duration! });
          }
        }

        if (isDc && !hasDcPerKey.has(key)) {
          hasDcPerKey.add(key);
          mustKeepIds.add(e.id);
        }

        if (isNormal && !hasNormalPerKey.has(key)) {
          hasNormalPerKey.add(key);
          mustKeepIds.add(e.id);
        }
      }

      for (const val of maxHoldPerKey.values()) {
        mustKeepIds.add(val.id);
      }

      const toKeep: LogEntry[] = [];
      let count = 0;
      
      for (let i = 0; i < all.length; i++) {
        const e = all[i];
        const isMustKeep = mustKeepIds.has(e.id);

        if (isMustKeep || count < 350) {
          toKeep.push(e);
          count++;
        }
      }
      return toKeep;
    });
  }, []);

  const keyStatesRef = useRef<Record<string, KeyState>>({});
  const mouseStatesRef = useRef<Record<string, MouseBtnState>>({});

  useEffect(() => {
    keyStatesRef.current = keyStates;
  }, [keyStates]);
  useEffect(() => {
    mouseStatesRef.current = mouseStates;
  }, [mouseStates]);

  useEffect(() => {
    const initStore = async () => {
      try {
        const store = await load('settings.json', { autoSave: true });
        const ct = await store.get<number>('chatterThreshold');
        if (ct != null) setChatterThreshold(ct);
        const dct = await store.get<number>('doubleClickThreshold');
        if (dct != null) setDoubleClickThreshold(dct);
        const kbHt = await store.get<number>('kbHoldThreshold');
        if (kbHt != null) setKbHoldThreshold(kbHt);
        const mHt = await store.get<number>('mouseHoldThreshold');
        if (mHt != null) setMouseHoldThreshold(mHt);
        const ac = await store.get<boolean>('alwaysCapture');
        if (ac != null) setAlwaysCapture(ac);
        const snd = await store.get<boolean>('soundEnabled');
        if (snd != null) setSoundEnabled(snd);
      } catch (err) {
        console.error("Failed to load settings in App.tsx", err);
      }
    };
    initStore();
  }, []);

  useEffect(() => {
    invoke('set_global_capture', { enabled: alwaysCapture }).catch((err) => {
      console.error("Failed to set global capture mode", err);
    });
  }, [alwaysCapture]);

  const handleAlwaysCaptureChange = useCallback(async (val: boolean) => {
    setAlwaysCapture(val);
    try {
      const store = await load('settings.json', { autoSave: true });
      await store.set('alwaysCapture', val);
      await store.save();
    } catch (err) {
      console.error("Failed to persist alwaysCapture setting", err);
    }
  }, []);

  const handleSoundToggle = useCallback(async (val: boolean) => {
    setSoundEnabled(val);
    try {
      const store = await load('settings.json', { autoSave: true });
      await store.set('soundEnabled', val);
      await store.save();
    } catch (err) {
      console.error("Failed to persist sound setting", err);
    }
  }, []);

  // Key and Mouse processing
  const processKeyPress = useCallback((key_name: string, scan_code: number, now: number) => {
    if (key_name === "NumLock") setNumLock((p) => !p);
    if (key_name === "CapsLock") setCapsLock((p) => !p);
    if (key_name === "ScrollLock") setScrollLockState((p) => !p);

    const prev = keyStatesRef.current;
    const existing = prev[key_name] || emptyKeyState();
    if (existing.isPressed) return;

    if (soundEnabled) synth.playKey();

    setCurrentKey(displayName(key_name));
    setScanCode(scan_code);

    const isFirstPress = existing.pressCount === 0;
    let chatterInc = 0;
    if (existing.lastReleaseTime > 0 && now - existing.lastReleaseTime < chatterThreshold) {
      chatterInc = 1;
    }

    setStats((s) => ({
      ...s,
      totalKeyPresses: s.totalKeyPresses + 1,
      currentRollover: s.currentRollover + 1,
      maxRollover: Math.max(s.maxRollover, s.currentRollover + 1),
      chatterEvents: s.chatterEvents + chatterInc,
      testedKeys: isFirstPress ? s.testedKeys + 1 : s.testedKeys,
    }));

    addLogEntry({
      timestamp: Date.now(),
      device: "keyboard",
      keyOrButton: key_name,
      displayName: displayName(key_name),
      eventType: "press",
      warning: chatterInc > 0 ? "chatter" : undefined,
    });

    const newState = {
      ...existing,
      pressCount: existing.pressCount + 1,
      isPressed: true,
      lastPressTime: now,
      scanCode: scan_code,
      chatterCount: existing.chatterCount + chatterInc,
      isHolding: false,
      holdTimer: window.setTimeout(() => {
        const current = keyStatesRef.current[key_name];
        if (current && current.isPressed) {
          keyStatesRef.current[key_name] = { ...current, isHolding: true, hasBeenHeld: true };
          setKeyStates({ ...keyStatesRef.current });
        }
      }, kbHoldThreshold),
    };

    keyStatesRef.current = { ...prev, [key_name]: newState };
    setKeyStates({ ...keyStatesRef.current });
  }, [chatterThreshold, kbHoldThreshold, addLogEntry, soundEnabled]);

  const processKeyRelease = useCallback((key_name: string, now: number) => {
    const prev = keyStatesRef.current;
    const existing = prev[key_name] || emptyKeyState();
    if (!existing.isPressed) return;

    const duration = Math.round(now - existing.lastPressTime);
    setKbHoldStats(prev => ({
      min: prev.min === 0 ? duration : Math.min(prev.min, duration),
      max: Math.max(prev.max, duration),
      last: duration,
    }));

    const isHold = duration >= kbHoldThreshold;
    const wasHeld = existing.hasBeenHeld || existing.isHolding || isHold;

    setStats((s) => ({
      ...s,
      currentRollover: Math.max(0, s.currentRollover - 1),
      shortestKeyPress: s.shortestKeyPress === 0 ? duration : Math.min(s.shortestKeyPress, duration),
      kbHoldEvents: s.kbHoldEvents + (isHold ? 1 : 0),
    }));

    addLogEntry({
      timestamp: Date.now(),
      device: "keyboard",
      keyOrButton: key_name,
      displayName: displayName(key_name),
      eventType: "release",
      duration,
      warning: isHold ? "hold" : undefined,
    });

    const newState = {
      ...existing,
      isPressed: false,
      lastReleaseTime: now,
      isHolding: false,
      hasBeenHeld: wasHeld,
      holdDuration: Math.max(existing.holdDuration || 0, duration),
    };

    if (existing.holdTimer) {
      window.clearTimeout(existing.holdTimer);
    }

    keyStatesRef.current = { ...prev, [key_name]: newState };
    setKeyStates({ ...keyStatesRef.current });
  }, [kbHoldThreshold, addLogEntry]);

  const processMousePress = useCallback((button: string, now: number) => {
    const prev = mouseStatesRef.current;
    const existing = prev[button] || emptyMouseBtnState();
    let dcInc = 0;
    if (existing.lastReleaseTime > 0 && now - existing.lastReleaseTime < doubleClickThreshold) {
      dcInc = 1;
    }

    if (soundEnabled) synth.playClick();

    setStats((s) => ({
      ...s,
      totalMouseClicks: s.totalMouseClicks + 1,
      doubleClickEvents: s.doubleClickEvents + dcInc,
    }));

    addLogEntry({
      timestamp: Date.now(),
      device: "mouse",
      keyOrButton: button,
      displayName: button,
      eventType: "press",
      warning: dcInc > 0 ? "double-click" : undefined,
    });

    const newState = {
      ...existing,
      isPressed: true,
      clickCount: existing.clickCount + 1,
      lastPressTime: now,
      doubleClickCount: existing.doubleClickCount + dcInc,
      isHolding: false,
      holdTimer: window.setTimeout(() => {
        const current = mouseStatesRef.current[button];
        if (current && current.isPressed) {
          mouseStatesRef.current[button] = { ...current, isHolding: true, hasBeenHeld: true };
          setMouseStates({ ...mouseStatesRef.current });
        }
      }, mouseHoldThreshold),
    };

    mouseStatesRef.current = { ...prev, [button]: newState };
    setMouseStates({ ...mouseStatesRef.current });
  }, [doubleClickThreshold, mouseHoldThreshold, addLogEntry, soundEnabled]);

  const processMouseRelease = useCallback((button: string, now: number) => {
    const prev = mouseStatesRef.current;
    const existing = prev[button];
    if (!existing || !existing.isPressed) return;

    const duration = Math.round(now - existing.lastPressTime);
    setMouseHoldStats(prev => ({
      min: prev.min === 0 ? duration : Math.min(prev.min, duration),
      max: Math.max(prev.max, duration),
      last: duration,
    }));

    const isHold = duration >= mouseHoldThreshold;
    const wasHeld = existing.hasBeenHeld || existing.isHolding || isHold;

    setStats((s) => ({
      ...s,
      mouseHoldEvents: s.mouseHoldEvents + (isHold ? 1 : 0),
    }));

    addLogEntry({
      timestamp: Date.now(),
      device: "mouse",
      keyOrButton: button,
      displayName: button,
      eventType: "release",
      duration,
      warning: isHold ? "hold" : undefined,
    });

    const newState = {
      ...existing,
      isPressed: false,
      lastReleaseTime: now,
      isHolding: false,
      hasBeenHeld: wasHeld,
      holdDuration: Math.max(existing.holdDuration || 0, duration),
    };

    if (existing.holdTimer) {
      window.clearTimeout(existing.holdTimer);
    }

    mouseStatesRef.current = { ...prev, [button]: newState };
    setMouseStates({ ...mouseStatesRef.current });
  }, [mouseHoldThreshold, addLogEntry]);

  const processScroll = useCallback((deltaY: number) => {
    setScrollActive((prev) => {
      const up = deltaY < 0;
      const down = deltaY > 0;
      if (prev.up === up && prev.down === down) return prev;
      return { up, down };
    });

    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      setScrollActive({ up: false, down: false });
    }, 150);

    const now = Date.now();
    if (now - lastScrollLogTimeRef.current > 60) {
      lastScrollLogTimeRef.current = now;
      addLogEntry({
        timestamp: now,
        device: "mouse",
        keyOrButton: "Wheel",
        displayName: "Wheel",
        eventType: deltaY < 0 ? "scroll-up" : "scroll-down",
      });
    }
  }, [addLogEntry]);

  const releaseAllPressed = useCallback(() => {
    const now = performance.now();
    Object.keys(keyStatesRef.current).forEach((key_name) => {
      if (keyStatesRef.current[key_name]?.isPressed) processKeyRelease(key_name, now);
    });
    Object.keys(mouseStatesRef.current).forEach((button) => {
      if (mouseStatesRef.current[button]?.isPressed) processMouseRelease(button, now);
    });
  }, [processKeyRelease, processMouseRelease]);

  // DOM Event Listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.getModifierState) {
        setCapsLock(e.getModifierState('CapsLock'));
        setNumLock(e.getModifierState('NumLock'));
        setScrollLockState(e.getModifierState('ScrollLock'));
      }
      if (e.repeat) return;
      e.preventDefault();
      processKeyPress(mapCode(e.code), e.keyCode, performance.now());
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.getModifierState) {
        setCapsLock(e.getModifierState('CapsLock'));
        setNumLock(e.getModifierState('NumLock'));
        setScrollLockState(e.getModifierState('ScrollLock'));
      }
      e.preventDefault();
      processKeyRelease(mapCode(e.code), performance.now());
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
      }
      processMousePress(mapButton(e.button), performance.now());
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
      }
      processMouseRelease(mapButton(e.button), performance.now());
    };

    const handleWheel = (e: WheelEvent) => processScroll(e.deltaY);
    const handleContextMenu = (e: Event) => e.preventDefault();
    const handleBlur = () => { if (!alwaysCapture) releaseAllPressed(); };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp, { passive: false });
    window.addEventListener('mousedown', handleMouseDown, { passive: false });
    window.addEventListener('mouseup', handleMouseUp, { passive: false });
    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('contextmenu', handleContextMenu, { passive: false });
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('blur', handleBlur);
    };
  }, [alwaysCapture, processKeyPress, processKeyRelease, processMousePress, processMouseRelease, processScroll, releaseAllPressed]);

  // Global Capture Hook Listeners
  useEffect(() => {
    if (!alwaysCapture) return;

    const perfToEpochOffset = Date.now() - performance.now();
    const toPerfNow = (epochMs: number) => epochMs - perfToEpochOffset;

    const unlistenKey = listen<KeyEventPayload>('global-key-event', (e) => {
      if (document.hasFocus()) return;
      const { event_type, key_name, scan_code, timestamp } = e.payload;
      const now = toPerfNow(timestamp);
      if (event_type === 'press') processKeyPress(key_name, scan_code, now);
      else processKeyRelease(key_name, now);
    });

    const unlistenMouse = listen<MouseEventPayload>('global-mouse-event', (e) => {
      if (document.hasFocus()) return;
      const { event_type, button, timestamp } = e.payload;
      const now = toPerfNow(timestamp);
      if (event_type === 'press') processMousePress(button, now);
      else processMouseRelease(button, now);
    });

    const unlistenScroll = listen<MouseScrollPayload>('global-mouse-scroll', (e) => {
      if (document.hasFocus()) return;
      processScroll(-e.payload.delta_y);
    });

    return () => {
      unlistenKey.then((f) => f());
      unlistenMouse.then((f) => f());
      unlistenScroll.then((f) => f());
    };
  }, [alwaysCapture, processKeyPress, processKeyRelease, processMousePress, processMouseRelease, processScroll]);

  // Reset Handlers
  const handleReset = useCallback(() => {
    Object.values(keyStatesRef.current).forEach(state => {
      if (state.holdTimer) clearTimeout(state.holdTimer);
    });
    Object.values(mouseStatesRef.current).forEach(state => {
      if (state.holdTimer) clearTimeout(state.holdTimer);
    });

    setKeyStates({});
    keyStatesRef.current = {};
    
    const emptyMouse = {
      Left: emptyMouseBtnState(),
      Right: emptyMouseBtnState(),
      Middle: emptyMouseBtnState(),
    };
    setMouseStates(emptyMouse);
    mouseStatesRef.current = emptyMouse;
    
    setStats(emptyStats(TOTAL_KEYS));
    setEventLog([]);
    setCurrentKey("—");
    setScanCode(0);
    setKbHoldStats({ min: 0, max: 0, last: 0 });
    setMouseHoldStats({ min: 0, max: 0, last: 0 });
    logIdCounter = 0;
  }, []);

  const handleClearLog = useCallback(() => {
    setEventLog([]);
  }, []);

  const handleImportLog = useCallback((imported: LogEntry[]) => {
    setEventLog(imported);
    logIdCounter = Math.max(logIdCounter, ...imported.map((e) => e.id || 0)) + 1;
  }, []);

  const handleOpenSettings = useCallback(() => setIsSettingsOpen(true), []);
  const handleCloseSettings = useCallback(() => setIsSettingsOpen(false), []);
  const handleOpenLatencyTest = useCallback(() => setIsLatencyTestOpen(true), []);
  const handleCloseLatencyTest = useCallback(() => setIsLatencyTestOpen(false), []);
  const handleToggleLang = useCallback(() => {
    const order = ['en', 'uk', 'ru'] as const;
    setLang(order[(order.indexOf(lang) + 1) % order.length]);
  }, [lang, setLang]);

  return (
    <div 
      className="w-full h-screen flex flex-col overflow-hidden select-none bg-[#080b12] text-slate-100"
    >
      {/* ── Top Window Chrome & Navigation Bar ──────────────── */}
      <header 
        className="flex justify-between items-center px-5 h-[52px] bg-[#0c101e] border-b border-white/5 select-none relative z-30 flex-shrink-0"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
        data-tauri-drag-region="true"
      >
        {/* Brand & Status Pill */}
        <div 
          className="flex items-center gap-3 shrink-0"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          data-tauri-drag-region="false"
        >
          <div className="w-8 h-8 rounded-xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center">
            <Activity size={18} />
          </div>
          <div className="flex items-center gap-2">
            <h1 className="text-xs font-bold text-slate-100 tracking-wider font-mono uppercase">
              Input Diagnostics <span className="text-cyan-400">Pro</span>
            </h1>
            {alwaysCapture && (
              <span className="flex items-center gap-1.5 text-xs font-mono font-bold text-rose-400 bg-rose-500/10 px-2.5 py-0.5 rounded-full">
                <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
                {t('globalHookBadge')}
              </span>
            )}
          </div>
        </div>

        {/* View Layout Switcher (Centered) - Filled Tonal Style */}
        <div 
          className="flex bg-[#12182b] p-1 rounded-xl shrink-0 gap-1"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          data-tauri-drag-region="false"
        >
          <button
            onClick={() => setViewMode('bento')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'bento' 
                ? 'bg-cyan-500/15 text-cyan-300' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
            }`}
          >
            <LayoutGrid size={15} />
            <span>{t('viewStudioGrid')}</span>
          </button>

          <button
            onClick={() => setViewMode('keyboard')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'keyboard' 
                ? 'bg-cyan-500/15 text-cyan-300' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
            }`}
          >
            <KeyboardIcon size={15} />
            <span>{t('viewKeyboardLab')}</span>
          </button>

          <button
            onClick={() => setViewMode('mouse')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'mouse' 
                ? 'bg-cyan-500/15 text-cyan-300' 
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
            }`}
          >
            <MouseIcon size={15} />
            <span>{t('viewMouseLab')}</span>
          </button>
        </div>

        {/* Right Action Controls */}
        <div 
          className="flex items-center gap-2 shrink-0 relative"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          data-tauri-drag-region="false"
        >
          <button
            onClick={handleOpenLatencyTest}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 transition-all shadow-sm cursor-pointer"
          >
            <Activity size={14} className="text-emerald-400" />
            <span>{t('latencyTest')}</span>
          </button>

          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#12182b] hover:bg-[#18213b] text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw size={13} className="text-slate-400" />
            <span>{t('resetCounters')}</span>
          </button>

          <button
            onClick={handleOpenSettings}
            className="px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-xs font-bold bg-[#12182b] hover:bg-[#18213b] text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <SettingsIcon size={14} className="text-slate-400" />
            <span>{t('settings')}</span>
          </button>

          <button
            onClick={handleToggleLang}
            className="px-3 py-1.5 rounded-xl flex items-center justify-center text-xs font-bold font-mono tracking-wider bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 transition-all cursor-pointer"
            title={t('switchLanguageTitle')}
          >
            {lang.toUpperCase()}
          </button>

          {/* Secondary Actions Menu "•••" */}
          <div className="relative">
            <button
              onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
              className="w-8 h-8 rounded-xl flex items-center justify-center bg-[#12182b] hover:bg-[#18213b] text-slate-400 hover:text-white transition-colors cursor-pointer"
              title={t('moreOptionsTitle')}
            >
              <MoreVertical size={16} />
            </button>

            {isMoreMenuOpen && (
              <div 
                className="absolute right-0 top-full mt-2 w-52 rounded-2xl bg-[#12182b] shadow-2xl p-1.5 z-50 flex flex-col gap-1 text-xs select-none"
                style={{ border: 'none' }}
              >
                {/* RECOVERY TRAMPOLINE: SoundToggle -> handleSoundToggle() */}
                <button
                  onClick={() => {
                    handleSoundToggle(!soundEnabled);
                    setIsMoreMenuOpen(false);
                  }}
                  className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-slate-200 hover:bg-[#1a233e] hover:text-white transition-colors cursor-pointer"
                >
                  {soundEnabled ? <Volume2 size={15} className="text-cyan-400" /> : <VolumeX size={15} className="text-slate-400" />}
                  <span>{t('audioFeedbackStatus')}: {soundEnabled ? t('statusOn') : t('statusOff')}</span>
                </button>

                {/* RECOVERY TRAMPOLINE: GlobalHookToggle -> handleAlwaysCaptureChange() */}
                <button
                  onClick={() => {
                    handleAlwaysCaptureChange(!alwaysCapture);
                    setIsMoreMenuOpen(false);
                  }}
                  className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-slate-200 hover:bg-[#1a233e] hover:text-white transition-colors cursor-pointer"
                >
                  <Radio size={15} className={alwaysCapture ? 'text-rose-400' : 'text-slate-400'} />
                  <span>{t('globalHookStatus')}: {alwaysCapture ? t('statusOn') : t('statusOff')}</span>
                </button>

                {/* RECOVERY TRAMPOLINE: ClearAllLogs -> handleClearLog() */}
                <button
                  onClick={() => {
                    handleClearLog();
                    setIsMoreMenuOpen(false);
                  }}
                  className="flex items-center gap-2.5 w-full px-3 py-2 rounded-xl text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer"
                >
                  <RotateCcw size={15} className="text-rose-400" />
                  <span>{t('clearLog')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Top Telemetry HUD ──────────────────────────────── */}
      <div className="px-5 pt-3 pb-1 flex-shrink-0">
        <InfoBar
          currentKey={currentKey}
          scanCode={scanCode}
          kbHoldStats={kbHoldStats}
          mouseHoldStats={mouseHoldStats}
          numLock={numLock}
          capsLock={capsLock}
          scrollLock={scrollLockState}
        />
      </div>

      {/* ── Dynamic Layout Engine ───────────────────────────── */}
      <main className="flex-1 min-h-0 flex flex-col p-4 overflow-hidden">
        {viewMode === 'bento' && (
          <div className="flex-1 flex flex-col gap-3 min-h-0 overflow-hidden">
            {/* Upper Bento: StatsPanel & Keyboard */}
            <div className="flex flex-row gap-3 flex-1 min-h-0 items-stretch">
              <div className="w-[400px] xl:w-[440px] flex-shrink-0 flex">
                <div className="w-full h-full">
                  <StatsPanel stats={stats} />
                </div>
              </div>
              
              <div className="flex-1 flex min-w-0 items-center justify-center relative overflow-hidden luma-card rounded-2xl bg-[#0e1424] p-2">
                <div className="relative z-10 w-full h-full flex items-center justify-center">
                  <Keyboard keyStates={keyStates} />
                </div>
              </div>
            </div>

            {/* Lower Bento: MousePanel & EventLog */}
            <div className="flex flex-row gap-3 flex-1 min-h-0 items-stretch">
              <div className="w-[400px] xl:w-[440px] flex-shrink-0 flex items-center justify-center relative overflow-hidden luma-card rounded-2xl bg-[#0e1424]">
                <div className="relative z-10 w-full h-full flex items-center justify-center">
                  <MousePanel mouseStates={mouseStates} scrollActive={scrollActive} />
                </div>
              </div>
              
              <div className="flex-1 flex min-w-0">
                <div className="w-full flex-1 h-full">
                  <EventLog entries={eventLog} onClear={handleClearLog} onImport={handleImportLog} />
                </div>
              </div>
            </div>
          </div>
        )}

        {viewMode === 'keyboard' && (
          <div className="flex-1 flex flex-col gap-3 min-h-0 overflow-hidden">
            <div className="flex-1 flex min-w-0 items-center justify-center relative overflow-hidden luma-card rounded-2xl bg-[#0e1424] p-4">
              <div className="relative z-10 w-full h-full flex items-center justify-center">
                <Keyboard keyStates={keyStates} />
              </div>
            </div>

            <div className="h-[210px] flex flex-row gap-3 min-h-0 shrink-0">
              <div className="w-[400px] xl:w-[440px] shrink-0">
                <StatsPanel stats={stats} />
              </div>
              <div className="flex-1 min-w-0">
                <EventLog entries={eventLog} onClear={handleClearLog} onImport={handleImportLog} />
              </div>
            </div>
          </div>
        )}

        {viewMode === 'mouse' && (
          <div className="flex-1 flex flex-row gap-3 min-h-0 overflow-hidden">
            <div className="w-[420px] xl:w-[460px] flex-shrink-0 flex items-center justify-center relative overflow-hidden luma-card rounded-2xl bg-[#0e1424] p-4">
              <div className="relative z-10 w-full h-full flex items-center justify-center">
                <MousePanel mouseStates={mouseStates} scrollActive={scrollActive} />
              </div>
            </div>

            <div className="flex-1 flex flex-col gap-3 min-w-0">
              <div className="h-[210px] shrink-0">
                <StatsPanel stats={stats} />
              </div>
              <div className="flex-1 min-h-0">
                <EventLog entries={eventLog} onClear={handleClearLog} onImport={handleImportLog} />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ── Modals Built on <ModalShell> ─────────────────────── */}
      <Settings
        isOpen={isSettingsOpen}
        onClose={handleCloseSettings}
        chatterThreshold={chatterThreshold}
        doubleClickThreshold={doubleClickThreshold}
        kbHoldThreshold={kbHoldThreshold}
        mouseHoldThreshold={mouseHoldThreshold}
        onChatterThresholdChange={setChatterThreshold}
        onDoubleClickThresholdChange={setDoubleClickThreshold}
        onKbHoldThresholdChange={setKbHoldThreshold}
        onMouseHoldThresholdChange={setMouseHoldThreshold}
        alwaysCapture={alwaysCapture}
        onAlwaysCaptureChange={handleAlwaysCaptureChange}
        soundEnabled={soundEnabled}
        onSoundEnabledChange={handleSoundToggle}
      />

      <LatencyTestModal
        isOpen={isLatencyTestOpen}
        onClose={handleCloseLatencyTest}
      />
    </div>
  );
}

export default App;
