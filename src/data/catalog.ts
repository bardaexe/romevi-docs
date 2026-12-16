// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The game catalog: a group of files per kind, and the API's search over everything. */
import { api } from '@/lib/api';
import { catalogShard } from '@shared/catalog-kinds';
import { joaat } from '@shared/hashes';
import type { CatalogEntry, CatalogKindInfo, CatalogPage, CatalogPageFile, DocsManifest } from '@shared/types';
import { manifest } from './files';

export function catalogKind(kind: string): CatalogKindInfo | undefined {
  return manifest.catalog?.kinds.find((k) => k.kind === kind);
}

/** The address of a file of a kind's group: `p/3.json`, `e/all.json`. */
export function catalogFileUrl(info: CatalogKindInfo, path: string) {
  const base = (manifest as DocsManifest).groups[info.group];
  if (!base) throw new Error(`No catalog data for ${info.kind}`);
  return `${base}/${path}`;
}

export function catalogPageUrl(info: CatalogKindInfo, n: number) {
  return catalogFileUrl(info, `p/${n}.json`);
}

async function fetchCatalogFile<T>(info: CatalogKindInfo, path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(catalogFileUrl(info, path), { signal });
  if (!response.ok) throw new Error(`Loading ${info.title.toLowerCase()} failed (${response.status})`);
  return (await response.json()) as T;
}

/** Page `n` of a kind, unfiltered: a static file. */
export async function fetchCatalogPage(info: CatalogKindInfo, n: number, signal?: AbortSignal): Promise<CatalogPage> {
  const file = await fetchCatalogFile<CatalogPageFile>(info, `p/${n}.json`, signal);
  return { items: file.items, total: info.count, page: n, pages: info.pages };
}

/** An entry in full, by its slug (its name, or its key when it has none), from its shard. */
export async function fetchCatalogEntry(info: CatalogKindInfo, slug: string): Promise<CatalogEntry | null> {
  if (info.entries === 'none') return null;
  const list = await fetchCatalogFile<CatalogEntry[]>(info, `e/${catalogShard(info.count, joaat(slug))}.json`);
  return list.find((e) => (e.name ?? e.hash) === slug) ?? null;
}

/** What narrows a list: a query and the filters; empty strings when unset. */
export interface CatalogFilters {
  q: string;
  class: string;
  character: string;
  pictures: boolean;
}

export function isFiltered(f: CatalogFilters) {
  return !!(f.q.trim() || f.class || f.character || f.pictures);
}

/** The search API's address for a page of a filtered list. */
export function catalogSearchPath(info: CatalogKindInfo, f: CatalogFilters, page: number) {
  const params = new URLSearchParams();
  if (f.q.trim()) params.set('q', f.q.trim());
  if (f.class) params.set('class', f.class);
  if (f.character) params.set('character', f.character);
  if (f.pictures) params.set('pictures', '1');
  params.set('page', String(page));
  params.set('size', String(info.pageSize));
  return `/catalog/${encodeURIComponent(info.kind)}?${params}`;
}

/** Page `page` of a filtered list, searched by the API over the whole kind. */
export function searchCatalog(info: CatalogKindInfo, f: CatalogFilters, page: number, signal?: AbortSignal): Promise<CatalogPage> {
  return api.get<CatalogPage>(catalogSearchPath(info, f, page), signal);
}

/**
 * A kind of names alone (objects): an exact key's lookup (`0x` and 8 or 16 hex digits), from its
 * static lookup files: the name, or null. Undefined when the query is not a key or the kind has
 * no lookups (a kind of full entries, whose search the API does).
 */
export async function lookupCatalogKey(info: CatalogKindInfo, query: string, signal?: AbortSignal): Promise<string | null | undefined> {
  const m = /^0x([0-9a-f]{8}|[0-9a-f]{16})$/i.exec(query.trim());
  if (!m || info.entries !== 'none') return undefined;
  const hex = m[1]!.toUpperCase();
  const path = `${hex.length === 16 ? 'k' : 'j'}/${hex.slice(0, 2).toLowerCase()}.json`;
  const response = await fetch(catalogFileUrl(info, path), { signal });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Loading ${info.title.toLowerCase()} failed (${response.status})`);
  const map = (await response.json()) as Record<string, string>;
  return map[`0x${hex}`] ?? null;
}
