// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Manifest keys: what a resource's manifest.pluto may say (manifest.lua is read too). */
import type { RefEntry } from '../../../shared/types.ts';
import { codeBlock } from '../../markdown.ts';
import type { Json } from '../context.ts';
import { code, type ReferenceHtml } from '../types-html.ts';
import { baseEntry } from './base.ts';

const MANIFEST_GROUPS: Record<string, string> = { read: 'Keys', 'ignored-with-note': 'Ignored, with a warning', ignored: 'Ignored' };

export function manifestEntries(html: ReferenceHtml, keys: Json[]): RefEntry[] {
  return keys.map((manifestKey) => {
    const entry = baseEntry(html, manifestKey, 'manifest');
    entry.status = manifestKey.status;
    entry.group = MANIFEST_GROUPS[manifestKey.status] ?? manifestKey.status;
    entry.facts.push(['Takes', html.md(manifestKey.takes, true)]);
    if (manifestKey.aliases.length) entry.facts.push(['Also', manifestKey.aliases.map((alias: string) => code(alias)).join(', ')]);
    if (manifestKey.example) entry.examples.push({ title: 'In manifest.pluto', html: codeBlock(manifestKey.example, 'lua') });
    return entry;
  });
}
