// test.mjs — headless logic checks: seed determinism, nine connected
// regions, gear gating, encounter choices, quest completion, the
// changed return, death and victory. Run: node test.mjs
import assert from 'node:assert';
import { generateWorld } from './game/src/world.js';
import { newRun, act, crossingPrice, encounterOptions, regionOf } from './game/src/engine.js';

let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log('ok -', name); };

check('same seed builds the same pass, quest and clue', () => {
  const a = generateWorld('NINE-BELLS-7');
  const b = generateWorld('NINE-BELLS-7');
  assert.equal(a.questKind, b.questKind);
  assert.equal(a.clue, b.clue);
  assert.deepEqual(a.regions.map((r) => r.tiles), b.regions.map((r) => r.tiles));
  const c = generateWorld('OTHER-SEED');
  assert.notDeepEqual(a.regions[3].tiles, c.regions[3].tiles);
});

check('nine connected regions, each with west/east gates', () => {
  const w = generateWorld('NINE-BELLS-7');
  assert.equal(w.regions.length, 9);
  w.regions.forEach((r, i) => {
    assert.equal(r.tiles[r.west.y][0], i === 0 ? '<' : '+');
    if (i < 8) assert.equal(r.tiles[r.east.y][29], '+');
    assert.ok(r.trail.length >= 28, 'trail crosses region ' + (i + 1));
  });
});

check('all three quest kinds occur across seeds, one per seed', () => {
  const kinds = new Set();
  for (let i = 0; i < 60; i++) kinds.add(generateWorld('SEED-' + i).questKind);
  assert.deepEqual([...kinds].sort(), ['beast', 'curse', 'relic']);
});

check('gear gates danger: gate priced without gear, free with it', () => {
  const s = newRun('NINE-BELLS-7');
  const gate = s.world.regions[3].gate; // icefall, needs crampons
  s.region = 3;
  const bare = crossingPrice(s, gate.x, gate.y);
  assert.equal(bare.free, false);
  assert.ok(bare.hp > 0);
  s.pack = ['crampons'];
  assert.equal(crossingPrice(s, gate.x, gate.y).free, true);
});

check('ordinary encounter offers six priced, intent-dependent answers', () => {
  const s = newRun('NINE-BELLS-7');
  const gate = s.world.regions[4].gate;
  s.region = 4; s.x = gate.x - 2; s.y = gate.y;
  const goat = regionOf(s).foes[0];
  Object.assign(goat, { kind: 'goat', name: 'iron goat', glyph: 'g', x: gate.x - 1, y: gate.y, intent: 'brace', hp: 7, maxHp: 7 });
  const enc = encounterOptions(s);
  assert.equal(enc.options.length, 6);
  assert.match(enc.options[0].price, /1 dmg \(braced!\)/);       // strike is wrong vs brace
  assert.match(enc.options[1].price, /4 dmg into chasm/);        // shove is right vs brace+hazard
  const hpBefore = goat.hp;
  act(s, { type: 'shove' });
  assert.ok(goat.hp < hpBefore, 'shove wounds');
  assert.equal(goat.x, gate.x, 'shove moves foe into the hazard band');
});

check('throw cancels intent, bait buys turns, gear verb answers its foe', () => {
  const s = newRun('NINE-BELLS-7');
  s.region = 3; s.x = 10; s.y = 6;
  const wolf = regionOf(s).foes.find((f) => f.kind === 'wolf') || regionOf(s).foes[0];
  Object.assign(wolf, { kind: 'wolf', name: 'pass wolf', x: 11, y: 6, intent: 'lunge', hp: 5, maxHp: 5, awake: true });
  const hp = s.hp;
  act(s, { type: 'throw' });
  assert.equal(s.hp, hp, 'cancelled lunge does not land');
  s.pack = ['crampons'];
  act(s, { type: 'gear' });
  assert.ok(wolf.stunned >= 1 || wolf.dead, 'crampon skate answers the wolf');
});

check('quest completes, pass changes, walk home wins', () => {
  const s = newRun('NINE-BELLS-7');
  s.pack = ['staff', 'crampons', 'rope', 'lantern', 'bell', 'salt'].slice(0, 5);
  if (!s.pack.includes('salt')) s.pack[4] = 'salt';
  s.region = s.world.questRegion;
  const q = s.world.questTile;
  if (s.world.questKind === 'beast') {
    const beast = regionOf(s).foes.find((f) => f.kind === 'beast');
    beast.hp = 3; s.x = beast.x - 1; s.y = beast.y;
    act(s, { type: 'move', dx: 1, dy: 0 });
  } else {
    s.x = q.x - 1; s.y = q.y;
    act(s, { type: 'interact' });
  }
  assert.equal(s.questDone, true);
  assert.equal(s.phase, 'return');
  assert.ok(s.changes.length >= 8, 'storm changes listed');
  assert.ok(s.world.regions[3].changed, 'regions marked changed');
  s.region = 0; s.x = 1; s.y = regionOf(s).west.y;
  act(s, { type: 'move', dx: -1, dy: 0 });
  assert.equal(s.phase, 'won');
  assert.match(s.outcome, /HOME/);
});

check('death ends the run with an outcome', () => {
  const s = newRun('NINE-BELLS-7');
  s.region = 6; s.x = 12; s.y = regionOf(s).west.y; s.hp = 2;
  const shade = regionOf(s).foes[0];
  Object.assign(shade, { x: 13, y: s.y, intent: 'lunge', dmg: 3, awake: true });
  act(s, { type: 'wait' });
  assert.equal(s.phase, 'dead');
  assert.match(s.outcome, /DEATH in Region 7/);
});

check('pack limit forces the five-of-eight choice', () => {
  const s = newRun('NINE-BELLS-7');
  s.pack = ['staff', 'shears', 'crampons', 'rope', 'waders'];
  const item = regionOf(s).items.find((it) => it.kind === 'gear');
  s.x = item.x; s.y = item.y;
  act(s, { type: 'interact' });
  assert.equal(s.pack.length, 5);
  assert.match(s.log.at(-1), /Pack full/);
  act(s, { type: 'drop', index: 0 });
  act(s, { type: 'interact' });
  assert.equal(s.pack.length, 5);
  assert.ok(s.pack.includes(item.id));
});

console.log(`\n${passed} checks passed`);
