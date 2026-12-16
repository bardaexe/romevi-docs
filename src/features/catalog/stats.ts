// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** An entry's stats as rows, and where their values link. */

import { encodeName } from '@shared/names';
import type { CatalogEntry } from '@shared/types';

/** Stats as rows: nested ones as `Outer › Inner`; a list as its values. */
export function flatten(value: unknown, prefix = ''): [string, string[]][] {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => flatten(child, prefix ? `${prefix} › ${key}` : key));
  }
  return [[prefix, Array.isArray(value) ? value.map(String) : [String(value)]]];
}

/** Where a stat's values link: an address per value, or none. */
export function statLinks(entry: CatalogEntry, key: string, count: number): (string | null)[] {
  const raw = entry.links?.[key];
  const list = raw === undefined ? [] : Array.isArray(raw) ? raw : [raw];
  return Array.from({ length: count }, (_, i) => {
    const to = list[i];
    if (!to) return null;
    const [kind, rest = ''] = to.split(/\/(.*)/s);
    if (!rest && to.includes('?')) return `/catalog/${to}`;
    return `/catalog/${kind}/${encodeName(rest)}`;
  });
}
