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
  return settings.map((setting) => {
    const entry = baseEntry(html, setting, 'setting');
    entry.status = setting.status;
    entry.group = SETTING_GROUPS[setting.status] ?? setting.status;
    entry.signature = `set ${setting.name} <${setting.type}>`;
    entry.facts.push(['Takes', html.md(setting.takes, true)]);
    if (setting.range) entry.facts.push(['Range', `${setting.range.min} to ${setting.range.max}${setting.range.unit ? ` ${setting.range.unit}` : ''}`]);
    if (setting.default) entry.facts.push(['Default', code(setting.default)]);
    entry.facts.push(takesEffect(setting.live));
    if (setting.console) entry.facts.push(['Change it live with', code(setting.console)]);
    if (setting.convar) entry.facts.push(['Scripts', `Resources read it with ${html.refLink('ref:function/Server.GetSetting')} too`]);
    if (setting.example) entry.examples.push({ title: 'In server.cfg', html: codeBlock(setting.example, 'cfg') });
    return entry;
  });
}
