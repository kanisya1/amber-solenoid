# MOTHWARD — Modular Project Architecture

A fresh, cleanly structured HTML5 game project separated into dedicated `html/`, `css/`, `javascript/`, `assets/`, and `audio/` folders.

## Folder Structure
```text
mothward-project/
├── html/
│   └── index.html              # Game shell, HUD, overlays, ordered script loading
├── css/
│   ├── base.css                # CSS variables, reset, full-viewport canvas layout
│   └── ui.css                  # HUD pills, glassmorphic overlays, responsive styles
├── javascript/
│   ├── config.js               # Constants, states, player stats, difficulty & stages
│   ├── main.js                 # Bootstrapper that collects DOM refs & starts GameEngine
│   ├── utils/
│   │   └── helpers.js          # Reusable math, vector, DOM, particle, and storage utils
│   ├── audio/
│   │   └── audioSystem.js      # Procedural Web Audio synthesizer with mute control
│   ├── states/
│   │   └── gameStateManager.js # Formal game state machine & overlay syncing
│   ├── player/
│   │   └── playerSystem.js     # Veyra movement, cloak physics, dash, flare, Pip compass
│   ├── levels/
│   │   └── levelManager.js     # Stage progression, Endless Dusk, pylons, moths & enemies
│   └── core/
│       ├── renderer.js         # Dedicated Canvas 2D rendering pipeline
│       └── engine.js           # Main loop, input bindings, interactions & HUD updates
├── assets/
│   ├── favicon.svg             # Browser tab icon
│   ├── emblem-hearth.svg       # Title screen emblem
│   ├── icon-moth.svg           # Glow-Moth HUD & legend icon
│   ├── icon-pylon.svg          # Chime-Pylon HUD & legend icon
│   └── icon-lurker.svg         # Gloom-Lurker legend icon
└── audio/
    └── README.md               # Drop-in guide for optional recorded audio loops/SFX
```

## How to Run
Open `html/index.html` directly in any modern browser — no build step or server required (uses a single `window.Mothward` namespace so scripts work smoothly over both `file://` and HTTP).
