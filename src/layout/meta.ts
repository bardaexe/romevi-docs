// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { useEffect } from 'react';

const SITE = 'https://docs.romevi.net';

function tag(selector: string, create: () => HTMLElement) {
  let element = document.head.querySelector<HTMLElement>(selector);
  if (!element) {
    element = create();
    document.head.appendChild(element);
  }
  return element;
}

/** The page's title, description and canonical address, for search engines and link previews. */
export function useDocMeta(title: string, description: string, path: string) {
  useEffect(() => {
    document.title = title ? `${title} · ROME VI Docs` : 'ROME VI Docs';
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

/** Leaving the docs' frame: the tags it set go with it. */
export function clearDocMeta() {
  for (const element of document.head.querySelectorAll('link[rel="canonical"], meta[property^="og:"]')) element.remove();
}
