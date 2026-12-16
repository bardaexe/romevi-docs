// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * A catalog list's state lives in its address: `?page=N` (left out for page 1), `q`, `class`,
 * `character`, `pictures=1`. Changing the query or a filter drops the page; the page changes
 * alone.
 */
import type { CatalogFilters } from '@/data/catalog';

/** The longest search a catalog list or wardrobe takes. */
export const QUERY_MAX_LENGTH = 64;

export const FILTER_KEYS = ['q', 'class', 'character', 'pictures'] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];

export interface ListState {
  page: number;
  filters: CatalogFilters;
}

/** The page asked for: a whole number from 1, else 1. */
export function readPage(value: string | null) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
}

export function readListState(params: URLSearchParams): ListState {
  return {
    page: readPage(params.get('page')),
    filters: {
      q: params.get('q') ?? '',
      class: params.get('class') ?? '',
      character: params.get('character') ?? '',
      pictures: params.get('pictures') === '1',
    },
  };
}

/** The address's parameters for state, the order fixed so equal states read the same. */
export function writeListState({ page, filters }: ListState): URLSearchParams {
  const nextParams = new URLSearchParams();
  if (filters.q) nextParams.set('q', filters.q);
  if (filters.class) nextParams.set('class', filters.class);
  if (filters.character) nextParams.set('character', filters.character);
  if (filters.pictures) nextParams.set('pictures', '1');
  if (page > 1) nextParams.set('page', String(page));
  return nextParams;
}

/** The parameters with page `n`; anything else in them stays. */
export function withPage(params: URLSearchParams, pageNumber: number): URLSearchParams {
  const nextParams = new URLSearchParams(params);
  if (pageNumber > 1) nextParams.set('page', String(pageNumber));
  else nextParams.delete('page');
  return nextParams;
}

/** The parameters with a filter changed (empty or false clears it), back on page 1. */
export function withFilter(params: URLSearchParams, key: FilterKey, value: string | boolean): URLSearchParams {
  const nextParams = new URLSearchParams(params);
  const text = typeof value === 'boolean' ? (value ? '1' : '') : value;
  if (text) nextParams.set(key, text);
  else nextParams.delete(key);
  nextParams.delete('page');
  return nextParams;
}

/** A link's address for page `n`: `?q=chair&page=3`, `?` alone for page 1 unfiltered. */
export function pageSearch(params: URLSearchParams, pageNumber: number) {
  return `?${withPage(params, pageNumber)}`;
}
