// world.js — seeded generation of the nine-region pass.
// One seed fixes the quest, the true clue, every hazard band, where
// each gear piece lies (always before the danger it answers), and
// which foes hold which region. The storm that rewrites the pass for
// the walk home is also seeded here, so the return is fair, not random.

import { makeRng, key } from './rng.js';
import { W, H, REGION_NAMES, REGION_HAZARD, HAZARDS, GEAR, GEAR_IDS, FOES, QUESTS } from './data.js';

const FOE_BY_REGION = [
  ['crow'], ['ram', 'crow'], ['goat', 'crow'], ['wolf', 'ram'],
  ['goat', 'wolf'], ['otter', 'crow'], ['shade', 'wolf'],
  ['shade', 'ram'], ['warden', 'wolf'],
];

function blankRegion(rng, index) {
  const tiles = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      row.push(edge ? '#' : rng.pick(['.', '.', '.', '.', ',', '^', 'T', '#']));
    }
    tiles.push(row);
  }
  // Carve a guaranteed west-east trail that wanders, so the region is
  // always crossable; the interesting ground is everything off it.
  let y = 2 + rng.int(H - 4);
  const trail = [];
  for (let x = 1; x < W - 1; x++) {
    tiles[y][x] = '.';
    trail.push({ x, y });
    if (rng.chance(0.45)) y = Math.max(1, Math.min(H - 2, y + rng.pick([-1, 1])));
    tiles[y][x] = '.';
  }
  const westY = trail[0].y;
  const eastY = trail[trail.length - 1].y;
  tiles[westY][0] = index === 0 ? '<' : '+';
  tiles[eastY][W - 1] = index === 8 ? '#' : '+';
  if (index === 8) tiles[eastY][W - 1] = '^';
  return {
    index, name: REGION_NAMES[index], tiles, trail,
    west: { x: 0, y: westY }, east: { x: W - 1, y: eastY },
    hazard: REGION_HAZARD[index], gate: null, items: [], foes: [],
    changed: false, changeNote: '',
  };
}

function cutHazardBand(rng, region) {
  if (!region.hazard) return;
  const hz = HAZARDS[region.hazard];
  const gx = 17 + rng.int(5);
  for (let y = 1; y < H - 1; y++) region.tiles[y][gx] = hz.glyph;
  // The gate is where the trail crosses the band: one priced tile.
  const cross = region.trail.find((p) => p.x === gx) || { x: gx, y: 6 };
  region.gate = { x: gx, y: cross.y, hazard: region.hazard };
  region.tiles[cross.y][gx] = hz.glyph;
}

function freeTile(rng, region, taken, minX = 2, maxX = W - 3) {
  for (let tries = 0; tries < 200; tries++) {
    const x = minX + rng.int(maxX - minX + 1);
    const y = 1 + rng.int(H - 2);
    const t = region.tiles[y][x];
    if ((t === '.' || t === ',') && !taken.has(key(x, y))) {
      taken.add(key(x, y));
      return { x, y };
    }
  }
  const p = region.trail[rng.int(region.trail.length)];
  return { x: p.x, y: p.y };
}

