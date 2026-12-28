// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** /reference/class/:name */

import { useEffect } from 'react';
import { useLocation, useParams } from 'react-router';
import { DocsNotFound, LoadFailed, PageSkeleton } from '@/layout/page-parts';
import { useDocFile } from '@/data/files';
import { classByName } from '@/data/reference';
import { useDocMeta } from '@/layout/meta';
import type { ClassPage } from '@shared/types';
import { ClassView } from './class-view';
import { CLASS_KIND, strip } from './labels';

function useHashScroll(ready: boolean) {
  const { hash } = useLocation();
  useEffect(() => {
    if (!ready || !hash) return;
    const element = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (element) requestAnimationFrame(() => element.scrollIntoView({ block: 'start' }));
  }, [ready, hash]);
}

export function ClassPageRoute() {
  const { name = '' } = useParams();
  const info = classByName(name);
  const { data, error, isPending } = useDocFile<ClassPage>(info?.file ?? null);
  useDocMeta(info ? `${info.name} (${CLASS_KIND[info.kind]?.one.toLowerCase() ?? 'class'})` : name, info ? `${info.name}, ${CLASS_KIND[info.kind]?.one.toLowerCase() ?? 'class'} of ROME VI’s scripting API: ${strip(info.summary)}` : '', `/reference/class/${info?.name ?? name}`);
  useHashScroll(!!data);
  if (!info) return <DocsNotFound what="class" />;
  if (isPending) return <PageSkeleton />;
  if (error || !data) return <LoadFailed error={error} />;
  return <ClassView classPage={data} />;
}
