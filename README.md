# agent-desktop repros

Minimal, self-contained reproductions for five [agent-desktop](https://github.com/vercel-labs/agent-desktop)
problems, each runnable against any build so the same script shows the bug on the current release
and its absence on the proposed fix.

| # | Problem | Script |
|---|---|---|
| 1 | While Finder's desktop has focus, every command that builds the global window inventory times out (`list-windows`, `snapshot --window-id`, `screenshot --window-id`) | `repro/1-finder-desktop.mjs` |
| 2 | `press` selects its target by application name only, so with two running instances of one app it cannot be aimed at either | `repro/2-multi-instance-press.mjs` |
| 3 | 0.9 cannot snapshot a stock Electron app: Electron reads `AXManualAccessibility` back as false even while its accessibility tree is live | `repro/3-electron-activation.mjs` |
| 4 | Windows draws a cursor image by its pixel count and ignores the density its PNG records, so 2x or 4x artwork is two or four times larger than on macOS | `repro/4-windows-cursor-image-density.ps1` |
| 5 | On macOS a web button's `aria-describedby` text never becomes its `description`; from Chromium 156 (Electron 45) text inside a button is also missing from the snapshot | `repro/5-described-button.mjs` |

Each script prints the exact commands, their envelopes and timings, and ends with
`RESULT: BUG REPRODUCED` (exit 1) or `RESULT: NOT REPRODUCED` (exit 0).

## Setup

macOS with Accessibility permission for your terminal (Screen Recording too, for the screenshot in
repro 1), Node 22+.

```bash
cd fixture
npm install
node node_modules/electron/install.js   # npm 11 skips Electron's download script by default
cd ..
```

The fixture (`fixture/main.cjs`) is a stock Electron window with a heading, a button, a key
listener and one menu accelerator (⌘K). It enables accessibility only when `FIXTURE_A11Y` asks:
`none` (what shipped Electron apps do), `switch` (`--force-renderer-accessibility`) or `api`
(`app.setAccessibilitySupportEnabled(true)`).

## Run

```bash
AD=/path/to/agent-desktop node repro/1-finder-desktop.mjs
AD=/path/to/agent-desktop node repro/2-multi-instance-press.mjs
AD=/path/to/agent-desktop node repro/3-electron-activation.mjs
```

`AD` defaults to `agent-desktop` on `PATH`. `./run-evidence.sh` runs all three against the
`agent-desktop` on `PATH` (label `installed`) and every build under `bin/<label>/`, writing `results/<repro>.<label>.txt`.

Repro 1 activates Finder and focuses its desktop through the accessibility API (no clicks), then
restores the previously frontmost app. Repro 2 and 3 launch fixture windows and close them.

## Results

macOS 15.7.9 (arm64), Electron 44.4.5. Full output in `results/`.

| Build | 1 Finder desktop | 2 press, two instances | 3 stock Electron |
|---|---|---|---|
| 0.9.2 release | reproduced | reproduced | works |
| 0.9.4 release (npm) | reproduced | reproduced | reproduced |
| `main` @ dcfeb737 | reproduced | reproduced | reproduced |
| `main` @ b8d538c0 | reproduced | reproduced | works (fixed upstream in #234) |
| `fix/finder-desktop-focus` (on b8d538c0) | **fixed** | reproduced | works |
| `feat/press-window-id` (on b8d538c0) | reproduced | **fixed** | works |

Problem 3 was a regression in 0.9.4 (0.9.2 and 0.8.1 snapshot all three modes); upstream fixed it
in #234 (b8d538c0). Each remaining fix changes only its own column.

Repro 2 uses `--headed`: since #234 a menu shortcut is performed only for a headed `press`, which
first focuses the target's exact window — the focus `--window-id` has to put on the right instance.

## Repro 4: cursor image density on Windows

`fixture/cursor/` holds two PNGs with the same 64x64 magenta square. `magenta-64px.png` records no
density. `magenta-64px-288dpi.png` records 288 dpi in its `pHYs` chunk, so it is a 16x16 point
image. The script enables the cursor overlay with each, takes a screenshot, and measures how wide
the square is on screen.

Run it in PowerShell on the logged-in Windows desktop, with nothing magenta on screen. The
executable must be named `agent-desktop.exe`.

```powershell
$env:AD = 'C:\path\to\agent-desktop.exe'
powershell -ExecutionPolicy Bypass -File repro\4-windows-cursor-image-density.ps1
```

Windows 11 Pro 10.0.26200 (x64). Full output in `results/`.

| Build | 64 px, no density | 64 px at 288 dpi | Result |
|---|---|---|---|
| 1.3.1 release, Windows | 64 px | 64 px | reproduced |
| `fix/windows-cursor-image-density` (on 46d2adf8), Windows | 64 px | 16 px | **fixed** |
| 1.3.1 release, macOS (2x display), for reference | 128 px = 64 pt | 32 px = 16 pt | macOS honors the density |

## Repro 5: a web button's description

`fixture-described/` is a second Electron app, on Electron 45.7.0, with two buttons:

- `Open Aurora` is named by `aria-label` and described by text inside it, as a card is.
- `Sync` is named by its text and described by a paragraph outside it.

Chromium publishes `aria-describedby` text as an `AXCustomContent` entry labeled `description`, and
its `AXDescription` holds the name or nothing. From Chromium 156 it also hides a button's children,
so the text inside `Open Aurora` is in no node of the snapshot. The script runs the same app under
the Electron 44 binary in `fixture/` and the Electron 45 binary in `fixture-described/`.

```bash
cd fixture-described
npm install
node node_modules/electron/install.js
cd ..
AD=/path/to/agent-desktop node repro/5-described-button.mjs
```

macOS 27.2.1 (arm64). Full output in `results/`.

| Build | Electron 44.4.5 (Chromium 152) | Electron 45.7.0 (Chromium 156) | Result |
|---|---|---|---|
| 1.4.1 release (npm) | no description; inner text in a child node | `Open Aurora` described by its own name, inner text in no node | reproduced |
| `main` @ 5cea3a7d | same as 1.4.1 | same as 1.4.1 | reproduced |
| `fix/macos-custom-content-description` (on 5cea3a7d) | both descriptions correct | both descriptions correct | **fixed** |
