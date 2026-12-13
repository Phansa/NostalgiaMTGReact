// Pure pack-opening logic for MTGJSON v5 booster data. No React, no fetch.
// See AGENTS.md section 3, "Opening a pack from v5 data".

// Booster types to open by default, best first. Falls back to the first type the set has.
export const BOOSTER_PREFERENCE = ['play', 'draft', 'set', 'default'];

export function defaultBoosterType(boosterTypes) {
  for (let i = 0; i < BOOSTER_PREFERENCE.length; i++) {
    if (boosterTypes.indexOf(BOOSTER_PREFERENCE[i]) >= 0) return BOOSTER_PREFERENCE[i];
  }
  return boosterTypes[0];
}

// Small seeded RNG (mulberry32) for tests. Returns floats in [0, 1).
export function seededRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Picks one [key, weight] entry at random, weighted by weight.
function weightedPick(entries, rng) {
  let total = 0;
  for (let i = 0; i < entries.length; i++) total += entries[i][1];
  let roll = rng() * total;
  for (let i = 0; i < entries.length; i++) {
    roll -= entries[i][1];
    if (roll < 0) return i;
  }
  return entries.length - 1;
}

function drawFromSheet(sheet, count, rng) {
  const entries = Object.keys(sheet.cards).map((uuid) => [uuid, sheet.cards[uuid]]);
  if (sheet.fixed) {
    // Fixed sheets list their exact contents; the weight is how many copies.
    const out = [];
    entries.forEach(([uuid, copies]) => {
      for (let i = 0; i < copies; i++) out.push(uuid);
    });
    return out;
  }
  const out = [];
  for (let i = 0; i < count && entries.length; i++) {
    const idx = weightedPick(entries, rng);
    out.push(entries[idx][0]);
    if (!sheet.allowDuplicates) entries.splice(idx, 1);
  }
  return out;
}

// Opens one booster of the given type from a set file in public/data/sets/<CODE>.json.
// Returns [{ uuid, card, foil, sheet }], in the order the booster's contents list its sheets.
export function openPack(setData, boosterType, rng) {
  rng = rng || Math.random;
  const config = setData.booster[boosterType];
  if (!config) throw new Error(`${setData.code} has no "${boosterType}" booster`);

  const variants = config.boosters.map((b) => [b, b.weight]);
  const variant = variants[weightedPick(variants, rng)][0];

  const pack = [];
  Object.keys(variant.contents).forEach((sheetName) => {
    const sheet = config.sheets[sheetName];
    drawFromSheet(sheet, variant.contents[sheetName], rng).forEach((uuid) => {
      pack.push({ uuid, card: setData.cards[uuid], foil: !!sheet.foil, sheet: sheetName });
    });
  });
  return pack;
}
