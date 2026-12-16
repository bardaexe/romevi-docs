// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The guides, as the sidebar lists them. */
import type { GuideRef } from '@shared/types';
import { manifest } from './files';

/** Every guide, in sidebar order (the home page first, the site's own last). */
export const allGuides: GuideRef[] = [
  manifest.home,
  ...manifest.audiences.flatMap((a) => a.sections.flatMap((s) => s.pages)),
  ...manifest.extra,
];

export function guideByPath(path: string): GuideRef | undefined {
  const clean = path.replace(/^\/+|\/+$/g, '');
  return allGuides.find((g) => g.path === clean);
}

/** The guides before and after one, within its audience. */
export function neighbours(guide: GuideRef): { prev?: GuideRef; next?: GuideRef } {
  const audience = manifest.audiences.find((a) => a.sections.some((s) => s.pages.some((p) => p.url === guide.url)));
  const list = audience ? audience.sections.flatMap((s) => s.pages) : [];
  const at = list.findIndex((p) => p.url === guide.url);
  if (at < 0) return {};
  return { prev: list[at - 1], next: list[at + 1] };
}
