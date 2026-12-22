// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/**
 * The game catalog, when scripts/sync-docs.py has copied one in: a group of files per kind (its
 * pages, its entries in shards, a names kind's key lookups; see `CatalogKindInfo`).
 */
import { join } from 'node:path';
import { CATALOG_KIND_SPECS, CATALOG_NAMES_PAGE, type CatalogKindSpec, catalogKindSpec, catalogShard, hashShard } from '../../shared/catalog-kinds.ts';
import { joaat, modelKey } from '../../shared/hashes.ts';
import { catalogSlug } from '../../shared/names.ts';
import type {
  CatalogCount,
  CatalogDictionaryRow,
  CatalogEntry,
  CatalogItem,
  CatalogInfo,
  CatalogKindInfo,
  CatalogPageFile,
  CatalogRow,
  CatalogWardrobe,
  CatalogWardrobeCounts,
  SearchDoc,
} from '../../shared/types.ts';
import { OUTFIT_FIELD } from '../../shared/types.ts';
import { Files } from '../files.ts';
import { catalogPicturesBase, namesWithRenders, pictureMask, withRenderPictures } from './catalog-pictures.ts';
import type { Json } from './context.ts';

/** 00 to ff: the shards of a kind's files by the first two hex digits of a hash. */
const HEX_PREFIXES = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'));

const readJson = (files: Files, path: string): Json => JSON.parse(files.read(path));

/** The fields a list shows of an entry: the page files' and the search API's rows. */
export function catalogRow(entry: CatalogEntry): CatalogRow {
  const row: CatalogRow = { name: entry.name, hash: entry.hash };
  if (entry.joaat) row.joaat = entry.joaat;
  if (entry.display_name) row.display_name = entry.display_name;
  if (entry.class) row.class = entry.class;
  if (entry.character) row.character = entry.character;
  if (entry.image) row.image = entry.image;
  if (entry.swatch) row.swatch = entry.swatch;
  return row;
}

/**
 * A kind's details (`<kind>-details.jsonl`, one line an entry: `{slug, field: value…}`): fields
 * only an entry's own page shows, such as a ped's wardrobe. catalog.json keeps a summary of each
 * (for the lists and the API); the entry shards get the details in its place.
 */
export function readCatalogDetails(directory: string, kind: string, files = new Files()): Map<string, Record<string, unknown>> {
  const text = files.text(join(directory, `${kind}-details.jsonl`));
  const details = new Map<string, Record<string, unknown>>();
  if (text === null) return details;
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const { slug, ...fields } = JSON.parse(line) as { slug: string } & Record<string, unknown>;
    details.set(slug, fields);
  }
  return details;
}

/** The entries as their pages show them: each detail in place of its summary, a summary with no detail left out. */
function withDetails(entries: CatalogEntry[], details: Map<string, Record<string, unknown>>): CatalogEntry[] {
  if (!details.size) return entries;
  const fields = new Set([...details.values()].flatMap((detail) => Object.keys(detail)));
  return entries.map((entry) => {
    const full: Record<string, unknown> = { ...entry };
    const own = details.get(entry.name ?? entry.hash);
    for (const field of fields) {
      if (own && field in own) full[field] = own[field];
      else delete full[field];
    }
    return full as unknown as CatalogEntry;
  });
}

/** How many entries have a wardrobe, their outfits and the pieces those hold. */
function wardrobeCounts(entries: CatalogEntry[]): CatalogWardrobeCounts | undefined {
  const all = entries.map((entry) => entry.wardrobe).filter((wardrobe): wardrobe is CatalogWardrobe => !!wardrobe && Array.isArray(wardrobe.outfits));
  if (!all.length) return undefined;
  return {
    peds: all.length,
    outfits: all.reduce((total, wardrobe) => total + wardrobe.outfits.length, 0),
    named: all.reduce((total, wardrobe) => total + wardrobe.outfits.filter((outfit) => outfit[OUTFIT_FIELD.name]).length, 0),
    pieces: all.reduce((total, wardrobe) => total + wardrobe.outfits.reduce((pieceTotal, outfit) => pieceTotal + outfit[OUTFIT_FIELD.pieces].length, 0), 0),
  };
}

