# G1315: Granary Clepsydra

A single-screen 2D HTML5 Canvas simulation set inside terraced grain elevators. Meter water-drip siphons inside silo-chute clepsydra arrays, time gate openings to matching vessel levels under a strict move budget (exact matches refund `+1` move), and steer clear of cycling clogged auger hoppers.

## How to Play
Open `index.html` directly in any modern browser, or serve this folder locally:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Stages
- **Stage 1 — Terrace Weir (Tutorial Room)**: Single lane (`10` moves, `3` integrity). Master clepsydra alignment and exact-match refunds before the clogged auger hopper begins cycling.
- **Stage 2 — Split-Lane Grain Elevator**: Dual lanes (`8` moves, `2` integrity, `85s` shift timer) with tighter tolerances (`±2.0%`) and faster out-of-phase auger hoppers.
- **Stage 3 — Tri-Lane Grand Silo Array**: Three simultaneous lanes (`10` moves, `2` integrity, `105s` shift timer, `6` total locks) with `±1.6%` exact windows.
- **Stage 4 — Tri-Lane Overdrive**: Three simultaneous lanes (`12` moves, `2` integrity, `125s` shift timer, `9` total locks) with surging augers (`235–278 px/s`) and razor `±1.1%–±1.2%` exact windows.

## Controls
- **Mouse**: Click valve buttons (`3x`, `2x`, `1x`, `SHUT`, `DRAIN`), click `OPEN GATE` or the chute gate directly, and use top HUD buttons (`STG 1`, `STG 2`, `STG 3`, `STG 4`, `RESTART [R]`, `HELP ?`, `AUDIO`).
- **Keyboard**:
  - `1`–`5` or `W`/`S` (`↑`/`↓`): Set siphon valve (`-1` Move)
  - `A`/`D` (`←`/`→` or `Tab`): Switch active lane
  - `Space` / `Enter`: Open active lane's gate (`-1` Move; `+1` Move refunded on Exact Match)
  - `F` / `G` / `J`: Direct gate triggers for West / Center / East lanes
  - `R`: Instant restart
  - `M`: Mute/unmute procedural Web Audio sound effects
  - `H` or `?`: Toggle field manual
