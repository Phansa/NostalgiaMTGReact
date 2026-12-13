# AGENTS.md

Guide for AI coding agents (and humans) working on **Nostalgia MTG**, a small React app
that lets you pick a Magic: The Gathering set and "open" a randomized booster pack.

Live site: <https://phansa.github.io/NostalgiaMTGReact> (deployed with `gh-pages`).

The current goal for this repo is to **move the app from its 2018 MTGJSON v3 snapshot to
current MTGJSON v5 data**. Most of this file explains how the data works today and exactly
how to refresh it from MTGJSON.

---

## 1. Repository layout

```
package.json               CRA 1.0.10 / React 15 app, deploy via gh-pages
public/
  index.html, manifest.json, favicon.ico
  images/<SET>/<imageName>.jpg   ~26k card scans, ~1.4 GB, committed to git
  images/MTG Card Back.jpg
src/
  index.js                 entry point, registers the CRA service worker
  App.js                   ALL app logic: set dropdown, rarity bucketing, pack generation
  Card.js                  <img> for one card; foil = CSS hue-rotate(90deg)
  App.css, index.css
  App.test.js              single "renders without crashing" test
  data/AllSets.json        29 MB MTGJSON **v3** AllSets file, imported into the JS bundle
  scripts/imageScraper.py  downloads card images from Gatherer into public/images
```

There is no backend. Everything ships as static files.

## 2. How the app works today

1. `App.js` does `import allSets from './data/AllSets.json'`, so the whole 29 MB file is
   bundled into the JavaScript.
2. The set dropdown (`react-select`) is a **hard-coded list of 32 sets** (ALA through DOM)
   in the `App` constructor `options` array.
3. `processPack()` buckets the chosen set's cards by v3 rarity strings
   (`"Common"`, `"Uncommon"`, `"Rare"`, `"Mythic Rare"`). It caches the result in
   `state.preloadedSets` (a `Map`).
4. `processStandardPack()` builds a fixed 15-card pack, ignoring MTGJSON's booster data:
   - slot 1: rare, upgraded to mythic with probability 1/7
   - 3 uncommons, 11 commons (no duplicates within the pack)
   - a single foil: with probability 1/89 a random slot index 0..14 is chosen
5. Each card's image path is `/images/<SET>/<card.imageName>.jpg`. `CON` is stored as
   `CON_` because `CON` is a reserved folder name on Windows.
6. `Card.js` renders `<img src={"." + source}>`.

### v3-only fields the code depends on

| v3 field / value | Used for | v5 replacement |
|---|---|---|
| `card.imageName` | image file name | none. Use `card.uuid` / `card.identifiers.scryfallId` |
| `card.multiverseid` (scraper) | Gatherer image URL | `card.identifiers.multiverseId` (deprecated in v5.3.0, removal planned for v6) |
| `rarity: "Mythic Rare"` etc. | rarity buckets | lowercase: `common`, `uncommon`, `rare`, `mythic`, `special`, `bonus` |
| `set.booster` as a flat array of rarity names | not used by the app | `set.booster` is now a record of **Booster Config** objects with weighted sheets (see §4) |
| top-level object keyed by set code | `for (var set in allSets)` | v5 wraps everything: `{ "meta": {...}, "data": { "<CODE>": Set } }` |

### Known bugs and limitations (fix during the rework)

- **Foil logic is off by one.** `foilSlot` is 0..14 but compared to `finalArray.length + 1`
  (1..15), so a roll of 0 gives no foil and the 15th card can never be foil.
- **Sets without mythics crash.** For pre-Shards-of-Alara sets, `mythics` is empty, so the
  1-in-7 mythic roll reads `undefined.imageName`. The dropdown currently only lists ALA and
  later, which hides this.
- Sets with too few uncommons or commons would loop forever (no-duplicate `while` loops).
- Real pack contents (basic land slot, double-faced card slots, "The List", collector
  numbers outside the main set) are ignored.
- The Gatherer image URL in `imageScraper.py` no longer works, and the images bloat the
  repo to 1.4 GB.
- The toolchain (react-scripts 1.0.10, webpack 3, React 15) is from 2017 and is unlikely to
  build on current Node (22+). Expect to migrate to Vite + React 18/19 as part of the rework.

## 3. MTGJSON today (checked 2026-12-13)

- Current major version: **v5**. Latest released version per the changelog: **5.3.0
  (2026-02-08)**, with 5.3.x patches in progress. Always read
  <https://mtgjson.com/changelogs/mtgjson-v5> before relying on a field. Formats do change.
