// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The guides: romevi-server's (content/site/) and the site's own (pages/), each a data file and search documents. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Audience, GuideData, GuideRef } from '../../shared/types.ts';
import { renderGuide } from '../markdown.ts';
import { type AnchorLink, checkAnchors, checkShown } from './checks.ts';
import type { Context } from './context.ts';

interface FrontMatter {
  title: string;
  description: string;
  audience: Audience;
  order: number;
  section: string;
}

export function frontMatter(source: string): { meta: FrontMatter; body: string } {
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(source);
  const meta: Record<string, string> = {};
  if (match) {
    for (const line of match[1]!.split('\n')) {
      const at = line.indexOf(':');
      if (at < 0) continue;
      meta[line.slice(0, at).trim()] = line
        .slice(at + 1)
        .trim()
        .replace(/^(['"])(.*)\1$/, '$2');
    }
  }
  return {
    meta: {
      title: meta.title ?? '',
      description: meta.description ?? '',
      audience: (meta.audience ?? 'all') as Audience,
      order: Number(meta.order ?? 0),
      section: meta.section ?? '',
    },
    body: match ? source.slice(match[0].length) : source,
  };
}

/** `owners/install.md` → `owners/install`; `owners/index.md` → `owners`; `index.md` → ``. */
export function guidePath(file: string) {
  return file.replace(/\.md$/, '').replace(/(^|\/)index$/, '');
}

function listMarkdown(dir: string, prefix = ''): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) out.push(...listMarkdown(join(dir, entry.name), `${prefix}${entry.name}/`));
    else if (entry.name.endsWith('.md')) out.push(`${prefix}${entry.name}`);
  }
  return out.sort();
}

/** A guide as read: where it goes on the site, its Markdown, its file. */
export interface LoadedGuide {
  ref: GuideRef;
  body: string;
  file: string;
  dir: string;
}

/** Guides by file (the site's own as `own/<file>`): romevi-server's first, then the site's own. */
export type Guides = Map<string, LoadedGuide>;

function loadGuide(ctx: Context, guides: Guides, dir: string, file: string, own: boolean) {
  const { meta, body } = frontMatter(readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n'));
  const path = guidePath(file);
  const key = own ? `own/${file}` : file;
  const ref: GuideRef = {
    path,
    url: path ? `/${path}` : '/',
    title: meta.title,
    description: meta.description,
    audience: meta.audience,
    section: meta.section,
    file: `guide/${path || 'index'}.json`,
  };
  if (!meta.title) ctx.warn(`${file}: no title in its front matter`);
  guides.set(key, { ref, body, file, dir });
}

export function loadGuides(ctx: Context, siteDir: string, pagesDir: string): Guides {
  const guides: Guides = new Map();
  for (const file of listMarkdown(siteDir)) loadGuide(ctx, guides, siteDir, file, false);
  for (const file of listMarkdown(pagesDir)) loadGuide(ctx, guides, pagesDir, file, true);
  return guides;
}

/** Each guide's data file, address and search documents (the guide, then one per part); then the links to headings. */
export function writeGuides(ctx: Context, guides: Guides) {
  const guideUrl = (file: string) => guides.get(file)?.ref.url;
  const anchors = new Map<string, Set<string>>();
  const links: AnchorLink[] = [];
  for (const { ref, body, file } of guides.values()) {
    const rendered = renderGuide(body, { file, resolveRef: ctx.resolveRef, guideUrl, warn: ctx.warn });
    const data: GuideData = { html: rendered.html, headings: rendered.headings };
    ctx.put(ref.file, data);
    checkShown(ctx, file, rendered.html);
    anchors.set(ref.url, rendered.ids);
    for (const m of rendered.html.matchAll(/href="(\/[^"#]*)#([^"]+)"/g)) links.push({ from: file, url: `${m[1]}#${m[2]}` });
    if (ref.url !== '/') ctx.urls.push(ref.url);
    const [intro, ...parts] = rendered.parts[0]?.heading ? [{ text: '' }, ...rendered.parts] : rendered.parts;
    ctx.search.push({ t: ref.title, u: ref.url, k: 'guide', s: ref.description, x: (intro?.text ?? '').slice(0, 600), a: ref.audience });
    for (const part of parts as { id: string; heading: string; text: string }[]) {
      ctx.search.push({ t: part.heading, u: `${ref.url}#${part.id}`, k: 'section', s: ref.title, x: part.text.slice(0, 1200), a: ref.audience });
    }
  }
  checkAnchors(ctx, anchors, links);
}
