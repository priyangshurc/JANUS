# Design decisions

- **TypeScript in a module worker.** The measured default experiment is practical on one CPU thread. Sharing one engine across the app, headless jobs, tests and replay reduces divergence. A port should retain the same fixtures and measure end-to-end latency before replacing it.
- **Original procedural city.** Plot identities and land use are shared with the model. A separate art stream creates the skyline and decorative city around it. No remote tiles, proprietary games or texture packs are required.
- **Compact recipes and isolated branches.** Full copies are inexpensive for a handful of active worlds. Historical restore costs more because it replays original inputs. Six worlds and 3,650 days bound the interactive workspace. See the [benchmarks](PERFORMANCE.md).
- **Open cash ledger.** External demand and financing are explicit. A cash identity can be tested even in a city that trades with outside accounts. Synthetic rates are exploratory.
- **Desktop via WebView2.** The installed Windows compiler and runtime allow a native window with a small portable package. The Windows edition controls its profile location. A normal browser retains its own storage rules.
- **Optional inference.** The default command interpreter accepts an allowlist of intents. Detecting a local service is user-initiated. The optional translator supplies editable text for validation and review. Commands have no shell interface.
- **MIT license.** The project uses a permissive license to encourage classroom use, extension and redistribution while retaining the copyright notice and warranty disclaimer. Third-party components retain their own terms.
