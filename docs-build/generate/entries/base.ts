// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** What every reference entry has, before its kind adds its own. */
import type { RefEntry } from '../../../shared/types.ts';
import type { Json } from '../context.ts';
import type { ReferenceHtml } from '../types-html.ts';

export function baseEntry(html: ReferenceHtml, apiEntry: Json, kind: string): RefEntry {
  return {
    id: apiEntry.id,
    kind,
    name: apiEntry.name ?? apiEntry.object,
    summary: html.md(apiEntry.summary, true),
    description: html.md(apiEntry.description),
    sides: [],
    group: '',
    params: [],
    returns: [],
    fields: [],
    examples: [],
    facts: [],
    see: html.see(apiEntry),
    since: apiEntry.since ?? null,
  };
}

/** "At once" or "On the next start", for commands and settings. */
export const takesEffect = (live: boolean): [string, string] => ['Takes effect', live ? 'At once, while the server runs' : 'On the next start'];
