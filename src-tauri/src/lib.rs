#[cfg(target_os = "windows")]
mod window_geom;

#[cfg(target_os = "windows")]
mod global_hook;
#[cfg(not(target_os = "windows"))]
mod global_hook {
    pub fn set_enabled(_app_handle: tauri::AppHandle, _enabled: bool) {}
}

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Manager, WindowEvent};

use std::borrow::Cow;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

struct TrayMenuState {
    show: MenuItem<tauri::Wry>,
    quit: MenuItem<tauri::Wry>,
}

fn tray_labels(lang: &str) -> (&'static str, &'static str) {
    match lang.trim().to_ascii_lowercase().as_str() {
        "uk" | "uk-ua" | "ua" => ("Показати", "Вийти"),
        "ru" | "ru-ru" => ("Показать", "Выйти"),
        _ => ("Show", "Quit"),
    }
}

#[tauri::command]
fn set_app_language(lang: String, app_handle: tauri::AppHandle) {
    if let Some(tray_state) = app_handle.try_state::<Mutex<TrayMenuState>>() {
        if let Ok(guard) = tray_state.lock() {
            let (show_txt, quit_txt) = tray_labels(&lang);
            let _ = guard.show.set_text(show_txt);
            let _ = guard.quit.set_text(quit_txt);
        }
    }
}

#[tauri::command]
fn set_global_capture(enabled: bool, app_handle: tauri::AppHandle) {
    global_hook::set_enabled(app_handle, enabled);
}

#[derive(Clone, serde::Serialize)]
pub(crate) struct KeyEventPayload {
    event_type: &'static str,
    key_name: Cow<'static, str>,
    scan_code: u32,
    timestamp: f64,
}

#[derive(Clone, serde::Serialize)]
pub(crate) struct MouseEventPayload {
    event_type: &'static str,
    button: &'static str,
    timestamp: f64,
}

#[derive(Clone, serde::Serialize)]
pub(crate) struct MouseScrollPayload {
    delta_x: i64,
    delta_y: i64,
    timestamp: f64,
}

