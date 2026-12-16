// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Convars: settings the server itself uses that resources read with Server.GetSetting. */
import type { RefEntry } from '../../../shared/types.ts';
import { escapeHtml } from '../../markdown.ts';
import type { Json } from '../context.ts';
import { code, type ReferenceHtml } from '../types-html.ts';
import { baseEntry } from './base.ts';

/** `Server.GetSetting('name', default)`: a number default bare, any other quoted. */
function getter(convar: Json) {
  const fallback = convar.default ? `, ${/^-?\d+(\.\d+)?$/.test(convar.default) ? convar.default : `'${convar.default}'`}` : '';
  return `Server.GetSetting('${convar.name}'${fallback})`;
}

export function convarEntries(html: ReferenceHtml, convars: Json[]): RefEntry[] {
  return convars.map((convar) => {
    const entry = baseEntry(html, convar, 'convar');
    entry.group = 'Convars';
    entry.signature = getter(convar);
    entry.facts.push(['Type', escapeHtml(convar.type)]);
    if (convar.default) entry.facts.push(['Default', code(convar.default)]);
    if (convar.setting) entry.facts.push(['Setting', html.refLink(convar.setting)]);
    return entry;
  });
}
