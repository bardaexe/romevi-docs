// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Lua globals: Lua's own names whose behaviour ROME VI defines. */
import type { RefEntry } from '../../../shared/types.ts';
import type { Json } from '../context.ts';
import { argList, arrow, type ReferenceHtml } from '../types-html.ts';
import { baseEntry } from './base.ts';

export function globalEntries(html: ReferenceHtml, globals: Json[]): RefEntry[] {
  return globals.map((luaGlobal) => {
    const entry = baseEntry(html, luaGlobal, 'global');
    entry.group = 'Lua globals';
    entry.sides = luaGlobal.sides;
    entry.params = luaGlobal.params.map(html.param);
    entry.returns = html.returns(luaGlobal.returns);
    entry.examples = html.examples(luaGlobal.examples);
    entry.signature = `${luaGlobal.name}(${argList(luaGlobal.params)})${arrow(luaGlobal.returns)}`;
    return entry;
  });
}
