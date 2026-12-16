// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Reasons: the words a method gives after `false`, each with the members that give it. */
import type { RefEntry } from '../../../shared/types.ts';
import type { Json } from '../context.ts';
import type { ReferenceHtml } from '../types-html.ts';
import type { Uses } from '../uses.ts';
import { baseEntry } from './base.ts';

export function reasonEntries(html: ReferenceHtml, uses: Uses, reasons: Json[]): RefEntry[] {
  return reasons.map((reason) => {
    const entry = baseEntry(html, reason, 'reason');
    entry.group = 'Reasons';
    entry.signature = `false, '${reason.name}'`;
    const givers = uses.reasons.get(reason.name) ?? [];
    if (givers.length) entry.facts.push(['Given by', givers.map(html.refLink).join(', ')]);
    return entry;
  });
}
