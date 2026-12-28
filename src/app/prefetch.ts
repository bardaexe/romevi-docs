// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * A route's data, started when the route is matched: in parallel with its page's code rather
 * than after it. Each uses the same query (key and fetch) as the page's own hook, so the page
 * finds the request already made and the file is fetched once.
 */
import { docFileQuery } from '@/data/files';
import { guideByPath } from '@/data/guides';
import { findNative, nativesQuery } from '@/data/natives';
import { classByName, referenceQuery } from '@/data/reference';
import { queryClient } from './query-client';

export const prefetchFile = (name: string | undefined) => {
  if (name) void queryClient.prefetchQuery(docFileQuery(name));
};

export const prefetchGuide = (path: string) => prefetchFile(guideByPath(path)?.file);

export const prefetchClass = (name: string) => prefetchFile(classByName(name)?.file);

export const prefetchReference = () => void queryClient.prefetchQuery(referenceQuery);

export const prefetchNatives = () => void queryClient.prefetchQuery(nativesQuery);

/** The natives' index, then the domain file of the native named. */
export function prefetchNative(name: string) {
  void queryClient
    .fetchQuery(nativesQuery)
    .then((natives) => {
      const row = findNative(natives, name);
      prefetchFile(row && `natives/${row.domain}.json`);
    })
    .catch(() => {});
}
