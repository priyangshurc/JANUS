# Portable releases

The [build steps](#rebuild-and-check) generate the archives below locally. Extract each archive into its own writable folder and keep the files together. Each archive includes `START HERE.txt`, `LICENSE`, third-party notices and the dependency licenses.

| Local artifact | Start | Runtime |
| --- | --- | --- |
| `releases/JANUS-0.1.0-windows-x64.zip` | Double-click `JANUS.exe` | Windows x64, .NET Framework 4.8, Microsoft Edge WebView2 |
| `releases/JANUS-0.1.0-web.zip` | Double-click `START_JANUS.bat`, or run `node scripts/launch.mjs` and open [the local server](http://127.0.0.1:4173/) | Node.js 22.12+ and a modern browser |
| `releases/SHA256SUMS` | Compare the two ZIP digests with this file | Any SHA-256 utility |

The Windows app is unsigned. Browser saves depend on the browser profile and port. Desktop saves stay under the extracted application's `UserData` directory. Export World DNA before moving or updating the app. See the [launch guide](LAUNCH.md) for profile locations, installation requirements and troubleshooting.

## Rebuild and check

Use PowerShell from the source root. The first command installs the local tools and Chromium when needed. The second refreshes the production bundle and Windows host, then runs its smoke test. The third packages the two editions and exercises the extracted builds.

```powershell
node scripts/launch-setup.mjs --browsers
.\BUILD_JANUS.bat desktop
node scripts/package.mjs --verify
```

The [packager](../scripts/package.mjs) uses Node.js and the Windows tar utility. It reads the application version from `package.json`. Both editions take their HTML, fonts, icons, styles, simulation worker and JavaScript from the same `dist` build. The Windows ZIP adds the native executable, three WebView2 libraries and SDK terms from `releases/desktop`. The web ZIP adds only the two start wrappers and local HTTP server. An explicit file list excludes user profiles, exports, dependencies used only during development and caches. Review the list when adding a new asset format or runtime dependency.

Packaging without `--verify` still checks the exact member list, extracts both ZIPs to fresh directories, compares each file's SHA-256 digest against the staged copy, and confirms that the two apps contain matching assets. During full verification, keep loopback port 4197 free. The script starts a hidden desktop window with an isolated profile, imports its export into a fresh headless Chromium session and compares the resulting JSON. The server stops at the end of the test. Staging and test artifacts stay under the ignored `.local/packcheck` directory. The packager replaces the versioned ZIPs and checksum file only after the requested checks pass.

To compare both ZIPs against the generated manifest independently, run this from the project root.

```powershell
Get-Content -LiteralPath releases/SHA256SUMS | ForEach-Object {
    $digest, $name = $_ -split '  ', 2
    $path = Join-Path releases $name
    if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $digest) {
        throw "Checksum mismatch for $name"
    }
    Write-Output "Verified $name"
}
```

## Local verification evidence

On Windows 11 x64, both archives passed clean extraction under paths containing spaces. The web edition had 32 files and the desktop edition 34. The extracted Windows application advanced the 5,000-resident scenario from day 30 to day 31, saved it and exported World DNA. The extracted browser app reloaded that day and re-exported equal JSON with external requests blocked. The browser reported no page exceptions or console errors. Two consecutive packaging runs with unchanged inputs produced matching ZIP digests, independently checked with PowerShell.

The packager normalizes file order and modification times for repeatability. Native recompilation, new bundle content or a different archive tool can change the digests. The manifest checks local file integrity. It does not identify a publisher. These tests cover one installed Windows runtime. Distribution, code signing and tests on a clean machine remain separate tasks.
