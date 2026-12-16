// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Manifest keys: what a resource's manifest.lua may say. */
import type { RefEntry } from '../../../shared/types.ts';
import { codeBlock } from '../../markdown.ts';
import type { Json } from '../context.ts';
import { code, type ReferenceHtml } from '../types-html.ts';
import { baseEntry } from './base.ts';

const MANIFEST_GROUPS: Record<string, string> = { read: 'Keys', 'ignored-with-note': 'Ignored, with a warning', ignored: 'Ignored' };

export function manifestEntries(html: ReferenceHtml, keys: Json[]): RefEntry[] {
  return keys.map((m) => {
    const r = baseEntry(html, m, 'manifest');
    r.status = m.status;
    r.group = MANIFEST_GROUPS[m.status] ?? m.status;
    r.facts.push(['Takes', html.md(m.takes, true)]);
    if (m.aliases.length) r.facts.push(['Also', m.aliases.map((a: string) => code(a)).join(', ')]);
    if (m.example) r.examples.push({ title: 'In manifest.lua', html: codeBlock(m.example, 'lua') });
    return r;
  });
}
