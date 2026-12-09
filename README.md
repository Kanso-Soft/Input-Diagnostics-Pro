# Input Diagnostics Pro

Input Diagnostics Pro helps you reproduce a key that fires twice, a mouse button that double-clicks on one press, or a wheel that reports movement you didn't expect. The keyboard and mouse views show what Windows received. The event log shows each press and release with its timing. The status bar shows the latest key's scan code.

[Download Input Diagnostics Pro for Windows](https://github.com/Kanso-Soft/Input-Diagnostics-Pro/releases/latest).

![Input Diagnostics Pro showing keyboard and mouse activity alongside the event log](docs/screenshots/overview.png)

Set separate thresholds for keyboard chatter and mouse double-clicks. A quick repeat gets flagged in the log, which you can export as CSV. The keyboard view lets you check modifiers, arrows, the numpad and combinations of keys. The mouse view covers the side buttons and both scroll directions.

Start with the tester in focus. Enable global capture when the problem only shows up in a game or another app. For timing checks, the keyboard and mouse hold test measures the interval between press and release. An example input trace appears in the screenshot.

## Build on Windows

Install WebView2, MSVC Build Tools, Rust, and Node.js.

```powershell
npm ci
npm run tauri dev
npm run tauri build
```

The input checks can be run with `cargo test --manifest-path src-tauri/Cargo.toml --locked --lib`. See [LICENSE](LICENSE).
