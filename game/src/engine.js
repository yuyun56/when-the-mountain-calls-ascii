// engine.js — turns, encounters and outcomes.
// The ordinary encounter is the game: every foe telegraphs its intent,
// and the player answers with strike, shove, thrown stone, bait, a gear
// verb, or ground given up. Every price is exact and previewed, so a
// loss is a decision the player made, not a die they failed.

import { dist, clamp, key } from './rng.js';
import { W, H, PACK_LIMIT, HAZARDS, GEAR, QUESTS, INTENTS } from './data.js';
import { generateWorld, stormThePass } from './world.js';

export function newRun(seedText) {
  const world = generateWorld(seedText);
  return {
    world, seed: world.seed, turn: 0, phase: 'outbound', // outbound|return|dead|won
    region: 0, x: world.start.x, y: world.start.y, facing: { x: 1, y: 0 },
    hp: 12, maxHp: 12, stamina: 6, maxStamina: 6,
    stones: 3, rations: 2, pack: [], questDone: false,
    kills: 0, shoves: 0, baits: 0, gearUses: 0, gatesPaid: 0, gatesFree: 0,
    changes: [], log: [
      `Seed ${world.seed}. ${QUESTS[world.questKind].title}.`,
      'The cairn (!) in this region holds the true clue. Read it with E.',
    ],
    outcome: '',
  };
}

export const regionOf = (s) => s.world.regions[s.region];
export const tileAt = (s, x, y, region = s.region) =>
  (x < 0 || y < 0 || x >= W || y >= H) ? '#' : s.world.regions[region].tiles[y][x];
export const foeAt = (s, x, y) =>
  regionOf(s).foes.find((f) => !f.dead && f.x === x && f.y === y) || null;
export const hasGear = (s, id) => s.pack.includes(id);

function say(s, line) {
  s.log.push(line);
  if (s.log.length > 40) s.log.splice(0, s.log.length - 40);
}

const SOLID = new Set(['#', '^', 'T']);
export function hazardAt(s, x, y) {
  const t = tileAt(s, x, y);
  for (const [id, hz] of Object.entries(HAZARDS)) if (hz.glyph === t) return id;
  return null;
}

// What crossing this tile costs right now — the gear gate, priced.
export function crossingPrice(s, x, y) {
  const hzId = hazardAt(s, x, y);
  if (!hzId) return null;
  const hz = HAZARDS[hzId];
  if (hasGear(s, hz.gear)) return { hazard: hzId, free: true, hp: 0, stam: 0, gear: hz.gear };
  return { hazard: hzId, free: false, hp: hz.hp, stam: hz.stam, gear: hz.gear };
}

export function nearestFoe(s, maxDist = 6) {
  let best = null;
  for (const f of regionOf(s).foes) {
    if (f.dead) continue;
    const d = dist(s, f);
    if (d <= maxDist && (!best || d < best.d)) best = { foe: f, d };
  }
  return best;
}

