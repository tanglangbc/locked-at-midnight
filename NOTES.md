# LOCKED AT MIDNIGHT — The Clockmaker's Study

A single-room, single-frame point-and-click escape room drawn entirely with Canvas 2D vector art.
No build step, no external assets, no fonts to download, no network requests. Open `game/index.html`
through any static file server and play.

**Logline:** 1 room · 3 locks · 6 tools · a clue in plain sight.

You are locked in E. Voss's study at midnight. The grandfather clock stopped at **11:47**, the wall
safe is listening, and the heavy door on the right has three locks: silver, gold and a keypad that
is currently dead. Search, collect, solve and escape.

---

## Run it

```bash
# from the repository root (any static server works)
python3 -m http.server 8080 --directory game
# then open http://localhost:8080/index.html
```

If your browser restricts ES modules over `file://`, use the server above. Logical canvas size is
1280×720; the canvas scales to fit the window and letterboxes on any background.

## How to play

1. **Follow the numbered badges.** Every clickable object carries the same brass disc; the eight
   puzzle-chain objects are numbered 1–8 to match the objective list (gold = current target,
   green = done, grey = not yet), and a dashed guide arrow links the current objective row to its
   badge. Hovering shows a golden focus ring, a label tooltip and a pointer cursor.
2. **Click a satchel item** at the bottom (or press its number key, 1–8) to select it — each item
   carries a chip with the badge number it belongs to, and a dashed arrow points from the slot to
   that badge. Click the badge to use it; click the item again, right-click, or press Esc to drop it.
3. **Every code is in plain sight.** Use hints only if you are stuck: they are tiered (nudge → guide
   → answer) and each press counts toward your final stats.
4. **Open all three locks** on the heavy door: silver keyhole, golden keyhole, then the keypad.
   The door opens with a burst of light and your run is scored.

The **Torn Note** can be reread any time by clicking it in the satchel (it stays selected after closing).

## Controls

| Input | Action |
| --- | --- |
| Mouse / touch | Click hotspots, HUD buttons, satchel slots, modal controls |
| Drag a safe dial / mouse wheel | Turn the dial under the pointer |
| `1`–`8` | Select or deselect a satchel item |
| `Tab` / `Shift+Tab` | Cycle hotspot focus (golden ring + tooltip) |
| Arrow keys | Move hotspot focus spatially (or change dial / turn dial in the safe modal) |
| `Enter` / `Space` | Interact with the focused hotspot; submit dial / keypad; Start / Play Again |
| `0`–`9`, `Backspace`/`Del`, `Enter`, `Esc` | Keypad modal: type, delete, submit, close (`C` clears) |
| `H` | Tiered hint (counts as a hint used) |
| `R` | Reset — press again within 3 seconds (or click the red **SURE?** button) to confirm |
| `M` | Mute / unmute synthesised sound |
| `?` | Help / how to play (also the HUD **HELP** button) |
| `Esc` | Close a modal, cancel reset confirmation, or drop the selected item |

Every clickable HUD button mirrors a key: **HINT**, **RESET**, **SOUND**, **HELP**.

## Puzzle chain (spoilers)

1. **Potted plant** (far right, beside the telescope) → **BRASS KEY**. The soil glints until searched.
2. Select the **brass key** → click the **desk drawer** → **SCREWDRIVER + TORN NOTE**:
   *“The clock remembers 11:47. The safe listens.”*
3. Select the **screwdriver** → click the **vent panel** (low on the wall between the bookshelf and
   the clock base) → **SILVER KEY + BRASS GEAR**.
4. Click the **grandfather clock** while holding the gear (it auto-fits, even if another item is
   selected). The pendulum swings, the clock chimes, and the drawer in its base opens with the
   **FUSE**. A close-up shows the clue again: 11:47.
5. Click the **wall safe** under the painting → three-dial rotary lock.
   Set **HOUR = 11, MIN = 4, MIN = 7** (11:47) and press **OPEN SAFE** → **GOLDEN KEY + UV TORCH**.
   The first wheel is the hour (0–11) so the code can be dialled as 11 · 4 · 7; the other two are 0–9.
   Dial by clicking −/+, dragging vertically on a dial, the mouse wheel, or arrow keys. Wrong codes
   shake, buzz and count an attempt.
6. Select the **fuse** → click the **fuse box** (between painting and door, above the plant).
   Power returns: the desk lamp glows, the fuse box turns green and the door keypad lights up.
7. Select the **UV torch** → click the **painting**. Hidden digits **7 2 9 1** blaze across the canvas
   in a close-up and are written to the log (and objective list).
8. Unlock the heavy door:
   - Select the **silver key** → click the **top silver lock**.
   - Select the **golden key** → click the **middle gold lock**.
   - Click the **lit keypad** (bottom lock) → enter **7291** with the clickable keys or physical
     keyboard, then **ENTER** / ✓.

   All three locks now read open, the HUD shows **Locks open: 3/3**, the door swings inward on its
   hinge with a light burst, and the win screen reports stats, rank, best time and achievements.

Keys and the screwdriver stay in the satchel after use; only the brass gear (fitted in the clock)
and the fuse (installed in the fuse box) are consumed. That makes 8 possible items for 8 slots and
exactly 6 items in the satchel once the keypad is powered and the two key locks are open.

## Ranks and achievements

Rank is computed at the moment of escape:

