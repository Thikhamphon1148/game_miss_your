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
    // bounce back to currentPosition before drag started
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

### Phase 1-3: DOMMatrix inverse (TypeScript)

Screen-to-flat coordinate conversion is handled in `ItemView` (components/) using the browser's built-in `DOMMatrix.inverse()` before passing the position to core logic.

```typescript
// In ItemView.onPointerUp() — convert clientX/Y to flat scene coordinate
const matrix = new DOMMatrix(getComputedStyle(sceneEl).transform);
const flat = matrix.inverse().transformPoint(new DOMPoint(screenX, screenY));
// → pass flat as currentPosition to isPlacedCorrectly()
```

`transformCoordinate()` in core remains a no-op — receives flat, returns flat —
because the coordinate is already converted by ItemView before reaching core.

```typescript
function transformCoordinate(pos: {x: number, y: number}): {x: number, y: number} {
  return pos; // Phase 1-3: flat → flat (no-op)
}
```

### Phase 4-5: Rust + WebAssembly

Replace the DOMMatrix block in `ItemView` with a Wasm call.
No other files need to change.

```typescript
// Phase 4-5 replacement in ItemView.onPointerUp():
const flat = wasmModule.screenToFlat(screenX, screenY, sceneEl);
```

This is the designated upgrade point — only `ItemView.ts` changes when upgrading to true isometric math.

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