// The encounter panel's priced menu for the nearest foe. This is the
// tactical heart: six answers, each with its exact cost and result,
// and which one is right depends on the telegraphed intent, the
// ground behind the foe, and the gear in your five-slot pack.
export function encounterOptions(s) {
  const near = nearestFoe(s);
  if (!near) return null;
  const { foe, d } = near;
  const behind = { x: foe.x + Math.sign(foe.x - s.x), y: foe.y + Math.sign(foe.y - s.y) };
  const behindHz = hazardAt(s, behind.x, behind.y);
  const strikeDmg = foe.intent === 'brace' ? 1 : 3;
  const shoveDmg = behindHz ? 4 : (foe.intent === 'brace' ? 2 : 1);
  const gearAnswer = Object.entries(GEAR).find(([, g]) => g.foe === foe.kind);
  const gearId = gearAnswer ? gearAnswer[0] : null;
  return {
    foe, d, intent: foe.intent, intentText: INTENTS[foe.intent],
    options: [
      { key: 'bump / F', name: 'Strike', ok: d === 1 && s.stamina >= 1,
        price: d === 1 ? `1 stamina → ${strikeDmg} dmg${foe.intent === 'brace' ? ' (braced!)' : ''}` : 'must be adjacent' },
      { key: 'X', name: 'Shove', ok: d === 1 && s.stamina >= 2,
        price: d === 1 ? `2 stamina → push 1, ${shoveDmg} dmg${behindHz ? ' into ' + HAZARDS[behindHz].name + '!' : ''}` : 'must be adjacent' },
      { key: 'T', name: 'Throw stone', ok: s.stones > 0 && d <= 4,
        price: s.stones > 0 ? `1 stone (${s.stones} left) → 2 dmg, cancels ${foe.intent.toUpperCase()}` : 'no stones' },
      { key: 'B', name: 'Bait ration', ok: s.rations > 0,
        price: s.rations > 0 ? `1 ration (${s.rations} left) → foe leaves you for 2 turns` : 'no rations' },
      { key: 'U', name: gearId ? `Use ${GEAR[gearId].name}: ${GEAR[gearId].verb}` : 'Use gear',
        ok: !!(gearId && hasGear(s, gearId)) || hasGear(s, 'salt') || hasGear(s, 'bell'),
        price: gearId && hasGear(s, gearId)
          ? `free → ${GEAR[gearId].note.split('; ')[1] || 'answers this foe'}`
          : gearId ? `needs ${GEAR[gearId].name} (${GEAR[gearId].glyph}) — not in pack` : 'no gear answers this foe' },
      { key: 'move', name: 'Give ground', ok: true,
        price: foe.intent === 'lunge' ? 'step away: the LUNGE whiffs, you keep your blood' : 'reposition; foe intent still resolves' },
    ],
  };
}

function hurt(s, amount, why) {
  s.hp -= amount;
  say(s, `${why} −${amount} HP (${Math.max(0, s.hp)}/${s.maxHp}).`);
  if (s.hp <= 0 && s.phase !== 'dead') {
    s.phase = 'dead';
    s.outcome = `DEATH in Region ${s.region + 1} (${regionOf(s).name}) on turn ${s.turn}. ` +
      `Quest ${s.questDone ? 'done, but the pass kept you' : 'unfinished'}. Seed ${s.seed} — the mountain keeps this run.`;
    say(s, 'You die. The run ends. Press R for a new seed.');
  }
}

function killFoe(s, foe, how) {
  foe.dead = true;
  s.kills++;
  say(s, `${foe.name} ${how}. (${s.kills} driven off / slain)`);
  if (foe.kind === 'beast' && !s.questDone) completeQuest(s);
}

function damageFoe(s, foe, amount, how) {
  foe.hp -= amount;
  foe.awake = true;
  say(s, `${how} ${foe.name} for ${amount} (HP ${Math.max(0, foe.hp)}/${foe.maxHp}).`);
  if (foe.hp <= 0) killFoe(s, foe, 'falls');
}

function completeQuest(s) {
  s.questDone = true;
  s.phase = 'return';
  s.changes = stormThePass(s.world);
  say(s, QUESTS[s.world.questKind].done);
  say(s, 'THE PASS HAS CHANGED: storm, flood, new ice, wardens. Reach the < in Region 1.');
}

