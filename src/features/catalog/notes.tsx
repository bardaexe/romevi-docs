// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The notes a catalog page carries: wardrobes, keys only, which value natives take, credits. */

import { PackageSearch } from 'lucide-react';
import { type ReactNode } from 'react';
import { Link } from 'react-router';
import { Empty } from '@/ui/empty';
import { type CatalogKindSpec } from '@shared/catalog-kinds';
import { manifest } from '@/data/files';
import type { CatalogKindInfo } from '@shared/types';

/** Peds: how many have a wardrobe, with their outfits and the pieces those hold; nothing for other kinds. */
export function WardrobesNote({ info }: { info: CatalogKindInfo }) {
  const wardrobes = info.wardrobes;
  if (!wardrobes) return null;
  return (
    <p className="mt-2 text-secondary text-fg-3">
      {wardrobes.peds.toLocaleString('en')} have a wardrobe: {wardrobes.outfits.toLocaleString('en')} outfits in all ({wardrobes.named.toLocaleString('en')} with a name, the others known by their hash), holding {wardrobes.pieces.toLocaleString('en')} pieces. A ped’s page lists its outfits and what each is made of.
    </p>
  );
}

/** How many of a kind are known by their key only, and how scripts use them; nothing when none are. */
export function KeyOnlyNote({ info }: { info: CatalogKindInfo }) {
  const unnamed = info.count - info.named;
  if (unnamed <= 0) return null;
  if (info.note === 'number') {
    return (
      <p className="mt-2 text-secondary text-fg-3">
        {info.named.toLocaleString('en')} have a name. The other {unnamed.toLocaleString('en')} are known by their number only: their meaning is not known yet.
      </p>
    );
  }
  return (
    <p className="mt-2 text-secondary text-fg-3">
      {info.named.toLocaleString('en')} have a name. The other {unnamed.toLocaleString('en')} are known by their key only: {info.section === 'game' ? 'no name of the game’s is known for them, and a title that describes them stands in' : 'their names are not known'}, so the list shows them after the named ones, and scripts use them by their {info.note === 'model' ? 'model key' : 'hash'}.
    </p>
  );
}

const hashLink = 'font-mono text-fg-2 underline decoration-line underline-offset-2 hover:text-fg';

/** `A`, `A and B`, `A, B and C`. */
function joinWords(items: ReactNode[]) {
  return items.flatMap((item, i) => (i === 0 ? [item] : [i === items.length - 1 ? ' and ' : ', ', item]));
}

function NativeNames({ names }: { names: string[] }) {
  return joinWords(
    names.map((native) => (
      <Link key={native} to={`/natives/${native}`} className="font-mono break-all text-fg-2 hover:text-fg hover:underline">
        {native}
      </Link>
    )),
  );
}

/** The one line each catalog page carries: which value natives take. */
export function HashNote({ note, takes }: { note: CatalogKindSpec['note']; takes?: string[] }) {
  if (note === 'number') {
    if (!takes?.length) return null;
    return (
      <p className="text-secondary text-fg-3">
        <b className="font-semibold text-fg-2">Number</b> is the value <NativeNames names={takes} /> take. The name is the game’s own word for it; natives do not take it.
      </p>
    );
  }
  if (note === 'model') {
    return (
      <p className="text-secondary text-fg-3">
        <b className="font-semibold text-fg-2">Model key</b> is the 64-bit key models go by: scripts give the name, or{' '}
        <Link to="/reference/class/Hash#function-Model" className={hashLink}>
          Hash.Model(name)
        </Link>
        .{' '}
        <Link to="/reference/class/Hash#function-Of" className={hashLink}>
          Hash.Of(name)
        </Link>{' '}
        gives the 32-bit name hash (<b className="font-semibold text-fg-2">JOAAT</b>), which model natives don’t take.
      </p>
    );
  }
  return (
    <p className="text-secondary text-fg-3">
      <b className="font-semibold text-fg-2">Hash</b> is the 32-bit JOAAT of the name (
      <Link to="/reference/class/Hash#function-Of" className={hashLink}>
        Hash.Of(name)
      </Link>
      )
      {note === 'weapon' ? (
        ', the value weapon natives take; they take the name too.'
      ) : takes?.length ? (
        <>
          , the value{' '}
          <NativeNames names={takes} />{' '}
          {takes.length === 1 ? 'takes; it takes' : 'take; they take'} the name too.
        </>
      ) : (
        '.'
      )}
    </p>
  );
}

export function Credits() {
  return (
    <footer className="mt-14 border-t border-line pt-4 text-caption leading-relaxed text-fg-4">
      Names, keys, classes, colours and pictures are read from the game{manifest.catalog?.gameBuild ? ` (${manifest.catalog.gameBuild})` : ''}; pictures © Rockstar Games. Vehicle, weapon and ped stats come from{' '}
      <a href="https://github.com/DurtyFree/gta-vi-data-dumps" target="_blank" rel="noopener noreferrer" className="underline hover:text-fg-3">
        DurtyFree’s GTA VI data dumps
      </a>
      . Some vehicle names come from{' '}
      <a href="https://github.com/NotHGM/gta6-hash-database" target="_blank" rel="noopener noreferrer" className="underline hover:text-fg-3">
        NotHGM’s gta6-hash-database
      </a>{' '}
      (MIT License, Copyright © 2026 NotHGM).
    </footer>
  );
}

export function ComingSoon() {
  return (
    <Empty icon={PackageSearch} title="Coming soon">
      The catalog of the game’s vehicles, weapons, peds, clothing, objects, effects, blips and markers, with their names and keys, is on its way.
    </Empty>
  );
}
