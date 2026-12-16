// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Settings: the server's own `set <name> <value>` lines. */
import type { RefEntry } from '../../../shared/types.ts';
import { codeBlock } from '../../markdown.ts';
import type { Json } from '../context.ts';
import { code, type ReferenceHtml } from '../types-html.ts';
import { baseEntry, takesEffect } from './base.ts';

const SETTING_GROUPS: Record<string, string> = { active: 'Settings', ignored: 'Ignored', refused: 'No longer settings' };

export function settingEntries(html: ReferenceHtml, settings: Json[]): RefEntry[] {
  return settings.map((s) => {
    const r = baseEntry(html, s, 'setting');
    r.status = s.status;
    r.group = SETTING_GROUPS[s.status] ?? s.status;
    r.signature = `set ${s.name} <${s.type}>`;
    r.facts.push(['Takes', html.md(s.takes, true)]);
    if (s.range) r.facts.push(['Range', `${s.range.min} to ${s.range.max}${s.range.unit ? ` ${s.range.unit}` : ''}`]);
    if (s.default) r.facts.push(['Default', code(s.default)]);
    r.facts.push(takesEffect(s.live));
    if (s.console) r.facts.push(['Change it live with', code(s.console)]);
    if (s.convar) r.facts.push(['Scripts', `Resources read it with ${html.refLink('ref:function/Server.GetSetting')} too`]);
    if (s.example) r.examples.push({ title: 'In server.cfg', html: codeBlock(s.example, 'cfg') });
    return r;
  });
}
