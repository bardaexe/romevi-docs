// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { useEffect } from 'react';
import { searchText } from '@shared/search-texts';

const SITE = 'https://docs.romevi.net';
/** The noindex a missing page adds; one that came with the page's HTML is not this and stays. */
const MISSING_TAG = 'meta[name="robots"][data-missing]';

function tag(selector: string, create: () => HTMLElement) {
  let element = document.head.querySelector<HTMLElement>(selector);
  if (!element) {
    element = create();
    document.head.appendChild(element);
  }
  return element;
}

/** What a page said of itself while it was rendered to HTML (src/app/prerender.tsx): there effects do not run. */
export interface RenderedMeta {
  title: string;
  description: string;
  path: string;
  crumbs: { to?: string; label: string }[];
}
export const renderedMeta: RenderedMeta = { title: '', description: '', path: '', crumbs: [] };

/** Notes what the page being rendered to HTML says of itself; in a browser, nothing. */
export function noteRendered(said: Partial<RenderedMeta>) {
  if (import.meta.env.SSR) Object.assign(renderedMeta, said);
}

/** The page's title, description and canonical address, for search engines and link previews. */
export function useDocMeta(ownTitle: string, ownDescription: string, path: string) {
  const { title, description } = searchText(path, ownTitle, ownDescription);
  noteRendered({ title, description, path });
  useEffect(() => {
    document.title = title;
    document.head.querySelector(MISSING_TAG)?.remove();
    const meta = tag('meta[name="description"]', () => Object.assign(document.createElement('meta'), { name: 'description' }));
    meta.setAttribute('content', description);
    const canonical = tag('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }));
    canonical.setAttribute('href', SITE + path);
    for (const [property, value] of [
      ['og:title', document.title],
      ['og:description', description],
      ['og:url', SITE + path],
    ] as const) {
      const openGraphTag = tag(`meta[property="${property}"]`, () => {
        const metaTag = document.createElement('meta');
        metaTag.setAttribute('property', property);
        return metaTag;
      });
      openGraphTag.setAttribute('content', value);
    }
  }, [title, description, path]);
}

/** A page that is not there: no address of its own, and nothing for search results. */
export function useMissingMeta() {
  noteRendered({ title: 'Not found · ROME VI Docs', description: '', path: '' });
  useEffect(() => {
    let left = false;
    // After the page around it, which has already said its own title and address.
    queueMicrotask(() => {
      if (left) return;
      document.title = 'Not found · ROME VI Docs';
      clearDocMeta();
      tag(MISSING_TAG, () => {
        const robots = Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex' });
        robots.dataset.missing = '';
        return robots;
      });
    });
    return () => {
      left = true;
    };
  }, []);
}

/** Leaving the docs' frame: the tags it set go with it. */
export function clearDocMeta() {
  for (const element of document.head.querySelectorAll('link[rel="canonical"], meta[property^="og:"]')) element.remove();
}
