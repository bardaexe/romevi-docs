// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The sidebar, from romevi-server's _nav.yml (content/nav.json). */
import type { GuideRef, NavAudience } from '../../shared/types.ts';
import type { Context, Json } from './context.ts';
import type { Guides } from './guides.ts';

export interface Nav {
  home: GuideRef;
  audiences: NavAudience[];
  /** The site's own pages: in no audience's sidebar. */
  extra: GuideRef[];
}

export function buildNav(context: Context, navigation: Json[], guides: Guides): Nav {
  const byFile = (file: string) => {
    const guide = guides.get(file);
    if (!guide) throw new Error(`_nav.yml lists ${file}, which is not in the synced pages`);
    return guide.ref;
  };
  const homeEntry = navigation.find((navEntry) => navEntry.path);
  const home = byFile(homeEntry?.path ?? 'index.md');
  const audiences: NavAudience[] = navigation
    .filter((navEntry) => navEntry.audience)
    .map((navEntry) => ({
      id: navEntry.audience,
      title: navEntry.title,
      sections: navEntry.sections.map((section: Json) => ({ title: section.title, pages: section.pages.map(byFile) })),
    }));
  const listed = new Set(audiences.flatMap((audience) => audience.sections.flatMap((section) => section.pages.map((page) => page.url))).concat(home.url));
  for (const [key, { ref, file }] of guides) {
    if (!listed.has(ref.url) && !key.startsWith('own/')) context.warn(`${file} is not in _nav.yml`);
  }
  const extra = [...guides.entries()].filter(([file]) => file.startsWith('own/')).map(([, guide]) => guide.ref);
  return { home, audiences, extra };
}
