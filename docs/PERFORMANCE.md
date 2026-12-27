# Measured performance

## Headless simulation

These are local measurements of `janus/1` on Windows 11 x64, build 26300. The machine reported an Intel Core i7-14650HX with 24 logical processors and 15.71 GiB usable RAM. Node v26.13.1 ran TypeScript through `tsx`, in one foreground process. The engine used the CPU. No rendering, browser, worker messaging or file I/O is included in the timings.

Run `npm run bench` after installing dependencies. [The original JSON results](../benchmarks/windows-local.json) include the machine description, inputs, timings, sizes and three observed endpoints. [The measurement script](../benchmarks/measure.ts) uses a monotonic clock, one warm-up of 5,000 people for 30 days, then the median of three trials per size in ascending order. Each trial creates a fresh delta world with seed 2049, advances it by 30 days, validates it, serializes it as JSON, parses it and separately clones the live world. Validation is outside the timed regions. Each tick advances one whole simulated day.

| Residents | Create incl. reference day (ms) | Next 30 days (ms) | Days/s | Day 30 JSON (bytes) | Encode (ms) | Parse (ms) | Clone (ms) |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 100 | 0.212 | 1.019 | 29,429 | 71,140 | 0.339 | 0.186 | 0.520 |
| 1,000 | 0.733 | 6.499 | 4,616 | 300,793 | 1.119 | 0.627 | 1.592 |
| 5,000 | 2.792 | 28.631 | 1,048 | 1,328,512 | 3.216 | 2.344 | 6.214 |
| 10,000 | 7.505 | 61.289 | 489 | 2,614,274 | 5.967 | 4.512 | 11.581 |
| 50,000 | 40.500 | 293.691 | 102 | 12,970,333 | 30.157 | 22.735 | 64.762 |
| 100,000 | 61.209 | 588.017 | 51 | 25,920,928 | 59.812 | 54.253 | 135.409 |

**Interactive range** is 100–10,000 residents. The two larger populations were short headless scaling probes only. Each used the same 144 plots. A plot represents a larger population as city size increases. Across the entire run the Node process reported a 535.1 MiB peak resident set, including the runtime, route cache, temporary strings, snapshots and multiple worlds. This value cannot be interpreted as the memory requirement for a single city.

## Controlled experiment and replay

The default Fuel Crisis run took **640.063 ms** for initial generation, 30 common days, three isolated branches and 180 additional days each. This uses the application experiment runner with one seed. Endpoints are in [the model notes](SIMULATION_MODEL.md#reference-experiment).

Saving this study as compact World DNA produced 1,581 UTF-8 bytes. Encoding took 0.027 ms, below a useful precision for comparing implementations. Restoring from compact data took **1,296.121 ms**. Restoration regenerates all three worlds and independently recomputes the archived study from its settings. The benchmark checks that the entire regenerated lab serializes identically to the original. Compact save files trade startup time for space. Parsing a full trusted state from the table bypasses replay and is only an engine benchmark.

## Interpretation

- Cloning the current day is much cheaper than rebuilding a branch from the distant past. Replay cost grows with the elapsed days, population and number of branches.
- The daily loop touches all residents, their assigned routes and the businesses. Job matching also considers open workplaces. Hot route lookups use a shared immutable cache. Different maps, policies and hiring conditions change the cost.
- Across-date comparisons need the same model version. These are small-sample engineering measurements. Background processes, garbage collection, thermal limits, browser throttling and graphics quality can all change a user's experience.
- Daily ticks per second describe headless simulation speed. Frame rates and startup latency are measured separately below.

## Release validation

A [second run on the release source](../benchmarks/windows-release.json) measured 803.574 days/s at 5,000, an 8.172 ms current-state clone, 665.378 ms for the three-arm study and 1,339.295 ms to replay the compact archive. This run followed the new input validation and archive isolation checks. It overlapped part of a browser capture. Different timings cannot be attributed to any single change. Both runs and the exported browser study had identical endpoint metrics for all three worlds.

## Integrated browser run

The [gallery script](../scripts/gallery.mjs) used the built application in full headless Chromium 161.0.8219.4 on loopback, 1,600 × 960 with device scale one and the High preset. The [raw sample](../benchmarks/browser-windows.json) recorded three navigation-to-ready intervals of 714, 1,015 and 233 ms. Ready means canvas mounted, a landmark projected, fonts ready and two animation callbacks completed. These are consecutive page visits in one process, including repeat navigation. Their median was 714 ms.

With the 5,000-resident reference world playing at 1× for about five seconds, five one-second samples of the renderer's own counter read 56, 60, 60, 60 and 60 frames/s. The camera stayed fixed and the last frames sampled used four draw calls. The browser dispatched many more animation callbacks than actual renders. The independent [renderer study](RENDERER.md) describes the frame submission counter, draw cache and orbit timings.

The time from requesting the default experiment through visible unemployment results was 846 ms in this run. It includes browser automation, worker creation, execution, data transfer, React rendering and the test assertion. This is a single observation. The independent headless median excludes these UI costs. To replace the browser evidence, run a production server on port 4173 and use `npm run gallery`. This also updates the screenshots and the example exports.
