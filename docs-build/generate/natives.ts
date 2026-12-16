// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The game's natives: a compact index for the list and search, then each domain in full. */
import type { Native, NativesIndex } from '../../shared/types.ts';
import { NATIVE_DOCUMENTED, NATIVE_EXAMPLES, NATIVE_REFUSED } from '../../shared/types.ts';
import type { Context, Json } from './context.ts';
import type { ReferenceHtml } from './types-html.ts';

/** A value's place in a list of distinct values, added at the end when new. */
function indexOf(list: string[], v: string) {
  let i = list.indexOf(v);
  if (i < 0) i = list.push(v) - 1;
  return i;
}

function native(html: ReferenceHtml, n: Json): Native {
  return {
    name: n.name,
    domain: n.domain,
    hash: n.hash,
    params: n.params,
    returns: n.returns,
    confidence: n.confidence,
    aliases: n.aliases,
    refused: n.refused,
    documented: n.fully_documented,
    examples: html.examples(n.examples),
  };
}

/** Writes natives-index.json and natives/<Domain>.json; returns how many domains there are. */
export function writeNatives(ctx: Context, html: ReferenceHtml): number {
  const domains: string[] = [];
  const confidences: string[] = [];
  const rows: NativesIndex['rows'] = [];
  const byDomain = new Map<string, Native[]>();
  for (const n of ctx.api.natives.entries) {
    const flags = (n.fully_documented ? NATIVE_DOCUMENTED : 0) | (n.refused ? NATIVE_REFUSED : 0) | (n.examples.length ? NATIVE_EXAMPLES : 0);
    rows.push([n.name, indexOf(domains, n.domain), n.hash.slice(2), indexOf(confidences, n.confidence), flags, n.aliases.join(' ')]);
    if (!byDomain.has(n.domain)) byDomain.set(n.domain, []);
    byDomain.get(n.domain)!.push(native(html, n));
    ctx.urls.push(`/natives/${n.name}`);
  }
  const index: NativesIndex = { domains, confidences, rows };
  ctx.put('natives-index.json', index);
  for (const [domain, list] of byDomain) ctx.put(`natives/${domain}.json`, list);
  ctx.urls.push('/natives');
  return domains.length;
}