| Rank | Requirement |
| --- | --- |
| **S** | 0 hints and under 3:00 |
| **A** | at most 1 hint and no more than 5:00 |
| **B** | at most 4 hints and no more than 8:00 |
| **C** | escaped — that is what counts |

Achievements (shown on the title overlay and the win screen): **First Key**, **Clock Winder**,
**Safe Cracker**, **Lights On**, **UV Detective**, **Escape Artist**, **No Hints** (escape with 0
hints), **Under 3 Minutes** (escape under 3:00). Best time, win count and achievements are stored in
`localStorage` under `locked-at-midnight.save.v1`; every read/write is wrapped in try/catch so the
game still works with storage disabled or corrupted.

## Screenshot / shot modes

Append `?shot=...&seed=N` to the game URL. Each shot is a genuinely reachable game state built by
running the real puzzle functions, not a mock painting. Stars, books, dust and particle bursts all
use a seeded RNG (`seed=1` by default), so shots are deterministic. `window.__shotReady` becomes
`true` after the first rendered frames.

| Query | State shown |
| --- | --- |
| `?shot=cover` | Title overlay over the furnished room; satchel holds 3 items (brass key, screwdriver, torn note); objectives panel shows 2/8 done and the next step highlighted. |
| `?shot=room` | Mid-game after opening the vent: brass key, screwdriver, torn note, silver key and brass gear in the satchel; 3 objectives checked; three log entries; wall safe highlighted with label tooltip; hover ring on. |
| `?shot=keypad` | Door keypad modal open with **72** entered; 6 items in the satchel; silver + gold locks open (locks 2/3, three check icons show two green). |
| `?shot=win` | Win screen with stats, rank, new best time, 7/8 achievements (No Hints locked), Play Again / Main Menu, and the open door pouring light and sparkles in from the right. |

Shots freeze the timer at a staged value. `cover` reads the saved record for the title's best time
and achievement badges, as the live title does; `win` always shows its staged 02:43 run.

## Accessibility & performance notes

- Everything renders on one canvas with `requestAnimationFrame`; only pointer/keyboard listeners
  and no per-frame DOM churn.
- `prefers-reduced-motion` reduces dust particle count, pendulum swing, flame flutter and curtain sway.
- Full keyboard play: focus ring and tooltip on every hotspot, Enter/Space to interact, keyboard
  keypad and dial, Enter on the title and win screens.
- Audio is synthesised with WebAudio oscillators/noise (click, pickup, unlock clunk, four-note clock
  chime, dial ratchet, keypad beep, error buzz, power hum, sparkle, door rumble, win arpeggio, soft
  ambient tick). The AudioContext is only created/resumed on the first click or key press, and the
  master gain is muted/unmuted with `M`.

## Tests

```bash
node --check game/src/*.js
node --test tests/puzzle-logic.test.mjs     # or: node --test "tests/**/*.test.mjs"
```

`tests/puzzle-logic.test.mjs` imports the pure logic from `game/src/state.js` and
`game/src/puzzles.js` (no DOM needed) and checks 12 groups: the fresh state, the full solution path
in order, dial normalisation, wrong safe codes, door requiring all three locks in every combination,
keypad power/wrong-code handling, wrong-item messages, automatic gear insertion, objective/lock
progress, tiered hints, inventory rules and achievements/ranks/time formatting.

> Node 22 note: this machine's Node 22.23 does not expand a directory argument for `--test`
> (`node --test tests/` tries to execute `tests` as a file). Use the file/glob form above, or plain
> `node --test` from the repository root. On Node versions that support directory arguments,
> `node --test tests/` runs the same file.

## Source map

| File | Job |
| --- | --- |
| `game/index.html` | Page shell, canvas element, fit-to-window styling, module boot |
| `game/src/config.js` | Logical dimensions, palette, fonts, HUD geometry, room geometry, hotspot registry, easing/colour helpers |
| `game/src/random.js` | Seeded mulberry32 RNG, string hashing and seed parsing |
| `game/src/state.js` | Pure game state, item definitions, inventory rules, objectives, locks, achievements, rank, time formatting |
| `game/src/puzzles.js` | Codes, dial helpers, every interaction, safe/keypad attempts, door rules, tiered hint engine |
| `game/src/room-art.js` | All room illustration: wall, window, curtains, rug, bookshelf, desk/lamp/candle/papers, clock, painting, safe, globe, telescope, vent, fuse box, plant, sconce, door and its three locks, lighting/vignette |
| `game/src/items-art.js` | Vector icons for the 8 items and 8 achievement emblems |
| `game/src/hud.js` | Objectives checklist (animated checks), lock counter, message log, stats, buttons, inventory bar, toasts, hover/focus highlight and tooltip |
| `game/src/modals.js` | Title/start overlay, help, torn note, painting, clock, safe dial, keypad, win screen; modal hit regions |
| `game/src/audio.js` | WebAudio synth sound engine (no samples, no network) |
| `game/src/particles.js` | Seeded dust motes, sparkle bursts, light-burst rays and flash |
| `game/src/input.js` | Logical-coordinate mapping, pointer/wheel/key plumbing, hotspot hit testing, Tab/arrow focus navigation |
| `game/src/shots.js` | `cover`, `room`, `keypad`, `win` staged states built through the real puzzle chain |
| `game/src/save.js` | Guarded `localStorage` load/write/record helpers |
| `game/src/main.js` | Boot, canvas scaling, UI state, page flow, render loop, timing, event routing |
