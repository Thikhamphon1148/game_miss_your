# User Stories — Tidying Game

## Player Stories

### Level select
1. As a player, I want to see all levels, so I can choose one that's unlocked.
2. As a player, I want to know which levels are locked, so I know what to clear first.

### Item handling
3. As a player, I want to tap the box to release one item that keeps drifting in zero gravity, so I can start placing it.
4. As a player, I want to tap the box repeatedly, so I can control the pace of how many items appear.
5. As a player, I want to drag a floating item into the scene, so I can place it.
6. As a player, I want a wrongly-placed item to be nudged away and resume drifting, so I can retry without penalty.
7. As a player, I want sound + animation on correct placement, so I know immediately it worked.

### View & controls
8. As a player, I want to zoom in/out, so I can see detail or the full scene.
9. As a player, I want mouse and touch support, so I can play on any device.

### Time & level end
10. As a player, I want to see a countdown timer, so I know how much time is left.
11. As a player, I want to know when I've won (all items placed in time), so I can move to the next level.
12. As a player, I want to know when I've lost (time ran out), so I understand I need to retry.

## Developer Stories

### Content expansion
13. As a developer, I want to add new levels by only defining data (item count, sizes, positions), so I don't rewrite game code per level.
14. As a developer, I want to swap placeholder art for real pixel art later, so I don't need to touch game logic when assets are ready.

### Code structure
15. As a developer, I want placement-check logic decoupled from rendering code, so I can test logic without opening the game.
16. As a developer, I want each item to be a self-contained data unit (position, size, status), so I can add/remove items without affecting others.

### TDD
17. As a developer, I want a test for the placement-check function (core game logic), so I trust it before wiring up the UI.
18. As a developer, I want a test for the timer and win/lose conditions, so level-end timing is always correct.

### Cross-platform
19. As a developer, I want the project to run identically on Windows and Linux, so I can switch machines without reconfiguring.

## Additional Player Stories

20. As a player, I want unlocked levels to stay unlocked after reopening the game, so I do not lose my progress.
21. As a player, I want to pause and resume a level, so the timer and floating items wait for me.
22. As a player, I want to exit an unfinished level, so I can return to level select without reloading the page.
23. As a player, I want level graphics to load before play and degrade gracefully when an image is unavailable, so the game remains playable.
