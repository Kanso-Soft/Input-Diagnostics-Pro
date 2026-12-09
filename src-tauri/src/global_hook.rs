#![allow(dead_code)]
//! Global (works-while-minimized) keyboard/mouse capture.
//!
//! We previously used the rdev crate for this. rdev's Windows hook path
//! (Keyboard::set_global_state, called on every keypress from inside the raw
//! WH_KEYBOARD_LL callback) calls AttachThreadInput against
//! GetForegroundWindow()'s thread before reading keyboard state. That's a
//! cross-process, blocking win32k input-queue operation - harmless while our
//! own window is foreground, but the moment it isn't (e.g. right after
//! minimizing) every keystroke does a cross-process attach into whatever
//! window *is* foreground. That produced the exact symptoms we hit: a beep
//! (Windows' own reaction to a keystroke landing with a clobbered focus
//! state) followed by Windows silently and permanently removing the hook
//! because its callback blew the ~300ms LowLevelHooksTimeout - capture never
//! came back, even after restoring the window.
//!
//! Fix: install the low-level hooks ourselves and keep the hook procedure to
//! the bare minimum - read the raw scan code off the hook's own struct, push
//! it on a channel, return. No AttachThreadInput, no ToUnicode, no IPC, no
//! allocation-heavy work on the OS hook's call stack. A separate thread drains
//! the channel and does the (potentially slow) emit() into the frontend.
//!
//! Unlike the old rdev-based version, set_enabled(false) really uninstalls
//! the hooks (via a custom thread message that breaks the pump loop) instead
//! of just muting a flag - so "only active window" mode means no system-wide
//! hook is installed at all, not just "installed but ignored".

use std::cell::RefCell;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::mpsc::{self, Sender};
use std::sync::OnceLock;
use std::thread;

use tauri::{AppHandle, Emitter};

use windows::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
use windows::Win32::System::Threading::GetCurrentThreadId;
use windows::Win32::UI::WindowsAndMessaging::{
    CallNextHookEx, DispatchMessageW, GetMessageW, PostThreadMessageW, SetWindowsHookExW,
    TranslateMessage, UnhookWindowsHookEx, HC_ACTION, KBDLLHOOKSTRUCT, LLKHF_EXTENDED, MSG,
    MSLLHOOKSTRUCT, WH_KEYBOARD_LL, WH_MOUSE_LL, WM_APP, WM_KEYDOWN, WM_KEYUP, WM_LBUTTONDOWN,
    WM_LBUTTONUP, WM_MBUTTONDOWN, WM_MBUTTONUP, WM_MOUSEHWHEEL, WM_MOUSEWHEEL, WM_RBUTTONDOWN,
    WM_RBUTTONUP, WM_SYSKEYDOWN, WM_SYSKEYUP, WM_XBUTTONDOWN, WM_XBUTTONUP, XBUTTON2,
};

use crate::{KeyEventPayload, MouseEventPayload, MouseScrollPayload};

const WM_APP_QUIT: u32 = WM_APP + 1;
const WHEEL_DELTA: i32 = 120;

/// Raw data lifted off the hook thread; name/string mapping happens later, on
/// the consumer thread, off the OS hook's call stack.
enum RawEvent {
    Key {
        scan_code: u32,
        extended: bool,
        vk_code: u32,
        up: bool,
    },
    MouseButton {
        name: &'static str,
        up: bool,
    },
    MouseWheel {
        delta: i32,
        horizontal: bool,
    },
}

/// Whether captured events should actually be emitted to the frontend. Kept as
/// a belt-and-suspenders check in the consumer thread (in case a couple of
/// events were already queued the instant before a stop() took effect) - the
/// real on/off switch is whether the hooks are installed at all.
static CAPTURE_ENABLED: AtomicBool = AtomicBool::new(false);
/// OS thread id of the currently-running hook pump thread, or 0 if none.
static PUMP_THREAD_ID: AtomicU32 = AtomicU32::new(0);
/// Channel to the (single, long-lived) consumer thread that does the emit() work.
static SENDER: OnceLock<Sender<RawEvent>> = OnceLock::new();

thread_local! {
    /// Only ever touched from the hook pump thread itself: the OS calls a
    /// low-level hook procedure back on the thread that installed it, so this
    /// is a safe, lock-free way for the hook proc to reach its channel.
    static HOOK_TX: RefCell<Option<Sender<RawEvent>>> = const { RefCell::new(None) };
}

pub fn set_enabled(app_handle: AppHandle, enabled: bool) {
    CAPTURE_ENABLED.store(enabled, Ordering::SeqCst);
    if enabled {
        start(app_handle);
    } else {
        stop();
    }
}

fn sender(app_handle: &AppHandle) -> Sender<RawEvent> {
    SENDER
        .get_or_init(|| {
            let (tx, rx) = mpsc::channel::<RawEvent>();
            let app_handle = app_handle.clone();
            thread::spawn(move || {
                for raw in rx {
                    let enabled = CAPTURE_ENABLED.load(Ordering::Relaxed);
                    if enabled {
                        emit_event(&app_handle, raw);
                    }
                }
            });
            tx
        })
        .clone()
}

