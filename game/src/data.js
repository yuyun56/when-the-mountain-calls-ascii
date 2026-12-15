// data.js — the pass's vocabulary: nine regions, eight gear pieces,
// six ordinary foes with telegraphed intents, and the three quests.
// Gear is verbs, not stats: each piece opens one kind of danger and
// answers one kind of foe, and the pack holds only five of the eight.

export const W = 30;
export const H = 13;
export const PACK_LIMIT = 5;

export const REGION_NAMES = [
  'Trailhead Pines', 'Goat Ledge', 'Scree Choir', 'Icefall Steps',
  'The Long Chasm', 'Thorn Saddle', 'Drowned Gallery', 'Bell Shrine',
  'Summit Teeth',
];

// Hazard bands that cut across a region. Crossing the band's gate tile
// is free with the matching gear, or costs blood and breath without it:
// the choice is backtrack for the gear, or pay to push through now.
export const HAZARDS = {
  ice:    { glyph: '~', name: 'icefall',    gear: 'crampons', hp: 3, stam: 2 },
  chasm:  { glyph: '=', name: 'chasm',      gear: 'rope',     hp: 4, stam: 2 },
  scree:  { glyph: ':', name: 'scree',      gear: 'staff',    hp: 2, stam: 3 },
  thorn:  { glyph: '"', name: 'thorn wall', gear: 'shears',   hp: 3, stam: 1 },
  flood:  { glyph: 'w', name: 'floodwater', gear: 'waders',   hp: 2, stam: 2 },
  dark:   { glyph: '%', name: 'dark gallery', gear: 'lantern', hp: 2, stam: 2 },
};

// Which hazard band guards which region (0-based). Regions 1 and 8-9
// are the approach and the quest ground; the middle six are gated.
export const REGION_HAZARD = [null, 'scree', 'thorn', 'ice', 'chasm', 'flood', 'dark', null, null];

export const GEAR = {
  staff:    { glyph: '/', name: 'ash staff',    verb: 'vault',   foe: 'ram',   note: 'cross scree free; vault a bracing ram' },
  shears:   { glyph: 'x', name: 'thorn shears', verb: 'snip',    foe: 'crow',  note: 'cut thorn free; snip a calling crow short' },
  crampons: { glyph: 'v', name: 'crampons',     verb: 'skate',   foe: 'wolf',  note: 'cross ice free; skate past a lunging wolf' },
  rope:     { glyph: 'r', name: 'climbing rope', verb: 'lasso',  foe: 'goat',  note: 'cross chasm free; lasso a shoving goat' },
  waders:   { glyph: 'u', name: 'felt waders',  verb: 'splash',  foe: 'otter', note: 'cross flood free; splash a fleeing otter still' },
  lantern:  { glyph: 'o', name: 'storm lantern', verb: 'flare',  foe: 'shade', note: 'cross dark free; flare a shade off its curse' },
  salt:     { glyph: 's', name: 'salt pouch',   verb: 'scatter', foe: 'beast', note: 'scatter: any foe stops to lick, 2 turns' },
  bell:     { glyph: 'b', name: 'hand bell',    verb: 'ring',    foe: 'warden', note: 'ring answers wardens; every foe in earshot steps back' },
};
export const GEAR_IDS = Object.keys(GEAR);

// Ordinary foes. Each telegraphs its next intent a turn ahead, and the
// intent is the puzzle: the right answer to a LUNGE is a wasted turn
// against a BRACE. Damage numbers are exact and shown before you act.
export const FOES = {
  ram:    { glyph: 'R', name: 'ledge ram',   hp: 6, dmg: 3, cycle: ['brace', 'shove', 'lunge'] },
  crow:   { glyph: 'c', name: 'bell crow',   hp: 3, dmg: 1, cycle: ['call', 'lunge', 'call'] },
  wolf:   { glyph: 'W', name: 'pass wolf',   hp: 5, dmg: 3, cycle: ['lunge', 'circle', 'lunge'] },
  goat:   { glyph: 'g', name: 'iron goat',   hp: 7, dmg: 2, cycle: ['shove', 'brace', 'shove'] },
  otter:  { glyph: 'O', name: 'cache otter', hp: 4, dmg: 1, cycle: ['flee', 'lunge', 'flee'] },
  shade:  { glyph: 'S', name: 'curse shade', hp: 5, dmg: 2, cycle: ['call', 'shove', 'lunge'] },
  warden: { glyph: 'A', name: 'storm warden', hp: 8, dmg: 3, cycle: ['lunge', 'shove', 'brace'] },
  beast:  { glyph: 'B', name: 'the Hollow Beast', hp: 12, dmg: 4, cycle: ['lunge', 'call', 'shove', 'brace'] },
};

export const INTENTS = {
  lunge:  'LUNGE — hits you for its damage if you end adjacent',
  brace:  'BRACE — armour up: strikes deal 1, shoves deal double',
  shove:  'SHOVE — pushes you 2 tiles; into a hazard it wounds',
  call:   'CALL — wakes and draws every foe in the region',
  circle: 'CIRCLE — slips to your flank, then lunges next turn',
  flee:   'FLEE — bolts for the nearest cache or gear',
};

export const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    verb: 'take the relic from its shrine',
    gear: 'lantern',
    done: 'The Sun Relic is in your pack. The pass knows. Walk home.',
  },
  curse: {
    title: 'Break the Bell Curse',
    verb: 'ring the cursed altar silent',
    gear: 'bell',
    done: 'The altar cracks and the bell stops. Walk home.',
  },
  beast: {
    title: 'Drive out the Hollow Beast',
    verb: 'drive the beast from its lair',
    gear: 'salt',
    done: 'The beast is gone over the teeth. Walk home.',
  },
};

export const GLYPH_HELP = [
  ['@', 'you'], ['#', 'rock'], ['^', 'peak'], ['T', 'pine'],
  ['+', 'gate'], ['<', 'west / home'], ['>', 'east'],
  ['!', 'true clue cairn'], ['*', 'quest'], ['.', 'trail'],
];
