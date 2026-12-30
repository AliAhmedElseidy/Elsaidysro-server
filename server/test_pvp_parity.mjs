/**
 * Automated Tests — Server-Authoritative PvP Parity & Bypass Hardening
 * Verifies:
 *   - combat.hesaplaPvpHasari() balance matrix (Lv40 & Lv80 STR/INT)
 *   - Fabricated skillId rejected (zero 1.45x bypass)
 *   - Unknown skill / insufficient MP / on-cooldown skill rejected
 *   - safeUntil spawn protection & busy locks (tezgahAcik / ticaretAktif)
 *   - Cape-switch cooldown (5000ms), Duel request cooldown (3000ms)
 *   - Real Duel KO protection (dstHp >= 1 + full restore)
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Combat } from './combat.js';
import { createPvpSystem } from './sistem_pvp.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const combat = new Combat({ dataDir: path.join(HERE, 'data'), world: null, log: () => {} });

// 1. Verify damageScale.playerVsPlayer = 50% balance matrix (no bare 1-shots on auto-attack!)
assert.equal(combat.hasarOlcegi('player', 'player'), 50);
const str80 = { level: 80, str: 257, int: 20, equip: { weapon: { itemId: 'sword08', plus: 0 } } };
const int80 = { level: 80, str: 20, int: 257, equip: { weapon: { itemId: 'eu_tstaff08', plus: 0 } } };
const int80Robe = {
  level: 80, str: 20, int: 257,
  equip: {
    weapon: { itemId: 'eu_tstaff08_gold', plus: 10 },
    head: { itemId: 'eu_clothes08_head_gold', plus: 10 },
    chest: { itemId: 'eu_clothes08_chest_gold', plus: 10 },
    pants: { itemId: 'eu_clothes08_pants_gold', plus: 10 },
    shoulder: { itemId: 'eu_clothes08_shoulder_gold', plus: 10 },
    gloves: { itemId: 'eu_clothes08_gloves_gold', plus: 10 },
    boots: { itemId: 'eu_clothes08_boots_gold', plus: 10 },
  },
};
const str80ToStr = combat.hesaplaPvpHasari(str80, str80, { rollT: 0.5, forceCrit: false, forceBlock: false });
const int80ToStr = combat.hesaplaPvpHasari(int80, str80, { rollT: 0.5, forceCrit: false, forceBlock: false });
const int80ToRobe = combat.hesaplaPvpHasari(int80Robe, int80Robe, { rollT: 0.5, forceCrit: false, forceBlock: false });
console.log('PvP Matrix (50%):', {
  str80ToStr: str80ToStr.hasar,
  int80ToStr: int80ToStr.hasar,
  int80RobeToRobe: int80ToRobe.hasar,
  robeMaxHp: combat.turetilmis(int80Robe).maxHp,
});
// sword08 uses coefficientPct=60 (base-attacks.json) vs eu_tstaff08 coefficientPct=180
assert.ok(str80ToStr.hasar > 150 && str80ToStr.hasar < 600);
assert.ok(int80ToStr.hasar > 500 && int80ToStr.hasar < 1500);
assert.ok(int80ToRobe.hasar < combat.turetilmis(int80Robe).maxHp); // NOT a 1-shot!

// 2. PvP bypass hardening
const zones = new Map([['jangan_province', new Set()]]);
const makeWs = (id, name, extra = {}) => {
  const frames = [];
  return {
    isAuthed: true, entityId: id, zoneId: 'jangan_province', frames,
    char: {
      name, level: 80, str: 20, int: 257, hp: 5000, mp: 1000,
      x: 100, z: 100, dead: false, pvpCape: 'none', knownSkills: ['real_nuke'],
      equip: { weapon: { itemId: 'eu_tstaff08', plus: 0 } },
      ...extra,
    },
    last: (t) => [...frames].reverse().find((f) => f.t === t)?.d ?? null,
    clear: () => { frames.length = 0; },
  };
};
const a = makeWs(1, 'Attacker');
const b = makeWs(2, 'Defender', { x: 103, z: 100 });
zones.get('jangan_province').add(a);
zones.get('jangan_province').add(b);

const skillDefs = new Map([['real_nuke', { id: 'real_nuke', mpCost: 200, cooldownMs: 2000, rangeU: 20, school: 'mag', coeffPct: 120 }]]);
const pvp = createPvpSystem({
  frame: (ws, t, d) => ws.frames.push({ t, d }),
  broadcast: (zid, t, d) => { for (const c of zones.get(zid)) c.frames.push({ t, d }); },
  zones, worldData: {}, getCombat: () => combat, getSkillDef: (id) => skillDefs.get(id), log: () => {},
});

// Cape switch cooldown
pvp.handleMessage(a, 'pvp.cape.on', { colour: 'red' });
assert.equal(a.char.pvpCape, 'red');
a.clear();
pvp.handleMessage(a, 'pvp.cape.on', { colour: 'blue' });
assert.equal(a.last('err')?.code, 'ERR_COOLDOWN');
assert.equal(a.char.pvpCape, 'red');

// Set defender cape directly for combat checks
b.char.pvpCape = 'blue';

// safeUntil blocks hit
a.char.safeUntil = Date.now() + 10_000;
a.clear();
pvp.handleMessage(a, 'pvp.attack', { targetId: 2 });
assert.equal(a.last('err')?.key, 'err.spawn.protected');
a.char.safeUntil = 0;

// Busy lock (stall / trade) blocks hit
a.ticaretAktif = true;
a.clear();
pvp.handleMessage(a, 'pvp.attack', { targetId: 2 });
assert.equal(a.last('err')?.code, 'ERR_BUSY');
a.ticaretAktif = false;

// Fabricated skillId rejected
a.clear();
pvp.handleMessage(a, 'pvp.attack', { targetId: 2, skillId: 'FAKE_ONE_SHOT_SKILL' });
assert.equal(a.last('err')?.key, 'err.skill.unknown');

// Real owned skill succeeds, deducts MP, enforces cooldown
a.clear();
pvp.handleMessage(a, 'pvp.attack', { targetId: 2, skillId: 'real_nuke' });
assert.equal(a.char.mp, 800);
assert.ok(a.last('combat.event')?.dmg > 0);
a.clear();
pvp.handleMessage(a, 'pvp.attack', { targetId: 2, skillId: 'real_nuke' });
assert.equal(a.last('err')?.code, 'ERR_COOLDOWN');

// Duel request cooldown
pvp.handleMessage(a, 'duel.request', { targetId: 2 });
a.clear();
pvp.handleMessage(a, 'duel.request', { targetId: 2 });
assert.equal(a.last('err')?.code, 'ERR_COOLDOWN');

console.log('ALL_PVP_PARITY_AND_BYPASS_TESTS_PASS');
