<div align="center">

# 🔥 EMBERLINE

**Outrun the dark. Relight the sky.**

*An original sky-rail courier arcade game for desktop and mobile.*

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=0b0922)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Canvas 2D](https://img.shields.io/badge/Canvas-2D-ffae5c)](https://developer.mozilla.org/docs/Web/API/Canvas_API)
[![Web Audio](https://img.shields.io/badge/Web%20Audio-synthesized-83e9ff)](https://developer.mozilla.org/docs/Web/API/Web_Audio_API)
[![Tests](https://img.shields.io/badge/tests-39%20passing-7ef0d1)](#-testing)
[![License: MIT](https://img.shields.io/badge/license-MIT-ffcf72.svg)](LICENSE)

[**▶ Play EMBERLINE live**](https://theprabhanshu-dev.github.io/emberline/)

</div>

---

## 🌐 Live demo

**➜ [https://theprabhanshu-dev.github.io/emberline/](https://theprabhanshu-dev.github.io/emberline/)**

The game is a static build hosted on GitHub Pages from the `gh-pages` branch.

---

## 📸 Screenshots

| Main menu | Sky-route map |
|---|---|
| ![EMBERLINE main menu](docs/screenshots/menu.png) | ![Choose your route](docs/screenshots/routes.png) |

| Gameplay | Route result |
|---|---|
| ![Gameplay on Lamplight Quay](docs/screenshots/gameplay.png) | ![S-rank result card](docs/screenshots/result.png) |

| Flight school | Mobile menu |
|---|---|
| ![How to play guide](docs/screenshots/how-to.png) | ![Mobile menu](docs/screenshots/mobile-menu.png) |

| Mobile routes | Mobile gameplay |
|---|---|
| ![Mobile route map](docs/screenshots/mobile-routes.png) | ![Mobile gameplay](docs/screenshots/mobile-gameplay.png) |

---

## ✨ About the game

The sky-lanterns of **Auriga** have gone dark. One live ember is left, and it fits in the paws of **Pip**, the last ember courier. Ride the broken sky-rail across five districts, gather Star Prisms, kindle the Shades that haunt the lanes, slip past Gloom Gates and False Stars, and wake the five Skyhearts before the night closes in.

EMBERLINE is a fast, readable lane-runner with a one-minute route length, a skill-based Flow multiplier, handcrafted route rhythms, and a full run from menu to epilogue. Every visual is drawn procedurally on Canvas 2D and every sound — including the sky-radio soundtrack — is synthesized at runtime with the Web Audio API. There are no image, video or audio files to download.

### Highlights

- **Five handcrafted routes** with their own palettes, pace, stories, hazards, music roots and late-route surges.
- **Three-lane arcade gameplay** built around reading the rail early: steer, KINDLE, chain Flow, and finish clean.
- **Six rail entities** with clear silhouettes, colours and rules: Star Prism, Ember Mote, Shade, Drifter, Gloom Gate and False Star.
- **Flow multiplier up to ×5** — four clean actions raise it, a hit or a reflected pulse resets it.
- **S / A / B ranks**, completion bonuses, per-route best scores and unlock progression saved to `localStorage`.
- **Full game flow** — animated menu, route map, route briefing, 3-2-1 countdown, HUD, pause, result card, failure card and final epilogue.
- **Desktop and touch controls** — keyboard, on-screen buttons, swipe steering and swipe-up KINDLE.
- **Procedural art and audio** — layered skies, aurora, ringed moon, floating islands, perspective rail, Pip the fox spirit, particles, screen shake, floating score text and a generative soundtrack.
- **Responsive layout** from small phones to wide desktops, with safe-area insets, reduced-motion support and auto-pause when the tab is hidden.

---

## 🎮 How to play

You ride the centre lane of a three-lane sky-rail. Rows arrive from the horizon. Every row leaves at least one lane free of hazards, so every route can be finished without taking a hit.

| Action | Desktop | Touch |
|---|---|---|
| Switch lane | `A` / `D` or `←` / `→` | Tap the on-screen arrows, or swipe left / right on the rail |
| KINDLE pulse | `Space` | Tap **KINDLE**, or swipe up on the rail |
| Pause / resume | `Esc` or `P` | Pause button in the HUD |
| Sound on / off | `M` | Speaker button in the top bar, HUD or pause card |
| Close guide / leave map | `Esc` | On-screen buttons |

### The rail

| Entity | Type | What it does |
|---|---|---|
| 💎 **Star Prism** | Collect | **+50 × Flow**, refills one spark (up to 3), adds one Flow link. |
| ✦ **Ember Mote** | Collect | **+10 × Flow**, adds one Flow link. |
| 👾 **Shade** | KINDLE | A stationary gloom. KINDLE dispels it for **+75 × Flow** and one Flow link. Touching it costs one ember. |
| 🦋 **Drifter** | KINDLE | A wind-borne Shade that sways inside its lane. KINDLE reaches it; touching it costs one ember. |
| ⛩️ **Gloom Gate** | Dodge | A solid barrier that KINDLE cannot move. Change lanes early. A clean slip is **+15 × Flow** and one Flow link. |
| ✴️ **False Star** | Never pulse | A mirror wrapped in light. KINDLE near it reflects the pulse: Flow resets, the reflection counter rises, and Shades in the same pulse are still cleared at base ×1. A clean slip is **+25 × Flow** and one Flow link. |

### Flow, embers and ranks

- You start each route with **3 embers** and **2 sparks** (maximum 3).
- A **clean action** is a prism, mote, dispelled Shade/Drifter, or a clean slip past a Gate or False Star. Each adds one Flow link.
- Every **4 links** raises the multiplier by 1, up to **×5**. The multiplier applies to the action that completes the group.
- A **hit** costs one ember, resets Flow and grants **1.45 s** of invulnerability. Losing all three embers ends the run.
- Finishing a route awards a **completion bonus**: `150 × embers left`, plus **300** for a run with no hits.
- **Rank S** — finish with no hits, no reflections and a best Flow of ×3 or higher.
- **Rank A** — finish with at most one hit.
- **Rank B** — finish the route.
- A loss never changes best scores or unlocks. Clearing a route unlocks the next one.

### Routes

| # | Route | Chapter | Flight time | Pace | New on this rail |
|---|---|---|---|---|---|
| 01 | **Lamplight Quay** | Chapter One | 0:46 | Gentle | Prisms, Shades, Motes — the tutorial route |
| 02 | **Glasswind Reach** | Chapter Two | 0:50 | Breezy | Gloom Gates, False Stars, slalom rows |
| 03 | **Mothwing Market** | Chapter Three | 0:54 | Steady | Dense slaloms mixing Gates and False Stars |
| 04 | **Thunderloom Pass** | Chapter Four | 0:58 | Brisk | Drifter pairs and a storm surge from 78% |
| 05 | **The Aurora Gate** | Final Chapter | 1:02 | Blazing | Every hazard and a final surge from 74% |

Each route uses a deterministic seeded spawner, so its row sequence is fair and replayable. The unit test suite includes an autopilot that completes all five routes with zero hits and an S rank.

---

## 🛠 Tech stack

| Layer | Choice |
|---|---|
| UI | **React 19** with function components and hooks |
| Language | **TypeScript 7** in strict mode |
| Build tool | **Vite 8** with `base: './'` for portable static hosting |
| Game rendering | **Canvas 2D** — one persistent, DPR-aware canvas with procedural drawing |
| Audio | **Web Audio API** — runtime synthesis for music and SFX, no audio assets |
| Styling | Hand-written CSS with custom properties, glass surfaces, responsive breakpoints and reduced-motion support |
| Fonts | Self-hosted variable fonts via `@fontsource-variable/fraunces` and `@fontsource-variable/manrope` |
| Tests | **Vitest 5** |
| Hosting | **GitHub Pages** (`gh-pages` branch) |

No game engine, physics library, sprite atlas or audio file is used. The production bundle is roughly **320 kB of JS (≈99 kB gzipped)** plus **61 kB of CSS (≈15 kB gzipped)** and the two variable font families.

---

## 🧭 Project structure

```text
emberline/
├─ docs/screenshots/              # README screenshots
├─ public/favicon.svg             # Ember favicon
├─ src/
│  ├─ components/
│  │  ├─ GameHud.tsx              # HUD, progress rail, hearts, Flow chip, touch controls
│  │  ├─ Icons.tsx                # SVG icon set + entity illustrations and metadata
│  │  ├─ MapScreen.tsx            # Five-node route map and route card
│  │  ├─ MenuScreen.tsx           # Title screen
│  │  └─ Modals.tsx               # How-to, briefing, countdown, pause, result
│  ├─ game/
│  │  ├─ audio.ts                 # Procedural music scheduler and SFX synthesis
│  │  ├─ constants.ts             # Shared gameplay tuning values
│  │  ├─ core.ts                  # Pure gameplay rules: spawning, collisions, scoring, ranks
│  │  ├─ engine.ts                # RAF loop, input, FX, audio, HUD and finish callbacks
│  │  ├─ levels.ts                # Five route definitions, palettes and tutorials
│  │  ├─ renderer.ts              # Procedural Canvas 2D world, entities, Pip and attract scenes
│  │  ├─ rng.ts                   # Deterministic PRNG and weighted picking
│  │  └─ types.ts                 # Shared types
│  ├─ lib/
│  │  ├─ format.ts                # Score, time and percentage formatting
│  │  └─ save.ts                  # Safe localStorage load, sanitize, record and unlock
│  ├─ test/
│  │  ├─ core.test.ts             # 31 gameplay, spawning, fairness and determinism tests
│  │  └─ save.test.ts             # 8 save-data and progression tests
│  ├─ App.tsx                     # Screen flow, keyboard/touch input, persistence, auto-pause
│  ├─ main.tsx                    # React entry point and font imports
│  └─ styles.css                  # Full responsive visual system
├─ index.html
├─ package.json
├─ tsconfig.json
└─ vite.config.ts
```

### Architecture notes

- **Rules are separate from presentation.** `GameCore` is a deterministic, render-free simulation driven by `update(dt)` and drained events. The renderer and audio engine only react to those events, which keeps gameplay testable in Node and independent of the DOM.
- **One persistent canvas.** The canvas stays mounted behind every screen. Menu and map screens show an animated attract scene; starting a route switches the same renderer into gameplay without a reload.
- **Imperative HUD updates.** `GameEngine` pushes HUD snapshots at a throttled rate; `GameHud` writes text, transforms and classes directly through refs, so React does not re-render every frame.
- **Deterministic routes.** A seeded `mulberry32` generator and weighted row picker produce the same fair sequence for every player on a given route.
- **Safe saves.** `sanitizeSave` validates untrusted `localStorage` data, clamps unlocks, drops invalid entries and falls back to defaults if storage is blocked or throws.

---

## 🚀 Getting started

### Requirements

- **Node.js 20.19+ or 22.12+** (Node 22 LTS recommended)
- npm 10+ (bundled with Node)

### Install and run locally

```bash
git clone https://github.com/ThePrabhanshu-dev/emberline.git
cd emberline
npm install
npm run dev
```

Open **http://127.0.0.1:5173/** in a modern browser. The dev server binds to loopback only.

### Available scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the Vite dev server on `127.0.0.1:5173` |
| `npm run build` | Type-check with `tsc --noEmit`, then build the production bundle into `dist/` |
| `npm run preview` | Serve the production build locally on `127.0.0.1:4173` |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run typecheck` | Run the TypeScript checker without emitting files |

### Production build

```bash
npm run build
npm run preview
```

The build is fully static and uses relative asset paths, so `dist/` can be hosted at a domain root or in a subfolder such as GitHub Pages.

---

## 🧪 Testing

```bash
npm test
```

**39 unit tests pass** across two suites:

- **`src/test/core.test.ts` (31 tests)** — level catalogue integrity, steering limits, KINDLE reach and charge, multi-target pulses, False Star reflection, cooldown enforcement, pickups, Flow steps and ×5 cap, hit/invulnerability rules, clean-slip scoring, game-over, completion bonus, S/A/B ranks, large-step clamping, immutable summaries, spawn validity, lane fairness, Drifter corridor bounds, determinism, and an autopilot that finishes **all five routes with zero hits and an S rank**.
- **`src/test/save.test.ts` (8 tests)** — defaults for missing/broken/hostile storage, clamping and sanitizing best entries, round-trip persistence, storage that throws, first-clear unlocks, best-score retention, loss handling, totals and next-unlocked selection.

The production build is also checked with `npm run build` (TypeScript strict check + Vite build).

A separate browser smoke pass was run in headless Chrome at 1440×900 and 390×844. It covered the menu, How To guide, route map, locked-route preview, briefing, countdown, live gameplay with an autopilot, keyboard steering, pause/resume with a frozen clock, S-rank result, save/unlock persistence, next-route briefing, failure result, mobile layout and touch controls, with no console errors.

---

## ⚡ Performance, accessibility and compatibility

- **Fast first paint** — no external media, no sprite sheets, no audio downloads; only the JS, CSS, favicon and self-hosted font subsets are requested.
- **Smooth rendering** — one canvas, capped device pixel ratio (max 2), pooled particle limits, throttled HUD updates and no per-frame React state updates.
- **Responsive** — dedicated breakpoints for desktop, tablet, phone and short landscape screens; safe-area padding for notched devices; no horizontal overflow at 390 px.
- **Touch-friendly** — 44 px+ targets, large KINDLE button, swipe gestures and on-screen steering.
- **Accessible** — semantic buttons and dialogs, labelled HUD values, visible focus rings, keyboard operation for every screen, dialog focus management without scroll jumps, and a `prefers-reduced-motion` mode that removes decorative motion and reduces canvas effects.
- **Resilient** — auto-pauses when the tab is hidden, handles blocked audio contexts and blocked storage gracefully, and shows a clear fallback if the canvas cannot start.
- **Browser support** — current Chrome, Edge, Firefox and Safari on desktop and mobile. Requires Canvas 2D, Web Audio and ES2022 modules.

---

## 📦 Deployment

The live site is served by GitHub Pages from the `gh-pages` branch. That branch contains only the production build (`dist/`), while `main` holds the full source.

To publish a new build:

1. Install dependencies with `npm ci`.
2. Run the unit tests with `npm test`.
3. Build the production bundle with `npm run build`.
4. Publish the contents of `dist/` to the `gh-pages` branch.

On a fork, open **Settings → Pages** and set **Source** to **Deploy from a branch**, then choose `gh-pages` and `/ (root)`.

Because the Vite config uses `base: './'`, the same build works from a project subpath such as `https://<user>.github.io/emberline/` without extra configuration.

---

## 🎨 Originality and credits

EMBERLINE is an original game. Its lane-runner concept was inspired at a high level by the browser arcade genre; **no code, assets, audio, names, characters, level layouts or visual designs from any existing game are used or copied.** All artwork is drawn procedurally in code, and all music and sound effects are synthesized at runtime.

- **Design, code and art direction:** Prabhanshu Shukla ([ThePrabhanshu-dev](https://github.com/ThePrabhanshu-dev))
- **Fonts:** [Fraunces](https://fonts.google.com/specimen/Fraunces) and [Manrope](https://fonts.google.com/specimen/Manrope), self-hosted via Fontsource under the SIL Open Font License.
- **Built with:** React, TypeScript, Vite, Vitest, Canvas 2D and the Web Audio API.

---

## 📄 License

Released under the [MIT License](LICENSE). © 2026 Prabhanshu Shukla.
