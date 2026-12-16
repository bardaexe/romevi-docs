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

export function buildNav(ctx: Context, nav: Json[], guides: Guides): Nav {
  const byFile = (file: string) => {
    const g = guides.get(file);
    if (!g) throw new Error(`_nav.yml lists ${file}, which is not in the synced pages`);
    return g.ref;
  };
  const homeEntry = nav.find((n) => n.path);
  const home = byFile(homeEntry?.path ?? 'index.md');
  const audiences: NavAudience[] = nav
    .filter((n) => n.audience)
    .map((n) => ({
      id: n.audience,
      title: n.title,
      sections: n.sections.map((s: Json) => ({ title: s.title, pages: s.pages.map(byFile) })),
    }));
  const listed = new Set(audiences.flatMap((a) => a.sections.flatMap((s) => s.pages.map((p) => p.url))).concat(home.url));
  for (const [key, { ref, file }] of guides) {
    if (!listed.has(ref.url) && !key.startsWith('own/')) ctx.warn(`${file} is not in _nav.yml`);
  }
  const extra = [...guides.entries()].filter(([k]) => k.startsWith('own/')).map(([, g]) => g.ref);
  return { home, audiences, extra };
}