function foeTurn(s) {
  for (const foe of regionOf(s).foes) {
    if (foe.dead || s.phase === 'dead' || s.phase === 'won') continue;
    const d = dist(s, foe);
    if (d <= 5) foe.awake = true;
    if (!foe.awake) { foe.intent = foe.cycle[foe.step % foe.cycle.length]; continue; }
    if (foe.stunned > 0) {
      foe.stunned--;
      say(s, `${foe.name} is busy (${foe.stunned} turn${foe.stunned === 1 ? '' : 's'} left).`);
    } else if (foe.intent === 'lunge') {
      if (d === 1) hurt(s, foe.dmg, `${foe.name} lunges.`);
      else stepToward(s, foe);
    } else if (foe.intent === 'shove') {
      if (d === 1) {
        const nx = s.x + Math.sign(s.x - foe.x) * 2;
        const ny = s.y + Math.sign(s.y - foe.y) * 2;
        if (!SOLID.has(tileAt(s, nx, ny)) && !foeAt(s, nx, ny)) {
          s.x = clamp(nx, 0, W - 1); s.y = clamp(ny, 0, H - 1);
          say(s, `${foe.name} shoves you to (${s.x},${s.y}).`);
          const price = crossingPrice(s, s.x, s.y);
          if (price && !price.free) hurt(s, 2, `Shoved into ${HAZARDS[price.hazard].name}.`);
        } else hurt(s, 1, `${foe.name} slams you into rock.`);
      } else stepToward(s, foe);
    } else if (foe.intent === 'call') {
      let woken = 0;
      for (const other of regionOf(s).foes) if (!other.dead && !other.awake) { other.awake = true; woken++; }
      say(s, `${foe.name} calls! ${woken} more foe${woken === 1 ? '' : 's'} wake and close in.`);
      stepToward(s, foe);
    } else if (foe.intent === 'circle') {
      const side = { x: s.x + (foe.y - s.y), y: s.y + (s.x - foe.x) };
      if (!SOLID.has(tileAt(s, side.x, side.y)) && !foeAt(s, side.x, side.y)) { foe.x = side.x; foe.y = side.y; }
      else stepToward(s, foe);
      say(s, `${foe.name} circles to your flank. It will lunge next.`);
    } else if (foe.intent === 'flee') {
      const cache = regionOf(s).items.find((it) => !it.taken);
      if (cache) stepToward(s, foe, cache);
      if (cache && foe.x === cache.x && foe.y === cache.y) {
        cache.taken = true;
        say(s, `${foe.name} steals the ${cache.kind === 'gear' ? GEAR[cache.id].name : cache.kind}!`);
      }
    } // brace: holds ground, armour up
    foe.step++;
    foe.intent = foe.cycle[foe.step % foe.cycle.length];
  }
}

function stepToward(s, foe, target = s) {
  const options = [
    { x: foe.x + Math.sign(target.x - foe.x), y: foe.y },
    { x: foe.x, y: foe.y + Math.sign(target.y - foe.y) },
  ].filter((p) => (p.x !== foe.x || p.y !== foe.y) &&
    !SOLID.has(tileAt(s, p.x, p.y)) && !foeAt(s, p.x, p.y) &&
    !(p.x === s.x && p.y === s.y));
  if (options.length) { foe.x = options[0].x; foe.y = options[0].y; }
}

function endTurn(s) {
  s.turn++;
  s.stamina = clamp(s.stamina + 1, 0, s.maxStamina);
  foeTurn(s);
}

