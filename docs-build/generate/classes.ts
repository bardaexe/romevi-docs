// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** A page per class and group: every member, its operators, what it inherits; and their search documents. */
import { OPERATORS } from '../../shared/operators.ts';
import { PAGE_OBJECT_CLASS, refUrl } from '../../shared/names.ts';
import type { ClassInfo, ClassPage, RefEntry, SearchDoc } from '../../shared/types.ts';
import type { Context, Json } from './context.ts';
import { member } from './members.ts';
import { text } from './text.ts';
import type { ReferenceHtml } from './types-html.ts';
import type { Uses } from './uses.ts';

export interface Classes {
  /** Each class's page, by name. */
  pages: ClassPage[];
  /** The manifest's list of classes. */
  list: ClassInfo[];
  /** The classes' and their members' search documents, written after the guides'. */
  search: SearchDoc[];
}

/** The classes a class extends, nearest first. */
function chainOf(byName: Map<string, Json>, c: Json) {
  const out: Json[] = [];
  for (let at = c.extends ? byName.get(c.extends) : undefined; at && !out.includes(at); at = at.extends ? byName.get(at.extends) : undefined) out.push(at);
  return out;
}

function classPage(html: ReferenceHtml, uses: Uses, api: Json, chain: Json[], c: Json): ClassPage {
  const page: Json[] = c.name === PAGE_OBJECT_CLASS ? api.page : [];
  const of = (m: Json, kind: string) => member(html, uses, c, m, kind);
  const cls: ClassPage = {
    id: c.id,
    name: c.name,
    kind: c.kind,
    sides: c.sides,
    extends: chain.map((a) => a.name),
    summary: html.md(c.summary, true),
    description: html.md(c.description),
    call: c.call ? of({ ...c.call, name: c.name }, 'call') : null,
    operators: (c.operators ?? []).map((o: Json) => ({ op: o.op, symbol: OPERATORS[o.op] ?? o.op, with: o.with ?? null, returns: o.returns })),
    properties: c.properties.map((m: Json) => of(m, 'property')),
    functions: c.functions.map((m: Json) => of(m, 'function')),
    methods: c.methods.map((m: Json) => of(m, 'method')),
    hooks: c.hooks.map((m: Json) => of(m, 'hook')),
    page: page.map((m: Json) => of(m, 'page')),
    inherited: chain.map((a) => ({
      from: a.name,
      members: [...a.properties.map((m: Json) => ['property', m]), ...a.methods.map((m: Json) => ['method', m])].map(([kind, m]) => ({ id: m.id, kind, name: m.name, summary: html.md(m.summary, true) })),
    })),
    shapes: [],
    examples: html.examples(c.examples),
    see: html.see(c),
  };
  if (c.call) cls.call!.examples = html.examples(c.call.examples);
  return cls;
}

/** The search documents of a class and its members. */
function classSearch(c: Json, cls: ClassPage, url: string): SearchDoc[] {
  const docs: SearchDoc[] = [{ t: c.name, u: url, k: 'class', s: text(cls.summary), x: text(cls.description).slice(0, 400) }];
  for (const m of [...cls.properties, ...cls.functions, ...cls.methods, ...cls.hooks, ...cls.page]) {
    const inGame = m.id.endsWith('@ingame');
    const title = m.kind === 'page' ? `${PAGE_OBJECT_CLASS}.${m.name}` : `${c.name}${m.kind === 'method' ? ':' : '.'}${m.name}`;
    const where = m.kind === 'page' ? 'In the page: ' : inGame ? 'In a game: ' : '';
    docs.push({ t: title, n: m.name, u: refUrl(m.id), k: m.kind, s: where + text(m.summary), x: text(m.description).slice(0, 400) });
  }
  return docs;
}

/** Every class's page, in name order. Adds each page's address to the sitemap. */
export function buildClasses(ctx: Context, html: ReferenceHtml, uses: Uses): Classes {
  const { api } = ctx;
  const byName = new Map<string, Json>(api.classes.map((c: Json) => [c.name, c]));
  const out: Classes = { pages: [], list: [], search: [] };
  for (const c of [...api.classes].sort((a: Json, b: Json) => a.name.localeCompare(b.name))) {
    const cls = classPage(html, uses, api, chainOf(byName, c), c);
    out.pages.push(cls);
    out.list.push({
      name: c.name,
      kind: c.kind,
      sides: c.sides,
      summary: cls.summary,
      extends: c.extends ?? null,
      file: `class/${c.name}.json`,
      counts: { property: cls.properties.length, function: cls.functions.length, method: cls.methods.length, hook: cls.hooks.length, page: cls.page.length },
    });
    const url = refUrl(c.id);
    ctx.urls.push(url);
    out.search.push(...classSearch(c, cls, url));
  }
  return out;
}

/** The tables each class's members use, and the tables those use, on the class's page. */
export function linkClassShapes(pages: ClassPage[], uses: Uses, reference: RefEntry[]) {
  const shapeEntries = new Map(reference.filter((r) => r.kind === 'shape').map((r) => [r.name, r]));
  for (const cls of pages) {
    const own = new Set([cls.id, ...[cls.call, ...cls.properties, ...cls.functions, ...cls.methods, ...cls.hooks, ...cls.page].filter(Boolean).map((m) => m!.id)]);
    const used: string[] = [];
    for (const [shape, users] of uses.shapes) if ([...users].some((u) => own.has(u))) used.push(shape);
    for (let i = 0; i < used.length; i++) {
      for (const [shape, users] of uses.shapes) if (users.has(`ref:shape/${used[i]}`) && !used.includes(shape)) used.push(shape);
    }
    cls.shapes = used.sort().map((name) => shapeEntries.get(name)!).filter(Boolean);
  }
}
