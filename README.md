# Input Diagnostics Pro

When a key repeats or a mouse double-clicks on its own, open Input Diagnostics Pro and try to reproduce it. You can watch the keyboard and mouse light up, then inspect the events with scan codes and timing. Adjust the thresholds for chatter or unintended double-clicks to match the device you are testing.

Download [Input Diagnostics Pro for Windows](https://github.com/Kanso-Soft/Input-Diagnostics-Pro/releases/latest).

![Input Diagnostics Pro showing keyboard and mouse activity and the event log](docs/screenshots/overview.png)

*English frontend preview with local test input.*

Capture starts in the active window. Global capture is optional and its setting is saved between launches. On a shared computer, leave it off unless you are testing the attached hardware.

## Build on Windows

Install WebView2, MSVC Build Tools, Rust, and Node.js.

```powershell
npm ci
npm run tauri dev
npm run tauri build
```

The input checks can be run with `cargo test --manifest-path src-tauri/Cargo.toml --locked --lib`. See [LICENSE](LICENSE).