/** Each value of a field and how many entries have it, most common first. */
function counts(values: (string | undefined)[]): CatalogCount[] {
  const map = new Map<string, number>();
  for (const value of values) if (value) map.set(value, (map.get(value) ?? 0) + 1);
  return [...map].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || (a.value < b.value ? -1 : 1));
}

type KindInfo = Omit<CatalogKindInfo, keyof CatalogKindSpec | 'count' | 'pages' | 'group'>;
type Put = (name: string, value: unknown) => void;
interface Listed {
  items: CatalogItem[];
  info: KindInfo;
  /** A names kind with renders: whether the item at an index has one. */
  hasPicture?: (index: number) => boolean;
}

/** The marks after a dictionary's clips in a names file. */
const IN_SCRIPTS_MARK = '*';
const MORE_CLIPS_MARK = '+';

/** A dictionaries file's line: its name, a tab, its clips, a tab, its marks; empty fields at the end left out. */
function dictionaryLine(line: string): CatalogDictionaryRow {
  const [name = '', clips = '', marks = ''] = line.split('\t');
  const row: CatalogDictionaryRow = { name, clips: clips.split(' ').filter(Boolean) };
  if (marks.includes(IN_SCRIPTS_MARK)) row.scripts = true;
  if (marks.includes(MORE_CLIPS_MARK)) row.more = true;
  return row;
}

/** A kind of dictionaries: their rows, and a lookup file per JOAAT prefix to the whole row (they have no model key). */
function dictionariesKind(lines: string[], put: Put): Listed {
  const dictionaries = lines.map(dictionaryLine);
  const byJoaat = new Map<string, Record<string, CatalogDictionaryRow>>();
  for (const row of dictionaries) {
    const hash = joaat(row.name);
    const prefix = hashShard(hash);
    if (!byJoaat.has(prefix)) byJoaat.set(prefix, {});
    byJoaat.get(prefix)![hash] = row;
  }
  for (const prefix of HEX_PREFIXES) {
    put(`k/${prefix}.json`, {});
    put(`j/${prefix}.json`, byJoaat.get(prefix) ?? {});
  }
  return { items: dictionaries, info: { named: dictionaries.length, images: 0, entries: 'none', classes: [], characters: [] } };
}

/** A names kind (`<kind>.txt`): the names, and a lookup file per hash prefix for each kind of key. */
function namesKind(files: Files, directory: string, kind: string, put: Put, picturesBase: string | null): Listed {
  const list = files
    .read(join(directory, `${kind}.txt`))
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  // A file whose lines carry clips after a tab is a kind of dictionaries.
  if (list.some((line) => line.includes('\t'))) return dictionariesKind(list, put);
  // Keys are hashes of the names, worked out in the browser; the few that are not are kept.
  const odd: Record<string, [string, string | null]> = files.exists(join(directory, `${kind}-keys.json`)) ? readJson(files, join(directory, `${kind}-keys.json`)) : {};
  const byKey = new Map<string, Record<string, string>>();
  const byJoaat = new Map<string, Record<string, string>>();
  const add = (map: Map<string, Record<string, string>>, hash: string, name: string) => {
    const prefix = hashShard(hash);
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
  const info: KindInfo = { named: list.length, images: 0, entries: 'none', classes: [], characters: [] };
  const pictures = join(directory, `${kind}-pictures.json`);
  if (!picturesBase || !files.exists(pictures)) return { items, info };
  const hasPicture = namesWithRenders(readJson(files, pictures), kind, list.length);
  return { items, info: { ...info, images: list.filter((_, index) => hasPicture(index)).length, pictures: `${picturesBase}/${kind}` }, hasPicture };
}

/** An entries kind (a list in catalog.json): its rows, its entries in shards; its addresses and search documents. */
function entriesKind(files: Files, directory: string, kind: string, entries: CatalogEntry[], spec: CatalogKindSpec, put: Put, urls: string[], searchDocs: SearchDoc[]): Listed {
  const full = withDetails(entries, readCatalogDetails(directory, kind, files));
  const shards = new Map<string, CatalogEntry[]>();
  for (const entry of full) {
    const shard = catalogShard(entries.length, joaat(entry.name ?? entry.hash));
    if (!shards.has(shard)) shards.set(shard, []);
    shards.get(shard)!.push(entry);
  }
  if (shards.has('all')) put('e/all.json', shards.get('all'));
  else for (const prefix of HEX_PREFIXES) put(`e/${prefix}.json`, shards.get(prefix) ?? []);
  const info: KindInfo = {
    named: entries.filter((entry) => entry.name).length,
    images: entries.filter((entry) => entry.image).length,
    entries: shards.has('all') ? 'all' : 'shards',
    classes: counts(entries.map((entry) => entry.class)),
    characters: counts(entries.map((entry) => entry.character)),
  };
  const wardrobes = wardrobeCounts(full);
  if (wardrobes) info.wardrobes = wardrobes;
  urls.push(`/catalog/${kind}`);
  if (spec.search) {
    for (const entry of entries) {
      const slug = catalogSlug(entry);
      urls.push(`/catalog/${kind}/${slug}`);
      searchDocs.push({
        t: entry.display_name || entry.name || entry.hash,
        u: `/catalog/${kind}/${slug}`,
        k: spec.singular,
        s: [entry.display_name ? entry.name : null, entry.class].filter(Boolean).join(' · '),
        x: [entry.hash, entry.joaat].filter(Boolean).join(' '),
      });
    }
  }
  return { items: entries.map(catalogRow), info };
}

/** The kinds present, the known ones in their order, then the rest by name. */
function presentKinds(files: Files, directory: string, data: Json) {
  const lists = Object.keys(data).filter((key) => Array.isArray(data[key]));
  const names = files
    .list(directory)
    .map((fileEntry) => fileEntry.name)
    .filter((fileName) => fileName.endsWith('.txt'))
    .map((fileName) => fileName.slice(0, -'.txt'.length));
  const order = CATALOG_KIND_SPECS.map((spec) => spec.kind);
  const rank = (kind: string) => (order.includes(kind) ? order.indexOf(kind) : order.length);
  return { names, present: [...new Set([...lists, ...names])].sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1)) };
}

