// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** /catalog/:kind */

import { useParams } from 'react-router';
import { Crumbs, DOC_COLUMN, DocsNotFound } from '@/layout/page-parts';
import { catalogKind } from '@/data/catalog';
import { manifest } from '@/data/files';
import { useDocMeta } from '@/layout/meta';
import { CatalogList } from './list';
import { ComingSoon } from './notes';

export function CatalogKindPage() {
  const { kind = '' } = useParams();
  const info = catalogKind(kind);
  useDocMeta(info?.title ?? 'Game catalog', info ? `All ${info.count.toLocaleString('en')} GTA VI ${info.title.toLowerCase()}: names, ${info.classes.length > 0 ? 'classes and ' : ''}keys for ROME VI scripts.` : '', `/catalog/${kind}`);
  if (!manifest.catalog) {
    return (
      <div className={DOC_COLUMN}>
        <Crumbs items={[{ to: '/', label: 'Docs' }, { to: '/catalog', label: 'Game catalog' }]} />
        <ComingSoon />
      </div>
    );
  }
  if (!info) return <DocsNotFound what="part of the catalog" />;
  return <CatalogList key={info.kind} info={info} />;
}
