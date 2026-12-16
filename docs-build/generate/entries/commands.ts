// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Commands: console commands and server.cfg lines. */
import type { RefEntry } from '../../../shared/types.ts';
import { codeBlock, escapeHtml } from '../../markdown.ts';
import type { Json } from '../context.ts';
import { code, type ReferenceHtml } from '../types-html.ts';
import { baseEntry, takesEffect } from './base.ts';

export function commandEntries(html: ReferenceHtml, ids: Set<string>, commands: Json[]): RefEntry[] {
  return commands.map((c) => {
    const r = baseEntry(html, c, 'command');
    r.sides = c.contexts;
    r.status = c.status;
    r.group = c.group ?? 'Other';
    r.signature = c.usage;
    r.params = c.params.map(html.param);
    r.fields = c.options.map((o: Json) => ({ name: o.name, type: escapeHtml(o.value ?? ''), doc: html.md(o.doc, true) }));
    if (c.aliases.length) r.facts.push(['Also', c.aliases.map((a: string) => code(a)).join(', ')]);
    if (c.ace) r.facts.push(['Permission', ids.has(`ref:ace/${c.ace}`) ? html.refLink(`ref:ace/${c.ace}`) : code(c.ace)]);
    if (c.default) r.facts.push(['Default', code(c.default)]);
    r.facts.push(takesEffect(c.live));
    if (c.console) r.facts.push(['Change it live with', code(c.console)]);
    if (c.example) r.examples.push({ title: 'In server.cfg', html: codeBlock(c.example, 'cfg') });
    return r;
  });
}
