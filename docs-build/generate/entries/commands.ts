// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Commands: the console's. */
import type { RefEntry } from '../../../shared/types.ts';
import { codeBlock, escapeHtml } from '../../markdown.ts';
import type { Json } from '../context.ts';
import { code, type ReferenceHtml } from '../types-html.ts';
import { baseEntry } from './base.ts';

export function commandEntries(html: ReferenceHtml, ids: Set<string>, commands: Json[]): RefEntry[] {
  return commands.map((command) => {
    const entry = baseEntry(html, command, 'command');
    entry.sides = command.contexts;
    entry.group = command.group ?? 'Other';
    entry.signature = command.usage;
    entry.params = command.params.map(html.param);
    entry.fields = command.options.map((option: Json) => ({ name: option.name, type: escapeHtml(option.value ?? ''), doc: html.md(option.doc, true) }));
    if (command.aliases.length) entry.facts.push(['Also', command.aliases.map((alias: string) => code(alias)).join(', ')]);
    if (command.ace) entry.facts.push(['Permission', ids.has(`ref:ace/${command.ace}`) ? html.refLink(`ref:ace/${command.ace}`) : code(command.ace)]);
    if (command.example) entry.examples.push({ title: 'On the console', html: codeBlock(command.example, 'text') });
    return entry;
  });
}
