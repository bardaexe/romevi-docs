// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The catalog's data, started when its route is matched (see prefetch.ts). */
import { catalogKind, fetchCatalogEntry, isFiltered } from '@/data/catalog';
import { catalogQueryKey, loadCatalogPage } from '@/features/catalog/fetch';
import { readListState } from '@/features/catalog/state';
import { queryClient } from './query-client';

/** The page of a kind's list its address asks for. One with a search or a filter waits for the page itself. */
export function prefetchCatalogKind(kind: string, address: string) {
  const info = catalogKind(kind);
  const { page, filters } = readListState(new URL(address).searchParams);
  if (!info || isFiltered(filters)) return;
  const shown = Math.min(page, info.pages);
  void queryClient.prefetchQuery({ queryKey: catalogQueryKey(kind, null, shown), queryFn: ({ signal }) => loadCatalogPage(info, null, shown, signal), staleTime: Infinity });
}

export function prefetchCatalogEntry(kind: string, name: string) {
  const info = catalogKind(kind);
  if (info && info.entries !== 'none') void queryClient.prefetchQuery({ queryKey: ['catalog-entry', kind, name], queryFn: () => fetchCatalogEntry(info, name), staleTime: Infinity });
}
