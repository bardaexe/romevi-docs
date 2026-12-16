// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/**
 * The game catalog, when scripts/sync-docs.py has copied one in: a group of files per kind (its
 * pages, its entries in shards, a names kind's key lookups; see `CatalogKindInfo`).
 */
import { join } from 'node:path';
import { CATALOG_KIND_SPECS, CATALOG_NAMES_PAGE, type CatalogKindSpec, catalogKindSpec, catalogShard } from '../../shared/catalog-kinds.ts';
import { joaat, modelKey } from '../../shared/hashes.ts';
import { catalogSlug } from '../../shared/names.ts';
import type {
  CatalogCount,
  CatalogEntry,
  CatalogInfo,
  CatalogKindInfo,
  CatalogPageFile,
  CatalogRow,
  CatalogWardrobe,
  CatalogWardrobeCounts,
  SearchDoc,
} from '../../shared/types.ts';
import { Files } from '../files.ts';
import type { Json } from './context.ts';

/** 00 to ff: the shards of a kind's files by the first two hex digits of a hash. */
const HEX_PREFIXES = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'));

const readJson = (files: Files, path: string): Json => JSON.parse(files.read(path));

/** The fields a list shows of an entry: the page files' and the search API's rows. */
export function catalogRow(e: CatalogEntry): CatalogRow {
  const row: CatalogRow = { name: e.name, hash: e.hash };
  if (e.joaat) row.joaat = e.joaat;
  if (e.display_name) row.display_name = e.display_name;
  if (e.class) row.class = e.class;
  if (e.character) row.character = e.character;
  if (e.image) row.image = e.image;
  if (e.swatch) row.swatch = e.swatch;
  return row;
}

/**
 * A kind's details (`<kind>-details.jsonl`, one line an entry: `{slug, field: value…}`): fields
 * only an entry's own page shows, such as a ped's wardrobe. catalog.json keeps a summary of each
 * (for the lists and the API); the entry shards get the details in its place.
 */
export function readCatalogDetails(dir: string, kind: string, files = new Files()): Map<string, Record<string, unknown>> {
  const text = files.text(join(dir, `${kind}-details.jsonl`));
  const out = new Map<string, Record<string, unknown>>();
  if (text === null) return out;
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const { slug, ...fields } = JSON.parse(line) as { slug: string } & Record<string, unknown>;
    out.set(slug, fields);
  }
  return out;
}

/** The entries as their pages show them: each detail in place of its summary, a summary with no detail left out. */
function withDetails(entries: CatalogEntry[], details: Map<string, Record<string, unknown>>): CatalogEntry[] {
  if (!details.size) return entries;
  const fields = new Set([...details.values()].flatMap((d) => Object.keys(d)));
  return entries.map((e) => {
    const full: Record<string, unknown> = { ...e };
    const own = details.get(e.name ?? e.hash);
    for (const f of fields) {
      if (own && f in own) full[f] = own[f];
      else delete full[f];
    }
    return full as unknown as CatalogEntry;
  });
}

/** How many entries have a wardrobe, their outfits and the pieces those hold. */
function wardrobeCounts(entries: CatalogEntry[]): CatalogWardrobeCounts | undefined {
  const all = entries.map((e) => e.wardrobe).filter((w): w is CatalogWardrobe => !!w && Array.isArray(w.outfits));
  if (!all.length) return undefined;
  return {
    peds: all.length,
    outfits: all.reduce((n, w) => n + w.outfits.length, 0),
    named: all.reduce((n, w) => n + w.outfits.filter((o) => o[1]).length, 0),
    pieces: all.reduce((n, w) => n + w.outfits.reduce((m, o) => m + o[5].length, 0), 0),
  };
}

/** Each value of a field and how many entries have it, most common first. */
function counts(values: (string | undefined)[]): CatalogCount[] {
  const map = new Map<string, number>();
  for (const v of values) if (v) map.set(v, (map.get(v) ?? 0) + 1);
  return [...map].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || (a.value < b.value ? -1 : 1));
}

type KindInfo = Omit<CatalogKindInfo, keyof CatalogKindSpec | 'count' | 'pages' | 'group'>;
type Put = (name: string, value: unknown) => void;
interface Listed {
  items: (CatalogRow | string)[];
  info: KindInfo;
}

/** A names kind (`<kind>.txt`): the names, and a lookup file per hash prefix for each kind of key. */
function namesKind(files: Files, dir: string, kind: string, put: Put): Listed {
  const list = files
    .read(join(dir, `${kind}.txt`))
    .split('\n')
    .map((n) => n.trim())
    .filter(Boolean);
  // Keys are hashes of the names, worked out in the browser; the few that are not are kept.
  const odd: Record<string, [string, string | null]> = files.exists(join(dir, `${kind}-keys.json`)) ? readJson(files, join(dir, `${kind}-keys.json`)) : {};
  const byKey = new Map<string, Record<string, string>>();
  const byJoaat = new Map<string, Record<string, string>>();
  const add = (map: Map<string, Record<string, string>>, hash: string, name: string) => {
    const prefix = hash.slice(2, 4).toLowerCase();
    if (!map.has(prefix)) map.set(prefix, {});
    map.get(prefix)![hash] = name;
  };
  const items = list.map((name) => {
    const keys = odd[name];
    const key = keys?.[0] ?? modelKey(name);
    const hash = keys?.[1] ?? joaat(name);
    add(byKey, key, name);
    add(byJoaat, hash, name);
    return keys ? { name, hash: key, joaat: hash } : name;
  });
  // Every prefix has its file, empty or not: a missing file would be answered with the site's page.
  for (const prefix of HEX_PREFIXES) {
    put(`k/${prefix}.json`, byKey.get(prefix) ?? {});
    put(`j/${prefix}.json`, byJoaat.get(prefix) ?? {});
  }
  return { items, info: { named: list.length, images: 0, entries: 'none', classes: [], characters: [] } };
}

