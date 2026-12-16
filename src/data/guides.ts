// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The guides, as the sidebar lists them. */
import type { GuideRef } from '@shared/types';
import { manifest } from './files';

/** Every guide, in sidebar order (the home page first, the site's own last). */
export const allGuides: GuideRef[] = [
  manifest.home,
  ...manifest.audiences.flatMap((audience) => audience.sections.flatMap((section) => section.pages)),
  ...manifest.extra,
];

export function guideByPath(path: string): GuideRef | undefined {
  const clean = path.replace(/^\/+|\/+$/g, '');
  return allGuides.find((guide) => guide.path === clean);
}

/** The guides before and after one, within its audience. */
export function neighbours(guide: GuideRef): { previous?: GuideRef; next?: GuideRef } {
  const audience = manifest.audiences.find((candidate) => candidate.sections.some((section) => section.pages.some((page) => page.url === guide.url)));
  const list = audience ? audience.sections.flatMap((section) => section.pages) : [];
  const at = list.findIndex((page) => page.url === guide.url);
  if (at < 0) return {};
  return { previous: list[at - 1], next: list[at + 1] };
}
