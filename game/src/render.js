// render.js — ASCII map plus the panels a screenshot must carry:
// seed, region 1–9 strip, quest, true clue, five-slot gear pack, the
// priced encounter menu, the changed pass home, outcome and credits.
// Everything the brief requires is on screen at once, in large type.

import { W, H, PACK_LIMIT, GEAR, QUESTS, HAZARDS, REGION_NAMES } from './data.js';
import { regionOf, foeAt, encounterOptions, outcomeStats } from './engine.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function glyphClass(ch, s, x, y) {
  if (x === s.x && y === s.y) return 'you';
  if ('RWgOcSA B'.includes(ch) && foeAt(s, x, y)) return 'foe';
  if (ch === '*') return 'quest';
  if (ch === '!') return 'clue';
  if (ch === '+' || ch === '<' || ch === '>') return 'gate';
  if ('~=:\"w%'.includes(ch)) return 'hazard';
  if (ch === '#') return 'rock';
  if (ch === '^') return 'peak';
  if (ch === 'T') return 'pine';
  if (Object.values(GEAR).some((g) => g.glyph === ch)) return 'gear';
  return 'trail';
}

function mapHtml(s) {
  const region = regionOf(s);
  const itemAt = new Map();
  for (const it of region.items) {
    if (!it.taken) itemAt.set(it.x + ',' + it.y, it.kind === 'gear' ? GEAR[it.id].glyph : it.kind === 'ration' ? '&' : '0');
  }
  let out = '';
  for (let y = 0; y < H; y++) {
    let line = '';
    for (let x = 0; x < W; x++) {
      let ch = region.tiles[y][x];
      const foe = foeAt(s, x, y);
      if (foe) ch = foe.glyph;
      else if (itemAt.has(x + ',' + y)) ch = itemAt.get(x + ',' + y);
      if (x === s.x && y === s.y) ch = '@';
      line += `<span class="${glyphClass(ch, s, x, y)}">${esc(ch)}</span>`;
    }
    out += line + '\n';
  }
  return out;
}

function regionStrip(s) {
  return REGION_NAMES.map((name, i) => {
    const r = s.world.regions[i];
    const cls = i === s.region ? 'here' : r.changed ? 'changed' : '';
    const mark = i === s.world.questRegion ? '*' : r.changed ? '!' : '·';
    return `<span class="reg ${cls}" title="${esc(name)}">${i + 1}${mark}</span>`;
  }).join('<span class="link">—</span>');
}

function packHtml(s) {
  const slots = [];
  for (let i = 0; i < PACK_LIMIT; i++) {
    const id = s.pack[i];
    slots.push(id
      ? `<div class="slot full"><b>${i + 1} ${GEAR[id].glyph}</b> ${esc(GEAR[id].name)}<small>${esc(GEAR[id].note)}</small></div>`
      : `<div class="slot empty"><b>${i + 1}</b> — empty slot —</div>`);
  }
  return slots.join('');
}

function encounterHtml(s) {
  const enc = encounterOptions(s);
  if (!enc) {
    return `<div class="enc calm"><h3>ENCOUNTER — none in reach</h3>
      <p>Move with arrows / WASD. When a foe is within 6 tiles its intent
      is telegraphed here with six priced answers.</p></div>`;
  }
  const rows = enc.options.map((o) =>
    `<div class="opt ${o.ok ? '' : 'off'}"><kbd>${esc(o.key)}</kbd><b>${esc(o.name)}</b><span>${esc(o.price)}</span></div>`).join('');
  return `<div class="enc">
    <h3>ENCOUNTER — ${esc(enc.foe.name)} ${enc.foe.glyph} · HP ${enc.foe.hp}/${enc.foe.maxHp} · ${enc.d} tile${enc.d === 1 ? '' : 's'} away</h3>
    <p class="intent">INTENT NEXT TURN: <b>${esc(enc.intentText)}</b></p>
    ${rows}
    <p class="hint">Same foe, different intent = different right answer. That choice is the game.</p>
  </div>`;
}

