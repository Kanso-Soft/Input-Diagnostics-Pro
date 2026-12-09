// ─── Key state tracking ─────────────────────────────────────
export interface KeyState {
  pressCount: number;
  isPressed: boolean;
  lastPressTime: number;
  lastReleaseTime: number;
  holdDuration: number;
  chatterCount: number;
  scanCode: number;
  isHolding?: boolean;
  holdTimer?: number;
  hasBeenHeld?: boolean;
}

export function emptyKeyState(): KeyState {
  return {
    pressCount: 0,
    isPressed: false,
    lastPressTime: 0,
    lastReleaseTime: 0,
    holdDuration: 0,
    chatterCount: 0,
    scanCode: 0,
  };
}

// ─── Mouse button state ─────────────────────────────────────
export interface MouseBtnState {
  clickCount: number;
  isPressed: boolean;
  lastPressTime: number;
  lastReleaseTime: number;
  doubleClickCount: number;
  holdDuration: number;
  isHolding?: boolean;
  holdTimer?: number;
  hasBeenHeld?: boolean;
}

export function emptyMouseBtnState(): MouseBtnState {
  return {
    clickCount: 0,
    isPressed: false,
    lastPressTime: 0,
    lastReleaseTime: 0,
    doubleClickCount: 0,
    holdDuration: 0,
  };
}

// ─── Event log ──────────────────────────────────────────────
export type WarningType = "chatter" | "double-click" | "ghost" | "hold";

export interface LogEntry {
  id: number;
  timestamp: number;
  device: "keyboard" | "mouse";
  eventType: "press" | "release" | "scroll" | "scroll-up" | "scroll-down";
  keyOrButton: string;
  displayName: string;
  scanCode?: number;
  duration?: number;
  warning?: WarningType;
}

// ─── Diagnostics statistics ─────────────────────────────────
export interface DiagStats {
  totalKeyPresses: number;
  totalMouseClicks: number;
  maxRollover: number;
  currentRollover: number;
  chatterEvents: number;
  doubleClickEvents: number;
  kbHoldEvents: number;
  mouseHoldEvents: number;
  testedKeys: number;
  totalKeys: number;
  shortestKeyPress: number;
}

export function emptyStats(totalKeys: number): DiagStats {
  return {
    totalKeyPresses: 0,
    totalMouseClicks: 0,
    maxRollover: 0,
    currentRollover: 0,
    chatterEvents: 0,
    doubleClickEvents: 0,
    kbHoldEvents: 0,
    mouseHoldEvents: 0,
    testedKeys: 0,
    totalKeys,
    shortestKeyPress: 0,
  };
}

// ─── Tauri event payloads (from backend) ────────────────────
export interface KeyEventPayload {
  event_type: "press" | "release";
  key_name: string;
  scan_code: number;
  timestamp: number;
}

export interface MouseEventPayload {
  event_type: "press" | "release";
  button: string;
  timestamp: number;
}

export interface MouseScrollPayload {
  delta_x: number;
  delta_y: number;
  timestamp: number;
}
