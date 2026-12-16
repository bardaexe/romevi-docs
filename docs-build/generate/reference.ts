// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The reference, natives aside: the classes' pages, the other entries, the index of kinds, search, checks. */
import { refUrl } from '../../shared/names.ts';
import type { ClassInfo, ClassPage, RefEntry, ReferenceKindInfo } from '../../shared/types.ts';
import { checkShown } from './checks.ts';
import { buildClasses } from './classes.ts';
import type { Context } from './context.ts';
import { buildEntries } from './entries/index.ts';
import { KINDS } from './kinds.ts';
import { text } from './text.ts';
import { type ReferenceHtml, referenceHtml } from './types-html.ts';
import { Uses } from './uses.ts';

export interface Reference {
  classes: ClassInfo[];
  referenceKinds: ReferenceKindInfo[];
  /** Markdown as HTML, with this reference's links: for the manifest's own texts. */
  html: ReferenceHtml;
}

/** The reference index's kinds, each with its count. Their list pages go to the sitemap. */
function referenceKinds(ctx: Context, html: ReferenceHtml): ReferenceKindInfo[] {
  const kinds = KINDS.map((k) => ({ kind: k.kind, title: k.title, description: html.md(k.description, true), count: ctx.api[k.key].length }));
  for (const k of KINDS) ctx.urls.push(`/reference/${k.kind}`);
  ctx.urls.push('/reference');
  return kinds;
}

/** Warns where a class, member or entry names a file of a repository. */
function checkReference(ctx: Context, classPages: ClassPage[], reference: RefEntry[]) {
  for (const cls of classPages) {
    checkShown(ctx, cls.id, cls.summary + cls.description);
    for (const m of [cls.call, ...cls.properties, ...cls.functions, ...cls.methods, ...cls.hooks, ...cls.page]) {
      if (m) checkShown(ctx, m.id, m.summary + m.description + m.params.map((p) => p.doc).join(' ') + m.args.map((p) => p.doc).join(' ') + m.returns.map((x) => x.doc).join(' '));
    }
  }
  for (const r of reference) checkShown(ctx, r.id, r.summary + r.description + r.params.map((p) => p.doc).join(' ') + r.fields.map((p) => p.doc).join(' '));
}

/** Writes reference.json and class/<Name>.json, and the reference's search documents. */
export function writeReference(ctx: Context): Reference {
  const html = referenceHtml(ctx);
  const uses = new Uses(html.shapeNames);
  const classes = buildClasses(ctx, html, uses);
  const reference = buildEntries(ctx, html, uses, classes.pages);
  ctx.put('reference.json', reference);
  for (const cls of classes.pages) ctx.put(`class/${cls.name}.json`, cls);
  const kinds = referenceKinds(ctx, html);
  ctx.search.push(...classes.search);
  for (const r of reference) ctx.search.push({ t: r.name, u: refUrl(r.id), k: r.kind, s: text(r.summary), x: text(r.description).slice(0, 400) });
  checkReference(ctx, classes.pages, reference);
  return { classes: classes.list, referenceKinds: kinds, html };
}
