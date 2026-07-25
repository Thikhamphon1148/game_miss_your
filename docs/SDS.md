# Software Design Specification (SDS) — Tidying Game

## 1. Data Structures

```typescript
type ItemSize = "small" | "medium" | "large";
type ItemStatus = "in_box" | "floating" | "placed";

interface SceneItem {
  id: string;
  size: ItemSize;
  status: ItemStatus;
  correctPosition: { x: number; y: number };
  currentPosition: { x: number; y: number };
}

interface Level {
  id: string;
  name: string;
  timeLimit: number;        // seconds (7 min = 420)
  items: SceneItem[];       // min 20 per GDD
  backgroundScene: string;  // asset reference, placeholder for now
  unlocked: boolean;
}

type AppState = "level_select" | "playing" | "level_won" | "level_lost";

interface GameState {
  appState: AppState;
  currentLevel: Level | null;
  timeRemaining: number;
}
```

## 2. Placement Check Logic

Distance threshold scaled by item size (not a fixed pixel value — fairness across sizes):

```typescript
const PLACEMENT_THRESHOLD: Record<ItemSize, number> = {
  small: 20,
  medium: 35,
  large: 50,
};

function isPlacedCorrectly(item: SceneItem): boolean {
  const pos = transformCoordinate(item.currentPosition); // see section 6
  const dx = pos.x - item.correctPosition.x;
  const dy = pos.y - item.correctPosition.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  return distance <= PLACEMENT_THRESHOLD[item.size];
}
```

## 3. Check Timing (Event-driven, not real-time)

Checked only on drag-release, not every frame — nothing changes placement state outside a drop event.

```typescript
function checkLevelComplete(level: Level): boolean {
  return level.items.every(item => item.status === "placed");
}

function onItemDrop(item: SceneItem, level: Level) {
  if (isPlacedCorrectly(item)) {
    item.status = "placed";
    if (checkLevelComplete(level)) { /* trigger level_won */ }
  } else {
    // nudge away from the target, then resume zero-gravity drifting
  }
}
```

## 4. State Management

```
level_select --(select unlocked level)--> playing
playing --(all items placed in time)--> level_won
playing --(time out, items remain)--> level_lost
level_won --(continue)--> level_select (next level unlocked)
level_lost --(retry)--> playing (full reset: all items -> in_box)
```

Retry on loss = full reset, no partial progress kept.

## 5. TDD Targets

Test these (core/, pure logic, no UI dependency):
- `isPlacedCorrectly()` — itemPlacement.ts
- `checkLevelComplete()` — levelLogic.ts
- `checkWinOrLose()` — gameState.ts

Not tested via TDD: `components/*` (rendering/drag UI) — verified by manual play instead.

## 6. Coordinate System — Flat Coordinate Approach

Scene is visually tilted (isometric) via CSS, but underlying coordinates used for game logic remain flat (plain 2D, no trig). Visual tilt and logic coordinates are fully decoupled.

### Phase 1-3: direct 2×2 affine solve (TypeScript)

Screen-to-flat (and flat-to-screen) coordinate conversion lives in `src/components/coordinateTransform.ts` — a shared module, not private to `ItemView`, because `SceneView` also needs the same math for zoom-to-cursor/pinch panning (see section 10).

Earlier implementation inverted the full 4×4 CSS transform matrix via `DOMMatrix.inverse()`, assuming the transformed point's `z = 0`. That assumption is wrong whenever the scene combines two rotations (`rotateX` then `rotateZ`, as this project's `.scene` does) — such compound rotation gives transformed points a nonzero `z` that the browser silently drops (no `perspective` set), so the zero-`z` inverse reconstructs the wrong point. Verified with real data: for a target at flat `(100,100)`, the old method computed `(286,286)` — off by ~186px, well outside any placement threshold.

The corrected approach solves only the 2×2 linear system formed by the rotation/scale part of the matrix (`m11,m12,m21,m22`), never touching `z`:

```typescript
// coordinateTransform.ts — clientToSceneFlat()
// Rotation/scale around an element's own center leaves the bounding-box center fixed
// (point symmetry), so getBoundingClientRect()'s center already accounts for the
// matrix's translation — m41/m42 must NOT be subtracted again.
const dx = clientX - centerX; // centerX/Y = sceneEl.getBoundingClientRect() center
const dy = clientY - centerY;
const m = new DOMMatrix(getComputedStyle(sceneEl).transform);
const det = m.m11 * m.m22 - m.m21 * m.m12;
const localX = (dx * m.m22 - m.m21 * dy) / det;
const localY = (m.m11 * dy - dx * m.m12) / det;
// flat = local + half of sceneEl.offsetWidth/offsetHeight (origin: center → top-left)
```

