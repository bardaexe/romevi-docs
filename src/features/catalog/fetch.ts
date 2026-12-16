// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Where a page of a kind comes from: its static file, the API's search, or a key's lookup file. */

import { fetchCatalogPage, lookupCatalogKey, searchCatalog, type CatalogFilters } from '@/data/catalog';
import type { CatalogKindInfo, CatalogPage } from '@shared/types';

/** The query cache's key of a page: by kind, by where it comes from, by what narrows it. */
export function catalogQueryKey(kind: string, filters: CatalogFilters | null, page: number) {
  return filters ? ['catalog', kind, 'search', filters.q.trim(), filters.class, filters.character, filters.pictures, page] : ['catalog', kind, 'pages', page];
}

/** Loads a page: a static file without filters, the API with them (a names kind's exact key from its lookup files). */
export async function loadCatalogPage(info: CatalogKindInfo, filters: CatalogFilters | null, page: number, signal?: AbortSignal): Promise<CatalogPage> {
  if (!filters) return fetchCatalogPage(info, page, signal);
  if (!filters.class && !filters.character && !filters.pictures) {
    const name = await lookupCatalogKey(info, filters.q, signal);
    if (name !== undefined) return { items: name && page === 1 ? [name] : [], total: name ? 1 : 0, page, pages: name ? 1 : 0 };
  }
  return searchCatalog(info, filters, page, signal);
}
