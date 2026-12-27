# Running JANUS on Windows

## Desktop

From a source checkout, follow [Building and verifying](#building-and-verifying) below to generate `releases\desktop\JANUS.exe`. If you have built a [portable archive](PACKAGING.md), extract it into a writable folder and double-click `JANUS.exe`. Keep the DLLs and the `app` folder beside it. Windows x64, .NET Framework 4.8 and the Microsoft Edge WebView2 Runtime are required. This is an unsigned portable WinForms executable with an embedded WebView2 control. There is no installer, running web server or Node.js dependency for desktop use.

The application maps its bundled assets to the private WebView2 origin `https://janus.test/`. That address only works inside this window. The desktop profile, saves and browser caches live under `UserData` beside the executable. Check `UserData\Exports` for downloads. Exit JANUS before replacing its program files. Export scenarios before moving to another folder or machine. Keep `UserData` private and exclude it from releases.

## Browser

Double-click `START_JANUS.bat` from the checkout or extracted web release. Keep the terminal open and use **Ctrl+C** there to stop the server. If the browser does not open automatically, visit [127.0.0.1 on port 4173](http://127.0.0.1:4173/). The browser edition needs Node.js 22.12 or newer. The prebuilt release runs offline. A source checkout needs npm and network access to fetch missing dependencies before its first build.

The batch launcher checks for a missing build and newer source files. To refresh after deleting a source file, run `BUILD_JANUS.bat`. To launch without opening a browser, run `START_JANUS.bat --no-open`. For another port, append `--port 4180`. The server listens exclusively on the IPv4 loopback interface. Use the numeric address printed by the terminal. Opening `dist/index.html` directly from Explorer bypasses the module server and can break workers.

Browser saves are tied to the browser profile, hostname and port. The development server, desktop edition and production browser session have separate storage. Use World DNA export and import to transfer a simulation. Your default browser controls its own cache and download location.

## Building and verifying

In the project root, run the following commands from PowerShell. Batch and Node commands work without changing PowerShell execution policies.

```powershell
node scripts/launch-setup.mjs --browsers
.\RUN_TESTS.bat
.\BUILD_JANUS.bat desktop
```

The optional `--browsers` flag installs local Chromium for Playwright. Omit it for an ordinary build. `BUILD_JANUS.bat` alone produces the browser bundle in `dist`. Adding `desktop` also compiles the native host and runs a hidden smoke test. With an existing production web build, use `node scripts/desktop.mjs --verify` to repeat just the desktop step. On PowerShell installations that permit local scripts, `.\SETUP_JANUS.ps1 -Build -Test` and `.\START_JANUS.ps1 -NoOpen` are also available.

The desktop build targets Windows x64. It uses the Windows .NET Framework compiler and the Windows tar utility. The first build downloads a SHA-256-pinned Microsoft WebView2 SDK package from NuGet into `.local/desktop`. Runtime dependencies are the SDK's two .NET assemblies and x64 loader plus the installed WebView2 Runtime. The package includes [third-party notices](../THIRD_PARTY_NOTICES.md).

The smoke check uses an isolated profile under `.local/desktop/tmp`. It loads the real compiled app, checks for a canvas, clicks Play, requires a worker response and advancing day, pauses, saves a checkpoint and exports World DNA. It checks the saved and exported days against the running simulation. Inspect `janus-viewport.png`, `janus-world.json` and `janus-smoke.txt` in that directory for the captured WebView2 viewport, downloaded world and status.

### Check desktop and browser interoperability

Run the desktop verification above after installing Playwright Chromium. Start `.\START_JANUS.bat --no-open`, then run `node scripts/launch-check.mjs` in a second terminal in the project root. For a custom port, append the port number. This test opens a fresh headless browser, blocks external requests, imports the native export, saves a checkpoint, reloads the app, restores the checkpoint and compares the re-exported JSON with the original.

The initial integrated build passed these checks on Windows 11 x64 with WebView2 159.0.4402.72. The native test advanced Port Aurora from day 30 to day 31, confirmed two worker replies and exported the 5,000-resident scenario. Chromium restored day 31, produced matching World DNA and recorded no external requests, page exceptions or console errors. The 1360 × 800 WebView2 viewport was also inspected. These checks exercise an installed runtime on one machine. They do not test an installer, code signing, a second Windows version or a missing runtime.

### Recreate the icon

The Windows icon is a multi-resolution rendering of `assets/icon.svg`. To regenerate it after changing the mark, install Chromium with the command above, then run the following from PowerShell.

```powershell
$env:TEMP = $env:TMP = (Resolve-Path .local/tmp).Path
$env:PLAYWRIGHT_BROWSERS_PATH = (Resolve-Path .local/browsers).Path
node scripts/desktop-icon.mjs
```

## Troubleshooting

- **The port is busy.** Stop the previous terminal, or use `START_JANUS.bat --port 4180`. When the launcher recognizes a running JANUS production server, it reuses that server.
- **Desktop dependencies are missing.** Re-extract the entire desktop archive. If the installed WebView2 Runtime is unavailable, use browser mode.
- **Access denied during build.** Close JANUS before recompiling and extract the project into a writable folder.
- **A clean build needs network access.** Initial setup populates `.local/npm`, `.local/browsers` if requested, `.local/desktop` and `node_modules` on the project drive. A verified prebuilt release can run offline. Previous desktop web bundles are preserved in `.local/desktop/prior-*` when rebuilding and may be discarded after checking the new build.
