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
export const argList = (list: Json[]) => list.map((p: Json) => `${p.variadic ? '...' : p.name}${p.optional && !p.variadic ? '?' : ''}: ${p.type}`).join(', ');

/** What a signature returns: ` → Player?`, or nothing. */
export const arrow = (list: Json[] | undefined) => {
  const r = (list ?? []).map((x: Json) => x.type).filter((t: string) => t && t !== 'void');
  return r.length ? ` → ${r.join(', ')}` : '';
};

/** A value in code type. */
export const code = (value: string) => `<code>${escapeHtml(value)}</code>`;

/** The helpers bound to one reference: they link to its classes, tables and entries. */
export function referenceHtml(ctx: Context) {
  const { api, ids, resolveRef } = ctx;
  const md = (value: string | null | undefined, inline = false) => renderText(value ?? '', { resolveRef }, inline);
  const refLink = (id: string | null) => (id && ids.has(id) ? `<a href="${refUrl(id)}" data-ref="${id.slice(4)}"><code>${escapeHtml(refLabel(id))}</code></a>` : id ? code(refLabel(id)) : '');
  const classNames = new Set<string>(api.classes.map((c: Json) => c.name));
  const shapeNames = new Set<string>(api.shapes.map((s: Json) => s.name));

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

  const param = (p: Json): Param => ({
    name: p.name,
    type: typeHtml(p.type ?? ''),
    optional: p.optional || undefined,
    variadic: p.variadic || undefined,
    doc: md(p.doc, true),
    choices: p.choices?.length ? p.choices : undefined,
  });
  const returns = (list: Json[] | undefined) => (list ?? []).map((x: Json) => ({ type: typeHtml(x.type), name: x.name ?? undefined, doc: md(x.doc, true) }));
  const examples = (list: Json[] | undefined): Example[] =>
    (list ?? []).map((e) => ({
      title: e.title,
      html: codeBlock(e.lua.replace(/\n$/, ''), 'lua', e.page ? 'Lua, in the resource' : undefined),
      page: e.page ? codeBlock(e.page.replace(/\n$/, ''), 'js', 'JavaScript, in the page') : undefined,
    }));
  /** An entry's "see" ids that the reference has; a warning for each it does not. */
  const see = (e: Json) =>
    (e.see ?? []).filter((id: string) => {
      if (!ids.has(id)) ctx.warn(`${e.id}: "see" names ${id}, which is not in the reference`);
      return ids.has(id);
    });

  return { md, refLink, shapeNames, typeHtml, param, returns, examples, see };
}

export type ReferenceHtml = ReturnType<typeof referenceHtml>;
