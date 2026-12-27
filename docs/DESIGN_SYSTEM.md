# JANUS design system

The city occupies the center of the workspace. Keep the skyline, bridges and landmarks visible when people inspect a number or change a policy. Reserve full dialogs for tasks that require sustained attention, including comparisons, experiment setup and reading reports.

## Identity

![JANUS wordmark](../assets/wordmark.svg)

The two facing shapes in the [application mark](../assets/icon.svg) share a vertical axis. Use both halves together. The [wordmark](../assets/wordmark.svg) uses outlined lettering to preserve its proportions on machines without the display font. Keep the background dark and leave at least half the height of a capital letter clear on each side.

- The [repository banner](../assets/banner.svg) is an original vector illustration. The lines separating at the river represent alternate timelines. They carry no measured quantities.
- The [social preview](../assets/social-preview.png) is a 1,280 × 640 title graphic composed in Chromium over a locally rendered Port Aurora scene. For interface evidence, use the unaltered [application screenshots](../screenshots/).
- The [architecture diagram](../assets/architecture.svg) shows messages in opposite directions. The main thread presents snapshots. The worker advances the model and handles replay.

**JANUS** is always uppercase. Use “One World. Infinite Possibilities.” on the title treatment. The secondary line “Every Decision Creates Another Future.” can introduce a demonstration.

## Palette and type

The live values are defined in [style.css](../src/style.css). The simulation uses its own [universe colors](../src/lab.ts). Keep user-selected universe colors separate from status meanings.

| Role | Value | Use |
| --- | --- | --- |
| Background | `#060b12` | Application underlay |
| Dialog | `#0c1420` | Reading and editing surfaces |
| Primary | `#f3f7ff` | Headings, numbers and selected controls |
| Secondary | `#a0b2c7` | Descriptions and metadata |
| Cyan | `#62e8ff` | Active navigation, playback and focus |
| Violet | `#b79aff` | Branch controls and policy markers |
| Amber | `#ffbf78` | Explanations of risks and unequal dates |

Space Grotesk gives titles and headline metrics their distinctive proportions. Inter carries controls and prose. IBM Plex Mono marks dates, identifiers and small technical labels. The app bundles these fonts through Fontsource. The standalone SVGs use outlined brand lettering and system font fallbacks elsewhere. See the [notices](../THIRD_PARTY_NOTICES.md).

## Layout and input

- The top bar switches workspaces. The left rail opens directories and analytical tools. Selecting a building or person replaces the overview in the right inspector. The bottom controls combine the clock, daily steps and history.
- At desktop sizes the standard header and playback bar measure 66 and 76 CSS pixels high. Dialogs are 530 or 1,000 pixels wide within the available viewport. Let their contents scroll independently.
- At narrow widths, icon controls replace long labels. The inspector collapses by default at 850 pixels and below. At 720 pixels and below, the timeline moves to a second row. Keep the layer legend visible while the heatmap is active.
- Use native controls, visible focus outlines and descriptive accessible names. In city view, Space toggles playback, K opens commands and B starts a branch. Escape closes temporary views. Keep text input separate from keyboard shortcuts.
- Respect the reduced-motion preference. Use Settings to disable moving traffic, animated camera transitions and interface animations. A still view should retain the same selection, clock and policy behavior.

## Reading the evidence

Charts use the model's settled daily metrics. Identify every series by name and value alongside its color. Round only for display. Show cents where rounding to whole currency units would hide an early divergence. Flag endpoints on different days and offer date alignment.

A building heatmap scales within the active world. Always consult numeric values when comparing branches. A camera move changes the view without advancing time. The [renderer notes](RENDERER.md) explain the map scale, sampling and fallback.

## Visual checks before release

1. Check a 1,920 × 1,080 desktop, a 1,366 × 768 laptop and a 390 × 844 phone layout. Include an open inspector and the longest experimental labels.
2. Orbit, pan and zoom. Check that pins clear the navigation, clock and inspector, and that camera controls remain reachable.
3. Review a one-day history, a comparison with different endpoint days and a three-universe experiment. Verify both graph labels and the underlying values.
4. Toggle motion and lighting. Check keyboard focus in a dialog, cancel an experiment and return to the city. Verify that focus, feedback and the active universe remain clear.
