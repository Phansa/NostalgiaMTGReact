#!/usr/bin/env node
// Refreshes public/data/ from the latest MTGJSON v5 data. See AGENTS.md, section 5.
//
//   node scripts/update-mtgjson.mjs              refresh every draftable set
//   node scripts/update-mtgjson.mjs DOM MKM      refresh only these sets (sets.json is still rebuilt)
//   node scripts/update-mtgjson.mjs --force      refresh even if Meta.json is unchanged
//   node scripts/update-mtgjson.mjs --cache DIR  keep downloaded MTGJSON files in DIR (default .mtgjson-cache)
//
// Needs Node 18+ (global fetch). No npm dependencies.

import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'https://mtgjson.com/api/v5';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'data');

// Set types that are opened as booster packs. Keep in sync with AGENTS.md.
const SET_TYPES = new Set(['expansion', 'core', 'masters', 'draft_innovation']);

const args = process.argv.slice(2);
const force = args.includes('--force');
const cacheIdx = args.indexOf('--cache');
const CACHE = path.resolve(ROOT, cacheIdx >= 0 ? args[cacheIdx + 1] : '.mtgjson-cache');
const onlyCodes = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--cache').map((c) => c.toUpperCase());

const exists = (p) => access(p).then(() => true, () => false);

async function download(name) {
  // Prefer the gzip variant, fall back to plain JSON.
  for (const [suffix, decode] of [['.json.gz', gunzipSync], ['.json', (b) => b]]) {
    const res = await fetch(`${API}/${name}${suffix}`, { headers: { 'User-Agent': 'NostalgiaMTG-data-updater' } });
    if (res.ok) return JSON.parse(decode(Buffer.from(await res.arrayBuffer())).toString('utf8'));
    if (res.status !== 404) throw new Error(`${name}${suffix}: HTTP ${res.status}`);
  }
  throw new Error(`${name}: not found on ${API}`);
}

// Each set file is downloaded at most once per run, then read back from the disk cache.
const downloadedThisRun = new Set();
async function getFile(name) {
  const cached = path.join(CACHE, `${name}.json`);
  if (downloadedThisRun.has(name)) return JSON.parse(await readFile(cached, 'utf8'));
  const json = await download(name);
  await writeFile(cached, JSON.stringify(json));
  downloadedThisRun.add(name);
  return json;
}

const writeJson = (file, data) => writeFile(file, JSON.stringify(data));

// Latest value of a { "<date>": price } record, or undefined.
function latest(byDate) {
  const dates = Object.keys(byDate ?? {}).sort();
  return dates.length ? byDate[dates[dates.length - 1]] : undefined;
}

// AllPricesToday: { data: { <uuid>: { paper: { tcgplayer: { retail: { normal, foil, etched } } } } } }
let prices = {};

function trimCard(c) {
  const card = { name: c.name, number: c.number, rarity: c.rarity, layout: c.layout, setCode: c.setCode };
  if (c.faceName) card.faceName = c.faceName;
  if (c.side) card.side = c.side;
  const sid = c.identifiers?.scryfallId;
  if (sid) {
    card.scryfallId = sid;
    const face = c.side && c.side !== 'a' ? 'back' : 'front';
    card.image = `https://cards.scryfall.io/normal/${face}/${sid[0]}/${sid[1]}/${sid}.jpg`;
  }
  // TCGplayer: product id for the link, today's retail prices (USD) for the label.
  const tcgId = c.identifiers?.tcgplayerProductId ?? c.identifiers?.tcgplayerEtchedProductId;
  if (tcgId) card.tcgplayerId = tcgId;
  const retail = prices[c.uuid]?.paper?.tcgplayer?.retail;
  if (retail) {
    const normal = latest(retail.normal);
    const foil = latest(retail.foil) ?? latest(retail.etched);
    if (normal !== undefined) card.price = normal;
    if (foil !== undefined) card.foilPrice = foil;
  }
  return card;
}

async function buildSet(code, setCache) {
  const load = async (c) => {
    if (!setCache.has(c)) setCache.set(c, (await getFile(c)).data);
    return setCache.get(c);
  };
  const set = await load(code);
  if (!set.booster) return null;

  const wanted = new Set();
  const sources = new Set([code]);
  for (const config of Object.values(set.booster)) {
    for (const s of config.sourceSetCodes ?? []) sources.add(s);
    for (const sheet of Object.values(config.sheets)) for (const uuid of Object.keys(sheet.cards)) wanted.add(uuid);
  }

  const cards = {};
  for (const src of sources) {
    let srcSet;
    try {
      srcSet = await load(src);
    } catch (e) {
      console.warn(`  ${code}: could not load source set ${src}: ${e.message}`);
      continue;
    }
    for (const c of srcSet.cards) if (wanted.has(c.uuid)) cards[c.uuid] = trimCard(c);
  }
  const missing = [...wanted].filter((u) => !cards[u]);
  if (missing.length) console.warn(`  ${code}: ${missing.length} sheet cards not found in ${[...sources].join(', ')}`);

  return { code: set.code, name: set.name, releaseDate: set.releaseDate, type: set.type, booster: set.booster, cards };
}

async function main() {
  await mkdir(CACHE, { recursive: true });
  await mkdir(path.join(OUT, 'sets'), { recursive: true });

  const meta = (await download('Meta')).data;
  const metaFile = path.join(OUT, 'meta.json');
  const old = (await exists(metaFile)) ? JSON.parse(await readFile(metaFile, 'utf8')) : null;
  console.log(`MTGJSON ${meta.version} (${meta.date}); local ${old ? `${old.version} (${old.date})` : 'none'}`);
  if (!force && !onlyCodes.length && old?.version === meta.version && old?.date === meta.date) {
    console.log('Already up to date. Use --force to rebuild.');
    return;
  }

  prices = (await download('AllPricesToday')).data;
  const setList = (await download('SetList')).data;
  const candidates = setList
    .filter((s) => SET_TYPES.has(s.type) && !s.isOnlineOnly && !s.isPartialPreview)
    .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  const todo = onlyCodes.length ? candidates.filter((s) => onlyCodes.includes(s.code)) : candidates;

  const setsFile = path.join(OUT, 'sets.json');
  const index = new Map(
    ((await exists(setsFile)) ? JSON.parse(await readFile(setsFile, 'utf8')) : []).map((s) => [s.code, s]),
  );

  for (const s of todo) {
    const setCache = new Map();
    try {
      const built = await buildSet(s.code, setCache);
      if (!built) {
        console.log(`- ${s.code} ${s.name}: no booster data, skipped`);
        index.delete(s.code);
        continue;
      }
      await writeJson(path.join(OUT, 'sets', `${s.code}.json`), built);
      index.set(s.code, {
        code: s.code,
        name: s.name,
        releaseDate: s.releaseDate,
        type: s.type,
        boosterTypes: Object.keys(built.booster),
      });
      console.log(`- ${s.code} ${s.name}: ${Object.keys(built.cards).length} cards, boosters ${Object.keys(built.booster).join('/')}`);
    } catch (e) {
      console.warn(`- ${s.code}: FAILED ${e.message}`);
    }
  }

  const sets = [...index.values()].sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  await writeJson(setsFile, sets);
  await writeJson(metaFile, { version: meta.version, date: meta.date });
  console.log(`Wrote ${sets.length} sets to ${path.relative(ROOT, OUT)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
