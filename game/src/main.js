// main.js — keyboard input, seed handling, and screenshot staging.
// Staging (?shot=cover|encounter|return|end) only drives the real
// engine into a representative state; it never draws anything itself.

import { newRun, act, regionOf } from './engine.js';
import { render } from './render.js';

const root = document.getElementById('app');
const params = new URLSearchParams(location.search);
let seed = params.get('seed') || 'NINE-BELLS-7';
let state = newRun(seed);

function place(s, region, x, y) {
  s.region = region; s.x = x; s.y = y;
}
function give(s, ids) { s.pack = [...ids]; }
function setFoe(s, kind, x, y, intent, hp) {
  let foe = regionOf(s).foes.find((f) => f.kind === kind && !f.dead);
  if (!foe) foe = regionOf(s).foes.find((f) => !f.dead);
  foe.x = x; foe.y = y; foe.intent = intent; foe.awake = true;
  if (hp) foe.hp = hp;
  return foe;
}

function stage(name) {
  const s = state;
  if (name === 'cover') {
    // Mid-pass, icefall gate ahead, wolf telegraphing a lunge: quest,
    // clue, gear pack and the priced encounter all on one screen.
    give(s, ['staff', 'shears', 'crampons', 'salt']);
    const gate = s.world.regions[3].gate;
    place(s, 3, gate.x - 4, gate.y);
    setFoe(s, 'wolf', gate.x - 3, gate.y, 'lunge');
    s.hp = 10; s.turn = 41; s.stones = 2; s.rations = 1;
    s.log = ['Crampons on: the icefall gate ahead is free for you.',
      'A pass wolf drops its shoulder — LUNGE next turn. Answer it below.'];
  } else if (name === 'encounter') {
    // The shove-into-chasm decision: goat braced, hazard at its back,
    // rope in pack, stones and bait still unspent.
    give(s, ['staff', 'crampons', 'rope', 'salt', 'bell']);
    const gate = s.world.regions[4].gate;
    place(s, 4, gate.x - 2, gate.y);
    setFoe(s, 'goat', gate.x - 1, gate.y, 'brace', 7);
    s.hp = 9; s.turn = 63; s.stones = 3; s.rations = 2;
    s.log = ['Iron goat BRACES with the chasm at its back.',
      'Strike = 1. Shove = 4 into the chasm. Gear, stone, bait, or ground?'];
  } else if (name === 'return') {
    // Quest worked for real through the engine, then the storm pass:
    // changed regions, wardens, and the long walk home to Region 1.
    give(s, ['staff', 'crampons', 'rope', 'lantern', 'bell']);
    s.region = s.world.questRegion;
    const q = s.world.questTile;
    if (s.world.questKind === 'beast') {
      const beast = regionOf(s).foes.find((f) => f.kind === 'beast');
      beast.hp = 3;
      place(s, s.region, beast.x - 1, beast.y);
      act(s, { type: 'move', dx: 1, dy: 0 });
    } else {
      place(s, s.region, q.x - 1, q.y);
      act(s, { type: 'interact' });
    }
    place(s, 5, 8, regionOf(s).west.y);
    const warden = regionOf(s).foes.find((f) => f.kind === 'warden') || regionOf(s).foes[0];
    if (warden) { warden.x = 10; warden.y = s.y; warden.intent = 'shove'; warden.awake = true; }
    s.hp = 8; s.turn = 118;
    s.log.push('Quest done. Every region behind you has changed — read the storm list.');
  } else if (name === 'end') {
    give(s, ['staff', 'shears', 'rope']);
    place(s, 6, 12, regionOf(s).west.y);
    setFoe(s, 'shade', 13, s.y, 'lunge');
    s.hp = 2; s.turn = 87; s.kills = 4; s.shoves = 3; s.baits = 1; s.gearUses = 2;
    s.gatesFree = 3; s.gatesPaid = 1;
    act(s, { type: 'wait' }); // the telegraphed lunge lands: death ends the run
  }
}

const shot = params.get('shot');
if (shot) stage(shot);
render(state, root);

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};
addEventListener('keydown', (e) => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k === 'r' && !e.metaKey && !e.ctrlKey) {
    seed = 'PASS-' + Math.floor(Math.random() * 90000 + 10000);
    state = newRun(seed);
  } else if (k === 'Enter') {
    state = newRun(seed);
  } else if (k === 'h' && e.shiftKey) act(state, { type: 'eat' });
  else if (MOVES[k]) {
    act(state, { type: 'move', dx: MOVES[k][0], dy: MOVES[k][1] });
    e.preventDefault();
  } else if (k === '.' || k === ' ') act(state, { type: 'wait' });
  else if (k === 'f') act(state, { type: 'strike' });
  else if (k === 'x') act(state, { type: 'shove' });
  else if (k === 't') act(state, { type: 'throw' });
  else if (k === 'b') act(state, { type: 'bait' });
  else if (k === 'u') act(state, { type: 'gear' });
  else if (k === 'e' || k === 'g') act(state, { type: 'interact' });
  else if (['1', '2', '3', '4', '5'].includes(k)) act(state, { type: 'drop', index: Number(k) - 1 });
  else return;
  render(state, root);
});
// H is both vi-left and eat in the help text; Shift+H eats (above),
// plain h moves. Clicking a foe throws a stone at it; clicking the
// player waits. Mouse is a convenience, keyboard is the game.
root.addEventListener('click', () => root.focus());
