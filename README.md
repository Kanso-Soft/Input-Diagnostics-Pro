# Input Diagnostics Pro

A Windows desktop tool for checking keyboard and mouse input. The interface shows keys and buttons as they fire and lets you adjust the thresholds used to spot chatter and unintended double clicks.

Capture starts in the active window. Global capture is optional and its setting is saved between launches. On a shared computer, leave it off unless you are testing the attached hardware.

Built with Rust, Tauri 2, React, and TypeScript. On Windows with WebView2, MSVC Build Tools, Rust, and Node.js installed:

```powershell
npm ci
npm run tauri dev
npm run tauri build
```

The input checks can be run with `cargo test --manifest-path src-tauri/Cargo.toml --locked --lib`. See [LICENSE](LICENSE).
