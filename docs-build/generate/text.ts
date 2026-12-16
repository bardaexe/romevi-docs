// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Markdown and HTML to plain text: for search and for the checks on what the site shows. */

export function plain(text: string) {
  return text
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_]{1,2}([^*_]+)[*_]{1,2}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Characters of a reference page's text that search looks in. */
export const REFERENCE_EXCERPT_LENGTH = 400;
/** Characters of a guide's opening that search looks in. */
export const GUIDE_EXCERPT_LENGTH = 600;
/** Characters of a guide section's text that search looks in. */
export const SECTION_EXCERPT_LENGTH = 1200;

/** HTML to plain text, for search. */
export function text(html: string) {
  return plain(html.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
}
