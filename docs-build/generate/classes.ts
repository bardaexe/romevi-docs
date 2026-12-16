// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** A page per class and group: every member, its operators, what it inherits; and their search documents. */
import { OPERATORS } from '../../shared/operators.ts';
import { PAGE_OBJECT_CLASS, refUrl } from '../../shared/names.ts';
import type { ClassInfo, ClassPage, RefEntry, SearchDoc } from '../../shared/types.ts';
import type { Context, Json } from './context.ts';
import { member } from './members.ts';
import { REFERENCE_EXCERPT_LENGTH, text } from './text.ts';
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
function chainOf(byName: Map<string, Json>, apiClass: Json) {
  const chain: Json[] = [];
  for (let at = apiClass.extends ? byName.get(apiClass.extends) : undefined; at && !chain.includes(at); at = at.extends ? byName.get(at.extends) : undefined) chain.push(at);
  return chain;
}

function classPage(html: ReferenceHtml, uses: Uses, api: Json, chain: Json[], apiClass: Json): ClassPage {
  const page: Json[] = apiClass.name === PAGE_OBJECT_CLASS ? api.page : [];
  const of = (apiMember: Json, kind: string) => member(html, uses, apiClass, apiMember, kind);
  const classPageData: ClassPage = {
    id: apiClass.id,
    name: apiClass.name,
    kind: apiClass.kind,
    sides: apiClass.sides,
    extends: chain.map((ancestor) => ancestor.name),
    summary: html.md(apiClass.summary, true),
    description: html.md(apiClass.description),
    call: apiClass.call ? of({ ...apiClass.call, name: apiClass.name }, 'call') : null,
    operators: (apiClass.operators ?? []).map((operator: Json) => ({ op: operator.op, symbol: OPERATORS[operator.op] ?? operator.op, with: operator.with ?? null, returns: operator.returns })),
    properties: apiClass.properties.map((apiMember: Json) => of(apiMember, 'property')),
    functions: apiClass.functions.map((apiMember: Json) => of(apiMember, 'function')),
    methods: apiClass.methods.map((apiMember: Json) => of(apiMember, 'method')),
    hooks: apiClass.hooks.map((apiMember: Json) => of(apiMember, 'hook')),
    page: page.map((apiMember: Json) => of(apiMember, 'page')),
    inherited: chain.map((ancestor) => ({
      from: ancestor.name,
      members: [...ancestor.properties.map((apiMember: Json) => ['property', apiMember]), ...ancestor.methods.map((apiMember: Json) => ['method', apiMember])].map(([kind, apiMember]) => ({ id: apiMember.id, kind, name: apiMember.name, summary: html.md(apiMember.summary, true) })),
    })),
    shapes: [],
    examples: html.examples(apiClass.examples),
    see: html.see(apiClass),
  };
  if (apiClass.call) classPageData.call!.examples = html.examples(apiClass.call.examples);
  return classPageData;
}

/** The search documents of a class and its members. */
function classSearch(apiClass: Json, classPageData: ClassPage, url: string): SearchDoc[] {
  const docs: SearchDoc[] = [{ t: apiClass.name, u: url, k: 'class', s: text(classPageData.summary), x: text(classPageData.description).slice(0, REFERENCE_EXCERPT_LENGTH) }];
  for (const pageMember of [...classPageData.properties, ...classPageData.functions, ...classPageData.methods, ...classPageData.hooks, ...classPageData.page]) {
    const inGame = pageMember.id.endsWith('@ingame');
    const title = pageMember.kind === 'page' ? `${PAGE_OBJECT_CLASS}.${pageMember.name}` : `${apiClass.name}${pageMember.kind === 'method' ? ':' : '.'}${pageMember.name}`;
    const where = pageMember.kind === 'page' ? 'In the page: ' : inGame ? 'In a game: ' : '';
    docs.push({ t: title, n: pageMember.name, u: refUrl(pageMember.id), k: pageMember.kind, s: where + text(pageMember.summary), x: text(pageMember.description).slice(0, REFERENCE_EXCERPT_LENGTH) });
  }
  return docs;
}

/** Every class's page, in name order. Adds each page's address to the sitemap. */
export function buildClasses(context: Context, html: ReferenceHtml, uses: Uses): Classes {
  const { api } = context;
  const byName = new Map<string, Json>(api.classes.map((apiClass: Json) => [apiClass.name, apiClass]));
  const classes: Classes = { pages: [], list: [], search: [] };
  for (const apiClass of [...api.classes].sort((a: Json, b: Json) => a.name.localeCompare(b.name))) {
    const classPageData = classPage(html, uses, api, chainOf(byName, apiClass), apiClass);
    classes.pages.push(classPageData);
    classes.list.push({
      name: apiClass.name,
      kind: apiClass.kind,
      sides: apiClass.sides,
      summary: classPageData.summary,
      extends: apiClass.extends ?? null,
      file: `class/${apiClass.name}.json`,
      counts: { property: classPageData.properties.length, function: classPageData.functions.length, method: classPageData.methods.length, hook: classPageData.hooks.length, page: classPageData.page.length },
    });
    const url = refUrl(apiClass.id);
    context.urls.push(url);
    classes.search.push(...classSearch(apiClass, classPageData, url));
  }
  return classes;
}

/** The tables each class's members use, and the tables those use, on the class's page. */
export function linkClassShapes(pages: ClassPage[], uses: Uses, reference: RefEntry[]) {
  const shapeEntries = new Map(reference.filter((entry) => entry.kind === 'shape').map((entry) => [entry.name, entry]));
  for (const classPageData of pages) {
    const own = new Set([classPageData.id, ...[classPageData.call, ...classPageData.properties, ...classPageData.functions, ...classPageData.methods, ...classPageData.hooks, ...classPageData.page].filter(Boolean).map((pageMember) => pageMember!.id)]);
    const used: string[] = [];
    for (const [shape, users] of uses.shapes) if ([...users].some((user) => own.has(user))) used.push(shape);
    for (let i = 0; i < used.length; i++) {
      for (const [shape, users] of uses.shapes) if (users.has(`ref:shape/${used[i]}`) && !used.includes(shape)) used.push(shape);
    }
    classPageData.shapes = used.sort().map((name) => shapeEntries.get(name)!).filter(Boolean);
  }
}
