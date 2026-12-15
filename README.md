# When the Mountain Calls — the ASCII roguelike

[![make.fun bounty](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/yuyun56/when-the-mountain-calls-ascii/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/yuyun56/when-the-mountain-calls-ascii/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

A seeded desktop-browser roguelike drawn in ASCII. One `@` crosses a
mountain pass of **nine connected regions**, one keyboard turn at a
time. Each seed sets exactly **one quest** — recover the Sun Relic,
break the Bell Curse, or drive out the Hollow Beast — and a cairn in
Region 1 holds a **true clue** naming the quest, its region, and the
gear that makes it survivable.

## The ordinary encounter is the game

Every foe **telegraphs its intent** a turn ahead — LUNGE, BRACE,
SHOVE, CALL, CIRCLE, FLEE — and the encounter panel prices six
answers exactly, before you commit:

- **Strike** (bump / F): 3 damage, but only 1 into a BRACE.
- **Shove** (X): push the foe a tile; 4 damage if the ground behind
  it is ice, chasm, thorn, flood or dark.
- **Throw stone** (T): 2 damage and cancels the telegraphed intent.
- **Bait ration** (B): the foe stops to eat for 2 turns — walk past.
- **Gear verb** (U): crampons skate a lunging wolf, a rope lassos a
  shoving goat, a lantern flares a shade, salt and bell answer anyone.
- **Give ground** (move): a LUNGE whiffs; a CALL still resolves.

The same foe with a different intent has a different right answer,
and the right answer also depends on the ground behind it and the
gear in your pack. No dice: every number is shown.

## Gear is verbs, and the pack holds five of eight

Staff, shears, crampons, rope, waders, lantern, salt, bell. Each piece
crosses one hazard band free (scree, thorn, ice, chasm, flood, dark)
and answers one foe. Without the matching gear a gate still opens —
it just costs blood and breath, priced on screen. Every gate's gear
lies in an earlier region, so the choice is always *backtrack, pay,
or have planned better* — never a wall. Five slots, eight pieces.

## The pass changes behind you

Finish the quest and the storm arrives: floodwater and new ice spread
over old trails, gates slump shut and new gaps open, caches wash
away, and storm wardens take the high ground. Every change is listed
on screen. Walk home to the `<` in Region 1 to win. **Death ends the
run**, with a full outcome report either way.

## Play

```sh
node serve.ts          # http://localhost:8080
node test.mjs          # headless logic checks (9)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build dossier
```

Keys: arrows/WASD/vi move (bump = strike), `.` wait, `X` shove,
`T` throw, `B` bait, `U` gear verb, `E` interact, `H` (shift) eat,
`1`–`5` drop gear, `R` new seed, `Enter` replay seed. A seed can be
shared with `?seed=YOUR-SEED`.

## Layout

- `game/` — the static game (no network, no libraries, no build step):
  `src/rng.js` seeded RNG, `src/data.js` regions/gear/foes/quests,
  `src/world.js` nine-region generation + storm, `src/engine.js`
  turns/encounters/outcomes, `src/render.js` ASCII map + panels,
  `src/main.js` input + screenshot staging.
- `main.ts` — Node 22 hand-in: copies `game/` + `screenshots/` to
  `/output`, writes `dossier.json` via `vendor/makefun-game.ts`
  (make.fun's kit library, vendored unchanged).
- `screenshots/` — four real renders: cover, encounter, changed
  return, run's end.

## Credits

Original ASCII art and code, drawn with glyphs only — no external
asset packs and no libraries were used, so there is nothing to credit
beyond the make.fun kit's `vendor/makefun-game.ts`. MIT licensed
(see `LICENSE`).
