# JANUS simulation model

**Model version `janus/1` · exploratory agent-based simulation**

JANUS asks how different decisions affect one synthetic population under explicit assumptions. Each resident is a working-age adult and a household of one. Households earn wages, pay rent, choose daily travel, buy a composite basket and save or borrow the difference. Employers earn sales at home and abroad. Fuel prices affect both private trips and business costs. Hiring responds to accumulated earnings, so a transport policy can affect the labor market with a delay.

All parameters below are illustrative. The synthetic dollar is a unit of account. No personal records, observations of a real economy, estimated behavioral coefficients or real-world forecast enter the simulation. The [reference experiment](#reference-experiment) is a reproducible property of this program.

## What a day means

The model is a daily clearing system. Day 0 is an already settled reference day. Advancing 30 times observes day 30. Weekends, holidays, birthdays, individual hours and intraday movement have no separate economic ticks. The 3D layer illustrates the state between ticks.

1. At the start of every 14th day, employers review **the previous 14 settlements**. Apply closures, reduce positions and release any surplus workers. Day 14 reviews days 0 through 13.
2. Simulate voluntary resignations and job search. Workers may take a new job the same day.
3. Allocate transit seats and choose modes, given each worker's current workplace, cash position, preferences and the previous congestion estimate.
4. Accrue one day of pay and transfers. Settle household expenses and taxes. Route consumption into business receipts.
5. Pay operating costs and record employer cash, treasury and external balances. Update daily indicators, the journal and selected dependency records.

Changing a parameter after observing day *d* records the decision on day *d*. It first enters a settlement at *d + 1*. Several controls can be changed on one day. The last value of each field governs the next step.

### Randomness and branching

The [draw function](../src/sim/random.ts) hashes a 32-bit seed, entity index, day and purpose into a value in [0, 1). A fixed attribute uses day 0. Job search, demand fluctuations, export prices and allocation order use separate purpose indices. Draws depend on these addresses, so adding a conditional decision in one branch cannot shift a shared random-number cursor for later agents. This is a common-random-numbers design for paired comparisons. The integer mixer is a simulation utility with no formal guarantees of statistical independence.

A world has its own households, jobs, cash accounts, running firm earnings, congestion, active policies, pending records, history and stories. A live fork deep-copies the current world. Only immutable geometric routes are shared. A historical branch reconstructs a fresh world from configuration and the policy sequence up through the selected day. Day-by-day metrics and events are retained. Individual journals keep their opening entry and eight most recent entries. A complete world snapshot can be used internally. Compact World DNA saves the inputs for deterministic reconstruction.

## Places and people

There are 144 plots indexed by `x + 12y`. Landmarks and a downtown core have fixed locations. The seed and preset assign the remaining plots as housing, commercial space, factories and parks. District names are labels for aggregates. Housing and employer capacities use seeded weights, then scale to roughly 118% and 104% of the population respectively, with each plot rounded up. A seeded shuffle of the available slots assigns one home per resident and a job to those whose initial employment draw is below 0.938. Parks have zero occupancy. Office, factory, retail and civic occupants are employees. Residential occupants are residents.

Initial age is an integer between 19 and 63. Initial savings are `120 + 8700u²` synthetic dollars for a fixed individual draw *u*. Daily gross pay is `62.50 + 61u + sector premium`, using a separate fixed draw. Office work adds $11 and factory work adds $5.40. Other jobs have zero premium. Names may repeat. The persistent integer ID identifies the same individual across branches.

## Travel decisions

The [road graph](../src/sim/routes.ts) connects orthogonal neighbors. Crossing between rows 6 and 7 requires a bridge in column 1, 5, 8 or 11. Single-bank routes have Manhattan length. Crossing routes minimize total horizontal distance to and from the bridge, with ties resolved toward the midpoint and then the lower bridge index. The route tests verify all 20,736 origin and destination pairs. A model block spans 0.7 km. Crossing the river adds another 1.3 km. These are generalized distances. The city artwork uses a compressed visual scale.

Let *d* be the return distance in km, *F* the fuel price per liter and *g* the previous congestion state. Congestion starts at 0.45 and updates to `0.8g + 0.2 × share of residents driving`. Workers with a fixed remote-eligibility draw below the remote fraction stay home. Jobless people also enter the Home category. Both groups have zero commute time and cost.

| Mode | Return charge | Minutes | Other contribution |
|---|---:|---:|---:|
| Car | 1.30 + 0.093 × d × F | 6 + d × (1.4 + g) | fixed preference in [−1.10, 2.90) |
| Transit | fare | 14 + 2.3 × d | unavailable when full |
| Walk | 0 | 12 × d | 0 |

Each commuter chooses the least costly option using `price sensitivity × charge + time value × minutes + preference`. Time value is `(0.55 + u) × gross pay / 1120`. Price sensitivity rises from 1 to 1.6 when opening savings are under $420. The stored trip charge and duration round to cents and whole minutes.

Transit capacity is `floor(population × seat share × capacity multiplier)`. Seat shares are 0.50 in delta, 0.67 in green and 0.38 in industrial. A daily random starting ID rotates access to the finite pool. No separate fleet timetable or passenger queue exists. The traffic layer sums one unit per car and 0.04 per transit passenger along their paths, including endpoints. These are daily vehicle equivalents. Estimated commute emissions use 0.093 L/km times 2.31 kg/L for cars and 0.045 kg per passenger-km on transit. Both factors are scenario assumptions. Freight, power generation and lifecycle impacts are excluded.

## Household budgets

Wages are zero during unemployment. The income tax applies to wages only. Daily transfers combine universal basic income and $20 per jobless resident. The daily rent for each home is `(15.50 + 13.50u) × rent multiplier`. A fixed household preference *p* is uniform over [0.82, 1.18). A daily draw *s* ranges over [0.9, 1.1). With opening savings *S*, household cash flows in dollars follow these equations, rounding transactions to cents.

```text
available   = wages + transfers − income tax − rent − transport
consumption = max(9, (0.53 × available + 3.40 + min(5, 0.001 × S)) × p × s)
closing     = S + available − consumption
```

Negative savings represent an interest-free overdraft. The $9 consumption floor can deepen debt under stress. There is no household bankruptcy rule. The fixed basket and lack of endogenous goods prices limit inflation and welfare analysis.

Reported happiness is an exponentially smoothed indicator. Let *net* equal available income less consumption and *M* the rounded return minutes. For an employed resident the target is `78 + clamp(closing/250, −22, 12) − 0.22M + min(10, net/3.60)`. For a job seeker replace 78 with 50. Each day uses 86% of the previous value and 14% of the new target, then clamps to 0–100 and rounds to two decimals. The initial value is 70 before the reference settlement. This score expresses chosen weights and has no clinical or empirical meaning.

## Production, labor and government

Private firms share local consumption revenue in proportion to employed workers. Integer residual allocation assigns every last cent. If there are no private workers, all consumer spending goes outside the city. Private firms also deliver services and goods to outside buyers. Daily export receipts equal `payroll × productivity × external price`. Productivity is fixed per firm in [0.79, 0.90), and the daily price draw ranges from 0.97 to 1.03. This is an open demand model with no explicit product inventories or delivery trips.

For an employer with *N* workers, *K* physical slots and freight requirement *L* liters per worker, the daily non-wage expense is `N × (11.90 + L × fuel price) + 4.10 × K`. Factories use 3.4 L, retailers 2.5 L and the other sectors 1.6 L. Profit is receipts less payroll and non-wage expense. Civic employers supply public services procured at cost, giving zero profit. They are included in reported daily revenue.

- **Staffing.** Employers start with $640 per physical slot and an authorized workforce equal to the initial staff. If cash is negative at review, close permanently and retain the debt. An empty startup may authorize one initial role. Otherwise net earnings above $1 or below −$1 per worker-day expand or contract authorized positions by 5% of physical capacity, rounded to at least one. The denominator is actual worker-days, floored at 14. A continuing employer keeps at least one role and cannot exceed capacity. The process rotates the layoff order by a seeded starting ID.
- **Turnover.** The daily resignation probability is `0.00032 + 0.000011 × min(90, previous commute minutes)` plus 0.00032 if pay is below $75. Each job seeker has a 0.027 daily chance to search, conditional on there being a vacancy. Search considers openings in seeded applicant order. The applicant selects the highest `daily wage − 1.50 × one-way km + 4u` among the remaining offers.
- **Treasury.** Initial cash is $100 per resident. Each day adds income tax and subtracts household transfers, civic procurement and transit support. Public transit support is `max(0, 3 − fare)` per rider. Fares above $3 flow to the outside operator. There is no fiscal solvency or interest rate constraint. Capacity and remote eligibility are exogenous controls with no investment costs.

### Cash reconciliation

The engine converts monetary transactions to integer cents. Citizen and building values exposed to the interface are decimal dollars. The outside account starts as the negative of all initial household savings, business cash and treasury funds. It receives rents, travel fees, transit support, non-wage business expenses and any imported household basket. It funds exports. Payroll, domestic sales, tax and transfers cancel internally.

```text
sum(household cents) + sum(firm cents) + treasury cents + external cents = 0
```

`validateWorld` checks this equality, date continuity, finite values, employment, occupancy, mode counts and dependency ordering. [Engine tests](../src/sim/engine.test.ts) stress borrowing, closures, extreme tax and subsidy settings and compare ledger changes with daily revenues, profits and taxes.

## Reading the dashboard and event graph

| Quantity | Aggregation |
|---|---|
| Savings | Mean closing household balance, including overdrafts |
| Income | Mean daily gross wages over all adults, including zero wages |
| Unemployment | Percent of residents without a job, with all adults in the labor force |
| Revenue | Daily sum of domestic sales, exports and civic procurement |
| Public spending | Daily transfers, transit support and civic procurement |
| Treasury balance | Closing public cash, possibly negative |
| Wellbeing | Population mean of the smoothed happiness score |
| Commute | Mean daily return minutes across all residents, including zeros |
| Emissions | Estimated total daily commuter kg |
| Car, transit, walk, home | Mutually exclusive daily resident counts |

The event graph records selected dependencies. Each record has a local integer ID, a day and zero or more earlier parent IDs. Its branch supplies the universe identity. A fuel policy enters the transport calculation, and employers record which fuel settings they actually used during the review window. A staffing decision can link to a sample separation. Other workers still have personal journal entries. A weekly summary has no parent unless one was explicitly recorded. The graph omits many inputs. A parent indicates computational dependence, which alone cannot establish that removing the policy would have prevented the event. Use matched baseline and intervention branches to investigate that question.

## Reference experiment

Seed 2049, Port Aurora, delta, 5,000 residents. After 30 common advances, leave one universe at default fuel of $1.50/L and return fare of $3. In a second universe set fuel to $3/L. In a third set fuel to $3/L and transit to zero. Advance all three another 180 days. [Measured output](../benchmarks/windows-local.json) at day 210 follows.

| Indicator | Baseline | Double fuel | Double fuel and free transit |
|---|---:|---:|---:|
| Drivers | 2,556 | 1,587 | 1,790 |
| Transit riders | 1,804 | 2,500 | 2,500 |
| Walkers | 515 | 665 | 509 |
| Mean savings | $7,235.14 | $7,148.78 | $7,244.66 |
| Unemployment | 2.50% | 4.96% | 4.02% |
| Daily revenue | $612,099.97 | $599,542.87 | $607,706.42 |
| Daily public spending | $40,670.33 | $46,014.60 | $52,532.54 |

Both intervention arms fill the 2,500 available seats. The free-fare arm ends with 156 fewer walkers and 47 fewer people at home than the fuel-only arm. Those differences exactly account for its additional 203 drivers at this endpoint. Changing the capacity multiplier is one way to explore whether seat limits matter. A single endpoint cannot identify which individual switches drove the aggregate effect.

Citizen 4041, Noor Keller, drives in the baseline and takes transit in both interventions at day 210. Return charges are $3.06, $3 and $0 respectively. In the fuel-only universe, the day 42 staffing decision at Atlas Works links to an input price and to the job loss recorded for citizen 3310. Day 210 is itself a staffing review. Compare nearby dates and repeat with more paired seeds before generalizing even within this model.

## Research limits and extensions

The city has no household formation, migration, aging, real estate market, default process for households, product-level inventories, school choice, explicit shopping journeys, route-specific queues or congestion feedback from individual links. Exports follow payroll and a seeded productivity draw. The external account accommodates unlimited inflows or outflows. Long-run accumulation and extreme policy responses depend heavily on these assumptions. No aggregate is labeled GDP.

Useful next tests include varying the assumed export process, examining how commute valuation affects mode shares, measuring paired differences over many seeds and introducing inventory or tax-financed capacity investment with balanced cash tests. Record any changes to equations or random streams as a new model version.
