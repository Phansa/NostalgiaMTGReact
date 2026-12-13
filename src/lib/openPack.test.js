import fs from 'fs';
import path from 'path';
import { openPack, defaultBoosterType, seededRng } from './openPack';

const loadSet = (code) =>
  JSON.parse(fs.readFileSync(path.join(__dirname, '../../public/data/sets', `${code}.json`), 'utf8'));

const sum = (obj) => Object.keys(obj).reduce((n, k) => n + obj[k], 0);

describe('defaultBoosterType', () => {
  it('prefers play, then draft, then set, then default', () => {
    expect(defaultBoosterType(['collector', 'play', 'draft'])).toBe('play');
    expect(defaultBoosterType(['arena', 'draft', 'set'])).toBe('draft');
    expect(defaultBoosterType(['collector', 'set'])).toBe('set');
    expect(defaultBoosterType(['default', 'starter'])).toBe('default');
    expect(defaultBoosterType(['jumpstart'])).toBe('jumpstart');
  });
});

describe('openPack on real data', () => {
  [['LEA', 'default'], ['RAV', 'draft'], ['DOM', 'draft'], ['MKM', 'play']].forEach(([code, type]) => {
    it(`opens ${code} ${type} boosters that match a booster variant`, () => {
      const set = loadSet(code);
      const config = set.booster[type];
      const sizes = config.boosters.map((b) => sum(b.contents));
      const rng = seededRng(42);
      for (let i = 0; i < 200; i++) {
        const pack = openPack(set, type, rng);
        expect(sizes).toContain(pack.length);
        pack.forEach((p) => {
          expect(p.card).toBeDefined();
          expect(p.card.image).toMatch(/^https:\/\/cards\.scryfall\.io\//);
          expect(p.foil).toBe(!!config.sheets[p.sheet].foil);
        });
        // Sheets without allowDuplicates never repeat a card within one draw.
        const bySheet = {};
        pack.forEach((p) => (bySheet[p.sheet] = (bySheet[p.sheet] || []).concat(p.uuid)));
        Object.keys(bySheet).forEach((s) => {
          if (!config.sheets[s].allowDuplicates) expect(new Set(bySheet[s]).size).toBe(bySheet[s].length);
        });
      }
    });
  });

  it('is deterministic for a given seed', () => {
    const set = loadSet('DOM');
    const a = openPack(set, 'draft', seededRng(7)).map((p) => p.uuid);
    const b = openPack(set, 'draft', seededRng(7)).map((p) => p.uuid);
    expect(a).toEqual(b);
  });

  it('opens a booster for every booster type of every generated set', () => {
    const sets = JSON.parse(fs.readFileSync(path.join(__dirname, '../../public/data/sets.json'), 'utf8'));
    const rng = seededRng(1);
    sets.forEach((s) => {
      const set = loadSet(s.code);
      s.boosterTypes.forEach((type) => {
        const pack = openPack(set, type, rng);
        expect(pack.length).toBeGreaterThan(0);
        pack.forEach((p) => expect(p.card).toBeDefined());
      });
    });
  });
});
