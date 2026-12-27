# Third-party notices

JANUS's original code and artwork are covered by the [project MIT license](LICENSE). The browser and desktop applications include the following libraries and fonts under their respective terms. Each license link opens a local copy containing the copyright notices.

| Component | Bundled package version | Terms |
| --- | --- | --- |
| React, React DOM and Scheduler | 19.3.1, 19.3.1 and 0.28.0 | [MIT](licenses/react.txt) |
| Three.js | 0.188.0 | [MIT](licenses/three.txt) |
| Lucide React, including icons derived from Feather | 1.95.0 | [ISC and MIT](licenses/lucide-react.txt) |
| Inter via Fontsource Variable | 5.3.2 | [SIL Open Font License 1.1](licenses/inter.txt) |
| Space Grotesk via Fontsource Variable | 5.3.1 | [SIL Open Font License 1.1](licenses/space-grotesk.txt) |
| IBM Plex Mono via Fontsource | 5.3.2 | [SIL Open Font License 1.1](licenses/ibm-plex-mono.txt) |
| Vite core browser helpers | 8.4.5 | [MIT](licenses/vite-core.md) |

The Windows edition additionally distributes the Microsoft WebView2 Core and WinForms assemblies and the x64 loader from SDK version 1.0.3650.58. See the [Microsoft redistribution terms](licenses/webview2.txt). The desktop host uses the system's installed Microsoft Edge WebView2 Runtime and .NET Framework. The browser launcher uses a separately installed Node.js runtime.

Keep this file, `LICENSE` and the `licenses` directory together when distributing a release. Review dependency versions and license text whenever the lockfile or the pinned desktop SDK changes.
