// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The reference: the classes as the manifest lists them, and every other entry (one file, kept once loaded). */
import { useQuery } from '@tanstack/react-query';
import type { ClassInfo, RefEntry } from '@shared/types';
import { fetchDocFile, manifest } from './files';

/** The id that took the place of an id that is gone (the manifest's aliases), or undefined. */
export function renamedTo(id: string): string | undefined {
  return Object.hasOwn(manifest.aliases, id) ? manifest.aliases[id] : undefined;
}

/** A class or group by name, as the manifest lists them. */
export function classByName(name: string): ClassInfo | undefined {
  return manifest.classes.find((classInfo) => classInfo.name === name);
}

export interface Reference {
  entries: RefEntry[];
  byId: Map<string, RefEntry>;
}

let referencePromise: Promise<Reference> | undefined;
export function loadReference(): Promise<Reference> {
  referencePromise ??= fetchDocFile<RefEntry[]>('reference.json').then((entries) => ({
    entries,
    byId: new Map(entries.map((entry) => [entry.id, entry])),
  }));
  return referencePromise;
}

/** The reference's query: the hook's, and the prefetch a route starts before its page has loaded. */
export const referenceQuery = { queryKey: ['docs-reference'], queryFn: loadReference, staleTime: Infinity, gcTime: Infinity };

export function useReference() {
  return useQuery(referenceQuery);
}