pub(crate) fn now_ms() -> f64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs_f64()
        * 1000.0
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::Builder::new().args(["--minimized"]).build())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![set_global_capture, set_app_language])
        .on_window_event(|window, event| match event {
            WindowEvent::CloseRequested { api, .. } => {
                #[cfg(target_os = "windows")]
                if let Some(webview_window) = window.get_webview_window("main") {
                    window_geom::save_current(&webview_window);
                }

                let app_handle = window.app_handle();
                let store = tauri_plugin_store::StoreBuilder::new(app_handle, "settings.json")
                    .build()
                    .unwrap();
                let minimize_to_tray = store
                    .get("minimize_to_tray")
                    .and_then(|v| v.as_bool())
                    .unwrap_or(false);

                if minimize_to_tray {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
            #[cfg(target_os = "windows")]
            WindowEvent::Focused(focused) => {
                if *focused && !has_live_webview_process() {
                    restart_webview_window(window.app_handle());
                }
            }
            #[cfg(target_os = "windows")]
            WindowEvent::Moved(_) | WindowEvent::Resized(_) => {
                if !has_live_webview_process() {
                    restart_webview_window(window.app_handle());
                }
            }
            _ => {}
        })
        .setup(|app| {
            let app_handle = app.handle().clone();

            // Global (works-while-minimized) capture is opt-in via Settings and starts
            // disabled; if the user previously enabled it, restore that on launch.
            let store =
                tauri_plugin_store::StoreBuilder::new(&app_handle, "settings.json").build()?;
            let always_capture = store
                .get("alwaysCapture")
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            if always_capture {
                global_hook::set_enabled(app_handle.clone(), true);
            }

            let args: Vec<String> = std::env::args().collect();
            let start_minimized = args.iter().any(|arg| arg == "--minimized");

            if !start_minimized {
                #[cfg(target_os = "windows")]
                show_window(app.handle());

                #[cfg(not(target_os = "windows"))]
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                }
            }

            let initial_lang = store
                .get("language")
                .and_then(|v| v.as_str().map(str::to_string))
                .unwrap_or_else(|| "en".to_string());
            let (show_txt, quit_txt) = tray_labels(&initial_lang);
            let quit_i = MenuItem::with_id(app, "quit", quit_txt, true, None::<&str>)?;
            let show_i = MenuItem::with_id(app, "show", show_txt, true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_i, &quit_i])?;
            app.manage(Mutex::new(TrayMenuState {
                show: show_i.clone(),
                quit: quit_i.clone(),
            }));

            let _tray = TrayIconBuilder::new()
                .tooltip("Input Diagnostics Pro")
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "quit" => {
                        #[cfg(target_os = "windows")]
                        if let Some(window) = app.get_webview_window("main") {
                            window_geom::save_current(&window);
                        }
                        app.exit(0);
                    }
                    "show" => {
                        #[cfg(target_os = "windows")]
                        show_window(app);
                        #[cfg(not(target_os = "windows"))]
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                        }
                    }
                    _ => {}
                })
                .on_tray_icon_event(move |tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        #[cfg(target_os = "windows")]
                        show_window(tray.app_handle());
                        #[cfg(not(target_os = "windows"))]
                        if let Some(window) = tray.app_handle().get_webview_window("main") {
                            let _ = window.show();
                        }
                    }
                })
                .build(app)?;

            #[cfg(target_os = "windows")]
            {
                let watchdog_handle = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(2));
                    loop {
                        std::thread::sleep(std::time::Duration::from_millis(800));
                        if IS_RESTARTING_UI.load(std::sync::atomic::Ordering::SeqCst) {
                            continue;
                        }
                        if let Some(window) = watchdog_handle.get_webview_window("main") {
                            if !window_geom::is_hidden(&window) && window.is_visible().unwrap_or(false) {
                                if !has_live_webview_process() {
                                    std::thread::sleep(std::time::Duration::from_millis(250));
                                    if IS_RESTARTING_UI.load(std::sync::atomic::Ordering::SeqCst) {
                                        continue;
                                    }
                                    if !has_live_webview_process() {
                                        restart_webview_window(&watchdog_handle);
                                    }
                                }
                            }
                        }
                    }
                });
            }

            Ok(())
        })
        .build(tauri::generate_context!())
        .map_err(|e| {
            #[cfg(target_os = "windows")]
            {
                let msg = format!(
                    "Microsoft Edge WebView2 Runtime is required for the graphical interface.\n\n\
                    The component was not found or is damaged on your system:\n{e}\n\n\
                    Open the official Microsoft page to download WebView2 now?"
                );
                let title: Vec<u16> = "Input Diagnostics Pro\0".encode_utf16().collect();
                let msg_w: Vec<u16> = format!("{msg}\0").encode_utf16().collect();

                let res = unsafe {
                    windows::Win32::UI::WindowsAndMessaging::MessageBoxW(
                        None,
                        windows::core::PCWSTR::from_raw(msg_w.as_ptr()),
                        windows::core::PCWSTR::from_raw(title.as_ptr()),
                        windows::Win32::UI::WindowsAndMessaging::MB_YESNO
                            | windows::Win32::UI::WindowsAndMessaging::MB_ICONERROR,
                    )
                };

                if res == windows::Win32::UI::WindowsAndMessaging::IDYES {
                    let op: Vec<u16> = "open\0".encode_utf16().collect();
                    let url: Vec<u16> = "https://go.microsoft.com/fwlink/p/?LinkId=2124703\0"
                        .encode_utf16()
                        .collect();

                    unsafe {
                        let _ = windows::Win32::UI::Shell::ShellExecuteW(
                            None,
                            windows::core::PCWSTR::from_raw(op.as_ptr()),
                            windows::core::PCWSTR::from_raw(url.as_ptr()),
                            None,
                            None,
                            windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL,
                        );
                    }
                }
            }
            e
        })
        .expect("error while running tauri application")
        .run(|app_handle, event| match event {
            tauri::RunEvent::ExitRequested { code, api, .. } => {
                if code.is_none() {
                    #[cfg(target_os = "windows")]
                    let is_restarting = IS_RESTARTING_UI.load(std::sync::atomic::Ordering::SeqCst);
                    #[cfg(not(target_os = "windows"))]
                    let is_restarting = false;

                    let store = tauri_plugin_store::StoreBuilder::new(app_handle, "settings.json")
                        .build()
                        .unwrap();
                    let minimize_to_tray = store
                        .get("minimize_to_tray")
                        .and_then(|v| v.as_bool())
                        .unwrap_or(false);

                    if is_restarting || minimize_to_tray {
                        api.prevent_exit();
                    }
                }
            }
            tauri::RunEvent::Exit => {
                #[cfg(target_os = "windows")]
                if let Some(window) = app_handle.get_webview_window("main") {
                    window_geom::save_current(&window);
                }
            }
            _ => {}
        });
}

