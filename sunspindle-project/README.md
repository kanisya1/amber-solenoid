# SUNSPINDLE — Modular Project Architecture

A fresh, cleanly structured HTML5 game project separated into dedicated `html/`, `css/`, `javascript/`, `assets/`, and `audio/` folders.

## Folder Structure
```text
sunspindle-project/
├── html/
│   └── index.html              # Game shell, HUD, overlays, ordered script loading
├── css/
│   ├── base.css                # Palette variables, reset, full-viewport canvas layout
│   └── ui.css                  # HUD pills, sky-arcade cards, responsive styles
├── javascript/
│   ├── config.js               # Constants, states, player stats, difficulties & sectors
│   ├── main.js                 # Bootstrapper wiring DOM refs into GameEngine
│   ├── utils/
│   │   └── helpers.js          # Reusable math, vector, DOM, particle & storage utils
│   ├── audio/
│   │   └── audioSystem.js      # Procedural Web Audio synthesizer with mute control
│   ├── states/
│   │   └── gameStateManager.js # Formal state machine & overlay syncing
│   ├── player/
│   │   └── playerSystem.js     # Koa flight physics, thermals, grapple, scarf & Tiko
│   ├── levels/
│   │   └── levelManager.js     # Sector progression, scenery, gates, cargo & hazards
│   └── core/
│       ├── renderer.js         # Dedicated Canvas 2D rendering pipeline
│       └── engine.js           # Main loop, input bindings, collisions & HUD updates
├── assets/
│   ├── favicon.svg             # Browser tab icon
│   ├── icon-gate.svg           # Wind-Gate HUD & legend icon
│   ├── icon-cargo.svg          # Cargo Satchel HUD & legend icon
│   └── icon-anchor.svg         # Brass Sky-Anchor legend icon
└── audio/
    └── README.md               # Drop-in guide for optional recorded audio loops/SFX
```

## How to Run
Open `html/index.html` directly in any modern browser — no build step or server required (uses the `window.Sunspindle` namespace so it works cleanly on both `file://` and HTTP).
