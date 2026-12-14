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
scripts/update-mtgjson.mjs regenerates public/data/ from MTGJSON v5 (see §5)
scripts/fetch-pack-art.py  downloads carousel pack photos / set logos into public/packs/
public/
  index.html, manifest.json, favicon.ico
  data/                    generated MTGJSON v5 data, fetched at runtime (see §5)
  images/<SET>/<imageName>.jpg   legacy Gatherer scans, ~1.4 GB. Unused by the app; safe to delete
  images/MTG Card Back.jpg
src/
  index.js                 entry point, registers the CRA service worker
  App.js                   UI: set + booster-type dropdowns, fetches public/data, shows a pack
  lib/openPack.js          pure pack-opening logic over v5 booster sheets (seedable RNG)
  lib/openPack.test.js     opens packs from the real generated data with a seeded RNG
  Card.js                  one card: flip-over face/back, foil sheen, TCGplayer link + price
  BoosterPack.js           original CSS Art Deco booster wrapper
  PackCarousel.js          start-screen carousel of featured sets
  App.css, index.css
  App.test.js              "renders without crashing" test
  scripts/imageScraper.py  legacy Gatherer scraper (no longer works, no longer needed)
```

There is no backend. Everything ships as static files.

## 2. How the app works

0. The start screen is a coverflow carousel (`src/PackCarousel.js`) of 28 hand-picked sets
   from Alpha to today (`FEATURED`). Packs show real booster photos from MTG Wiki, or the
   real set logo on a CSS Art Deco wrapper when the wiki has no pack photo
   (`src/BoosterPack.js`). Art lives in `public/packs/` with `index.json`, made by
   `python3 scripts/fetch-pack-art.py` (needs Pillow and access to mtg.wiki and
   files.mtg.wiki); edit its `ART` table to change sets. Used under the Fan Content Policy.
   The plaque under the centre pack names its era (`era()`): Golden Age (to 1999), Silver
   Age (2000s), Modern Age (2010s), The Junk Wax Era (2022-2023), Present Day (otherwise).
   It auto-rotates until touched; arrows, Left/Right keys and the diamonds move it. Clicking
   the centre pack opens it, "Surprise me" opens a random set. Picking a pack here first
   plays a tearing animation (`src/RipOverlay.js`, `RIP_MS`, skippable with click/Space).
   Every pack opening plays it (carousel, Open Pack, Space after a reveal) while the
   "Play animation" toggle is on. Both toggles are saved in localStorage
   (`nostalgia.packAnimation`, `nostalgia.slowReveal`).
   The title and the "Home" button return here from anywhere.
1. On mount, `App.js` fetches `public/data/sets.json` and fills the set dropdown
   (newest first, Star Trek `TRK` selected by default).
2. Picking a set fills the booster-type dropdown with at most two types (`packTypes()` in
   App.js): the main booster from `defaultBoosterType()` (`play`, then `draft`, `set`,
   `default`, else the first) and `collector` if the set has one. Arena, prerelease, promo
   and other special configs are hidden. The dropdown is hidden when only one type is left.
3. "Open Pack" fetches `public/data/sets/<CODE>.json` once (cached in `App.setCache`), calls
   `openPack(setData, boosterType)` from `src/lib/openPack.js`, sorts the result rarest
   first, and renders each card from its Scryfall CDN `image` URL, with a TCGplayer
   link and price under it. Cards from a sheet with `foil: true` get the foil effect.
4. "Slow reveal" (on by default) deals the pack face down in reverse order (commons first,
   rare last) and turns the cards over one at a time on a timer (`REVEAL_MS`, with a longer
   `FINAL_PAUSE_MS` before the last card). A click anywhere on the page (except controls and links) turns the next one at once, and
   "Skip to the end" flips the rest. Space does the same as a click during a reveal, and
   opens another pack of the same set once all cards are face up. On the start screen Space
   opens the centre carousel pack. Space never scrolls; only the set search box keeps it.
5. Theme: Art Deco in midnight blue and gold (`src/App.css`, CSS variables in
   `src/index.css`, Google Fonts Limelight / Poiret One / Josefin Sans in
   `public/index.html`). The card back is an original CSS design, not the real MTG back.

The 2018 version bundled a 29 MB MTGJSON **v3** `src/data/AllSets.json`, hard-coded 32 sets,
and used hand-written 1/7 mythic and 1/89 foil odds. That file and logic are gone. The table
below is kept for reference when reading old history.

### v3-only fields the code depends on

| v3 field / value | Used for | v5 replacement |
|---|---|---|
| `card.imageName` | image file name | none. Use `card.uuid` / `card.identifiers.scryfallId` |
| `card.multiverseid` (scraper) | Gatherer image URL | `card.identifiers.multiverseId` (deprecated in v5.3.0, removal planned for v6) |
| `rarity: "Mythic Rare"` etc. | rarity buckets | lowercase: `common`, `uncommon`, `rare`, `mythic`, `special`, `bonus` |
| `set.booster` as a flat array of rarity names | not used by the app | `set.booster` is now a record of **Booster Config** objects with weighted sheets (see §4) |
| top-level object keyed by set code | `for (var set in allSets)` | v5 wraps everything: `{ "meta": {...}, "data": { "<CODE>": Set } }` |

### Remaining limitations

- `balanceColors` on sheets is ignored (the trimmed card data has no colors).
- Double-faced cards show their front face only.
- `public/images/` (1.4 GB) and `imageScraper.py` are no longer used by the app.
  Deleting them is fine; purging them from history is the owner's call (see §4).
- The toolchain (react-scripts 1.0.10, webpack 3, React 15) is from 2017. It still builds on
  Node 22 with `--legacy-peer-deps` and `--openssl-legacy-provider` (see §7). A move to
  Vite + React 18/19 is still worth doing.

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
be loaded per set at runtime instead of being bundled.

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
   Each card also gets `tcgplayerId` (from `identifiers.tcgplayerProductId`) and today's
   TCGplayer retail `price` / `foilPrice` in USD from `AllPricesToday.json` (~6 MB gz).
   The UI links each card to `https://www.tcgplayer.com/product/<tcgplayerId>`. Prices go
   stale between refreshes, so re-run the script to update them.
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

- **Bump the site version on every change.** `VERSION` in `src/version.js` (semver) is shown
  in the top-right corner, with the deploy's short commit id, so the owner can see which build
  is live. In every commit you push to master, bump PATCH for a fix (1.0.0 -> 1.0.1), MINOR
  for a new feature (1.0.1 -> 1.1.0), MAJOR only for a big rework. Keep `version` in
  package.json the same. It started at 1.0.0 on 2026-12-14.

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

The 2017 toolchain needs two workarounds on modern Node (checked on Node 22):

```
npm install --legacy-peer-deps                     # webpack 3 peer-dep conflict
CI=true npx react-scripts test --env=jsdom         # run tests once (npm test watches)
NODE_OPTIONS=--openssl-legacy-provider npm start   # dev server
NODE_OPTIONS=--openssl-legacy-provider npm run build
npm run deploy     # builds and publishes to gh-pages (owner only)
```

The build is served under `/NostalgiaMTGReact/` (`homepage` in package.json), and the app
reads data from `process.env.PUBLIC_URL + '/data'`. To preview a build locally, serve a folder
that contains `build/` at the path `NostalgiaMTGReact/`.

Update this section when the toolchain is migrated.
