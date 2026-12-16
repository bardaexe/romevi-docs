// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Convars: settings the server itself uses that resources read with Server.GetSetting. */
import type { RefEntry } from '../../../shared/types.ts';
import { escapeHtml } from '../../markdown.ts';
import type { Json } from '../context.ts';
import { code, type ReferenceHtml } from '../types-html.ts';
import { baseEntry } from './base.ts';

/** `Server.GetSetting('name', default)`: a number default bare, any other quoted. */
function getter(c: Json) {
  const fallback = c.default ? `, ${/^-?\d+(\.\d+)?$/.test(c.default) ? c.default : `'${c.default}'`}` : '';
  return `Server.GetSetting('${c.name}'${fallback})`;
}

export function convarEntries(html: ReferenceHtml, convars: Json[]): RefEntry[] {
  return convars.map((c) => {
    const r = baseEntry(html, c, 'convar');
    r.group = 'Convars';
    r.signature = getter(c);
    r.facts.push(['Type', escapeHtml(c.type)]);
    if (c.default) r.facts.push(['Default', code(c.default)]);
    if (c.setting) r.facts.push(['Setting', html.refLink(c.setting)]);
    return r;
  });
}
