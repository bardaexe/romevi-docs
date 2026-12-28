// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** /catalog */

import { Boxes } from 'lucide-react';
import { Link } from 'react-router';
import { Crumbs, DOC_COLUMN, PageTitle, PartTitle } from '@/layout/page-parts';
import { CATALOG_SECTIONS } from '@shared/catalog-kinds';
import { manifest } from '@/data/files';
import { useDocMeta } from '@/layout/meta';
import type { CatalogKindInfo } from '@shared/types';
import { ICONS } from './labels';
import { ComingSoon, Credits, HashNote } from './notes';

export function CatalogHome() {
  useDocMeta('Game catalog', 'GTA VI’s vehicles, weapons, peds, clothing, hair, make-up and tattoos, objects, animations, particle effects, explosions, ped flags, blips and markers: names, model keys and hashes ready to copy for ROME VI scripts.', '/catalog');
  const catalog = manifest.catalog;
  const notes = new Set(catalog?.kinds.map((kindInfo) => kindInfo.note));
  return (
    <div className={DOC_COLUMN}>
      <Crumbs items={[{ to: '/', label: 'Docs' }, { label: 'Game catalog' }]} />
      <PageTitle title="Game catalog" lead="The game’s vehicles, weapons, peds, clothing, hair, make-up and tattoos, objects and animations, its effects, ammunition and ped flags, its blips and its markers: their names, and the keys scripts pass to natives, ready to copy." />
      {!catalog ? (
        <ComingSoon />
      ) : (
        <>
          {CATALOG_SECTIONS.map((section) => {
            const kinds = catalog.kinds.filter((kindInfo) => kindInfo.section === section.id);
            if (kinds.length === 0) return null;
            return (
              <section key={section.id} aria-labelledby={`catalog-${section.id}`}>
                {section.id !== 'game' && (
                  <>
                    <PartTitle id={`catalog-${section.id}`}>{section.title}</PartTitle>
                    <p className="-mt-1 mb-3 text-secondary text-fg-3">{section.lead}</p>
                  </>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  {kinds.map((kindInfo) => (
                    <KindCard key={kindInfo.kind} info={kindInfo} />
                  ))}
                </div>
              </section>
            );
          })}
          <div className="mt-8 space-y-2 rounded-lg border border-line p-4">
            {(['model', 'weapon', 'hash'] as const)
              .filter((note) => notes.has(note) && !(note === 'hash' && notes.has('weapon')))
              .map((note) => (
                <HashNote key={note} note={note} />
              ))}
          </div>
          <Credits />
        </>
      )}
    </div>
  );
}

function KindCard({ info: kindInfo }: { info: CatalogKindInfo }) {
  const Icon = ICONS[kindInfo.kind] ?? Boxes;
  return (
    <Link to={`/catalog/${kindInfo.kind}`} className="group flex gap-4 rounded-lg border border-line p-4 transition-colors hover:border-line-2 hover:bg-fill-1">
      <Icon className="mt-0.5 size-5 shrink-0 text-fg-3" strokeWidth={1.75} />
      <span className="min-w-0">
        <span className="flex items-baseline gap-2">
          <span className="font-display text-lead font-semibold text-fg group-hover:text-accent-fg">{kindInfo.title}</span>
          <span className="text-caption text-fg-4 tabular-nums">{kindInfo.count.toLocaleString('en')}</span>
        </span>
        {kindInfo.images > 0 && <span className="block text-secondary text-fg-3">{kindInfo.images.toLocaleString('en')} with a picture</span>}
        {kindInfo.wardrobes && (
          <span className="block text-secondary text-fg-3">
            {kindInfo.wardrobes.peds.toLocaleString('en')} with a wardrobe, {kindInfo.wardrobes.outfits.toLocaleString('en')} outfits
          </span>
        )}
        {kindInfo.named < kindInfo.count && (
          <span className="block text-secondary text-fg-3">
            {kindInfo.named.toLocaleString('en')} named, {(kindInfo.count - kindInfo.named).toLocaleString('en')} known by their key only
          </span>
        )}
      </span>
    </Link>
  );
}
