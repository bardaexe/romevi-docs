// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** What every reference entry has, before its kind adds its own. */
import type { RefEntry } from '../../../shared/types.ts';
import type { Json } from '../context.ts';
import type { ReferenceHtml } from '../types-html.ts';

export function baseEntry(html: ReferenceHtml, e: Json, kind: string): RefEntry {
  return {
    id: e.id,
    kind,
    name: e.name ?? e.object,
    summary: html.md(e.summary, true),
    description: html.md(e.description),
    sides: [],
    group: '',
    params: [],
    returns: [],
    fields: [],
    examples: [],
    facts: [],
    see: html.see(e),
    since: e.since ?? null,
  };
}

/** "At once" or "On the next start", for commands and settings. */
export const takesEffect = (live: boolean): [string, string] => ['Takes effect', live ? 'At once, while the server runs' : 'On the next start'];
