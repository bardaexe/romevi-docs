// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Tables: plain tables with named fields. Their fields' types count as uses of other tables. */
import type { RefEntry } from '../../../shared/types.ts';
import type { Json } from '../context.ts';
import type { ReferenceHtml } from '../types-html.ts';
import type { Uses } from '../uses.ts';
import { baseEntry } from './base.ts';

export function shapeEntries(html: ReferenceHtml, uses: Uses, shapes: Json[]): RefEntry[] {
  return shapes.map((shape) => {
    const entry = baseEntry(html, shape, 'shape');
    entry.group = 'Tables';
    entry.fields = shape.fields.map(html.param);
    uses.noteTypes(shape.id, shape.fields.map((field: Json) => field.type));
    return entry;
  });
}

/** "Used by" on each table's page: the members and tables whose types name it. */
export function addUsedBy(html: ReferenceHtml, uses: Uses, entries: RefEntry[]) {
  for (const entry of entries) {
    const users = [...(uses.shapes.get(entry.name) ?? [])].filter((id) => id !== entry.id).sort();
    if (users.length) entry.facts.push(['Used by', users.map(html.refLink).join(', ')]);
  }
}