export function act(s, action) {
  if (s.phase === 'dead' || s.phase === 'won') return s;
  const near = nearestFoe(s);

  if (action.type === 'move') {
    const { dx, dy } = action;
    s.facing = { x: dx, y: dy };
    const nx = s.x + dx, ny = s.y + dy;
    const foe = foeAt(s, nx, ny);
    if (foe) { // bump = strike, the oldest roguelike verb
      if (s.stamina < 1) { say(s, 'Too winded to strike. Wait (.) to breathe.'); return s; }
      s.stamina -= 1;
      damageFoe(s, foe, foe.intent === 'brace' ? 1 : 3, 'You strike');
      endTurn(s);
      return s;
    }
    const t = tileAt(s, nx, ny);
    if (SOLID.has(t)) { say(s, 'Rock. The pass says no.'); return s; }
    if (t === '+' && nx === W - 1 && s.region < 8) {
      s.region++; s.x = 1; s.y = regionOf(s).west.y;
      say(s, `East into Region ${s.region + 1}: ${regionOf(s).name}.`);
      endTurn(s); return s;
    }
    if (t === '+' && nx === 0 && s.region > 0) {
      s.region--; s.x = W - 2; s.y = regionOf(s).east.y;
      say(s, `West back into Region ${s.region + 1}: ${regionOf(s).name}${regionOf(s).changed ? ' — CHANGED by the storm' : ''}.`);
      endTurn(s); return s;
    }
    if (t === '<' && s.region === 0) {
      if (s.questDone) {
        s.phase = 'won';
        s.outcome = `HOME. Quest done, pass crossed twice, ${s.hp} HP to spare, turn ${s.turn}, seed ${s.seed}.`;
        say(s, s.outcome);
      } else say(s, 'Home is behind you, but the quest is not done. The mountain called; answer it.');
      return s;
    }
    const price = crossingPrice(s, nx, ny);
    s.x = nx; s.y = ny;
    if (price) {
      if (price.free) { s.gatesFree++; say(s, `${GEAR[price.gear].name} carries you over the ${HAZARDS[price.hazard].name}, free.`); }
      else {
        s.gatesPaid++;
        s.stamina = clamp(s.stamina - price.stam, 0, s.maxStamina);
        hurt(s, price.hp, `You force the ${HAZARDS[price.hazard].name} without ${GEAR[price.gear].name}.`);
      }
    }
    endTurn(s);
    return s;
  }

  if (action.type === 'wait') {
    s.stamina = clamp(s.stamina + 2, 0, s.maxStamina);
    say(s, 'You breathe. +2 stamina. Intents resolve…');
    endTurn(s);
    return s;
  }

  if (!near && ['strike', 'shove', 'throw', 'bait', 'gear'].includes(action.type)) {
    say(s, 'No foe near enough. The encounter menu needs a foe within 6 tiles.');
    return s;
  }
  const foe = near ? near.foe : null;

  if (action.type === 'strike') {
    if (near.d !== 1) { say(s, 'Strike needs adjacency. Throw (T) or close in.'); return s; }
    if (s.stamina < 1) { say(s, 'Too winded. Wait (.) first.'); return s; }
    s.stamina -= 1;
    damageFoe(s, foe, foe.intent === 'brace' ? 1 : 3, 'You strike');
  } else if (action.type === 'shove') {
    if (near.d !== 1) { say(s, 'Shove needs adjacency.'); return s; }
    if (s.stamina < 2) { say(s, 'Shove costs 2 stamina. Wait (.) first.'); return s; }
    s.stamina -= 2; s.shoves++;
    const bx = foe.x + Math.sign(foe.x - s.x), by = foe.y + Math.sign(foe.y - s.y);
    const hz = hazardAt(s, bx, by);
    if (!SOLID.has(tileAt(s, bx, by)) && !foeAt(s, bx, by)) { foe.x = bx; foe.y = by; }
    damageFoe(s, foe, hz ? 4 : (foe.intent === 'brace' ? 2 : 1),
      hz ? `You shove it into the ${HAZARDS[hz].name}:` : 'You shove');
  } else if (action.type === 'throw') {
    if (s.stones <= 0) { say(s, 'No stones left. Caches hold more.'); return s; }
    if (near.d > 4) { say(s, 'Too far to throw (range 4).'); return s; }
    s.stones--;
    const cancelled = foe.intent;
    foe.stunned = 1;
    damageFoe(s, foe, 2, `Stone cracks home, cancelling its ${cancelled.toUpperCase()}:`);
  } else if (action.type === 'bait') {
    if (s.rations <= 0) { say(s, 'No rations to bait with.'); return s; }
    s.rations--; s.baits++;
    foe.stunned = 2;
    say(s, `You toss a ration. ${foe.name} stops to eat for 2 turns. Walk past it.`);
  } else if (action.type === 'gear') {
    const answer = Object.entries(GEAR).find(([id, g]) => g.foe === foe.kind && hasGear(s, id));
    if (answer) {
      s.gearUses++;
      const [id, g] = answer;
      foe.stunned = 2;
      damageFoe(s, foe, 2, `${g.name} — ${g.verb}!`);
      say(s, `${foe.name} is answered by gear: stunned 2 turns.`);
    } else if (hasGear(s, 'salt')) {
      s.gearUses++; foe.stunned = 2;
      say(s, `Salt scattered. ${foe.name} stops to lick for 2 turns.`);
    } else if (hasGear(s, 'bell')) {
      s.gearUses++;
      for (const f of regionOf(s).foes) {
        if (f.dead) continue;
        f.x = clamp(f.x + Math.sign(f.x - s.x) * 2, 1, W - 2);
        f.stunned = Math.max(f.stunned, 1);
      }
      say(s, 'The hand bell rings. Every foe steps back, ears flat.');
    } else {
      say(s, 'No gear in your pack answers this foe. Throw, bait, shove — or give ground.');
      return s;
    }
  } else if (action.type === 'interact') {
    return interact(s);
  } else if (action.type === 'drop') {
    const id = s.pack[action.index];
    if (!id) return s;
    s.pack.splice(action.index, 1);
    regionOf(s).items.push({ kind: 'gear', id, x: s.x, y: s.y, taken: false });
    say(s, `Dropped the ${GEAR[id].name} here. Pack ${s.pack.length}/${PACK_LIMIT}.`);
    return s; // dropping is free; the decision is what costs
  } else if (action.type === 'eat') {
    if (s.rations <= 0) { say(s, 'No rations.'); return s; }
    s.rations--; s.hp = clamp(s.hp + 4, 0, s.maxHp);
    say(s, `You eat. +4 HP (${s.hp}/${s.maxHp}). Bait is now one ration poorer.`);
  }
  endTurn(s);
  return s;
}