export function generateWorld(seedText) {
  const rng = makeRng('mountain:' + seedText);
  const regions = REGION_NAMES.map((_, i) => blankRegion(rng, i));
  regions.forEach((r) => cutHazardBand(rng, r));

  // Exactly one quest per seed, in the last two regions.
  const questKind = rng.pick(Object.keys(QUESTS));
  const questRegion = questKind === 'beast' ? 8 : 7 + rng.int(2);
  const taken = regions.map(() => new Set());
  const questTile = freeTile(rng, regions[questRegion], taken[questRegion], 20, W - 3);
  regions[questRegion].tiles[questTile.y][questTile.x] = '*';

  // Gear placement: the piece that answers a region's hazard lies in an
  // earlier region, so the gate is a planning decision, never a wall.
  // Salt and bell (quest answers) lie mid-pass. Eight pieces, five slots.
  const gearHome = {
    staff: 0, shears: 1, crampons: 2, rope: 3, waders: 4,
    lantern: 5, salt: 3, bell: 6,
  };
  for (const id of GEAR_IDS) {
    const home = gearHome[id];
    const spot = freeTile(rng, regions[home], taken[home], 3, 15);
    regions[home].items.push({ kind: 'gear', id, x: spot.x, y: spot.y, taken: false });
  }
  // Caches: rations and stones, the consumables encounters spend.
  for (let i = 0; i < 9; i++) {
    const spot = freeTile(rng, regions[i], taken[i], 2, W - 3);
    regions[i].items.push({ kind: i % 2 ? 'stones' : 'ration', x: spot.x, y: spot.y, taken: false });
  }

  // The true clue cairn stands in region 1 and never lies: it names the
  // quest, its region, and the gear that makes it survivable.
  const cairn = freeTile(rng, regions[0], taken[0], 4, 10);
  regions[0].tiles[cairn.y][cairn.x] = '!';
  const quest = QUESTS[questKind];
  const clue = `True clue: ${quest.verb} in Region ${questRegion + 1} (${REGION_NAMES[questRegion]}). ` +
    `Carry the ${GEAR[quest.gear].name} (${GEAR[quest.gear].glyph}) or pay in blood. ` +
    `Every gate's gear lies before its gate. The storm rewrites the pass behind you.`;

  // Foes: two or three ordinary encounters per region, seeded spots.
  regions.forEach((region, i) => {
    const kinds = FOE_BY_REGION[i];
    const count = i === 0 ? 1 : 2 + (rng.chance(0.5) ? 1 : 0);
    for (let n = 0; n < count; n++) {
      const kind = kinds[n % kinds.length];
      const spot = freeTile(rng, region, taken[i], 8, W - 3);
      region.foes.push(makeFoe(kind, spot.x, spot.y, i, rng));
    }
  });
  if (questKind === 'beast') {
    regions[8].foes.push(makeFoe('beast', questTile.x, questTile.y, 8, rng));
  }

  return {
    seed: String(seedText), regions, questKind, questRegion, questTile,
    clue, cairn, start: { region: 0, x: 2, y: regions[0].west.y },
  };
}

let foeSerial = 0;
export function makeFoe(kind, x, y, region, rng) {
  const base = FOES[kind];
  return {
    uid: ++foeSerial, kind, glyph: base.glyph, name: base.name,
    x, y, region, hp: base.hp, maxHp: base.hp, dmg: base.dmg,
    cycle: base.cycle, step: rng ? rng.int(base.cycle.length) : 0,
    awake: false, stunned: 0, dead: false, intent: base.cycle[0],
  };
}

// The changed pass home. When the quest is done the storm arrives:
// flood and ice spread over old trails, a gate slumps shut and a new
// gap opens, caches wash away, and storm wardens take the high ground.
// Every change is listed on screen; nothing moves silently.
export function stormThePass(world) {
  const rng = makeRng('storm:' + world.seed);
  const changes = [];
  world.regions.forEach((region, i) => {
    if (i === 8) return;
    region.changed = true;
    const spread = i % 2 ? 'w' : '~';
    let flooded = 0;
    for (const p of region.trail) {
      if (rng.chance(0.22) && region.tiles[p.y][p.x] === '.') {
        region.tiles[p.y][p.x] = spread;
        flooded++;
      }
    }
    if (region.gate && rng.chance(0.8)) {
      region.tiles[region.gate.y][region.gate.x] = '#';
      const gapY = 1 + rng.int(H - 2);
      region.tiles[gapY][region.gate.x] = HAZARDS[region.hazard].glyph;
      region.changeNote = `gate slumped shut; new ${HAZARDS[region.hazard].name} gap at row ${gapY + 1}`;
      region.gate = { x: region.gate.x, y: gapY, hazard: region.hazard };
    } else {
      region.changeNote = flooded ? `${flooded} trail tiles under ${spread === 'w' ? 'floodwater' : 'new ice'}` : 'wind-scoured, caches gone';
    }
    region.items = region.items.filter((it) => it.kind === 'gear' && !it.taken);
    if (i >= 2 && i <= 7) {
      const spot = region.trail[rng.int(region.trail.length)];
      region.foes.push(makeFoe('warden', Math.min(W - 3, spot.x + 3), spot.y, i, rng));
    }
    changes.push(`Region ${i + 1} ${region.name}: ${region.changeNote}`);
  });
  return changes;
}
