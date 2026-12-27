![JANUS](assets/banner.svg)

# JANUS · One World. Infinite Possibilities.

**What happens if one decision changes?** JANUS is a local, open-source laboratory for exploring that question in a fictional city. Start from one population, change a policy, and compare the same people on the same day. Follow a resident to work, trace a staffing decision back to its inputs, then export the experiment for someone else to reproduce.

![Port Aurora, day 30, inside the JANUS application](screenshots/port-aurora.jpg)

## Run locally

Install **Node.js 22.12 or newer** with npm. The first build downloads dependencies. The simulation runs offline and needs no API key.

```sh
git clone https://github.com/priyangshurc/JANUS.git
cd JANUS
node scripts/launch-setup.mjs --build
npm run preview
```

Open [127.0.0.1 on port 4173](http://127.0.0.1:4173/) and leave the terminal open. On Windows, you can also double-click `START_JANUS.bat` in the project folder to build and open the browser edition.

For the **Windows x64 desktop app**, run `.\BUILD_JANUS.bat desktop` from PowerShell, then open `releases\desktop\JANUS.exe`. This build requires .NET Framework 4.8 and the WebView2 Runtime. See the [launch guide](docs/LAUNCH.md) and [packaging instructions](docs/PACKAGING.md).

## A first experiment

Select **Showcase** for an automated tour, or use **Experiment Lab → The Fuel Crisis → Run experiment**. The default city has 5,000 residents and seed 2049. After 30 days of common history, one world keeps fuel at $1.50 per liter. The next doubles it. The last combines the same increase with a free transit fare. Each runs for 180 more days.

| Day 210 in this simulation | Baseline | Double fuel | Double fuel + free transit |
|---|---:|---:|---:|
| Drivers | 2,556 | 1,587 | 1,790 |
| Mean household savings | $7,235.14 | $7,148.78 | $7,244.66 |
| Unemployment | 2.50% | 4.96% | 4.02% |
| Daily public spending | $40,670.33 | $46,014.60 | $52,532.54 |

Why did driving **increase** when fares fell in the high-fuel city? Both alternatives filled all 2,500 transit seats. The queue assigned some seats to people who otherwise walked, leaving fewer seats for other commuters. The [84-run sensitivity study](docs/RESEARCH.md) tests that mechanism by expanding capacity. It reverses the direction of the result in this model. These synthetic experiments have no real-world predictive calibration.

![Actual comparison with the unemployment series selected](screenshots/multiverse.jpg)

Find **Noor Keller, citizen 4041** in Citizens and choose **Compare lives**. In the fuel-shock universe, search **Atlas Works** in **Butterfly effect** and select its day-42 staffing decision. The linked records identify computational inputs. They cannot establish that fuel alone caused a job loss.

[Guided demo](docs/DEMO_SCRIPT.md) · [Experiment guide](docs/EXPERIMENTS.md) · [Policy ranking](docs/TRIALS.md) · [Model equations](docs/SIMULATION_MODEL.md)

## Inside the lab

- **Explore** 144 simulated building complexes on a river map. Orbit, zoom, follow a resident’s home or workplace and switch to traffic, revenue or occupancy overlays.
- **Change** fuel prices, fares, personal taxes, basic income, rent, transit capacity and remote work. Set a delayed start or schedule a temporary policy.
- **Fork** any settled day into an independent universe. Save checkpoints, rename or color branches, align dates, compare individuals and inspect the first observed divergence.
- **Measure** travel modes, pay distributions, household balances, business revenue, public spending, emissions and wellbeing. Compare five preset experiments across up to 12 seeds. Rank tested combinations under an optional daily spending cap.
- **Reproduce** a scenario using World DNA. Download a CSV, a Markdown report or JSON. Use K to open the deterministic command interpreter. Local Ollama translation is opt-in.

| Same person across branches | Recorded dependencies |
|---|---|
| ![Noor Keller at three endpoints](screenshots/lives.jpg) | ![Atlas Works staffing decision](screenshots/butterfly.jpg) |
| **Traffic volume** | **Daily analytics** |
| ![Traffic overlay](screenshots/traffic.jpg) | ![Analytics](screenshots/analytics.jpg) |

[City at night](screenshots/night.jpg) · [Citizen inspector](screenshots/citizen.jpg) · [Phone view](screenshots/phone.jpg) · [Full gallery](screenshots/)

## Engineering

React and strict TypeScript present snapshots from a module Web Worker. The same daily engine runs without a browser under Node. Citizens have stable identities and seeded preferences. Budget flows settle in cents, including explicit outside accounts. Employers review performance every 14 days. Three.js renders a procedural city with instancing, a reusable depth and color pass, water reflections and sampled traffic. A native Windows host embeds the same production bundle.

![JANUS runtime boundaries](assets/architecture.svg)

On the recorded Windows 11 laptop with an i7-14650HX and RTX 4060 Laptop GPU, the headless 5,000-person test measured medians of **804 and 1,048 days/s** in two 30-day benchmark runs. The reference three-arm study took **640–665 ms** headlessly. The integrated High-quality browser view measured **60 FPS median** across five short fixed-camera samples at 1,600 × 960. See [execution and startup measurements](docs/PERFORMANCE.md) and [graphics methodology](docs/RENDERER.md). These timings are observations from one machine.

Interactive worlds allow 100–10,000 residents. Short headless runs at 50,000 and 100,000 were scaling tests. Household composition, trade, staffing and transportation are simplified. The renderer illustrates trips with a sample of moving entities. Read the [limitations](docs/LIMITATIONS.md) before drawing conclusions.

## Development

```powershell
node scripts/launch-setup.mjs --browsers
npm run dev
```

In a separate terminal, run the checks and rebuild.

```powershell
npm test
npm run build
npm run test:e2e
npm run bench
```

[Architecture](ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md) · [Roadmap](ROADMAP.md) · [Verification](docs/ACCEPTANCE.md) · [License](LICENSE) · [Notices](THIRD_PARTY_NOTICES.md)

## Author

**Priyangshu Roy Chowdhury**<br>
B.Tech Artificial Intelligence & Data Science<br>
Netaji Subhas Engineering College<br>
[github.com/priyangshurc](https://github.com/priyangshurc)
