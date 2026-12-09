// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

/// Check if the current process is running with administrator privileges,
/// and if not — relaunch itself elevated via the Windows UAC dialog.
#[cfg(target_os = "windows")]
mod elevation {
    use windows::core::{w, HSTRING, PCWSTR};
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::Security::{
        GetTokenInformation, TokenElevation, TOKEN_ELEVATION, TOKEN_QUERY,
    };
    use windows::Win32::System::Threading::{GetCurrentProcess, OpenProcessToken};
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    pub fn is_elevated() -> bool {
        unsafe {
            let process = GetCurrentProcess();
            let mut token = std::mem::zeroed();
            if OpenProcessToken(process, TOKEN_QUERY, &mut token).is_err() {
                return false;
            }

            let mut elevation: TOKEN_ELEVATION = std::mem::zeroed();
            let mut size: u32 = 0;
            let ok = GetTokenInformation(
                token,
                TokenElevation,
                Some(&mut elevation as *mut TOKEN_ELEVATION as *mut std::ffi::c_void),
                std::mem::size_of::<TOKEN_ELEVATION>() as u32,
                &mut size,
            );
            let _ = CloseHandle(token);

            ok.is_ok() && elevation.TokenIsElevated != 0
        }
    }

    pub fn try_relaunch_elevated() -> bool {
        if let Ok(current_exe) = std::env::current_exe() {
            let exe_str = current_exe.to_string_lossy().to_string();
            let args = std::env::args().skip(1).collect::<Vec<_>>().join(" ");
            let exe_h = HSTRING::from(exe_str);
            let args_h = HSTRING::from(args);
            unsafe {
                let res = ShellExecuteW(
                    None,
                    w!("runas"),
                    &exe_h,
                    if args_h.is_empty() {
                        PCWSTR::null()
                    } else {
                        PCWSTR::from_raw(args_h.as_ptr())
                    },
                    PCWSTR::null(),
                    SW_SHOWNORMAL,
                );
                res.0 as usize > 32
            }
        } else {
            false
        }
    }
}

fn main() {
    #[cfg(target_os = "windows")]
    {
        if !elevation::is_elevated() {
            // Attempt to prompt UAC for elevation. If user accepts, exit the unelevated instance.
            // If user declines UAC, proceed in standard user mode without crashing.
            if elevation::try_relaunch_elevated() {
                std::process::exit(0);
            }
        }
    }

    tauri_keylogger_lib::run()
}
