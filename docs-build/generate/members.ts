// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** One member of a class (a property, function, method, hook, call or the page's own), as its page shows it. */
import { instanceOf } from '../../shared/instance-names.ts';
import { memberAnchor, PAGE_OBJECT_CLASS } from '../../shared/names.ts';
import type { Member } from '../../shared/types.ts';
import type { Json } from './context.ts';
import { argList, arrow, type ReferenceHtml } from './types-html.ts';
import type { Uses } from './uses.ts';

/** The line a member's entry starts with: `player:GetHealth() → number`, `Player.OnDied(function(player, death) end)`. */
function signature(c: Json, m: Json, kind: string): string {
  const owner = kind === 'page' ? PAGE_OBJECT_CLASS : c.name;
  if (kind === 'property' || (kind === 'page' && m.kind === 'property')) {
    const holder = kind === 'page' || c.kind === 'group' ? owner : instanceOf(owner);
    return `${holder}.${m.name}: ${m.type}`;
  }
  if (kind === 'method') return `${instanceOf(owner)}:${m.name}(${argList(m.params)})${arrow(m.returns)}`;
  if (kind === 'hook') {
    const before = m.params.length ? `${argList(m.params)}, ` : '';
    return `${owner}.${m.name}(${before}function(${m.args.map((a: Json) => a.name).join(', ')}) end)`;
  }
  if (kind === 'call') return `${owner}(${argList(m.params)})${arrow(m.returns)}`;
  if (kind === 'page') return `${owner}.${m.name}(${argList(m.params ?? [])})${m.type && m.type !== 'void' ? ` → ${m.type}` : ''}`;
  return `${owner}.${m.name}(${argList(m.params)})${arrow(m.returns)}`;
}

/** What a member's entry lists under "Returns". */
function memberReturns(html: ReferenceHtml, m: Json, kind: string) {
  if (kind === 'page') return m.kind === 'function' && m.type && m.type !== 'void' ? [{ type: html.typeHtml(m.type), doc: '' }] : [];
  return kind === 'property' ? [] : html.returns(m.returns);
}

export function member(html: ReferenceHtml, uses: Uses, c: Json, m: Json, kind: string): Member {
  const side = m.id.includes('@') ? m.id.slice(m.id.indexOf('@') + 1) : null;
  const reasons: string[] = m.reasons ?? [];
  uses.noteReasons(m.id, reasons);
  uses.noteTypes(m.id, [m.type, ...(m.params ?? []).map((p: Json) => p.type), ...(m.args ?? []).map((p: Json) => p.type), ...(m.returns ?? []).map((x: Json) => x.type)]);
  return {
    id: m.id,
    kind,
    name: m.name,
    anchor: kind === 'call' ? 'call' : memberAnchor(kind, m.name, side),
    sides: m.sides ?? c.sides ?? [],
    signature: signature(c, m, kind),
    summary: html.md(m.summary, true),
    description: html.md(m.description),
    params: (m.params ?? []).map(html.param),
    args: (m.args ?? []).map(html.param),
    returns: memberReturns(html, m, kind),
    reasons,
    waits: !!m.waits,
    asks: !!m.asks,
    examples: html.examples(m.examples),
    see: html.see(m),
    since: m.since ?? null,
  };
}
