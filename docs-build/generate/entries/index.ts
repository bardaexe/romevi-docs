// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/**
 * Every reference entry but the classes and natives, kind by kind in the reference index's order
 * of making: tables first (the classes' pages then get the tables they use), then reasons (which
 * need the members' reasons gathered while the classes were made), then the rest.
 */
import { refUrl } from '../../../shared/names.ts';
import type { ClassPage, RefEntry } from '../../../shared/types.ts';
import { linkClassShapes } from '../classes.ts';
import type { Context } from '../context.ts';
import type { ReferenceHtml } from '../types-html.ts';
import type { Uses } from '../uses.ts';
import { aceEntries, principalEntries } from './aces.ts';
import { commandEntries } from './commands.ts';
import { convarEntries } from './convars.ts';
import { eventEntries } from './events.ts';
import { globalEntries } from './globals.ts';
import { manifestEntries } from './manifest.ts';
import { reasonEntries } from './reasons.ts';
import { settingEntries } from './settings.ts';
import { addUsedBy, shapeEntries } from './shapes.ts';

/** The entries, each with its facts; their addresses go to the sitemap. */
export function buildEntries(context: Context, html: ReferenceHtml, uses: Uses, classPages: ClassPage[]): RefEntry[] {
  const { api } = context;
  const reference: RefEntry[] = shapeEntries(html, uses, api.shapes);
  linkClassShapes(classPages, uses, reference);
  addUsedBy(html, uses, reference);
  reference.push(
    ...reasonEntries(html, uses, api.reasons),
    ...globalEntries(html, api.globals),
    ...eventEntries(html, api.events),
    ...commandEntries(html, context.ids, api.commands),
    ...settingEntries(html, api.settings),
    ...convarEntries(html, api.convars),
    ...manifestEntries(html, api.manifest),
    ...aceEntries(html, api.aces),
    ...principalEntries(html, api.principals),
  );
  for (const entry of reference) {
    entry.facts = entry.facts.filter(([, value]) => value);
    context.urls.push(refUrl(entry.id));
  }
  return reference;
}
