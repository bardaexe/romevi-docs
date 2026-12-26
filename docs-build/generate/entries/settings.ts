// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Settings: the keys of server.toml. */
import type { RefEntry } from '../../../shared/types.ts';
import { codeBlock } from '../../markdown.ts';
import type { Json } from '../context.ts';
import { code, type ReferenceHtml } from '../types-html.ts';
import { baseEntry, takesEffect } from './base.ts';

/** Where a key that is in no table is listed: they are written above the first one. */
const ROOT_GROUP = 'The file itself';

/** What a setting is in the file: its table's line and its key, with its TOML type for a value. */
function signature(setting: Json): string {
  if (setting.type === 'table') return `[${setting.table ? `${setting.table}.` : ''}${setting.key}]`;
  const line = `${setting.key} = <${setting.file_type}>`;
  return setting.table ? `[${setting.table}]\n${line}` : line;
}

export function settingEntries(html: ReferenceHtml, settings: Json[]): RefEntry[] {
  return settings.map((setting) => {
    const file = setting.secret ? 'secrets.toml' : 'server.toml';
    const entry = baseEntry(html, setting, 'setting');
    entry.group = setting.table ? `[${setting.table}]` : ROOT_GROUP;
    entry.signature = signature(setting);
    entry.facts.push(['File', setting.secret ? `${code(file)} only` : code(file)]);
    entry.facts.push(['Takes', html.md(setting.takes, true)]);
    if (setting.range) entry.facts.push(['Range', `${setting.range.min} to ${setting.range.max}${setting.range.unit ? ` ${setting.range.unit}` : ''}`]);
    if (setting.default) entry.facts.push(['Default', code(setting.default)]);
    entry.facts.push(takesEffect(setting.live));
    if (setting.console_example) entry.facts.push(['Console', code(setting.console_example)]);
    if (setting.convar) entry.facts.push(['Scripts', `Resources read it with ${html.refLink('ref:function/Server.GetSetting')} too`]);
    entry.examples.push({ title: `In ${file}`, html: codeBlock(setting.example, 'toml') });
    return entry;
  });
}
