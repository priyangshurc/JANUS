# Limits of this release

## Model interpretation

This is an uncalibrated, synthetic model. Every resident represents a working-age adult in a one-person household. Days are the smallest economic interval. Ages and household membership are fixed. There is no migration, demography or within-day time budget. Earnings, welfare weights, corporate cost functions and freight coefficients are modeling assumptions. The external ledger accommodates unlimited trade and borrowing. Inventory, product markets, physical energy supply and credit constraints are outside this version.

Walking, car and transit choices use generalized costs and a citywide transit pool. The daily queue and seat limits can materially change the sign of a result. There are no separate rail lines, explicit shopping journeys or vehicle-by-vehicle traffic physics. Employers have a fixed capacity and a sample of staffing events is retained. A link in Butterfly effect is a recorded input, not proof of a unique cause. Compare matched timelines and review [the sensitivity analysis](RESEARCH.md) before interpreting a result.

## Product boundaries

- The UI permits 100–10,000 residents, 1–6 universes, up to 3,650 days per universe and at most 1,000 changes. Larger populations were tested for 30-day headless runs only. Very long imports, alignment and studies can take time.
- Time capsules are local, explicit saves. The app opens on the reference world. Export World DNA before clearing browser storage or moving the native profile. Browser quota and privacy settings affect local saves. File import is capped at 2 MB. Scenario text and parameters can be edited by a file author.
- A given date includes recorded interventions through that boundary. The slider previews a date. Rewinding creates another universe. One timed plan can be outstanding per branch. Study evidence retains the original endpoints when current branches change.
- Household ranking uses the range of savings among equal-day worlds. The policy comparison covers the three tested conditions in a study, with a spending constraint on the final day. No claim of a global optimum or real-world policy recommendation is warranted.
- The clock may run slower in throttled tabs. The graphical day and night views are user-selected. The vehicles and pedestrians are illustrative samples. Following a person selects their model address. The canvas fallback lacks WebGL reflections and traffic animation. Performance measurements apply only to the recorded environment.
- The optional translator needs a compatible running Ollama service and a locally installed model accessible from the app origin. No model was downloaded or configured. The deterministic parser works independently. Voice input, real-time weather, automatic day/night cycling, a continuous free-flight camera, richer demographic models and Rust acceleration are outside this build.
- The desktop build produces an unsigned Windows x64 executable with its dependencies. It requires .NET Framework 4.8 and the installed WebView2 Runtime. There is no installer or cross-platform desktop build. The model has no independent real-world validation.
