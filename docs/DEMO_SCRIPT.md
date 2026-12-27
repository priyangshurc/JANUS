# A two-minute walkthrough

Open the desktop executable or [start the browser edition](LAUNCH.md). For an automated introduction, press **Showcase** or use the clapperboard on a narrow screen.

To record the tour locally, install Chromium with `node scripts/launch-setup.mjs --browsers` and start the production browser edition on port 4173. In a second PowerShell terminal, set `$env:PLAYWRIGHT_BROWSERS_PATH = (Resolve-Path .local/browsers).Path` and run `npm run record`. This produces a silent recording of about 76 seconds in `releases/JANUS-showcase.webm`.

## Live presentation

| Time | Action | Point to make |
|---|---|---|
| 0–15 s | Drag the city, open Meridian Spire and inspect a worker | One model address can contain several buildings. Every listed worker has a persistent budget. |
| 15–30 s | Open Experiment Lab and start The Fuel Crisis with defaults | All three worlds share the first 30 days and the same 5,000 residents. Only the policies change. |
| 30–50 s | Compare unemployment, then transit and car counts | Both high-fuel alternatives fill all 2,500 seats. Removing fares changes which residents get them. |
| 50–65 s | Scroll to Same person, different life | Noor Keller drives in the baseline and takes transit in both alternatives. The same individual has three different closing balances. |
| 65–85 s | Select Fuel shock, close the panel, open Butterfly effect, search Atlas Works and choose day 42 | The record links one input, a staffing decision and Ishaan Wright’s separation. Other inputs also enter the decision. |
| 85–105 s | In Multiverse, choose savings under Policy ranking and set a $50,000 spending cap | Free transit leads on mean savings for seed 2049 but exceeds this final-day cap. |
| 105–120 s | Export a report or World DNA and return to the city | Anyone with this model version can replay the decisions and test another assumption. |

## Re-recording

Prepare the browser build and run `npm run preview` on port 4173. In another terminal with the project-local Playwright browser installed, set the environment below.

```powershell
$env:TEMP = $env:TMP = (Resolve-Path .local/tmp).Path
$env:PLAYWRIGHT_BROWSERS_PATH = (Resolve-Path .local/browsers).Path
npm run record
```

The script watches all nine tour stages, verifies key displayed values and checks playback of the resulting WebM. `npm run gallery` separately captures screenshots, a timing sample and example downloads.