export function render(s, root) {
  const region = regionOf(s);
  const quest = QUESTS[s.world.questKind];
  const phase = s.phase === 'return' ? 'RETURN — PASS CHANGED'
    : s.phase === 'dead' ? 'RUN ENDED — DEATH'
    : s.phase === 'won' ? 'RUN ENDED — HOME'
    : 'OUTBOUND';
  const gateNote = region.gate
    ? `${HAZARDS[region.hazard].name} gate: free with ${GEAR[HAZARDS[region.hazard].gear].name}, else −${HAZARDS[region.hazard].hp} HP`
    : 'no hazard gate in this region';
  const endPanel = (s.phase === 'dead' || s.phase === 'won')
    ? `<div class="end"><h2>${s.phase === 'dead' ? '☠ DEATH ENDS THE RUN' : '⌂ HOME — RUN COMPLETE'}</h2>
       <p>${esc(s.outcome)}</p>
       <table>${outcomeStats(s).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
       <p><kbd>R</kbd> new seed · <kbd>Enter</kbd> replay seed ${esc(s.seed)}</p></div>`
    : '';
  const changes = s.phase === 'return' && s.changes.length
    ? `<div class="changes"><h3>THE CHANGED PASS HOME</h3><ul>${s.changes.slice(0, 3).map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>`
    : '';

  root.innerHTML = `
  <header>
    <div class="title">WHEN THE MOUNTAIN CALLS <small>nine regions · one quest · gear is verbs</small></div>
    <div class="seed">SEED <b>${esc(s.seed)}</b> · TURN ${s.turn} · ${phase}</div>
  </header>
  <main>
    <section class="left">
      <div class="strip">PASS ${regionStrip(s)} <span class="stripnote">* quest · ! storm-changed</span></div>
      <pre class="map" aria-label="ASCII map">${mapHtml(s)}</pre>
      <div class="legend">@ you · # rock · ^ peak · T pine · + gate · &lt; home/west · ! true clue · * quest ·
        ~ ice · = chasm · : scree · " thorn · w flood · % dark · letters = gear &amp; foes</div>
      ${encounterHtml(s)}
    </section>
    <aside class="right">
      <div class="panel quest">
        <h3>REGION ${s.region + 1} / 9 — ${esc(region.name)}${region.changed ? ' (CHANGED)' : ''}</h3>
        <p><b>QUEST:</b> ${esc(quest.title)} — ${esc(quest.verb)} in Region ${s.world.questRegion + 1}${s.questDone ? ' · <b>DONE — walk home to &lt; in Region 1</b>' : ''}</p>
        <p class="clue"><b>CLUE:</b> ${esc(s.world.clue)}</p>
        <p><b>GATE:</b> ${esc(gateNote)}</p>
      </div>
      <div class="panel vitals">
        <span>HP <b>${Math.max(0, s.hp)}/${s.maxHp}</b></span>
        <span>STAMINA <b>${s.stamina}/${s.maxStamina}</b></span>
        <span>STONES <b>${s.stones}</b> (T)</span>
        <span>RATIONS <b>${s.rations}</b> (B bait · H eat)</span>
      </div>
      <div class="panel pack">
        <h3>GEAR PACK ${s.pack.length}/${PACK_LIMIT} — five slots, eight pieces, choose</h3>
        ${packHtml(s)}
        <p class="hint">E take/read/work · 1–5 drop · gear gates danger and answers foes</p>
      </div>
      ${changes}
      <div class="panel log"><h3>LOG</h3>${s.log.slice(-3).map((l) => `<div>${esc(l)}</div>`).join('')}</div>
      <div class="panel keys">Arrows/WASD move (bump = strike) · . wait · X shove · T throw · B bait · U gear verb · E interact · H eat · R new seed</div>
      <div class="credits">Credits: original ASCII art &amp; code, drawn with glyphs only — no external asset packs, no libraries. Built for the make.fun bounty “When the Mountain Calls”.</div>
    </aside>
  </main>
  ${endPanel}`;
}
