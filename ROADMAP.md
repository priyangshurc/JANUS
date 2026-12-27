# JANUS roadmap

Each revision should reproduce the [reference experiment](docs/RESEARCH.md) across 30 shared days and 180 days per branch.

## 0.1 · First local release

- [x] Deterministic city and agent engine with accounting checks, forkable worlds and interactive 3D browser client.
- [x] Lab presets, seed repetitions, comparisons, event inputs, citizen histories and data exports.
- [x] Windows wrapper, source launchers, benchmark fixtures and paired-seed research note.
- [x] Close test findings, verify human-facing workflow, record the complete showcase and capture screenshots.
- [x] Verify both local archives, write the demo walkthrough and document limitations.

## Next release candidates

1. Profile long-lived workspaces with thousands of events. Introduce incremental worker views and indexed checkpoints where measurements warrant them.
2. Add route-specific queues and explicit costs of additional service. Retain this version's model with a versioned loader so archived experiments remain reproducible.
3. Explore richer firm behavior, multi-person households, mobility and demographic turnover. Test each assumption with sensitivity sweeps and independently reviewed equations.
4. Expand renderer accessibility, native release automation, and cross-browser coverage. Keep third-party inference opt-in.
5. Consider Rust or WebAssembly when a benchmark identifies a useful bottleneck.