function interact(s) {
  const region = regionOf(s);
  const here = region.items.find((it) => !it.taken && it.x === s.x && it.y === s.y);
  const adjacentTiles = [[s.x, s.y], [s.x + 1, s.y], [s.x - 1, s.y], [s.x, s.y + 1], [s.x, s.y - 1]];
  if (adjacentTiles.some(([x, y]) => tileAt(s, x, y) === '!')) {
    say(s, s.world.clue);
    return s;
  }
  if (here) {
    if (here.kind === 'gear') {
      if (s.pack.length >= PACK_LIMIT) {
        say(s, `Pack full (${PACK_LIMIT}/${PACK_LIMIT}). Drop something with 1–5, then take the ${GEAR[here.id].name}. Five slots, eight pieces: choose.`);
        return s;
      }
      here.taken = true;
      s.pack.push(here.id);
      say(s, `Took the ${GEAR[here.id].name} (${GEAR[here.id].glyph}): ${GEAR[here.id].note}. Pack ${s.pack.length}/${PACK_LIMIT}.`);
    } else if (here.kind === 'ration') {
      here.taken = true; s.rations++;
      say(s, `Cache: +1 ration (${s.rations}). Eat it (H) or bait with it (B).`);
    } else {
      here.taken = true; s.stones += 2;
      say(s, `Cache: +2 stones (${s.stones}). Throw (T) cancels an intent.`);
    }
    endTurn(s);
    return s;
  }
  if (!s.questDone && s.region === s.world.questRegion &&
      adjacentTiles.some(([x, y]) => tileAt(s, x, y) === '*')) {
    const quest = QUESTS[s.world.questKind];
    if (s.world.questKind === 'beast') {
      say(s, 'The Hollow Beast holds the lair (*). Salt, stones, shoves into the teeth — drive it out.');
      return s;
    }
    if (!hasGear(s, quest.gear)) {
      hurt(s, 3, `You work the ${s.world.questKind} bare-handed without the ${GEAR[quest.gear].name}.`);
      if (s.phase === 'dead') return s;
    }
    completeQuest(s);
    endTurn(s);
    return s;
  }
  say(s, 'Nothing to use here. E reads cairns, takes gear/caches, works the quest (*).');
  return s;
}

export function outcomeStats(s) {
  return [
    ['Seed', s.seed], ['Quest', QUESTS[s.world.questKind].title + (s.questDone ? ' — DONE' : ' — unfinished')],
    ['Turns', s.turn], ['HP', `${Math.max(0, s.hp)}/${s.maxHp}`],
    ['Foes driven off', s.kills], ['Shoves', s.shoves], ['Baits', s.baits],
    ['Gear verbs used', s.gearUses],
    ['Gates crossed free / paid in blood', `${s.gatesFree} / ${s.gatesPaid}`],
    ['Pack', s.pack.map((id) => GEAR[id].name).join(', ') || 'empty'],
  ];
}
