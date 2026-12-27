# When do free fares reduce driving in JANUS?

*Reproducible computational note · janus/1 · synthetic populations*

## Abstract

At a fuel price of $3 per liter, eliminating the $3 return fare increased the mean number of drivers by **195** in the simulated city with 2,500 daily transit seats. With 5,000 seats the same fare change reduced the number of drivers by **1,183**. Both comparisons pair identical starting populations across 12 seeds. The change in direction depends on how this model allocates scarce seats. The experiment does not estimate effects in a real city.

## Design

Each delta city starts with 5,000 one-person households. A headless TypeScript engine settles 30 common days, then deep-copies each state into seven arms and advances 180 more days. Comparisons use the same seed, agent IDs and date-indexed random draws in each arm. A browser worker runs the same daily engine. Rendering has no role in the calculations.

Workers minimize a generalized cost combining the return charge, minutes valued by personal income and preferences. Driving costs `1.30 + 0.093 × distance in km × fuel price`. The model considers transit while seats remain, rotating the first applicant each day. Government pays the fare shortfall below $3 per rider. Freight costs also vary with fuel, and employers review earnings every 14 days. The [model specification](SIMULATION_MODEL.md) gives the budget equations, employment rules and cash reconciliation.

## Parameter sensitivity

Values are means of 12 endpoints on day 210, rounded for display. Fuel is in dollars per liter. Spending is daily public expenditure. Savings are dollars per household.

| Fuel | Fare | Seats | Drivers | Transit | Savings | Unemployment | Spending |
|---:|---:|---:|---:|---:|---:|---:|---:|
| $1.50 | $3 | 2,500 | 2,532 | 1,782 | $7,304 | 2.70% | $39,332 |
| $2.25 | $3 | 2,500 | 1,813 | 2,433 | $7,275 | 3.08% | $40,448 |
| $3.00 | $3 | 2,500 | 1,593 | 2,500 | $7,231 | 4.21% | $43,062 |
| $4.50 | $3 | 2,500 | 831 | 2,500 | $6,828 | 20.14% | $61,693 |
| $3.00 | $0 | 2,500 | 1,788 | 2,500 | $7,331 | 3.80% | $49,840 |
| $3.00 | $3 | 5,000 | 1,211 | 2,931 | $7,253 | 4.08% | $42,875 |
| $3.00 | $0 | 5,000 | 28 | 4,614 | $7,484 | 3.43% | $55,115 |

The high-fuel stress case illustrates a second mechanism. Job seekers count as staying home, so a decline in driving need not imply that people switched to transit. The severe response at $4.50 warrants sensitivity tests on freight requirements and employer cash reserves.

## What changed for individual residents?

On day 31, immediately after the fuel increase, employment decisions in the two fare arms still share the same prior earnings and commutes. Across 60,000 matched residents at the lower capacity, 2,299 people who walked in the paid arm took transit with zero fares. Another 5,681 who drove in the paid arm also took transit. All available seats were filled in both arms. Of the paid-arm riders, 7,276 drove and 704 walked in the free arm. These counts account for all 7,980 seat reassignments and a net gain of 1,595 drivers across the 12 cities. The paired mode tables in the [evidence file](../experiments/fuel.json) follow individuals across simultaneous alternatives. They do not describe observed travel on consecutive dates.

## Uncertainty and timing

Each entry below is a within-seed difference, averaged across seeds 2049–2060. The standard error equals the sample standard deviation of the 12 paired differences divided by √12. The observed minimum and maximum show variation across those seeds. Standard errors assume independent seed replicates and describe simulation variation only. A person's outcome, an individual day and a second branch from the same city are not independent replicates.

| Day 210 contrast | Mean difference | Standard error | Observed range |
|---|---:|---:|---:|
| Double fuel minus baseline, drivers | −938.92 | 15.91 | −1,011 to −821 |
| Double fuel minus baseline, unemployment in percentage points | +1.51 | 0.19 | +0.42 to +2.46 |
| Free minus paid, 2,500 seats, drivers | +194.83 | 6.93 | +155 to +241 |
| Free minus paid, 2,500 seats, mean savings | +$99.40 | $1.60 | +$87.89 to +$107.62 |
| Free minus paid, 2,500 seats, daily public spending | +$6,778.35 | $170.20 | +$5,835.34 to +$7,611.78 |
| Free minus paid, 2,500 seats, unemployment in percentage points | −0.41 | 0.10 | −0.94 to +0.14 |
| Free minus paid, 5,000 seats, drivers | −1,182.75 | 10.77 | −1,254 to −1,133 |

Day 210 is a staffing review. Averaging each arm over days 181–210 first gives +187.18 drivers at 2,500 seats and −1,180.17 at 5,000 seats. The double-fuel unemployment increase shrinks from 1.51 to 1.12 percentage points. The direction of the fare effect on driving survives that timing check. The unemployment response to free fares varies in sign across seeds.

## Reproduction and limits

Run `node --import tsx experiments/fuel.ts` from the repository root after dependency setup. [The script](../experiments/fuel.ts) regenerates `experiments/fuel.json`, including all 84 runs, last-month means, contrast definitions and paired mode counts. It validates the accounting and identities of each resulting state. Two local runs agreed on all endpoint and trailing-window arrays. The primary three arms at seed 2049 agree with the [application benchmark](../benchmarks/windows-local.json).

The city has a single transit pool, a stylized queue, universal access to cars, no investment cost for added seats and no geographic limits on remote work. Household borrowing and external finance are unconstrained. These assumptions matter for both welfare and fiscal interpretation. Useful follow-up experiments would replace the daily queue with route-specific capacity, introduce car ownership constraints and charge the treasury for expanding service. These results support investigating the model's behavior, with no claim of empirical calibration or policy optimality.
