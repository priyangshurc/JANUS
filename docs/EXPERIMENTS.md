# Running a controlled experiment

## Reproduce the fuel crisis

1. Open **Experiment Lab**. Use **Save current** first if you want to keep an existing workspace. Reopen the lab after saving.
2. Select **The Fuel Crisis**, **River delta**, population **5000**, seed **2049**, **180** days after branching and **1** replication.
3. Select **Run experiment**. Each universe inherits the same 30 settled days. The baseline keeps fuel at $1.50/L. The fuel shock raises it to $3/L. Free transit combines $3/L fuel with a zero return fare.
4. In **Multiverse**, select **Transit**, then **Car** and **Public spending**. Inspect days 30 and 31 on the chart. Policies enter the day 31 settlement. Both intervention arms fill the 2,500 seats by day 210, but their costs and driving counts differ.
5. Close the comparison, open **Citizens**, search for **4041** and select Noor Keller. **Compare lives** shows the same resident across the three universes. For this seed and day, Noor's savings are $8,780.65, $8,750.45 and $8,855.57 in baseline, fuel shock and free transit respectively.
6. In **Multiverse**, select the fuel shock arm. Close the comparison and open **Butterfly effect**. Search for **Atlas Works** and select the day 42 staffing decision. Follow its upstream fuel input and downstream separation of citizen 3310. This records an input to the decision. A claim that fuel alone explains the separation would require further checks.
7. In **Multiverse**, export **CSV**, **Report** or **World DNA**. **Research report** also offers printing.

## Available controls

The lab generates three arms per seed. The first always uses the default parameters. City preset, population, seed, duration of 1–365 days and 1–12 replications are configurable. Replications advance the seed by one, wrapping at the unsigned 32-bit boundary.

| Preset | First alternative | Second alternative |
|---|---|---|
| The Fuel Crisis | $3/L fuel | $3/L fuel with no fare |
| Income floor | $5 per resident per day | $15 per resident per day |
| Remote work | 25% eligibility threshold | 60% eligibility threshold |
| Housing pressure | Rent × 1.30 | Rent × 0.70 |
| Transit access | No fare | No fare and twice the seats |

Use **God mode** for a custom design. Branch from the common baseline before editing a policy. Switch back to the baseline before creating the next sibling branch. Policy changes through the fork day are inherited. Changes persist until replaced unless a duration is set. Expand **Start date & duration** for a delayed or temporary change. A two-day wait at day 30 and a five-day duration affect days 33 through 37. The initial values return for day 38. A single pending plan is allowed per universe. The plan travels with saves and forks made after it was created.

**Align dates** advances earlier timelines to the latest open day. **Advance all 30 days** advances every branch to the latest day plus 30. Neither action rewinds history. Save a checkpoint before changing the experiment if you need its full original interactive state.

## Interpret and exchange results

- The chart and person inspector show the first seed. **Original trials** reports the selected metric's mean and range over the original replications. Editing an interactive branch leaves those archived endpoints unchanged.
- Endpoint deltas use the first universe as reference. Differences in rates are percentage points. Relative differences use the absolute reference value and are omitted at zero. **Most affected** ranks positive individual savings ranges only for aligned endpoints. [Policy ranking](TRIALS.md) compares the original three arms across seeds and can enforce a final-day spending cap.
- The CSV separates daily `history` records from original `trial` endpoints. For paired analysis, subtract outcomes within the same seed before averaging. With multiple seeds, use the trial rows. Avoid counting the first interactive seed twice.
- The Markdown report includes configuration, endpoints, the selected resident, recent events and a reproducible scenario. World DNA stores compact inputs and optional trial records. Import it from **Worlds & saves** to regenerate the lab. The same model version is required. A load can take longer than the original run because the saved study is recomputed.

For a wider parameter sweep run `node --import tsx experiments/fuel.ts` from the source root after setup. This replaces [the evidence file](../experiments/fuel.json). The [research note](RESEARCH.md) reports paired results over 12 seeds and seven conditions. See [model assumptions](SIMULATION_MODEL.md) before interpreting these synthetic outcomes.
