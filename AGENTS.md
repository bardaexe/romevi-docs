# Working on the ROME VI docs site: a guide for contributors and coding agents

This file is for everyone who changes this repository, people and AI coding agents alike. This is
the site at https://docs.romevi.net: the guides, the reference and the game catalog.
[CONTRIBUTING.md](CONTRIBUTING.md) has the license terms and the contributor agreement;
[README.md](README.md) explains the publishing flow, the catalog and the build.

**Agents:** read this file and CONTRIBUTING.md before your first edit. If a request conflicts
with a hard rule, the rule wins: stop and say so in your answer.

## What is here

| Path | What |
|---|---|
| `content/` | Synced from romevi-server: the guides (`site/`), the sidebar (`nav.json`), the reference (`romevi-api.json`), the source commit (`SOURCE.json`), the catalog (`catalog/`) |
| `public/schema/` | Synced too: the JSON Schemas of a server's `.toml` files, which editors fetch from `/schema/...` |
| `pages/` | The site's own pages (today the **Use with AI** page) |
| `shared/` | Types, names, hashes, the catalog's kinds, `reference-aliases.json`: used by the build and the browser |
| `docs-build/` | The build (a Vite plugin): `generate/` one file per step, `search-pages.ts` (which pages become HTML files and stand in the sitemap), the golden test |
| `src/` | The browser app: `app/`, `ui/`, `lib/`, `data/`, `layout/`, `features/<area>/` |
| `scripts/` | `sync-docs.py`, `prerender.mjs` (the build's last step), the catalog scripts and their tests, `check-layers.mjs`, `check-licenses.py` |

Imports go one way (`npm run lint:layers`): `shared/` imports nothing else, the build never
imports `src/`, `src/` never imports the build, and a feature uses another only through its
`index.ts`.

## Hard rules

1. **Never hand-edit `content/`.** The guides and the reference are written in romevi-server
   (`docs/site/`, and the reference generated there) in the same work as the change they
   describe, and copied here with `python scripts/sync-docs.py ../romevi-server` (`npm run
   sync`). A fix to a guide is made there and synced.
2. **The site stands on its own.** A page never sends readers to a repository file (`docs/...`,
   `tools/...`, a README, a source file); it explains the thing itself. `npm run build` warns
   about such a link, a broken link or a missing heading: fix every warning.
3. **A removed or renamed reference id** gets a line in `shared/reference-aliases.json` (old id ->
   new id), so old addresses and the portal API still find it.
4. **No game content beyond what is here, no secrets.** The catalog is built from the game's
   files and memory dumps on a local machine; only its derived `content/catalog/` and
   `public/catalog/` pictures are committed, never the dumps, the game's files, decoded game
   scripts or the local `romevi-catalog` folder. No keys, tokens or personal data.
5. **Never translate GTA V hashes or names** to this game's. Names come from the game's own data.
6. **Licenses:** the site's code is under the ROME VI Source-Available License
   (`LicenseRef-ROMEVI-1.0`); `LICENSE` lists the parts that are not. A new source file starts
   with its license header (`python scripts/check-licenses.py --fix`). GPL code never goes here.
7. Shipped text names no other multiplayer platform, except the porting guides and the credits, which are synced
   from romevi-server.

## How code is written here

- One area per folder, one job per file, small functions, sections spaced apart. Unrelated
  features don't reach into each other.
- **No magic numbers.** A number whose meaning isn't obvious gets a named constant with a short
  doc comment (`EXACT_SCORE`, `ADDRESS_HASH_DIGITS`); a hash constant says where it comes from.
  0, 1, clear indexes, loop steps, a radix of 16 and design values stay.
- **No cryptic short names** (`entry`, `context`, `directory`, not `e`, `ctx`, `dir`). The
  exceptions: loop counters, coordinates, `e` for an event in a handler, `a`/`b` in a comparator,
  `_`, MurmurHash3's own names in the hash code, and the short keys of `search.json` (its format).
- The name hashes have one Python copy (`scripts/romevi_hashes.py`); it, `shared/hashes.ts` and the
  portal's Rust are each tested against `shared/hash-vectors.json`. Change them together.
- **Tests never depend on timing** and run on Linux (Vercel builds on Linux).

## Build, test, check

Node 22+; Python with PyYAML for the sync (Pillow for catalog pictures).

```sh
npm run lint          # oxlint, warnings fail
npm run lint:layers
npm run typecheck
npm test              # includes the golden test of everything the build makes
npm run build         # fix every warning it prints
python scripts/check-licenses.py
python -I -m unittest discover -s scripts -p "test_*.py"    # when the scripts change
```

The golden test (`docs-build/__golden__/generated.json`) must stay equal for a change to the
build code. A sync of new content changes it on purpose: look at what changed, then
`npx vitest run docs-build/golden.test.ts -u` and commit it with the content.

## Git and deploys

- Small changes go straight on `main`. Use a branch (and a worktree) only for a multi-phase plan
  or for agents working in parallel.
- Commit everything you change, in focused commits whose message says what and why. A sync
  commit names the romevi-server commit it came from. Outside contributors sign off
  (CONTRIBUTING.md).
- **A push to `main` deploys production** on Vercel, and the portal API picks up the new docs
  within minutes. Push only after every check above passes.

## For AI agents

- Read the files you change and the tests beside them first.
- Run the checks yourself and report their real result lines. Say what you could not run.
- Keep the diff to what was asked; put other ideas in your report, not in the code.
- Open design questions go to the owner first. Once the owner has decided, Opus 5.6
  researches, writes the plan and carries it out right after, with no second approval. While
  working, don't stop to ask what you can decide sensibly: decide, and list the decisions in your
  report.
- Subagents: as many as help, one per coherent piece of work, never one per file. Agents working
  in parallel each get their own worktree and branch; the coordinating agent merges.
- Bulk repetitive content (such as native examples, written in romevi-server) goes to a cheaper
  model, and its output is reviewed.
- An agent that only runs tests or checks and reports the result uses a light model (Sonnet, low
  effort); judging a failure and fixing it stays with Opus.
- Check long-running subagents regularly; resume work a usage limit stopped once it resets.
- Stop only processes you started (a dev server you launched included). Never read or print
  secrets.
- No time estimates in plans or reports.
- **Plans, research notes and work logs are temporary.** When the work one describes is finished
  and merged, delete it in the same work; move what still holds into the lasting docs first.
  Never leave a finished plan behind, and never keep one "for history": git has it.
