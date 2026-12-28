# ROME VI documentation site

The documentation of ROME VI at **https://docs.romevi.net**: the guides for server owners, script
developers and players, the scripting reference, the game's natives and the game catalog. A
React + Vite site, hosted on Vercel. Every page is at the root (`/owners/install`,
`/reference/class/Player`, `/natives/<NAME>`, `/catalog/<kind>`). The old addresses redirect for
good (308): `https://docs.romevi.net/docs/...` to the same path without `/docs`, and
`https://portal.romevi.net/docs/...` likewise.

## How the docs are published

1. **Write the pages with the code.** The guides are written in the server's repository,
   romevi-server, under `docs/site/` (Markdown with front matter; `docs/site/_nav.yml` orders the
   sidebar), in the same commit as the change they describe. The reference (classes, members,
   commands, settings, natives…) is generated there too:
   `cargo run -p romevi-api` writes `docs/api/romevi-api.json` (then `npm run sync` in
   `tools/vscode` for the editor extension).
2. **Copy them here**, from this repository's root, with romevi-server checked out beside it:

   ```sh
   python scripts/sync-docs.py ../romevi-server     # or: npm run sync
   ```

   It copies `docs/site/` to `content/site/`, the sidebar to `content/nav.json`, the reference to
   `content/romevi-api.json`, and records the server commit in `content/SOURCE.json` (including
   whether `docs/` had uncommitted changes). Needs Python with PyYAML (`pip install pyyaml`).
3. **Check, commit, push.** `npm run build` prints a warning for a broken link, a link to a
   heading that does not exist, or a page that names a file of a repository (the site stands on
   its own: it never sends a reader to `docs/…`, `tools/…`, a README or a source file). Then
   commit `content/` (and `public/catalog/` after a catalog sync) and push `main`: Vercel builds
   and deploys https://docs.romevi.net.