/** An entries kind (a list in catalog.json): its rows, its entries in shards; its addresses and search documents. */
function entriesKind(files: Files, dir: string, kind: string, entries: CatalogEntry[], spec: CatalogKindSpec, put: Put, urls: string[], searchDocs: SearchDoc[]): Listed {
  const full = withDetails(entries, readCatalogDetails(dir, kind, files));
  const shards = new Map<string, CatalogEntry[]>();
  for (const e of full) {
    const shard = catalogShard(entries.length, joaat(e.name ?? e.hash));
    if (!shards.has(shard)) shards.set(shard, []);
    shards.get(shard)!.push(e);
  }
  if (shards.has('all')) put('e/all.json', shards.get('all'));
  else for (const prefix of HEX_PREFIXES) put(`e/${prefix}.json`, shards.get(prefix) ?? []);
  const info: KindInfo = {
    named: entries.filter((e) => e.name).length,
    images: entries.filter((e) => e.image).length,
    entries: shards.has('all') ? 'all' : 'shards',
    classes: counts(entries.map((e) => e.class)),
    characters: counts(entries.map((e) => e.character)),
  };
  const wardrobes = wardrobeCounts(full);
  if (wardrobes) info.wardrobes = wardrobes;
  urls.push(`/catalog/${kind}`);
  if (spec.search) {
    for (const e of entries) {
      const slug = catalogSlug(e);
      urls.push(`/catalog/${kind}/${slug}`);
      searchDocs.push({
        t: e.display_name || e.name || e.hash,
        u: `/catalog/${kind}/${slug}`,
        k: spec.singular,
        s: [e.display_name ? e.name : null, e.class].filter(Boolean).join(' · '),
        x: [e.hash, e.joaat].filter(Boolean).join(' '),
      });
    }
  }
  return { items: entries.map(catalogRow), info };
}

/** The kinds present, the known ones in their order, then the rest by name. */
function presentKinds(files: Files, dir: string, data: Json) {
  const lists = Object.keys(data).filter((k) => Array.isArray(data[k]));
  const names = files
    .list(dir)
    .map((e) => e.name)
    .filter((f) => f.endsWith('.txt'))
    .map((f) => f.slice(0, -4));
  const order = CATALOG_KIND_SPECS.map((k) => k.kind);
  const rank = (kind: string) => (order.includes(kind) ? order.indexOf(kind) : order.length);
  return { names, present: [...new Set([...lists, ...names])].sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1)) };
}

/**
 * The catalog's kinds, from catalog.json's lists and the names files (`<kind>.txt`) beside it,
 * in the order the data has them (scripts/sync-docs.py sorts them): a group of files each.
 */
export function generateCatalog(dir: string, urls: string[], searchDocs: SearchDoc[], files = new Files()): { catalog: CatalogInfo | null; groups: Map<string, Map<string, string>> } {
  const groups = new Map<string, Map<string, string>>();
  if (!files.exists(join(dir, 'catalog.json'))) return { catalog: null, groups };
  const data: Json = readJson(files, join(dir, 'catalog.json'));
  const { names, present } = presentKinds(files, dir, data);

  const kinds: CatalogKindInfo[] = [];
  for (const kind of present) {
    const fromNames = names.includes(kind);
    const known = catalogKindSpec(kind);
    // A names file is a names kind, whatever its spec says.
    const spec: CatalogKindSpec = fromNames && known.rows !== 'names' ? { ...known, rows: 'names', pageSize: CATALOG_NAMES_PAGE } : known;
    const group = new Map<string, string>();
    const put: Put = (name, value) => group.set(name, JSON.stringify(value));
    if (!fromNames && !(data[kind] as CatalogEntry[]).length) continue;
    const { items, info } = fromNames ? namesKind(files, dir, kind, put) : entriesKind(files, dir, kind, data[kind], spec, put, urls, searchDocs);
    if (!items.length) continue;
    if (fromNames) urls.push(`/catalog/${kind}`);
    const pages = Math.ceil(items.length / spec.pageSize);
    for (let n = 1; n <= pages; n++) {
      const page: CatalogPageFile = { items: items.slice((n - 1) * spec.pageSize, n * spec.pageSize) };
      put(`p/${n}.json`, page);
    }
    const name = `catalog-${kind}`;
    groups.set(name, group);
    kinds.push({ ...spec, ...info, count: items.length, pages, group: name });
  }
  return { catalog: { gameBuild: data.game_build ?? '', kinds }, groups };
}