The inverse direction (`sceneFlatToClient`) is the same relationship solved for `dx,dy` directly instead of `localX,localY` — needed to compute zoom-to-point pan compensation (section 10).

`transformCoordinate()` in core remains a no-op — receives flat, returns flat —
because the coordinate is already converted before reaching core.

```typescript
function transformCoordinate(pos: {x: number, y: number}): {x: number, y: number} {
  return pos; // Phase 1-3: flat → flat (no-op)
}
```

### Phase 4-5: Rust + WebAssembly

Replace `coordinateTransform.ts` with Wasm calls (`wasmModule.screenToFlat()` / `wasmModule.flatToScreen()`). `ItemView` and `SceneView` only change their import — no math logic moves into them.

This is the designated upgrade point — only `coordinateTransform.ts`'s internals change when upgrading to true isometric math.

## 7. File Structure

```
tidying-game/
├── docs/                  GDD.md, user-stories.md, SDS.md
├── src/
│   ├── core/              pure game logic, no DOM/UI references
│   │   ├── itemPlacement.ts
│   │   ├── levelLogic.ts
│   │   ├── timer.ts
│   │   └── gameState.ts
│   ├── types/
│   │   └── gameTypes.ts
│   ├── components/        rendering + event handling
│   │   ├── ItemView.ts
│   │   ├── SceneView.ts
│   │   ├── TimerDisplay.ts
│   │   ├── BoxButton.ts
│   │   ├── LevelSelectView.ts
│   │   └── FeedbackEffects.ts
│   ├── data/               level definitions (add new level = add new file)
│   │   ├── level_01.ts
│   │   └── levelRegistry.ts
│   ├── assets/
│   │   ├── images/placeholder/
│   │   └── sounds/
│   ├── styles/main.css
│   └── main.ts
├── tests/
│   ├── itemPlacement.test.ts
│   └── levelLogic.test.ts
├── index.html
├── tsconfig.json
├── package.json
├── .gitignore
├── .nvmrc
└── README.md
```

## 8. Package Management (per language, for future phases)

| Language | Config file | Lockfile |
|---|---|---|
| TypeScript | package.json | package-lock.json |
| Go (Phase 6) | go.mod | go.sum |
| Rust (Phase 4-5) | Cargo.toml | Cargo.lock |

Future Rust and Go code live in separate subfolders (`rust-core/`, `go-server/`) with their own config/lockfiles, kept apart from the TypeScript source.

## 9. Architecture Principle

