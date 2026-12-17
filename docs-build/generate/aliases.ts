// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * Old reference ids and the ids that took their place (shared/reference-aliases.json). The site
 * sends an old id's address to the new one's page; the portal API reads the same file from the
 * bundle (./api-bundle.ts) so its reference tools find an old id too. Each alias is checked
 * against the reference: an old id the reference has again, or a new id it does not have, is a
 * warning, and the alias is left out.
 */
import { fileURLToPath } from 'node:url';
import type { Files } from '../files.ts';
import type { Context } from './context.ts';

/** The aliases file: `{ about, aliases: { <old id>: <new id> } }`. */
export const REFERENCE_ALIASES_FILE = fileURLToPath(new URL('../../shared/reference-aliases.json', import.meta.url));

/** The aliases as the file has them, or none when there is no file. */
export function readAliases(files: Files, path = REFERENCE_ALIASES_FILE): Record<string, string> {
  const text = files.text(path);
  if (text === null) return {};
  const parsed = JSON.parse(text) as { aliases?: Record<string, string> };
  return parsed.aliases ?? {};
}

/** The aliases that hold for this reference, in the file's order. */
export function checkAliases(context: Context, aliases: Record<string, string>): Record<string, string> {
  const valid: Record<string, string> = {};
  for (const [oldId, newId] of Object.entries(aliases)) {
    if (context.ids.has(oldId)) context.warn(`The alias ${oldId} → ${newId} is not used: the reference has ${oldId} again`);
    else if (!context.ids.has(newId)) context.warn(`The alias ${oldId} → ${newId} leads nowhere: the reference has no ${newId}`);
    else valid[oldId] = newId;
  }
  return valid;
}
