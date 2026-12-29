# MOTHWARD — Game Design Document

> *"Keep the Lantern Alive. Guide the Lost Home."*

## 1. Original Title
**MOTHWARD**

## 2. Genre
**Atmospheric 2D Action-Escort & Light-Weaving Arcade Game**  
Combines fluid top-down gliding, risk-reward chain escorting, zone control, and arcade survival in bite-sized escalating stages.

## 3. Story
Above the drowned terraces of **Sunken Orin**, eternal dusk fell the night the **Great Lighthouse** shattered into wandering **Wisp-Sparks**. Without its guiding chime, the village of **Alderwick** slipped into silence, and pale-eyed **Gloom-Lurkers** began creeping in from the mist.

You play as **Veyra**, a young Moth-Keeper carrying a hand-blown **sea-glass lantern** fueled by silver flame. With her tiny winged brass-beetle companion **Pip**, Veyra glides through the moonlit stone ruins to gather lost **Glow-Moths**, shelter them inside the **Sanctuary Hearth**, and rekindle the ancient **Chime-Pylons** before the Long Night swallows the valley.

## 4. Characters
| Character | Role | Description |
| :--- | :--- | :--- |
| **Veyra** | Player Protagonist | Agile Moth-Keeper in a woven indigo cloak with a winged glide-satchel and sea-glass lantern. Expressive movement with a flowing ribbon cloak. |
| **Pip** | Companion & Guide | A tiny clockwork brass beetle who orbits Veyra and projects a subtle glowing directional chevron toward the nearest unlit Chime-Pylon or moth cluster. |
| **Glow-Moths** | Allies to Escort | Luminous mint-and-pearl moths scattered across the ruins. They flock behind Veyra in a buoyant ribbon and restore the Sanctuary Hearth when safely banked. |
| **Gloom-Lurkers** | Standard Hazard | Ink-blue shadow wisps with pale crescent eyes that drift in from the fog to drain Veyra's lantern oil and scatter unbanked moths. |
| **Mist Weavers** | Sentinel Hazard | Larger armored dusk-spirits introduced in Stage 2 that deliberately seek out lit Chime-Pylons to dim their protective rings. |

## 5. Environment
**The Terraces of Sunken Orin** — a painterly moonlit botanical ruin viewed from a soft top-down perspective:
- **Backdrop:** Deep slate-teal water and drifting dusk fog layered with soft floating dust motes.
- **Architecture:** Weathered mossy limestone platforms, concentric carved stone rings, stepping paths, and glowing teal lily pads.
- **Landmarks:** Ancient **Chime-Pylons** (tall stone totems that ring with protective harmonic rings when lit) and the central **Sanctuary Hearth** (a warm pearl-and-rose brazier that grows brighter as you progress).
- **Lighting:** Soft radial illumination around Veyra, cool mint halos around Glow-Moths, golden-mint soundwaves on Chime-Pylons, and subtle perimeter vignette darkness.

## 6. Gameplay Concept
A fluid **gather -> weave -> bank -> rekindle** arcade loop:
1. **Gather:** Glide near scattered **Glow-Moths** to invite them into your trailing ribbon. Longer chains multiply your score when banked.
2. **Bank:** Return to the **Sanctuary Hearth** to shelter your flock, restore **Lantern Oil**, and advance the stage's moth quota.
3. **Rekindle:** Linger near dormant **Chime-Pylons** (or pulse them with your lantern) to awaken permanent glowing safe zones that push back Gloom-Lurkers.
4. **Defend:** Use **Flare Pulse** to banish approaching shadows and **Gale Dash** to slip through danger pockets while keeping your moth ribbon intact.

## 7. Objectives
- **Primary Objective (Stages 1–3):** Shelter the required number of **Glow-Moths** at the Sanctuary Hearth **and** rekindle every **Chime-Pylon** on the terrace.
- **Endless Dusk Mode:** After completing Stage 3 (*Dawn Over Orin*), players may continue into endless escalating waves to chase high scores.
- **Mastery Goals:** Deliver large unbroken moth chains (`3x`, `5x`, `8x+` multiplier), banish multiple enemies with one Flare Pulse, and finish stages with all **3 Wick Hearts** intact.
- **Win Condition:** Complete Stage 3 to reignite the Great Lighthouse.
- **Lose Condition:** Lose all **3 Wick Hearts** (from enemy hits or sustained empty Lantern Oil).

## 8. Player Abilities
| Ability | Controls | Effect |
| :--- | :--- | :--- |
| **Silk Glide** | `WASD` / `Arrow Keys` | Smooth, buoyant top-down movement with gentle inertia and flowing cloak trail. |
| **Gale Dash** | `Shift` / `Right Click` | Fast directional burst with brief invulnerability and silk afterimages (short cooldown shown as a ring around Veyra). |
| **Flare Pulse** | `Space` / `Left Click` | Expanding sea-glass light wave (small oil cost) that banishes Gloom-Lurkers, stuns Mist Weavers, and boosts Chime-Pylon charging. |
| **Lantern Beckon** | Passive | Automatically collects nearby Glow-Moths into a trailing chain and banks them at the Sanctuary Hearth. |
| **Pip's Compass** | Passive | Subtle orbiting chevron pointing toward the nearest objective. |
| **Pause / Mute** | `P` or `Esc` / `M` | Pause the run or toggle procedural Web Audio sound effects. |

## 9. Difficulty
Three selectable difficulty presets on the title screen, paired with three escalating stages:
- **Calm Dusk (Easy):** Slower hazards, generous Lantern Oil regeneration, wider Flare Pulse reach.
- **Moonlit Gale (Normal):** Balanced arcade pace, oil management, and tactical Mist Weaver defense.
- **Long Night (Hard):** Faster dusk swarms, tighter oil reserves, and higher score multiplier (`1.5x`).

**Stage Progression:**
1. **Stage 1 — Moss Courtyard:** 3 Chime-Pylons, 10 Glow-Moths, basic Gloom-Lurkers.
2. **Stage 2 — Sunken Aqueduct:** 4 Chime-Pylons, 14 Glow-Moths, Mist Weavers appear.
3. **Stage 3 — Belltower Basin:** 5 Chime-Pylons, 18 Glow-Moths, mixed swarms and faster dusk storms.

## 10. Target Audience
- **Age:** 10+ (family-friendly, atmospheric tension without graphic violence).
- **Player Profile:** Fans of cozy-meets-tense indie games (*Ori*, *Journey*, *Monument Valley*) and casual-to-intermediate arcade players seeking **5–15 minute** sessions with instant browser play and high replayability.
