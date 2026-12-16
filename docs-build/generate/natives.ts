// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The game's natives: a compact index for the list and search, then each domain in full. */
import type { Native, NativesIndex } from '../../shared/types.ts';
import { NATIVE_DOCUMENTED, NATIVE_EXAMPLES, NATIVE_REFUSED } from '../../shared/types.ts';
import type { Context, Json } from './context.ts';
import type { ReferenceHtml } from './types-html.ts';

/** A value's place in a list of distinct values, added at the end when new. */
function indexOf(list: string[], value: string) {
  let i = list.indexOf(value);
  if (i < 0) i = list.push(value) - 1;
  return i;
}

function native(html: ReferenceHtml, nativeJson: Json): Native {
  return {
    name: nativeJson.name,
    domain: nativeJson.domain,
    hash: nativeJson.hash,
    params: nativeJson.params,
    returns: nativeJson.returns,
    confidence: nativeJson.confidence,
    aliases: nativeJson.aliases,
    refused: nativeJson.refused,
    documented: nativeJson.fully_documented,
    examples: html.examples(nativeJson.examples),
  };
}

/** Writes natives-index.json and natives/<Domain>.json; returns how many domains there are. */
export function writeNatives(context: Context, html: ReferenceHtml): number {
  const domains: string[] = [];
  const confidences: string[] = [];
  const rows: NativesIndex['rows'] = [];
  const byDomain = new Map<string, Native[]>();
  for (const nativeJson of context.api.natives.entries) {
    const flags = (nativeJson.fully_documented ? NATIVE_DOCUMENTED : 0) | (nativeJson.refused ? NATIVE_REFUSED : 0) | (nativeJson.examples.length ? NATIVE_EXAMPLES : 0);
    rows.push([nativeJson.name, indexOf(domains, nativeJson.domain), nativeJson.hash.slice('0x'.length), indexOf(confidences, nativeJson.confidence), flags, nativeJson.aliases.join(' ')]);
    if (!byDomain.has(nativeJson.domain)) byDomain.set(nativeJson.domain, []);
    byDomain.get(nativeJson.domain)!.push(native(html, nativeJson));
    context.urls.push(`/natives/${nativeJson.name}`);
  }
  const index: NativesIndex = { domains, confidences, rows };
  context.put('natives-index.json', index);
  for (const [domain, list] of byDomain) context.put(`natives/${domain}.json`, list);
  context.urls.push('/natives');
  return domains.length;
}
