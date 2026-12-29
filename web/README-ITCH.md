# Launch guide: Neural Net Game on itch.io

The pygame desktop version can't run in a browser, so the game was rebuilt as a
dependency-free HTML5 canvas game. This package is ready to upload.

## What you're uploading

- `neural-net-game-itch.zip` — the game itself (index.html + js/, ~95 KB, no
  external libraries, no CDN, no build step, works offline once loaded)
- `cover.png` — 630x500 cover image for the itch page
- `js/`, `tests/` — full source plus three node test suites
  (118 checks, all passing: `node tests/test-sims.js`,
  `node tests/test-game.js`, `node tests/test-practice.js`)

## Upload steps (about 5 minutes)

1. Go to itch.io, log in, click **Create new project**.
2. **Kind of project:** `HTML`.
3. **Upload** `neural-net-game-itch.zip` as the main file.
4. Check **"This file will be played in the browser"**.
5. Upload `cover.png` as the cover image.
6. **Viewport:** the game letterboxes itself to any size. Pick `960 x 600` or
   `1280 x 800` for the embedded frame (larger looks better).
7. Save, then **View page** and hit **Run** to test. Click once in the game
   area so it gets keyboard focus, then ENTER to start.
8. Optional polish on the page editor:
   - Theme: dark background (the game is dark-themed).
   - Enable **mobile friendly** only if you add touch controls later; the game
     is keyboard-driven (arrows, SPACE, ENTER, ESC, M to mute).
   - Set a price of $0 (free) or whatever you like. "Download or donate" also
     works; the zip is a valid downloadable too.

## Suggested page description

> Learn AI by playing. Twelve levels take you from a single neuron all the way
> to modern multi-agent LLM teams: weights and bias, activation functions,
> the chain rule, perceptron training, forward passes, then temperature and
> sampling, prompt engineering, tool use and least privilege, agent team
> topologies, correlated vs independent verification, and finally the Cascade
> Caverns: can an error keep winning the vote after its source has corrected
> itself?
>
> Every level has a hands-on simulation, then a boss battle quiz. Progress
> saves automatically in your browser. No ads, no accounts, no network calls:
> everything runs locally in the page.
>
> Controls: arrows to move dials and choices, SPACE to act, ENTER to answer
> the boss, ESC to retreat, M to mute.

## Level list (for the page or devlog)

| # | Level | Concept | Boss |
|---|-------|---------|------|
| 1 | Neuron Academy | weights, bias, sigmoid | The Weight Master |
| 2 | Bias Battlefield | activation thresholds | The Bias Baron |
| 3 | Activation Peaks | ReLU / sigmoid / tanh | The Sigmoid Sorcerer |
| 4 | Chain Rule Caverns | backprop, gradient descent | The Derivative Dragon |
| 5 | Perceptron Plains | training a classifier | The Linear Separatrix |
| 6 | Forward Pass Forest | layered propagation | The Flow Guardian |
| 7 | Token Tower | temperature and sampling | The Sampling Sphinx |
| 8 | Prompt Peaks | system prompt engineering | The Prompt Paladin |
| 9 | Tool-Use Terrain | function calling, least privilege | The Overkill Orc |
| 10 | Team Assembly Tower | orchestrator/specialist/critic | The Topology Titan |
| 11 | Verification Valley | correlated vs independent reviewers | The Echo Wraith |
| 12 | Cascade Caverns | error persistence after self-correction | The Entrenched Echo |

## Game feel and tech notes

- Vanilla JS + Canvas 2D; no framework, no network, no dependencies: it will
  keep working on itch for years with zero maintenance.
- Juice: animated grid background, particle bursts, screen shake on boss hits,
  confetti on victory, typewriter story text, procedural WebAudio sound
  effects (M mutes), tweened HP bars, glowing neon palette.
- Progress persists in `localStorage` (survives page reloads; clearing browser
  data resets it).
- Practice gates are experiential: you must actually see the key phenomenon
  in each level (frozen and feverish sampling, the echo reviewer, cascade
  persistence AND recovery) before the boss unlocks.
- The level-12 cascade simulation is deterministic and matches the
  spec-checked Python model in the repo expansion (persistence in 30/36 of
  the parameter grid).

## If you want to tweak the game before uploading

Everything is plain JS in four files: `js/sims.js` (pure simulation logic,
node-testable), `js/engine.js` (loop, input, particles, audio),
`js/levels.js` (all level content), `js/game.js` (scenes and progression).
Edit, re-run the three test files with node, re-zip index.html + js/ and
upload again.

## Relation to the GitHub repo

This is a web port of the game's curriculum (levels 1-6 from
neural-net-game-kiro, levels 7-12 from the Agent Team Academy expansion). The
pygame codebase remains the desktop version; both can coexist. If you want the
web build version-controlled, copy the whole `nn-agent-team-html` folder into
the repo as `web/`.
