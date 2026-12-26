// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Checks on what the site shows: no file of a repository, no link to a heading that is not there. */
import type { Context } from './context.ts';
import { text } from './text.ts';

/**
 * What the site shows never sends the reader to a file of a repository: a path under docs/,
 * tools/ or crates/, a README, a .rs file, a Cargo.toml
 * or one of the reference's own .toml files. A server owner's files are .toml too, and are named. The build warns where one appears.
 */
export const REPOSITORY_PATH = /(?:^|[\s`'"(])(?:docs|tools|crates)\/[\w.-]|README(?:\.md)?\b|\b[\w-]+\.rs\b|\b[\w-]+\.(?:api|examples)\.toml\b|\bCargo\.toml\b/;

/** Warns when HTML the site shows names a file of a repository. */
export function checkShown(context: Context, where: string, html: string) {
  const match = REPOSITORY_PATH.exec(text(html));
  if (match) context.warn(`${where}: names a file of the repository (${match[0].trim()})`);
}

/** A link from a guide to a heading of a page: `url` is `/page#anchor`. */
export interface AnchorLink {
  from: string;
  url: string;
}

/** Warns for each link to a heading its page does not have. `anchors`: page address → its heading ids. */
export function checkAnchors(context: Context, anchors: Map<string, Set<string>>, links: AnchorLink[]) {
  for (const { from, url } of links) {
    const [page, anchor] = url.split('#');
    if (anchors.has(page!) && !anchors.get(page!)!.has(anchor!)) context.warn(`${from}: a link to ${url}, which has no such heading`);
  }
}
