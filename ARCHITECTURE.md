# Architecture

![JANUS runtime](assets/architecture.svg)

## Runtime boundaries

The browser and Windows editions load the same static Vite output. A loopback server handles MIME types for ES modules and workers. The Windows version hosts those files at a private WebView2 origin in a native WinForms window. Neither mode needs an application server, credentials or a network connection for the model.

| Boundary | Implementation | Responsibility |
| --- | --- | --- |
| React state | [main.tsx](src/main.tsx), [Panels](src/Panels.tsx), [Compare](src/Compare.tsx) | Accept user input, display a worker snapshot, allocate a replacement worker for destructive operations |
| Messages | [worker.ts](src/worker.ts), [lab.ts](src/lab.ts) | Own a lab with one active branch, validate operations, batch fixed daily settlements, replay saved input |
| Model | [sim](src/sim), [model.ts](src/model.ts), [schedule.ts](src/schedule.ts) | Store households, employers, public and external ledgers, transport decisions, event links and policy windows |
| Presentation | [city](src/city), [Inspector](src/Inspector.tsx) | Render buildings and anonymous traffic samples, project pins and map selections to stable plot IDs |
| Analysis | [trials.ts](src/trials.ts), [data.ts](src/data.ts) | Calculate within-seed comparisons, individual savings ranges, exports and reports from settled records |
| Persistence | [storage.ts](src/storage.ts) | Store compact, versioned recipes in local storage, export or restore JSON across origins |

## Clock and data flow

At startup the worker constructs 5,000 households and settles a reference day plus 30 advances. A new city instead opens at day zero. The UI clock requests one day per tick at 1, 2, 4 or 8 requests per second. A request in progress suppresses extra timer ticks. Foreground load or background throttling can slow wall-clock progress. Each accepted day executes exactly once. A batched advance follows the same transitions. Renderer frames have no effect on the ledger or random streams.

For single-branch changes the worker sends only the changed branch. React retains the other snapshots. Copies across the worker boundary isolate application code from authoritative state. Starting another world, opening a file or running a study uses a fresh worker and retains the existing lab until success. Cancelling that worker preserves the prior workspace. An experiment runs its arms serially to bound concurrent resource use.

## Replay and time travel

The seed, city configuration, intervention log, branch genealogy, plan metadata and clock are sufficient to reproduce each branch under model version `janus/1`. Full live branches have independent citizen journals, employer records, treasury, random coordinates, event arrays and histories. A current-day branch uses structured cloning. A historical fork replays the common prefix from the seed. The retained parent makes the operation reversible. The date slider previews a date and wellbeing. Confirm **Branch** to enter that historical state.

A policy at boundary D enters settlement D+1. Waiting two days at day 30 applies the change after day 32. With a duration of five days it affects days 33 through 37 and restores preceding values at the day-37 boundary. Each branch can have one pending plan. The scheduler splits even long advances at these boundaries. Plans created after a historical fork date are excluded from that fork.

The loader checks version, configuration, ranges, order, parent relationships and pre-fork policy histories. Same-day decisions can differ. It rebuilds numerical state and recalculates archived study outputs. This guards against accidental corruption. It cannot authenticate the provenance of a user-edited scenario. The file represents a reproducible model input. New settlement rules require a new model version.

## Scientific and technical references

- [Equations, ledger and metrics](docs/SIMULATION_MODEL.md)
- [Rendering, fallback and camera behavior](docs/RENDERER.md)
- [Paired trials](docs/TRIALS.md) and [sensitivity study](docs/RESEARCH.md)
- [Build, local storage and release layout](docs/LAUNCH.md)
- [Trade-offs](docs/DECISIONS.md) and [known limits](docs/LIMITATIONS.md)