#[cfg(target_os = "windows")]
fn has_live_webview_process() -> bool {
    use windows::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS,
    };
    use windows::Win32::System::Threading::GetCurrentProcessId;

    let current_pid = unsafe { GetCurrentProcessId() };
    let snapshot = match unsafe { CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) } {
        Ok(s) => s,
        Err(_) => return true,
    };

    let mut entry = PROCESSENTRY32W {
        dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32,
        ..Default::default()
    };

    let mut found = false;
    if unsafe { Process32FirstW(snapshot, &mut entry) }.is_ok() {
        loop {
            if entry.th32ParentProcessID == current_pid {
                let len = entry
                    .szExeFile
                    .iter()
                    .position(|&c| c == 0)
                    .unwrap_or(entry.szExeFile.len());
                let name = String::from_utf16_lossy(&entry.szExeFile[..len]);
                if name.to_lowercase().contains("msedgewebview2.exe") {
                    found = true;
                    break;
                }
            }
            if unsafe { Process32NextW(snapshot, &mut entry) }.is_err() {
                break;
            }
        }
    }
    let _ = unsafe { windows::Win32::Foundation::CloseHandle(snapshot) };
    found
}

#[cfg(target_os = "windows")]
static IS_RESTARTING_UI: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

#[cfg(target_os = "windows")]
fn restart_webview_window(app_handle: &tauri::AppHandle) {
    use std::sync::atomic::Ordering;

    if IS_RESTARTING_UI
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return;
    }

    let remembered_url = app_handle
        .get_webview_window("main")
        .and_then(|w| w.url().ok())
        .map(tauri::WebviewUrl::External);

    if let Some(old_win) = app_handle.get_webview_window("main") {
        window_geom::save_current(&old_win);
        let _ = old_win.destroy();
    }

    let app = app_handle.clone();
    std::thread::spawn(move || {
        struct ResetGuard;
        impl Drop for ResetGuard {
            fn drop(&mut self) {
                IS_RESTARTING_UI.store(false, Ordering::SeqCst);
            }
        }
        let _guard = ResetGuard;

        let wait_start = std::time::Instant::now();
        while app.get_webview_window("main").is_some()
            && wait_start.elapsed() < std::time::Duration::from_secs(2)
        {
            std::thread::sleep(std::time::Duration::from_millis(25));
        }

        std::thread::sleep(std::time::Duration::from_millis(50));

        let geometry = window_geom::load().unwrap_or_else(window_geom::default_geometry);

        let target_url = remembered_url.unwrap_or_else(|| {
            #[cfg(any(dev, debug_assertions))]
            if let Some(ref dev_url) = app.config().build.dev_url {
                return tauri::WebviewUrl::External(dev_url.clone());
            }
            tauri::WebviewUrl::default()
        });

        let builder = tauri::WebviewWindowBuilder::new(&app, "main", target_url)
            .title("Input Diagnostics Pro")
            .inner_size(geometry.width as f64, geometry.height as f64)
            .min_inner_size(1300.0, 800.0)
            .resizable(true)
            .fullscreen(false)
            .visible(false);

        match builder.build() {
            Ok(new_win) => {
                window_geom::apply_and_show(&new_win, geometry);
                let _ = new_win.show();
                let _ = new_win.set_focus();
            }
            Err(e) => {
                eprintln!("Failed to recreate WebviewWindow: {e}");
            }
        }
    });
}

#[cfg(target_os = "windows")]
fn show_window(app_handle: &tauri::AppHandle) {
    let window_opt = app_handle.get_webview_window("main");

    if window_opt.is_none() || !has_live_webview_process() {
        restart_webview_window(app_handle);
        return;
    }

    let window = window_opt.unwrap();
    if window_geom::is_hidden(&window) {
        let geometry = window_geom::load().unwrap_or_else(window_geom::default_geometry);
        window_geom::apply_and_show(&window, geometry);
    } else {
        let _ = window.unminimize();
    }
    let _ = window.show();
    let _ = window.set_focus();
}
