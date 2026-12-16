// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Lua globals: Lua's own names whose behaviour ROME VI defines. */
import type { RefEntry } from '../../../shared/types.ts';
import type { Json } from '../context.ts';
import { argList, arrow, type ReferenceHtml } from '../types-html.ts';
import { baseEntry } from './base.ts';

export function globalEntries(html: ReferenceHtml, globals: Json[]): RefEntry[] {
  return globals.map((g) => {
    const r = baseEntry(html, g, 'global');
    r.group = 'Lua globals';
    r.sides = g.sides;
    r.params = g.params.map(html.param);
    r.returns = html.returns(g.returns);
    r.examples = html.examples(g.examples);
    r.signature = `${g.name}(${argList(g.params)})${arrow(g.returns)}`;
    return r;
  });
}