Lightweight MVC + Component-based:
- `core/` = Model + Controller logic, no UI knowledge, fully testable in isolation
- `components/` = View, owns its own rendering + event handling per screen element
- Rationale: enables TDD on core logic without overengineering (full Clean Architecture deemed unnecessary for this project's scale)

## 10. Scene Navigation & Floating Items (implemented)

Three additions agreed on 2026-07-12, layered on top of the existing zoom-to-cursor/pinch-to-zoom system (section 6, `SceneView.ts`).

### 10.1 Pan via mouse/touch drag on empty scene area

Click-and-drag (or single-finger drag) directly on the scene background — not on an item — pans the view. No modifier key required.

- Reuses `.scene-pan` (the pure-translate wrapper already built for zoom-to-cursor pan compensation) — dragging just adds directly to `panX`/`panY` instead of computing them from a zoom-anchor formula.
- Detection reuses `SceneView`'s existing `activePointers` map (already tracks pointers on `.scene` for pinch): **1 active pointer moving = pan**, **2 active pointers = pinch** (current behavior, unchanged). No new event wiring needed, just a branch on `activePointers.size`.
- Items live in `.items-layer`, a separate DOM subtree above `.scene-layer` — dragging an item never reaches `.scene`'s pointer handlers, so pan and item-drag cannot conflict.

### 10.2 Reset view button

Resets `zoom` to `1` and `panX/panY` to `0` — view only. Does **not** touch game state (placed items, time remaining, item positions are untouched).

- New `SceneView.resetView()` method: `this.setZoom(1); this.panX = 0; this.panY = 0; this.applyPan();`
- New button placed in `hud-layer` next to `ZoomControls` (same pattern: a small component, or folded into `ZoomControls` as a third button — decide at implementation time).

### 10.3 Wrong placement: nudge away from target, not snap-back-to-start (superseded 2026-07-12)

First attempt (implemented, then reverted same day): a continuous idle bobbing `@keyframes` animation on `transform: translateY(...)` while an item sat unplaced. User feedback: this wasn't the "zero-gravity" feel intended, and was removed entirely — no idle animation exists now.

The actual concept, clarified after trying the original `bounceBack()` behavior (return the item to its pre-drag position on wrong placement) — that felt "locked to a grid," not free-floating, since every failed attempt reset to the same spot.

**Current behavior**: `ItemView.nudgeWrong()` (replaces `bounceBack()`). On incorrect placement, the item is **not** returned anywhere — it stays right where it was dropped, just offset a small fixed distance (~18px) directly away from the target spot, as a "not this one" signal. No "home" position exists to snap back to; the next drag attempt continues from wherever the item currently sits.

- Direction computed via `sceneFlatToClient(sceneEl, item.correctPosition.x, item.correctPosition.y)` (the shared coordinate module, already zoom/pan-aware) to find the target's current on-screen position, then normalizing the vector from target → item's current center.
- A short CSS `transition` (`left`/`top`, 150ms) gives a "spring out" feel; cleared both after the timeout and defensively at the start of the next `onPointerDown` (so a fresh drag never has transition-induced lag following the mouse).
- Components-only change (no `core/` logic touched — `isPlacedCorrectly`/`checkLevelComplete` are unaffected, since they only ever cared about the position at drop time, not what happens visually afterward).

### 10.4 Continuous zero-gravity drift

After the fly-out animation from the box, every floating item receives a slow random
2D velocity and moves continuously via `requestAnimationFrame()`. It reflects from
the viewport edges, pauses immediately while being dragged, resumes after an
incorrect drop, and stops permanently after a correct placement.

- Motion state (`velocityX`, `velocityY`, animation frame id) belongs to `ItemView`;
  it is visual runtime state and does not belong in `GameState` or `SceneItem`.
- Movement is time-based (`pixels per second × frame delta`), so it has consistent
  speed across 60Hz and 120Hz displays.
- Frame delta is capped to prevent a large jump after returning from a background tab.
- Fly-out and wrong-placement transitions finish before drifting resumes, preventing
  multiple animation systems from writing `left`/`top` at the same time.
- Items are clamped inside the viewport with a small edge padding and automatically
  adapt their collision bounds to the current viewport size.

## 11. Progress Persistence

Unlocked level ids are stored in browser `localStorage` under the versioned key
`tidying-game.progress.v1`. The game loads this data before its first render and
saves it immediately after a level win unlocks the next level.

- `src/core/progress.ts` owns pure validation and level-update logic.
- `src/data/progressStorage.ts` is the browser storage adapter.
- Only unlocked level ids are saved; level definitions and item data remain in
  `src/data/level_XX.ts`.
- Invalid, missing, blocked, or full storage falls back safely without preventing
  the game from opening.
- The first level is always unlocked even if saved data is empty or damaged.

## 12. Pause and Exit Controls

`GameControls` renders pause/exit buttons in `hud-layer` and a full-screen pause
overlay above the scene, floating items, and other HUD controls.

- Pause is runtime state inside the current `renderPlaying()` session, not a new
  `AppState`; the current level and its item objects stay intact.
- Timer interval callbacks return without decrementing while paused.
- `ItemView.setPaused()` cancels its animation frame and preserves velocity, then
  restarts from the same position and direction on resume.
- Pausing during fly-in, nudge, or drag freezes the element at its currently visible
  position instead of jumping to the transition destination.
- Exit stops the timer, discards the unfinished level copy, and returns to
  `level_select`. It does not write progress.

## 13. Graphics Asset System

Level graphics remain data-driven and optional:

```typescript
interface SceneItem {
  sprite?: string;
  targetSprite?: string;
}

interface Level {
  backgroundScene: string;
}
```

- `src/graphics/assetLoader.ts` collects unique background, item, and target image
  sources before a level starts.
- The loading screen reports completed assets and the game timer does not start
  until loading finishes.
- Browser image requests are cached as promises, so duplicate and concurrent
  requests reuse the same load.
- Each browser image request has a 10-second timeout; failed requests are removed
  from cache so a later level entry can retry them.
- A failed asset is reported but never rejects the whole level.
- `SceneView` uses the existing green scene when its background fails.
- `ItemView` removes its colored-box fallback only after a sprite's `load` event.
- Target spots similarly retain their colored-circle fallback until the target
  image has loaded.
- Pixel-art images use `image-rendering: pixelated`; item and target images use
  `object-fit: contain` to preserve aspect ratio.