fn start(app_handle: AppHandle) {
    // If a previous pump thread is still winding down, wait for it.
    for _ in 0..50 {
        if PUMP_THREAD_ID.load(Ordering::SeqCst) == 0 {
            break;
        }
        std::thread::sleep(std::time::Duration::from_millis(10));
    }
    if PUMP_THREAD_ID.load(Ordering::SeqCst) != 0 {
        return; // still running after 500ms — don't double-install
    }
    let tx = sender(&app_handle);

    thread::spawn(move || unsafe {
        let kb_hook = match SetWindowsHookExW(WH_KEYBOARD_LL, Some(hook_proc), None, 0) {
            Ok(h) => h,
            Err(_) => return,
        };
        let mouse_hook = match SetWindowsHookExW(WH_MOUSE_LL, Some(hook_proc), None, 0) {
            Ok(h) => h,
            Err(_) => {
                let _ = UnhookWindowsHookEx(kb_hook);
                return;
            }
        };

        HOOK_TX.with(|cell| *cell.borrow_mut() = Some(tx));
        PUMP_THREAD_ID.store(GetCurrentThreadId(), Ordering::SeqCst);

        let mut msg = MSG::default();
        loop {
            let ret = GetMessageW(&mut msg, None, 0, 0).0;
            if ret <= 0 || msg.message == WM_APP_QUIT {
                break;
            }
            let _ = TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }

        let _ = UnhookWindowsHookEx(kb_hook);
        let _ = UnhookWindowsHookEx(mouse_hook);
        HOOK_TX.with(|cell| *cell.borrow_mut() = None);
        PUMP_THREAD_ID.store(0, Ordering::SeqCst);
    });
}

fn stop() {
    let tid = PUMP_THREAD_ID.load(Ordering::SeqCst);
    if tid != 0 {
        unsafe {
            let _ = PostThreadMessageW(tid, WM_APP_QUIT, WPARAM(0), LPARAM(0));
        }
    }
}

unsafe extern "system" fn hook_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code == HC_ACTION as i32 {
        let msg = wparam.0 as u32;
        HOOK_TX.with(|cell| {
            let borrow = cell.borrow();
            let Some(tx) = borrow.as_ref() else { return };
            match msg {
                WM_KEYDOWN | WM_SYSKEYDOWN | WM_KEYUP | WM_SYSKEYUP => {
                    let kb = &*(lparam.0 as *const KBDLLHOOKSTRUCT);
                    let _ = tx.send(RawEvent::Key {
                        scan_code: kb.scanCode,
                        extended: (kb.flags.0 & LLKHF_EXTENDED.0) != 0,
                        vk_code: kb.vkCode,
                        up: msg == WM_KEYUP || msg == WM_SYSKEYUP,
                    });
                }
                WM_LBUTTONDOWN | WM_LBUTTONUP | WM_RBUTTONDOWN | WM_RBUTTONUP | WM_MBUTTONDOWN
                | WM_MBUTTONUP | WM_XBUTTONDOWN | WM_XBUTTONUP => {
                    let ms = &*(lparam.0 as *const MSLLHOOKSTRUCT);
                    let (name, up) = match msg {
                        WM_LBUTTONDOWN => ("Left", false),
                        WM_LBUTTONUP => ("Left", true),
                        WM_RBUTTONDOWN => ("Right", false),
                        WM_RBUTTONUP => ("Right", true),
                        WM_MBUTTONDOWN => ("Middle", false),
                        WM_MBUTTONUP => ("Middle", true),
                        _ => {
                            let xbutton = (ms.mouseData >> 16) as u16;
                            let name = if xbutton == XBUTTON2 {
                                "Button5"
                            } else {
                                "Button4"
                            };
                            (name, msg == WM_XBUTTONUP)
                        }
                    };
                    let _ = tx.send(RawEvent::MouseButton { name, up });
                }
                WM_MOUSEWHEEL | WM_MOUSEHWHEEL => {
                    let ms = &*(lparam.0 as *const MSLLHOOKSTRUCT);
                    let raw_delta = (ms.mouseData >> 16) as i16 as i32;
                    let _ = tx.send(RawEvent::MouseWheel {
                        delta: raw_delta / WHEEL_DELTA,
                        horizontal: msg == WM_MOUSEHWHEEL,
                    });
                }
                _ => {}
            }
        });
    }
    CallNextHookEx(None, code, wparam, lparam)
}

