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
function signature(apiClass: Json, apiMember: Json, kind: string): string {
  const owner = kind === 'page' ? PAGE_OBJECT_CLASS : apiClass.name;
  if (kind === 'property' || (kind === 'page' && apiMember.kind === 'property')) {
    const holder = kind === 'page' || apiClass.kind === 'group' ? owner : instanceOf(owner);
    return `${holder}.${apiMember.name}: ${apiMember.type}`;
  }
  if (kind === 'method') return `${instanceOf(owner)}:${apiMember.name}(${argList(apiMember.params)})${arrow(apiMember.returns)}`;
  if (kind === 'hook') {
    const before = apiMember.params.length ? `${argList(apiMember.params)}, ` : '';
    return `${owner}.${apiMember.name}(${before}function(${apiMember.args.map((argument: Json) => argument.name).join(', ')}) end)`;
  }
  if (kind === 'call') return `${owner}(${argList(apiMember.params)})${arrow(apiMember.returns)}`;
  if (kind === 'page') return `${owner}.${apiMember.name}(${argList(apiMember.params ?? [])})${apiMember.type && apiMember.type !== 'void' ? ` → ${apiMember.type}` : ''}`;
  return `${owner}.${apiMember.name}(${argList(apiMember.params)})${arrow(apiMember.returns)}`;
}

/** What a member's entry lists under "Returns". */
function memberReturns(html: ReferenceHtml, apiMember: Json, kind: string) {
  if (kind === 'page') return apiMember.kind === 'function' && apiMember.type && apiMember.type !== 'void' ? [{ type: html.typeHtml(apiMember.type), doc: '' }] : [];
  return kind === 'property' ? [] : html.returns(apiMember.returns);
}

export function member(html: ReferenceHtml, uses: Uses, apiClass: Json, apiMember: Json, kind: string): Member {
  const side = apiMember.id.includes('@') ? apiMember.id.slice(apiMember.id.indexOf('@') + 1) : null;
  const reasons: string[] = apiMember.reasons ?? [];
  uses.noteReasons(apiMember.id, reasons);
  uses.noteTypes(apiMember.id, [apiMember.type, ...(apiMember.params ?? []).map((parameter: Json) => parameter.type), ...(apiMember.args ?? []).map((argument: Json) => argument.type), ...(apiMember.returns ?? []).map((returnValue: Json) => returnValue.type)]);
  return {
    id: apiMember.id,
    kind,
    name: apiMember.name,
    anchor: kind === 'call' ? 'call' : memberAnchor(kind, apiMember.name, side),
    sides: apiMember.sides ?? apiClass.sides ?? [],
    signature: signature(apiClass, apiMember, kind),
    summary: html.md(apiMember.summary, true),
    description: html.md(apiMember.description),
    params: (apiMember.params ?? []).map(html.param),
    args: (apiMember.args ?? []).map(html.param),
    returns: memberReturns(html, apiMember, kind),
    reasons,
    waits: !!apiMember.waits,
    asks: !!apiMember.asks,
    examples: html.examples(apiMember.examples),
    see: html.see(apiMember),
    since: apiMember.since ?? null,
  };
}
