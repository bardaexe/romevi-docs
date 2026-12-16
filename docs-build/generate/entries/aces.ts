// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** ACE objects (what permissions are checked on) and principals (who they are given to). */
import type { RefEntry } from '../../../shared/types.ts';
import type { Json } from '../context.ts';
import type { ReferenceHtml } from '../types-html.ts';
import { baseEntry } from './base.ts';

export function aceEntries(html: ReferenceHtml, aces: Json[]): RefEntry[] {
  return aces.map((a) => {
    const r = baseEntry(html, a, 'ace');
    r.group = a.object.startsWith('command') ? 'Commands' : 'Other';
    if (a.allowed_by_default.length) r.facts.push(['Allowed by default', a.allowed_by_default.map((p: string) => html.refLink(`ref:principal/${p}`)).join(', ')]);
    if (a.command) r.facts.push(['Command', html.refLink(a.command)]);
    return r;
  });
}

export function principalEntries(html: ReferenceHtml, principals: Json[]): RefEntry[] {
  return principals.map((p) => {
    const r = baseEntry(html, p, 'principal');
    r.group = 'Principals';
    return r;
  });
}