fn emit_event(app_handle: &AppHandle, raw: RawEvent) {
    let timestamp = crate::now_ms();
    let _ = match raw {
        RawEvent::Key {
            scan_code,
            extended,
            vk_code,
            up,
        } => app_handle.emit(
            "global-key-event",
            KeyEventPayload {
                event_type: if up { "release" } else { "press" },
                key_name: resolve_key_name(scan_code, extended, vk_code),
                scan_code,
                timestamp,
            },
        ),
        RawEvent::MouseButton { name, up } => app_handle.emit(
            "global-mouse-event",
            MouseEventPayload {
                event_type: if up { "release" } else { "press" },
                button: name,
                timestamp,
            },
        ),
        RawEvent::MouseWheel { delta, horizontal } => app_handle.emit(
            "global-mouse-scroll",
            MouseScrollPayload {
                delta_x: if horizontal { delta as i64 } else { 0 },
                delta_y: if horizontal { 0 } else { delta as i64 },
                timestamp,
            },
        ),
    };
}

fn resolve_key_name(scan_code: u32, extended: bool, vk_code: u32) -> std::borrow::Cow<'static, str> {
    if let Some(name) = scancode_to_name(scan_code, extended) {
        return std::borrow::Cow::Borrowed(name);
    }
    match vk_code {
        0x13 => std::borrow::Cow::Borrowed("Pause"),       // VK_PAUSE
        0x2C => std::borrow::Cow::Borrowed("PrintScreen"), // VK_SNAPSHOT
        _ => std::borrow::Cow::Owned(format!("Unknown0x{:02X}", scan_code)),
    }
}

fn scancode_to_name(scan_code: u32, extended: bool) -> Option<&'static str> {
    if !extended {
        return Some(match scan_code {
            0x01 => "Escape",
            0x02 => "Digit1",
            0x03 => "Digit2",
            0x04 => "Digit3",
            0x05 => "Digit4",
            0x06 => "Digit5",
            0x07 => "Digit6",
            0x08 => "Digit7",
            0x09 => "Digit8",
            0x0A => "Digit9",
            0x0B => "Digit0",
            0x0C => "Minus",
            0x0D => "Equal",
            0x0E => "Backspace",
            0x0F => "Tab",
            0x10 => "KeyQ",
            0x11 => "KeyW",
            0x12 => "KeyE",
            0x13 => "KeyR",
            0x14 => "KeyT",
            0x15 => "KeyY",
            0x16 => "KeyU",
            0x17 => "KeyI",
            0x18 => "KeyO",
            0x19 => "KeyP",
            0x1A => "LeftBracket",
            0x1B => "RightBracket",
            0x1C => "Return",
            0x1D => "ControlLeft",
            0x1E => "KeyA",
            0x1F => "KeyS",
            0x20 => "KeyD",
            0x21 => "KeyF",
            0x22 => "KeyG",
            0x23 => "KeyH",
            0x24 => "KeyJ",
            0x25 => "KeyK",
            0x26 => "KeyL",
            0x27 => "SemiColon",
            0x28 => "Quote",
            0x29 => "BackQuote",
            0x2A => "ShiftLeft",
            0x2B => "BackSlash",
            0x2C => "KeyZ",
            0x2D => "KeyX",
            0x2E => "KeyC",
            0x2F => "KeyV",
            0x30 => "KeyB",
            0x31 => "KeyN",
            0x32 => "KeyM",
            0x33 => "Comma",
            0x34 => "Dot",
            0x35 => "Slash",
            0x36 => "ShiftRight",
            0x37 => "KpMultiply",
            0x38 => "Alt",
            0x39 => "Space",
            0x3A => "CapsLock",
            0x3B => "F1",
            0x3C => "F2",
            0x3D => "F3",
            0x3E => "F4",
            0x3F => "F5",
            0x40 => "F6",
            0x41 => "F7",
            0x42 => "F8",
            0x43 => "F9",
            0x44 => "F10",
            0x45 => "NumLock",
            0x46 => "ScrollLock",
            0x47 => "Kp7",
            0x48 => "Kp8",
            0x49 => "Kp9",
            0x4A => "KpMinus",
            0x4B => "Kp4",
            0x4C => "Kp5",
            0x4D => "Kp6",
            0x4E => "KpPlus",
            0x4F => "Kp1",
            0x50 => "Kp2",
            0x51 => "Kp3",
            0x52 => "Kp0",
            0x53 => "KpDelete",
            0x57 => "F11",
            0x58 => "F12",
            _ => return None,
        });
    }

    Some(match scan_code {
        0x1C => "KpReturn",
        0x1D => "ControlRight",
        0x35 => "KpDivide",
        0x37 => "PrintScreen",
        0x38 => "AltGr",
        0x45 => "NumLock",
        0x47 => "Home",
        0x48 => "UpArrow",
        0x49 => "PageUp",
        0x4B => "LeftArrow",
        0x4D => "RightArrow",
        0x4F => "End",
        0x50 => "DownArrow",
        0x51 => "PageDown",
        0x52 => "Insert",
        0x53 => "Delete",
        0x5B => "MetaLeft",
        0x5C => "MetaRight",
        0x5D => "ContextMenu",
        _ => return None,
    })
}