/**
 * The catalog's kinds, from catalog.json's lists and the names files (`<kind>.txt`) beside it,
 * in the order the data has them (scripts/sync-docs.py sorts them): a group of files each.
 */
export function generateCatalog(
  directory: string,
  urls: string[],
  searchDocs: SearchDoc[],
  files = new Files(),
  picturesBase = catalogPicturesBase(),
): { catalog: CatalogInfo | null; groups: Map<string, Map<string, string>> } {
  const groups = new Map<string, Map<string, string>>();
  if (!files.exists(join(directory, 'catalog.json'))) return { catalog: null, groups };
  const data: Json = readJson(files, join(directory, 'catalog.json'));
  const { names, present } = presentKinds(files, directory, data);

  const kinds: CatalogKindInfo[] = [];
  for (const kind of present) {
    const fromNames = names.includes(kind);
    const known = catalogKindSpec(kind);
    // A names file is a names kind, whatever its spec says.
    const spec: CatalogKindSpec = fromNames && known.rows !== 'names' ? { ...known, rows: 'names', pageSize: CATALOG_NAMES_PAGE } : known;
    const group = new Map<string, string>();
    const put: Put = (name, value) => group.set(name, JSON.stringify(value));
    if (!fromNames && !(data[kind] as CatalogEntry[]).length) continue;
    const { items, info, hasPicture }: Listed = fromNames ? namesKind(files, directory, kind, put, picturesBase) : entriesKind(files, directory, kind, withRenderPictures(data[kind], picturesBase), spec, put, urls, searchDocs);
    if (!items.length) continue;
    if (fromNames) urls.push(`/catalog/${kind}`);
    const pages = Math.ceil(items.length / spec.pageSize);
    for (let pageNumber = 1; pageNumber <= pages; pageNumber++) {
      const from = (pageNumber - 1) * spec.pageSize;
      const page: CatalogPageFile = { items: items.slice(from, from + spec.pageSize) };
      const mask = hasPicture && pictureMask(from, from + page.items.length, hasPicture);
      if (mask) page.pictures = mask;
      put(`p/${pageNumber}.json`, page);
    }
    const name = `catalog-${kind}`;
    groups.set(name, group);
    kinds.push({ ...spec, ...info, count: items.length, pages, group: name });
  }
  return { catalog: { gameBuild: data.game_build ?? '', kinds }, groups };
}
