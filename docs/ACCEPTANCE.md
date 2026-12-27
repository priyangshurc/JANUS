# Acceptance record · local release 0.1.0

Windows 11 x64, Intel Core i7-14650HX, RTX 4060 Laptop, Node 26.13.1 and Chromium 161.0.8219.4. Browser tests use an isolated profile. References below identify the checks actually performed. A pass applies to the described scenario and environment.

## Core

| Requirement | Verified behavior and evidence |
|---|---|
| Application launch | Browser production server and native window display Port Aurora on day 30. The [launcher check](../scripts/launch-check.mjs) compares desktop and browser exports. |
| New world | [Browser tests](../tests/app.spec.ts) created a named 100-person city. [Scaling tests](../tests/scaling.spec.ts) created a 10,000-person green city with expanded transport. |
| Interactive 3D city | Visually reviewed [day](../screenshots/port-aurora.jpg), [night](../screenshots/night.jpg), focus and top-down views. A forced no-WebGL test exercised the Canvas fallback. |
| Independent clock | Play, pause, one-day, batched and command advances passed. The [engine tests](../src/sim/engine.test.ts) compare single and batched updates without a renderer. |
| Persistent citizens | Identity, job and budget survive fork and replay. The study checks citizen 4041 across worlds. |
| Live economy | Cash conservation, occupancy, employment, transit capacity, fares, taxation, journal and finite-value checks passed. |
| Citizen inspection | Selected a worker from a building and exercised the follow control. See [citizen view](../screenshots/citizen.jpg). |
| Building inspection | Selected Meridian Spire and checked revenue and linked citizens. |
| Apply policies | Doubled fuel and applied a delayed five-day shock. [Timing tests](../tests/timing.test.ts) verify replay at policy boundaries. |
| Policy consequences | Inspected the underlying fuel values, day-31 divergence and measured day-210 endpoint differences. |
| Independent branches | Forked day 15 from day 30. The parent remained at default fuel. Alignment advanced the earlier timeline. |
| Compare universes | Three-arm chart, endpoint table and savings ranges use actual history. Misaligned endpoints suppress individual rankings. |
| Historical restoration | A historical fork reconstructed pre-change conditions. [Ancestry tests](../tests/provenance.test.ts) reject inconsistent inputs. |
| Save and load | Saved an intervened branch, reloaded the page and restored the day, price and household state. Tested outstanding plans. |
| Export | Captured CSV, Markdown and JSON downloads. Imported JSON in a new worker. Malformed data left the active workspace intact. |
| No mandatory paid service | Offline tests blocked non-loopback requests. The simulation and supported commands worked. |

## Advanced

| Requirement | Verified behavior and evidence |
|---|---|
| Individual comparisons | [Same person](../screenshots/lives.jpg) shows Noor Keller and three balances. |
| Event dependencies | [Atlas Works](../screenshots/butterfly.jpg) connects an observed policy input and sampled job separation. |
| Natural language | The [parser tests](../tests/lab.test.ts) cover all supplied example templates and invalid values. Browser tests executed time and comparison commands. Optional Ollama translation was unavailable for a live check. |
| Multiple presets | All five presets replayed. Two distinct experiments ran through the browser. |
| Monte Carlo and sensitivity | The UI ran three matched seeds. A separate [study](RESEARCH.md) tested 12 seeds by seven conditions. [Ranking tests](../tests/trials.test.ts) cover ties, cap, pairs and standard errors. |
| Analytics | [Real measurements](../screenshots/analytics.jpg), live chart values and export endpoint checks agree. |
| Heatmaps | Inspected [traffic](../screenshots/traffic.jpg) and the [mobile legend](../screenshots/phone-traffic.jpg). Exercised revenue at 10,000 residents. The renderer also provides occupancy. |
| Reproducibility | Rebuilt World DNA, rejected unrelated study settings and checked exact archived replay. A desktop file re-exported as equal browser JSON. |
| Cinematic showcase | The [recorder](../scripts/record.mjs) observed nine stages and verified playback in Chromium. |
| Desktop build | The unsigned Windows host compiled locally, rendered, advanced, saved and exported. Its extracted archive repeated the smoke check. |
| Browser build | Strict TypeScript and Vite passed. The extracted web archive imported the native export offline. |

## Quality

- `RUN_TESTS.bat` passed 24 engine, lab, scheduling, provenance and statistics tests. `npm run test:e2e` passed nine Chromium workflows. The production bundle and native host built successfully.
- The gallery, offline round trip and browser workflows reported no critical page exceptions. The terminal emitted a harmless color-output warning from the test runner.
- Manually reviewed real screenshots for clipped controls, canvas visibility and chart readability at desktop, laptop and phone sizes. Resolved an inspector collision, hidden legend, first-difference rounding and cropped showcase table.
- [Performance](PERFORMANCE.md), [model](SIMULATION_MODEL.md), [launch](LAUNCH.md), [packaging](PACKAGING.md) and [limitations](LIMITATIONS.md) describe the measured scope.
- The simulation needs no credentials. Git excludes tool directories, caches, application profiles and local releases.
- A clean-machine native installation, full keyboard or screen-reader audit, non-Chromium browser coverage and live language-model requests remain unverified.
