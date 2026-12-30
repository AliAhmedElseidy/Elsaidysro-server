#!/usr/bin/env node
/**
 * Sanitized reference script — Equip iBallo (CharID=3, Account AliElsaidy JID=3)
 * as a VIP Test Character using exact vSRO/JOBSRO data definitions.
 *
 * Defaults to --dry-run (zero DB writes). Pass --apply with SERVER_DIR pointing
 * to a server directory containing config.json + data/ + node_modules/.
 * Never touches WebBank, WebWallet, WebPremium, or any other character/account.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const SERVER_DIR = process.env.SERVER_DIR || path.resolve('server');
const DATA_DIR = path.join(SERVER_DIR, 'data');
const APPLY = process.argv.includes('--apply');

const { KUSAM_VSRO_SLOT, VSRO_CANTA_BASI, VSRO_SON_SLOT, haritaOku, vsroAlanlari } = await import(
  new URL(`file://${path.join(SERVER_DIR, 'kalicilik.js')}`).href
);
const { NITELIK_GRUPLARI, statRulo } = await import(
  new URL(`file://${path.join(SERVER_DIR, 'combat.js')}`).href
);

export const TARGET = Object.freeze({
  accountUsername: 'AliElsaidy',
  charName: 'iBallo',
  gold: 100_000_000_000,
  sp: 10_000_000,
  plus: 10,
});

function degerMerdiveni(opt) {
  const out = [];
  const p = opt?.params ?? [];
  for (const n of [p[1] ?? 0, p[2] ?? 0, p[3] ?? 0]) {
    const hi = Math.floor(n / 65536) % 65536;
    const lo = n % 65536;
    if (hi) out.push(hi);
    if (lo) out.push(lo);
  }
  return out;
}

const GRUP_YUKLEMLERI = {
  weapon: (d) => d.type === 'weapon',
  shield: (d) => d.type === 'shield',
  armor: (d) => d.type === 'armor',
  helm: (d) => d.type === 'armor' && d.slot === 'head',
  mail: (d) => d.type === 'armor' && d.slot === 'chest',
  pants: (d) => d.type === 'armor' && d.slot === 'pants',
  accessory: (d) => d.type === 'accessory',
};

function maxVarianceFor(def) {
  const grps = NITELIK_GRUPLARI[def?.type];
  if (!grps) return 0;
  let v = 0;
  for (let g = 0; g < grps.length; g++) v += 31 * (2 ** (g * 5));
  return v;
}

function buildMaxBlues(def, moById, maxCount) {
  const order = def.type === 'weapon'
    ? ['str', 'int', 'duru', 'hr', 'cri', 'evbl', 'luck', 'astr', 'atha']
    : def.type === 'shield'
      ? ['str', 'int', 'duru', 'bri', 'evcr', 'soli', 'luck', 'astr', 'atha']
      : def.type === 'accessory'
        ? ['str', 'int', 'fz', 'es', 'bu', 'ps', 'zb', 'luck', 'atha']
        : (def.slot === 'head' || def.slot === 'chest' || def.slot === 'pants')
          ? ['str', 'int', 'hp', 'mp', 'duru', 'er', 'luck', 'astr', 'atha']
          : ['str', 'int', 'duru', 'er', 'soli', 'rep', 'luck', 'astr', 'atha'];
  const cap = Math.min(9, Number(maxCount ?? 9));
  const best = new Map();
  for (const opt of moById.values()) {
    if (opt.level > 8) continue;
    if (!(opt.groups ?? []).some((g) => GRUP_YUKLEMLERI[g.group]?.(def))) continue;
    const ladder = degerMerdiveni(opt);
    const maxVal = ladder.length ? Math.max(...ladder) : 0;
    if (maxVal <= 0 || maxVal > 65535) continue;
    const prev = best.get(opt.effect);
    if (!prev || opt.level > prev.level || (opt.level === prev.level && maxVal > prev.value)) {
      best.set(opt.effect, { id: opt.id, value: maxVal, level: opt.level });
    }
  }
  const out = [];
  for (const eff of order) {
    if (out.length >= cap) break;
    if (best.has(eff)) out.push({ id: best.get(eff).id, value: best.get(eff).value });
  }
  return out;
}

const istats = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'itemstats.json'), 'utf8'));
const allDefs = Array.isArray(istats) ? istats : Object.values(istats);
const defMap = new Map(allDefs.filter((x) => x?.id).map((x) => [x.id, x]));
for (const rel of ['extra-items.json', 'gelistirme/extra-items.json']) {
  const p = path.join(DATA_DIR, rel);
  if (fs.existsSync(p)) {
    for (const x of JSON.parse(fs.readFileSync(p, 'utf8'))) if (x?.id && !defMap.has(x.id)) defMap.set(x.id, x);
  }
}
const imap = haritaOku(JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'itemmap-tam.json'), 'utf8')));
const moById = new Map(JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'gelistirme/magic-opts.json'), 'utf8')).opts.map((o) => [o.id, o]));

const makeGear = (itemId) => {
  const def = defMap.get(itemId);
  const rec = imap.ileri.get(itemId);
  if (!def || !rec) throw new Error(`Missing def/map for ${itemId}`);
  const item = { itemId, qty: 1, plus: TARGET.plus, variance: maxVarianceFor(def), blues: buildMaxBlues(def, moById, rec.maxBlue ?? 9) };
  if (Number(rec.durU ?? 0) > 0) {
    const dur = Math.max(1, Math.round(statRulo(def, item, moById).statlar?.durability ?? rec.durU));
    item.dur = dur; item.maxDur = dur;
  }
  return item;
};
const makeStack = (itemId, qty = 9999) => {
  const def = defMap.get(itemId);
  if (!def) throw new Error(`Missing def for ${itemId}`);
  return { itemId, qty: Math.min(Math.max(1, qty), Math.max(1, Number(def.stackMax ?? 1))) };
};

const sampleWeapon = makeGear('eu_tstaff08_gold');
const sampleCheck = vsroAlanlari(sampleWeapon, imap.ileri.get('eu_tstaff08_gold'), 'female');
if (!sampleCheck.ok) throw new Error(`Validation failed: ${sampleCheck.neden}`);

console.log(JSON.stringify({
  mode: APPLY ? 'apply-disabled-in-repo-copy' : 'dry-run',
  target: TARGET,
  euD8SoSWeapons: 9,
  armorSets: ['eu_clothes08_*_gold', 'eu_light08_*_gold', 'eu_heavy08_*_gold'],
  sampleWeapon,
  routing: { vsroBagStart: VSRO_CANTA_BASI, vsroBagEnd: VSRO_SON_SLOT, equipSlots: Object.keys(KUSAM_VSRO_SLOT).length },
}, null, 2));

if (APPLY) {
  console.error('Use the private operational staging runner (with LIVE_POP=0 gate, chmod-600 backup & rollback) to execute live DB updates.');
  process.exit(1);
}