- File server root: `https://mtgjson.com/api/v5/`
- Downloads index: <https://mtgjson.com/downloads/all-files>
- Data model docs: <https://mtgjson.com/data-models/>

### Files that matter for this app

| File | URL | Notes |
|---|---|---|
| Meta | `https://mtgjson.com/api/v5/Meta.json` | `{ data: { date, version } }`. Check this first to see if a refresh is needed. |
| SetList | `https://mtgjson.com/api/v5/SetList.json` | Every set's `code`, `name`, `releaseDate`, `type`, `isOnlineOnly`, etc., without cards. Use it to build the dropdown. |
| One set | `https://mtgjson.com/api/v5/<CODE>.json` (for example `DOM.json`) | `{ meta, data: Set }`. Best for incremental updates. |
| AllPrintings | `https://mtgjson.com/api/v5/AllPrintings.json` | Every set with every card (hundreds of MB). |

Every JSON file is also published compressed: append `.gz`, `.xz`, `.bz2` or `.zip`
(for example `AllPrintings.json.xz`). Each download has a matching `.sha256` file. Never
commit AllPrintings to the repo.

### v5 shapes the app needs

**Set** (<https://mtgjson.com/data-models/set>): `code`, `name`, `releaseDate`, `type`
(`expansion`, `core`, `masters`, `draft_innovation`, ...), `keyruneCode`, `isOnlineOnly`,
`isFoilOnly`, `cards: CardSet[]`, `tokens`, and optional `booster: Record<string, BoosterConfig>`.

**Card (Set)** fields used here: `uuid` (stable MTGJSON id), `name`, `faceName`, `side`,
`number`, `setCode`, `rarity`, `layout`, `identifiers.scryfallId`, `identifiers.multiverseId`,
`isFunny`, `isOnlineOnly`.

**Booster data** (added in v5.2.2):

```
set.booster = {
  "<boosterType>": BoosterConfig    // e.g. "draft", "set", "collector", "play", "jumpstart"
}
BoosterConfig = {
  boosters: [ { contents: { "<sheetName>": <cardsToPick>, ... }, weight: <n> }, ... ],
  boostersTotalWeight: <n>,
  sheets: { "<sheetName>": BoosterSheet, ... },
  sourceSetCodes: [ "<CODE>", ... ],   // sheets may pull cards from other sets
  name?: string
}
BoosterSheet = {
  cards: { "<card uuid>": <weight>, ... },
  totalWeight: <n>,
  foil: boolean,
  balanceColors?: boolean,
  allowDuplicates?: boolean,
  fixed?: boolean                    // Jumpstart-style fixed contents
}
```

Which booster-type keys exist varies by set. Older sets usually have `draft`. Modern sets
add `set`, `collector` and, from Murders at Karlov Manor on, `play`. Some sets have no
`booster` at all. Look at the actual file. Don't assume a key exists.

**Opening a pack from v5 data (the algorithm to implement):**

1. Pick a booster type (prefer `play`, then `draft`, then `set`, else the first key).
2. Pick one entry from `boosters[]` at random, weighted by `weight` / `boostersTotalWeight`.
3. For each `sheetName -> count` in its `contents`, draw `count` cards from
   `sheets[sheetName]`, weighted by each card's weight. Draw without replacement unless
   `allowDuplicates` is true. If `fixed` is true, take the cards as listed.
4. Mark a card as foil when its sheet has `foil: true`.
5. Look up each uuid. It may live in another set listed in `sourceSetCodes`, so build the
   uuid lookup over all of them.
6. (Optional) `balanceColors`: re-draw commons so each color appears at least once.

This replaces the hand-written 1/7 mythic and 1/89 foil logic and fixes the bugs in §2.

## 4. Card images

Don't scrape Gatherer, and don't commit images. Use Scryfall, keyed by
`card.identifiers.scryfallId`:

- Redirect endpoint: `https://api.scryfall.com/cards/<scryfallId>?format=image&version=normal`
  (add `&face=back` for the back of double-faced cards).
- Better for a static site: during the data build, read Scryfall's bulk data
  (<https://scryfall.com/docs/api/bulk-data>, "Default Cards") and store each card's
  `image_uris.normal` (or `card_faces[0].image_uris.normal` for double-faced layouts) in the
  generated set file. Then the browser hits Scryfall's image CDN directly, not the API.
- Sizes: `small` 146×204, `normal` 488×680, `large` 672×936, `png` 745×1040
  (<https://scryfall.com/docs/api/images>).
- Follow Scryfall's API rules: send a descriptive `User-Agent` and `Accept` header, and wait
  50–100 ms between API requests (<https://scryfall.com/docs/api>). Bulk data has no rate
  limit concern.
- Keep the Wizards Fan Content Policy disclaimer in `App.js`.

Once images come from Scryfall, `public/images/` and `src/scripts/imageScraper.py` can be
deleted, along with the `CON_` workaround. Removing 1.4 GB from history needs
`git filter-repo` and a force push. That is a separate, explicit decision for the repo owner,
not something an agent should do on its own.

## 5. How to refresh the card data

The data is **generated by `scripts/update-mtgjson.mjs`, never hand-edited**, and is meant to
be loaded per set at runtime instead of being bundled. (Until `App.js` is rewired, the app
still reads the old `src/data/AllSets.json`.)

```
scripts/update-mtgjson.mjs      Node 18+ script, no dependencies, does the steps below
public/data/meta.json           MTGJSON Meta (version/date) of the last refresh
public/data/sets.json           dropdown list: [{ code, name, releaseDate, type, boosterTypes }]
public/data/sets/<CODE>.json    trimmed per-set file: booster config + minimal cards
.mtgjson-cache/                 raw downloads (git-ignored)
```

Steps the script performs:

1. `GET https://mtgjson.com/api/v5/Meta.json`. If `data.version` and `data.date` match
   `public/data/meta.json`, stop: nothing changed.
2. `GET https://mtgjson.com/api/v5/SetList.json`. Keep sets that are not online-only, not
   partial previews, and of type `expansion`, `core`, `masters` or `draft_innovation`
   (`SET_TYPES` in the script; change it there and here together).
3. For each kept set, `GET https://mtgjson.com/api/v5/<CODE>.json.gz` (falls back to `.json`).
   Skip sets with no `booster`. Per-set files are used instead of AllPrintings because
   AllPrintings is too large to `JSON.parse` in one go in Node.
4. Also load each set listed in the booster's `sourceSetCodes`, so every uuid on a sheet
   resolves.
5. Write `public/data/sets/<CODE>.json` containing only what the UI needs:
   `{ code, name, releaseDate, type, booster: { <type>: BoosterConfig }, cards: { <uuid>: { name, number, rarity, layout, setCode, faceName?, side?, scryfallId, image } } }`.
   Only cards that appear on a booster sheet are kept, with every other field dropped.
   `image` is Scryfall's CDN URL built from the id:
   `https://cards.scryfall.io/normal/<front|back>/<id[0]>/<id[1]>/<id>.jpg`.
6. Write `public/data/sets.json`, sorted by `releaseDate` descending, so the dropdown is
   generated, not hard-coded.
7. Write `public/data/meta.json`.
8. Run the tests and a production build. Commit the regenerated `public/data/` in its own
   commit, with the MTGJSON version in the message (for example
   `data: refresh to MTGJSON 5.3.0+20261213`).

Run it with:

```
node scripts/update-mtgjson.mjs            # refresh everything (no-op if Meta is unchanged)
node scripts/update-mtgjson.mjs DOM MKM    # refresh specific sets
node scripts/update-mtgjson.mjs --force    # rebuild even if Meta is unchanged
```

To inspect a set by hand:

```
curl -s https://mtgjson.com/api/v5/Meta.json
curl -sO https://mtgjson.com/api/v5/DOM.json
jq '.data.booster | keys' DOM.json
jq '.data.booster.draft.boosters' DOM.json
```

Network note: some sandboxed or cloud agent environments block `mtgjson.com` and
`scryfall.com`. If a download fails with a proxy 403, ask the user to allow those hosts
or run the script on their own machine. Never commit partial output.

## 6. Conventions for agents

- Never hand-edit generated files in `public/data/`. Change the script and re-run it.
- Key cards by MTGJSON `uuid`, not by name. Names repeat (basic lands, reprints, showcase
  frames).
- Don't rely on `multiverseId` (deprecated) or on any v3 field listed in §2.
- Keep pack logic in a pure function (for example `src/lib/openPack.js`), separate from React,
  and unit-test it with a seeded RNG. Check pack size, sheet counts, and foil flags for a
  few sets: an old one (e.g. `LEA`), a pre-mythic one (`RAV`), a draft-booster set (`DOM`)
  and a play-booster set (`MKM` or later).
- Keep the Fan Content Policy disclaimer.
- Don't push, open pull requests, merge, deploy (`npm run deploy`), or rewrite git history
  without the repo owner's go-ahead.

## 7. Commands

Current toolchain (may not work on modern Node, see §2):

```
npm install
npm start          # dev server
npm test           # jest via react-scripts
npm run build
npm run deploy     # builds and publishes to gh-pages (owner only)
```

Update this section when the toolchain is migrated.
