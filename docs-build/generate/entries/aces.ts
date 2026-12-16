// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** ACE objects (what permissions are checked on) and principals (who they are given to). */
import type { RefEntry } from '../../../shared/types.ts';
import type { Json } from '../context.ts';
import type { ReferenceHtml } from '../types-html.ts';
import { baseEntry } from './base.ts';

export function aceEntries(html: ReferenceHtml, aces: Json[]): RefEntry[] {
  return aces.map((ace) => {
    const entry = baseEntry(html, ace, 'ace');
    entry.group = ace.object.startsWith('command') ? 'Commands' : 'Other';
    if (ace.allowed_by_default.length) entry.facts.push(['Allowed by default', ace.allowed_by_default.map((principal: string) => html.refLink(`ref:principal/${principal}`)).join(', ')]);
    if (ace.command) entry.facts.push(['Command', html.refLink(ace.command)]);
    return entry;
  });
}

export function principalEntries(html: ReferenceHtml, principals: Json[]): RefEntry[] {
  return principals.map((principal) => {
    const entry = baseEntry(html, principal, 'principal');
    entry.group = 'Principals';
    return entry;
  });
}
