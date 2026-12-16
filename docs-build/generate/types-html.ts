// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/**
 * How the reference's pieces become HTML: Markdown, types with their classes and tables linked,
 * parameters, returns, examples, "see" lists and signatures' argument lists.
 */
import { refLabel, refUrl } from '../../shared/names.ts';
import type { Example, Param } from '../../shared/types.ts';
import { codeBlock, escapeHtml, renderText } from '../markdown.ts';
import type { Context, Json } from './context.ts';

/** The class and table names a type mentions. */
export const typeWords = (type: string | null | undefined) => (type ?? '').match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? [];

/** Arguments as a signature shows them: `id: integer, reason?: string`. */
export const argList = (list: Json[]) => list.map((parameter: Json) => `${parameter.variadic ? '...' : parameter.name}${parameter.optional && !parameter.variadic ? '?' : ''}: ${parameter.type}`).join(', ');

/** What a signature returns: ` → Player?`, or nothing. */
export const arrow = (list: Json[] | undefined) => {
  const types = (list ?? []).map((returnValue: Json) => returnValue.type).filter((type: string) => type && type !== 'void');
  return types.length ? ` → ${types.join(', ')}` : '';
};

/** A value in code type. */
export const code = (value: string) => `<code>${escapeHtml(value)}</code>`;

/** The helpers bound to one reference: they link to its classes, tables and entries. */
export function referenceHtml(context: Context) {
  const { api, ids, resolveRef } = context;
  const markdown = (value: string | null | undefined, inline = false) => renderText(value ?? '', { resolveRef }, inline);
  const refLink = (id: string | null) => (id && ids.has(id) ? `<a href="${refUrl(id)}" data-ref="${id.slice('ref:'.length)}"><code>${escapeHtml(refLabel(id))}</code></a>` : id ? code(refLabel(id)) : '');
  const classNames = new Set<string>(api.classes.map((apiClass: Json) => apiClass.name));
  const shapeNames = new Set<string>(api.shapes.map((shape: Json) => shape.name));

  /** A type as HTML, the classes and tables in it linked: `Player?`, `Vehicle|Ped|nil`, `PlayerHit`. */
  const typeHtml = (type: string | null | undefined) =>
    (type ?? '')
      .split(/([A-Za-z_][A-Za-z0-9_]*)/)
      .map((part, i) => {
        if (i % 2 === 0) return escapeHtml(part);
        if (classNames.has(part)) return `<a href="/reference/class/${part}">${part}</a>`;
        if (shapeNames.has(part)) return `<a href="/reference/shape/${part}">${part}</a>`;
        if (part === 'reason') return `<a href="/reference/reason">${part}</a>`;
        return part;
      })
      .join('');

  const param = (parameter: Json): Param => ({
    name: parameter.name,
    type: typeHtml(parameter.type ?? ''),
    optional: parameter.optional || undefined,
    variadic: parameter.variadic || undefined,
    doc: markdown(parameter.doc, true),
    choices: parameter.choices?.length ? parameter.choices : undefined,
  });
  const returns = (list: Json[] | undefined) => (list ?? []).map((returnValue: Json) => ({ type: typeHtml(returnValue.type), name: returnValue.name ?? undefined, doc: markdown(returnValue.doc, true) }));
  const examples = (list: Json[] | undefined): Example[] =>
    (list ?? []).map((example) => ({
      title: example.title,
      html: codeBlock(example.lua.replace(/\n$/, ''), 'lua', example.page ? 'Lua, in the resource' : undefined),
      page: example.page ? codeBlock(example.page.replace(/\n$/, ''), 'js', 'JavaScript, in the page') : undefined,
    }));
  /** An entry's "see" ids that the reference has; a warning for each it does not. */
  const see = (entry: Json) =>
    (entry.see ?? []).filter((id: string) => {
      if (!ids.has(id)) context.warn(`${entry.id}: "see" names ${id}, which is not in the reference`);
      return ids.has(id);
    });

  return { md: markdown, refLink, shapeNames, typeHtml, param, returns, examples, see };
}

export type ReferenceHtml = ReturnType<typeof referenceHtml>;