4. **The API follows by itself.** The build also publishes `/content/version.json` and the file it
   names (`/content/api.<hash>.json`: the guides, the sidebar, the reference and the catalog as
   synced). The portal API (https://api.romevi.net) reads them at startup and checks for a new
   version every five minutes, so its docs MCP server (`https://api.romevi.net/mcp`) and the
   catalog search answer from the new docs without an API deploy.

The site's own pages (not from romevi-server) are in `pages/`: today the **Use with AI** page.

When a sync removes or renames a reference id, add the old id and the one that took its place to
`shared/reference-aliases.json`. The site sends the old address to the new page, the portal API
finds the old id by it (the file is in `/content/api.<hash>.json` as `aliases`), and the build
warns about an alias whose old id is back or whose new id is missing.

## The game catalog

The catalog (`../romevi-catalog/catalog.json`, local and in no repository) is synced with
`--catalog`:

```sh
python scripts/sync-docs.py ../romevi-server --catalog ../romevi-catalog/catalog.json
```

That writes `content/catalog/` (`catalog.json`, the `<kind>-details.jsonl` files, `objects.txt`) and the
pictures to `public/catalog/<folder>/` as WebP (needs Pillow: `pip install pillow`).

Rendered pictures (clothing, styles, objects) are too many for the repository and are served from
storage of their own. An entry names its render by a path under that storage (`"render":
"clothing/65afd13e.webp"`); set `CATALOG_PICTURES_URL` (a plain https address, for example in the
Vercel project's environment) when the site builds, and every entry without a picture of its own
shows its render, on the site and in what the portal API reads. Unset, renders are left out and
the site is as before.

Objects are a list of names alone, so `content/catalog/objects-pictures.json` says which have a
render: a bit per line of `objects.txt` (written by the sync from the local catalog's `render`
fields). Their address is `<CATALOG_PICTURES_URL>/objects/<name>.webp`, and each page of the list
carries a small mask of its names with a picture.

The scripts
that build the catalog from the game's files and a memory dump of the running game are in
`scripts/` too:

```sh
# Clothing: the names the game holds, its item database, its outfits (see the script's help)
python -I scripts/catalog-clothing.py <names.tsv> ../romevi-catalog/catalog.json --items <items.tsv> --outfits <outfits.tsv>
# Each ped's wardrobe: read its kit file from packs.rpf, then join the game's table of each model's outfits
node scripts/catalog-wardrobes-kits.mjs --game <game folder> --reader <asset reader app folder> --index <its library index folder> --out ped-kits.jsonl
python -I scripts/catalog-wardrobes.py ped-kits.jsonl <ped-outfits.tsv> ../romevi-catalog/catalog.json
# Hair, make-up and tattoos: the item database's style categories and the wardrobes' style pieces (after the wardrobes)
python -I scripts/catalog-styles.py ../romevi-catalog/catalog.json --items <items.tsv>
# Blips and markers: build from the exported tables, then merge into catalog.json
python -I scripts/catalog-blips-markers.py build
python -I scripts/catalog-blips-markers.py merge <staging.json> ../romevi-catalog/catalog.json
# Weapon attachments and vehicle parts: read the registries from a memory dump of the running game
python -I scripts/catalog-parts-from-dump.py <game.dmp> --catalog ../romevi-catalog/catalog.json --out <parts folder>
python -I scripts/catalog-weapon-attachments.py build --parts <parts folder>
python -I scripts/catalog-weapon-attachments.py merge <parts folder>/weapon-attachments.json ../romevi-catalog/catalog.json
python -I scripts/catalog-vehicle-parts.py build --parts <parts folder>
python -I scripts/catalog-vehicle-parts.py merge <parts folder>/vehicle-parts.json ../romevi-catalog/catalog.json
# Particle effects, explosions, ammunition and ped flags: decode the resources they are in (keep those out of the repository), build, then merge
python -I scripts/catalog-effects.py rows <rows.tsv>
node scripts/catalog-resource-bytes.mjs --game <game folder> --reader <asset reader app folder> --rows <rows.tsv> --out <resources folder>
python -I scripts/catalog-effects.py build <resources folder> <staging.json>
python -I scripts/catalog-effects.py merge <staging.json> ../romevi-catalog/catalog.json
# The performance parts each model takes, for the server's Vehicle.GetUpgrades table
python -I scripts/catalog-vehicle-parts.py upgrades --parts <parts folder> --out vehicle-upgrades.tsv
# Every ped model's wardrobe, for the server's Wardrobe functions (after the wardrobes and the styles)
python -I scripts/catalog-wardrobe-table.py ../romevi-catalog/catalog.json --out ../romevi-server/crates/romevi-server/data/wardrobes.txt
```

The wardrobe table holds keys and category words only (no names, no labels): each category with
its group and flags (a category of styles, whose pieces every person can wear; a tattoo category,
of which a person wears several), every piece in listing order (named pieces by name, then by
key) with its category, the models' wardrobes as ranges of piece indexes, which models are
people, the colour keys (the kit files' states) each model's wardrobe holds a piece in besides
its normal one, and each model's outfits as positions in its wardrobe with the colours they wear.
romevi-server reads it whole; the
script prints its counts, the largest outfit (cut to a skin's 64 pieces) and its size.

Their tests: `python -I -m unittest discover -s scripts -p "test_*.py"`.

The game's two name hashes (the 32-bit JOAAT and the 64-bit model key) have one Python copy,
`scripts/romevi_hashes.py`, which the scripts import from beside them. `shared/hash-vectors.json`
lists names and their hashes; the Python, `shared/hashes.ts` and the portal's Rust are each
tested against it, so a change to one copy that the others do not share fails a test.

`shared/catalog-kinds.ts` says how a kind is shown (title, cards or names, which hash note and
the natives that take its hash, the "Use it" example, pictures or colour swatches, its heading on
the catalog's home page, whether it is in the site-wide search). A kind it does not list gets the
defaults. The site browses a kind from static page files and sends a search or a filter to the
API's `GET https://api.romevi.net/api/v1/catalog/{kind}` (public, cross-origin).

### Lists of flags and fixed values

The lists natives take (`/natives/values`) come with the reference from romevi-server, not from the
catalog. A list the catalog has as a kind (explosions, ped flags) stands there only: `shared/value-lists.ts`
names those, and every link to the list leads to the catalog.

## What the build makes

`docs-build/` (a Vite plugin) turns `content/` and `pages/` into hashed JSON under `/docs-data/`
(one file per guide, per class and per natives domain, a compact natives index, the search
index), a folder per catalog kind (`/docs-data/catalog-<kind>.<hash>/`: its pages, its entries
in shards by hash, the objects' key lookups), `/sitemap.xml`, `/robots.txt`, and the API's
`/content/` files. Every hashed file is cached for a year. The build reads `content/` and
`pages/` once (`docs-build/files.ts`) for both the site and the API's files.

### Pages as HTML, and what search engines may show

`npm run build` ends with a second build of the same pages for Node (`src/app/prerender.tsx`) and
`scripts/prerender.mjs`, which writes them into `dist/` as HTML files with their own title,
description, address and share tags. A reader sees the page at once; when the site's code and the
page's data are there, the site takes its place (`src/app/main.tsx`).

`docs-build/search-pages.ts` decides which pages these are: they are also the sitemap (one file per
part of the site). Every other address under `/natives`, `/reference` and `/catalog` opens from
`app.html`, which says "noindex", and an address the site does not have answers 404. A native gets
its page there by itself when it gets an example.

`shared/search-texts.ts` holds the titles and descriptions for search results where a page's own do
not do. The guides themselves keep theirs, which the sidebar shows.

`npm test` holds a golden test (`docs-build/golden.test.ts`): a SHA-256 of everything the
generator makes from `content/` and `pages/`, kept in `docs-build/__golden__/generated.json`. A
change to the build code must leave it equal. A sync of new content changes it on purpose: look
at what changed, then write the new fixture with `npx vitest run docs-build/golden.test.ts -u`
and commit it with the content. The tests generate the site once per run
(`docs-build/testing/`) and share it.

## The code

| Folder                | What it is                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------ |
| `shared/`             | Types, names, hashes and the catalog's kinds: used by the build and the browser alike      |
| `docs-build/`         | The build: `generate/` (one file per step), the data files' addresses, the pages search engines may show, sitemap, API bundle |
| `src/app/`            | The entry, the routes (each page its own chunk, its data started with it), the query cache |
| `src/ui/`, `src/lib/` | Building blocks: buttons, inputs, badges; the API client and small hooks                   |
| `src/data/`           | The data files and how they load: guides, reference, natives, catalog                      |
| `src/layout/`         | The frame: sidebar, top bar, the parts every page uses, the page's meta tags               |
| `src/features/`       | One folder per area: `guides`, `reference`, `natives`, `catalog`, `search`                 |

`npm run lint:layers` keeps the imports going one way: `shared/` imports nothing else, the build
never imports `src/`, `src/` never imports the build, and a feature uses another feature only
through that feature's `index.ts`.

Two naming rules hold for all code here, TypeScript and Python alike (the owner's, for every
ROME VI repository):

- **No magic numbers.** A number whose meaning isn't obvious gets a named constant with a short
  doc comment saying what it is (`EXACT_SCORE`, `ADDRESS_HASH_DIGITS`, `OUTFIT_FIELD.pieces`);
  a hash constant says where it comes from. Obvious ones stay as they are: 0, 1, clear indexes,
  loop steps, a radix of 16. Tailwind classes and other design values are not in scope.
- **No shortened names.** Don't bind a long path or value to a short name to save typing. Names
  say what the thing is (`entry`, `context`, `directory`, `classNames`, not `e`, `ctx`, `dir`,
  `cn`); imports are fine, cryptic aliases are not. Plain loop counters (`i`), coordinates
  (`x`, `y`), `e` for an event in a handler, `a` and `b` in a sort comparator and `_` are the
  exceptions, as are MurmurHash3's own names (`h1`, `k1`, `C1`) in the hash code. The short keys
  of `search.json` (`t`, `u`, `k`, …) are its file format, kept small on purpose.

## Develop

```sh
npm install
npm run dev         # http://localhost:5174 (the catalog search goes to https://api.romevi.net;
                    # VITE_API_ORIGIN=http://127.0.0.1:8080 for a local API)
npm run typecheck
npm run lint
npm run lint:layers # which part may import which (scripts/check-layers.mjs)
npm test
npm run build       # dist/
```

## Hosting

Vercel project `romevi-docs` (framework Vite, build `npm run build`, output `dist`), connected to
this repository: a push to `main` deploys production, other branches get previews. The domain
`docs.romevi.net` is a CNAME in Cloudflare DNS (DNS only, not proxied). `vercel.json` sends every
page address to `index.html`, `/docs/*` to the root paths (308), and sets the security and
cache headers.

## License

The site's code and the documentation text are source-available, not open source: they are
under the ROME VI Source-Available License 1.0 (`LICENSES/ROMEVI-1.0.md`). The code examples in
the documentation are under the MIT License, so they can be copied into any script; the native
reference data is under CC BY 4.0, with the credit each native page shows. The game catalog's
names and pictures come from the game and are not licensed by ROME VI. `LICENSE` is the exact
list, `NOTICE.md` the credits, and `CONTRIBUTING.md` says how to contribute.

"ROME VI" and its logos are not licensed. Game names, pictures and marks belong to their owners.
