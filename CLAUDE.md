# Tidying Game Project

A learn-to-code project, built through making a tidying game (drag items into correct spots).
**Primary goal: learning, not the game itself** — the user is a beginner who wants to understand every line of code, not just get working code.

## Core docs (always read before writing code)
- `docs/GDD.md` — full game mechanics
- `docs/user-stories.md` — 23 requirements
- `docs/SDS.md` — technical design: data structures, placement thresholds, state management

## Current stack (Phase 1-3 of the plan)
- TypeScript (vanilla, no framework)
- Node.js via nvm-windows (version in .nvmrc)
- Test: vitest

## Future stack (not installed yet, planned)
- Rust + WebAssembly — for full isometric coordinate math (Phase 4-5)
- Go — for network/server (Phase 6)

## Architecture: Lightweight MVC + Component-based
- `src/core/` = pure game logic. **Must never reference DOM/UI.** Must be testable without opening the game.
- `src/components/` = rendering, event handling, screen drawing
- `src/data/` = level definitions (new level = new file in data/ only, never edit core/components)
- `src/types/` = shared type/interface definitions

## Coordinate rule (important)
Use **Flat Coordinate** approach — the scene looks tilted (isometric) via CSS, but the actual coordinates used for logic (correctPosition, currentPosition) stay flat/plain. Never mix angle-transform logic directly into core logic — always route through the `transformCoordinate()` function (currently a no-op, returns input unchanged; will be upgraded to Rust+Wasm later).

## Conventions
- Always commit before modifying existing code
- Core gameplay functions (e.g. isPlacedCorrectly, checkLevelComplete) **must have tests written before the real implementation (TDD)**
- Functions in `components/` skip TDD (verified by manual play instead)
- If anything in SDS is unclear, ask before writing code — never guess
- Always explain the plan/approach before writing code, wait for user confirmation first
- Work in small, single-function increments — never write the whole system in one go

## Code explanation rule (most important — user is a beginner)
Every time code is written (small file or large), always explain it like this, without needing to be asked again:
1. Explain line-by-line or by logical group, in plain language — not just a literal translation of the code
2. Explain why this approach was chosen over alternatives (reasoning behind the pattern/syntax)
3. If any syntax or technical term appears for the first time in this project, define it inline
4. If the code connects to another file/function, explain how and why
Never skip this explanation step even if the user doesn't explicitly ask in that turn — this is the default behavior for all code in this project.

## Do not use community Skill.md files during the first implementation pass
Build working code per this project's own SDS first. Only consult external skill.md references (see `docs/external-skills-reference.md`) afterward, for refactoring.

## Placement threshold (from SDS)
```typescript
const PLACEMENT_THRESHOLD: Record<ItemSize, number> = {
  small: 20,
  medium: 35,
  large: 50,
};
```

## Common commands
- `npm run build` — compile TypeScript
- `npm test` — run all tests
- `npm run test:watch` — run tests in watch mode
