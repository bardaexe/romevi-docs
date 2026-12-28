// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { DESCRIPTION_MAX, fittedDescription, SEARCH_TEXTS, searchText, TITLE_MAX } from '../shared/search-texts.ts';
import { type SearchPage, searchPages } from './search-pages.ts';
import { sitemaps } from './sitemap.ts';
import { generatedContent } from './testing/generated.ts';

const generated = generatedContent();
const pages = searchPages(generated);
const byUrl = new Map(pages.map((page) => [page.url, page]));

describe('the pages search engines may show', () => {
  it('are each there once, and none is unknown to the site but the domains', () => {
    expect(byUrl.size).toBe(pages.length);
    const known = new Set(generated.urls);
    expect(pages.filter((page) => !known.has(page.url) && !page.url.startsWith('/natives/domain/'))).toEqual([]);
  });

  it('hold every guide, list and class', () => {
    for (const url of generated.urls) {
      const [area, kind, name] = url.slice(1).split('/');
      const wanted = !['natives', 'catalog', 'reference'].includes(area!) || !name && area !== 'natives' || (area === 'reference' && kind === 'class');
      if (wanted) expect(byUrl.has(url), url).toBe(true);
    }
  });

  it('leave out what says no more than its name', () => {
    expect(byUrl.get('/natives/GET_ENTITY_COORDS')?.part).toBe('natives');
    expect(pages.length).toBeLessThan(generated.urls.length / 2);
    for (const page of pages) expect(page.url).not.toMatch(/^\/reference\/(?:reason|ace|principal)\/|^\/catalog\/weapon_specs\//);
  });

  it("name the setting or command a convar's page stands for", () => {
    const convars = pages.filter((page) => page.url.startsWith('/reference/convar/'));
    expect(convars.length).toBeGreaterThan(0);
    for (const page of convars) {
      expect(page.part).toBeNull();
      expect(generated.urls).toContain(page.canonical);
    }
  });
});

describe('the sitemap', () => {
  it('lists its parts, and in them every page that stands for itself', () => {
    const list: SearchPage[] = [{ url: '/', part: 'guides' }, { url: '/natives/A', part: 'natives' }, { url: '/reference/convar/a', part: null, canonical: '/reference/setting/a' }];
    const files = sitemaps(list);
    expect([...files.keys()]).toEqual(['sitemap-guides.xml', 'sitemap-natives.xml', 'sitemap.xml']);
    expect(files.get('sitemap-natives.xml')).toContain('<loc>https://docs.romevi.net/natives/A</loc>');
    expect(files.get('sitemap.xml')).toContain('<loc>https://docs.romevi.net/sitemap-guides.xml</loc>');
  });
});

describe('titles and descriptions for search results', () => {
  it('are for pages the site has, short enough and each its own', () => {
    const titles = Object.values(SEARCH_TEXTS).flatMap((text) => text.title ?? []);
    expect(new Set(titles).size).toBe(titles.length);
    for (const [path, text] of Object.entries(SEARCH_TEXTS)) {
      expect(byUrl.has(path), path).toBe(true);
      expect(text.title?.length ?? 0, path).toBeLessThanOrEqual(TITLE_MAX);
      expect(text.description?.length ?? 0, path).toBeLessThanOrEqual(DESCRIPTION_MAX);
    }
  });

  it('carry the name of the site where there is room', () => {
    expect(searchText('/x', 'Voice', 'About.')).toEqual({ title: 'Voice · ROME VI Docs', description: 'About.' });
    expect(searchText('/x', 'v'.repeat(TITLE_MAX), '').title).toBe('v'.repeat(TITLE_MAX));
    expect(searchText('/x', '', '').title).toBe('ROME VI Docs');
  });

  it('are cut at a sentence or a word, and hold no entities', () => {
    expect(fittedDescription('a &lt;b&gt;\n &amp;lt;')).toBe('a <b> &lt;');
    expect(fittedDescription(`${'word '.repeat(20)}end. ${'more '.repeat(30)}`)).toMatch(/end\.$/);
    expect(fittedDescription('word '.repeat(60))).toMatch(/word…$/);
  });
});
