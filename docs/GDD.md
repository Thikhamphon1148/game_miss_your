# Game Design Document (GDD) — Tidying Game

## Overview
A tidying game where the player drags floating items into their correct spots in a scene. Goal of the project: learning to code, not the game itself.

## Core Loop
1. Tap the box → one item flies out and keeps drifting in zero gravity (tap repeatedly to release more, up to all at once)
2. Drag a floating item into the scene
3. Correct spot → item snaps in place. Wrong spot → item is nudged away from the target and resumes drifting, unlimited retries, no penalty
4. All items placed before time runs out → level won

## Rules
- **Timer:** 7 minutes per level, countdown
- **Time out + items remain:** instant loss, level ends
- **Items per level:** minimum 20, sizes vary (not fixed count per level — depends on scene design)
- **Item sizes:** 3 tiers — small / medium / large
- **Level progression:** linear, sequential unlock (must clear level N to unlock N+1)
- **Progress persistence:** unlocked levels remain available after refresh or browser restart
- **Pause:** freezes the countdown and all floating items without resetting level progress
- **Exit level:** returns to level select and discards the current unfinished attempt
- **Scoring:** none — pass/fail only, no stars/points/collectibles

## Feedback
- Correct placement: sound + animation simultaneously
- No popup text/dialogue boxes (keep it minimal, no item-name callouts)

## Camera / View
- Isometric scene floating center-screen (diamond layout), not full-screen flat
- Zoom in/out supported
- Floating (unplaced) items drift continuously in screen space and bounce off viewport edges

## Visual Style
- Target: warm pixel art, Stardew Valley-inspired
- MVP approach: simple placeholders first (colored boxes/shapes), real art assets added later without changing game logic
- Graphic assets are preloaded per level; missing images fall back to the MVP colored shapes
- Level 1 currently includes a real bedroom background and initial book, pillow, and laundry-basket sprites

## Platform
- Web, must run on desktop browser, iPad, and mobile (responsive, touch + mouse via pointer events)

## Architecture Direction
- Lightweight MVC + Component-based (see SDS.md for detail)
- Core game logic must stay decoupled from rendering/UI
