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
import { REFERENCE_EXCERPT_LENGTH, text } from './text.ts';
import { type ReferenceHtml, referenceHtml } from './types-html.ts';
import { Uses } from './uses.ts';

export interface Reference {
  classes: ClassInfo[];
  referenceKinds: ReferenceKindInfo[];
  /** Markdown as HTML, with this reference's links: for the manifest's own texts. */
  html: ReferenceHtml;
}

/** The reference index's kinds, each with its count. Their list pages go to the sitemap. */
function referenceKinds(context: Context, html: ReferenceHtml): ReferenceKindInfo[] {
  const kinds = KINDS.map((kindSpec) => ({ kind: kindSpec.kind, title: kindSpec.title, description: html.md(kindSpec.description, true), count: context.api[kindSpec.key].length }));
  for (const kindSpec of KINDS) context.urls.push(`/reference/${kindSpec.kind}`);
  context.urls.push('/reference');
  return kinds;
}

/** Warns where a class, member or entry names a file of a repository. */
function checkReference(context: Context, classPages: ClassPage[], reference: RefEntry[]) {
  for (const classPage of classPages) {
    checkShown(context, classPage.id, classPage.summary + classPage.description);
    for (const member of [classPage.call, ...classPage.properties, ...classPage.functions, ...classPage.methods, ...classPage.hooks, ...classPage.page]) {
      if (member) checkShown(context, member.id, member.summary + member.description + member.params.map((parameter) => parameter.doc).join(' ') + member.args.map((argument) => argument.doc).join(' ') + member.returns.map((returnValue) => returnValue.doc).join(' '));
    }
  }
  for (const entry of reference) checkShown(context, entry.id, entry.summary + entry.description + entry.params.map((parameter) => parameter.doc).join(' ') + entry.fields.map((field) => field.doc).join(' '));
}

/** Writes reference.json and class/<Name>.json, and the reference's search documents. */
export function writeReference(context: Context): Reference {
  const html = referenceHtml(context);
  const uses = new Uses(html.shapeNames);
  const classes = buildClasses(context, html, uses);
  const reference = buildEntries(context, html, uses, classes.pages);
  context.put('reference.json', reference);
  for (const classPage of classes.pages) context.put(`class/${classPage.name}.json`, classPage);
  const kinds = referenceKinds(context, html);
  context.search.push(...classes.search);
  for (const entry of reference) context.search.push({ t: entry.name, u: refUrl(entry.id), k: entry.kind, s: text(entry.summary), x: text(entry.description).slice(0, REFERENCE_EXCERPT_LENGTH) });
  checkReference(context, classes.pages, reference);
  return { classes: classes.list, referenceKinds: kinds, html };
}
