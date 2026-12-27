# Comparing policies under a spending cap

Run a study in **Experiment Lab**. Under **Original trials** in Multiverse, use **Policy ranking** to compare the baseline and two tested interventions. This panel reads archived endpoints. Later edits to live universes do not enter the ranking.

1. Pick a **Policy objective** and **Direction**. The initial objective follows the chart. Selecting a different objective in this panel leaves the chart unchanged.
2. Optionally set **Daily spending cap ($)**. A policy qualifies only if final-day public spending is at or below that amount in every tested seed. The cap does not constrain prior days, cumulative expenditure or the treasury balance.
3. Compare each policy’s mean and observed range. Equal means share a rank. **Paired results by seed** shows individual changes from the baseline, including those for policies over the cap.

In the default one-seed fuel experiment on day 210, free transit has the highest mean savings. At a $50,000 spending cap, that policy exceeds the limit and the baseline ranks first on savings among the two remaining choices. This example describes only the simulated endpoints, with no inference about untested policies.

## Interpreting the statistics

Each seed contributes one endpoint per policy. The panel subtracts the baseline for that same seed before averaging differences. An unemployment change from 2.50% to 4.96% contributes +2.46 percentage points. A negative difference means a lower value, regardless of the selected direction.

For differences `dᵢ` across `n` seeds, the estimated standard error of their mean `m` is `sqrt(sum((dᵢ − m)²) / (n × (n − 1)))`. It is unavailable for one seed. This estimate assumes independent seed replications. It describes simulation variability and cannot account for uncalibrated model assumptions. Ranking uses the sample means directly, without any significance test. All differences use the original baseline even if its spending exceeds the cap.

For reproducible analysis, export the CSV and filter to `trial` rows. The objective, direction and spending cap are display settings. Record them separately. See [the seven-condition study](RESEARCH.md) for an example of broader sensitivity testing.
