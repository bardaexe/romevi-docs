// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The game catalog: a group of files per kind, and the API's search over everything. */
import { api } from '@/lib/api';
import { catalogShard, SHARD_DIGITS } from '@shared/catalog-kinds';
import { joaat } from '@shared/hashes';
import type { CatalogDictionaryRow, CatalogEntry, CatalogKindInfo, CatalogPage, CatalogPageFile, DocsManifest } from '@shared/types';
import { manifest } from './files';

export function catalogKind(kind: string): CatalogKindInfo | undefined {
  return manifest.catalog?.kinds.find((kindInfo) => kindInfo.kind === kind);
}

/** The address of a file of a kind's group: `p/3.json`, `e/all.json`. */
export function catalogFileUrl(info: CatalogKindInfo, path: string) {
  const base = (manifest as DocsManifest).groups[info.group];
  if (!base) throw new Error(`No catalog data for ${info.kind}`);
  return `${base}/${path}`;
}

export function catalogPageUrl(info: CatalogKindInfo, pageNumber: number) {
  return catalogFileUrl(info, `p/${pageNumber}.json`);
}

async function fetchCatalogFile<T>(info: CatalogKindInfo, path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(catalogFileUrl(info, path), { signal });
  if (!response.ok) throw new Error(`Loading ${info.title.toLowerCase()} failed (${response.status})`);
  return (await response.json()) as T;
}

/** Page `n` of a kind, unfiltered: a static file. */
export async function fetchCatalogPage(info: CatalogKindInfo, pageNumber: number, signal?: AbortSignal): Promise<CatalogPage> {
  const file = await fetchCatalogFile<CatalogPageFile>(info, `p/${pageNumber}.json`, signal);
  return { items: file.items, pictures: file.pictures ?? '', total: info.count, page: pageNumber, pages: info.pages };
}

/** Names a digit of a page's picture mask stands for. */
const MASK_DIGIT_NAMES = 4;

/** The picture of a names kind's item: by the page's mask, or without one (a search) an address to try. */
export function namePicture(info: CatalogKindInfo, name: string, index: number, mask: string | undefined): string | undefined {
  if (!info.pictures) return undefined;
  if (mask !== undefined && !((Number.parseInt(mask[Math.floor(index / MASK_DIGIT_NAMES)] ?? '0', 16) >> (index % MASK_DIGIT_NAMES)) & 1)) return undefined;
  return `${info.pictures}/${encodeURIComponent(name)}.webp`;
}

/** An entry in full, by its slug (its name, or its key when it has none), from its shard. */
export async function fetchCatalogEntry(info: CatalogKindInfo, slug: string): Promise<CatalogEntry | null> {
  if (info.entries === 'none') return null;
  const list = await fetchCatalogFile<CatalogEntry[]>(info, `e/${catalogShard(info.count, joaat(slug))}.json`);
  const found = list.find((entry) => (entry.name ?? entry.hash) === slug);
  if (found || !NAME_HASH.test(slug)) return found ?? null;
  // The address of an entry before its name was known: it is in its hash's own shard now.
  const hash = `0x${slug.slice('0x'.length).toUpperCase()}`;
  const named = await fetchCatalogFile<CatalogEntry[]>(info, `e/${catalogShard(info.count, hash)}.json`);
  return named.find((entry) => entry.hash === hash) ?? null;
}

/** A 32-bit name hash as an address has it. */
const NAME_HASH = /^0x[0-9a-f]{8}$/i;

/** What narrows a list: a query and the filters; empty strings when unset. */
export interface CatalogFilters {
  q: string;
  class: string;
  character: string;
  pictures: boolean;
}

export function isFiltered(filters: CatalogFilters) {
  return !!(filters.q.trim() || filters.class || filters.character || filters.pictures);
}

/** The search API's address for a page of a filtered list. */
export function catalogSearchPath(info: CatalogKindInfo, filters: CatalogFilters, page: number) {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.class) params.set('class', filters.class);
  if (filters.character) params.set('character', filters.character);
  if (filters.pictures) params.set('pictures', '1');
  params.set('page', String(page));
  params.set('size', String(info.pageSize));
  return `/catalog/${encodeURIComponent(info.kind)}?${params}`;
}

/** Page `page` of a filtered list, searched by the API over the whole kind. */
export function searchCatalog(info: CatalogKindInfo, filters: CatalogFilters, page: number, signal?: AbortSignal): Promise<CatalogPage> {
  return api.get<CatalogPage>(catalogSearchPath(info, filters, page), signal);
}

/** Hex digits of a 64-bit model key; a JOAAT has 8. */
const MODEL_KEY_DIGITS = 16;

/**
 * A kind of names alone (objects, animations): an exact key's lookup (`0x` and 8 or 16 hex digits),
 * from its static lookup files: the name (a dictionary's row), or null. Undefined when the query
 * is not a key or the kind has no lookups (a kind of full entries, whose search the API does).
 */
export async function lookupCatalogKey(info: CatalogKindInfo, query: string, signal?: AbortSignal): Promise<string | CatalogDictionaryRow | null | undefined> {
  const match = /^0x([0-9a-f]{8}|[0-9a-f]{16})$/i.exec(query.trim());
  if (!match || info.entries !== 'none') return undefined;
  const hex = match[1]!.toUpperCase();
  const path = `${hex.length === MODEL_KEY_DIGITS ? 'k' : 'j'}/${hex.slice(0, SHARD_DIGITS).toLowerCase()}.json`;
  const response = await fetch(catalogFileUrl(info, path), { signal });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Loading ${info.title.toLowerCase()} failed (${response.status})`);
  const map = (await response.json()) as Record<string, string | CatalogDictionaryRow>;
  return map[`0x${hex}`] ?? null;
}
