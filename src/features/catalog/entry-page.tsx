// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** /catalog/:kind/:name */

import { useQuery } from '@tanstack/react-query';
import { type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { Boxes } from 'lucide-react';
import { Badge } from '@/ui/badge';
import { classNames } from '@/lib/class-names';
import { CodeBox, CopyValue, Crumbs, DOC_COLUMN, DocsNotFound, LoadFailed, PageSkeleton, PageTitle, PartTitle } from '@/layout/page-parts';
import { type CatalogKindSpec, EXAMPLE_WEAPON_SPEC } from '@shared/catalog-kinds';
import { catalogKind, fetchCatalogEntry } from '@/data/catalog';
import { useDocMeta } from '@/layout/meta';
import { refLabel, refUrl } from '@shared/names';
import type { CatalogEntry } from '@shared/types';
import { EntryParts } from './parts';
import { Wardrobe, WornBy } from './wardrobe';
import { characterLabel, classLabel, entryNumber, entryTitle, ICONS } from './labels';
import { Credits, HashNote } from './notes';
import { Picture, pictureGround, swatchBackground, swatchColour, SwatchTile } from './rows';
import { flatten, statLinks } from './stats';

function StatValue({ values, links }: { values: string[]; links: (string | null)[] }) {
  return (
    <>
      {values.map((value, i) => (
        <span key={i}>
          {i > 0 && ', '}
          {links[i] ? (
            <Link to={links[i]} className="text-accent-fg hover:underline">
              {value}
            </Link>
          ) : (
            value
          )}
        </span>
      ))}
    </>
  );
}

function usage(info: CatalogKindSpec, entry: CatalogEntry): { code: string; note: ReactNode } | null {
  if (!info.use || entry.no_use) return null;
  const use = info.use;
  if (use.kind === 'code') {
    // A name is passed as it is (natives hash it); one known by its key only, as its hash.
    if (use.needsFits && !entry.fits?.length) return null;
    const { code: lua, note } = (entry.looped && use.looped) || use;
    const key = entry.name ? `'${entry.name}'` : entry.hash;
    // An attachment's example gives a weapon spec that takes it.
    const code = lua
      .replaceAll('{key}', key)
      .replaceAll('{fits}', entry.fits?.[0] ?? EXAMPLE_WEAPON_SPEC)
      .replaceAll('{hash}', entry.hash)
      .replaceAll('{class}', entry.class ?? '')
      .replaceAll('{number}', entryNumber(entry) ?? '');
    return { code, note: entry.name || !lua.includes('{key}') ? note : `${note} Its name is not known, so the example passes its hash.` };
  }
  if (!entry.name) {
    // Known by its key only: a kind used by hash still is.
    if (use.kind !== 'hash') return null;
    return { code: `local hash = ${entry.hash} -- its name is not known`, note: 'The game holds no name for it, so scripts use its hash: the number Hash.Of would give for its name.' };
  }
  if (use.kind === 'create') {
    return {
      code: `Command.Register('spawn', function(player)\n    if not player then return end\n    ${use.class}.Create('${entry.name}', player:GetPosition())\nend)`,
      note: (
        <>
          A shared one, every game shows it:{' '}
          <Link to={`/reference/class/${use.class}#function-Create`} className="font-mono text-accent-fg hover:underline">
            {use.class}.Create
          </Link>
          . Natives that take a model take the name too.
        </>
      ),
    };
  }
  if (use.kind === 'give-weapon') {
    return {
      code: `Player.OnSpawned(function(player)\n    player:GiveWeapon('${entry.name}')\nend)`,
      note: (
        <>
          The server keeps the weapon it gives:{' '}
          <Link to="/reference/class/Player#method-GiveWeapon" className="font-mono text-accent-fg hover:underline">
            player:GiveWeapon
          </Link>
          .
        </>
      ),
    };
  }
  return { code: `local hash = Hash.Of('${entry.name}') -- ${entry.hash}`, note: use.note ?? 'Natives that take this hash take it as it is, or the name.' };
}

/** The reference entries that take what the page is about. */
function ApiLinks({ ids }: { ids: string[] }) {
  return (
    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-secondary">
      {ids.map((id) => (
        <Link key={id} to={refUrl(id)} className="font-mono text-accent-fg hover:underline">
          {refLabel(id)}
        </Link>
      ))}
    </p>
  );
}

export function CatalogEntryPage() {
  const { kind = '', name = '' } = useParams();
  const info = catalogKind(kind);
  const cards = !!info && info.entries !== 'none';
  const { data: entry, error, isPending } = useQuery({ queryKey: ['catalog-entry', kind, name], queryFn: () => fetchCatalogEntry(info!, name), enabled: cards, staleTime: Infinity });
  useDocMeta(entry && info ? `${entry.display_name && entry.name ? `${entry.display_name} (${entry.name})` : entryTitle(entry)}, GTA VI ${info.singular}` : name, entry && info ? `${entryTitle(entry)} (${entry.name ?? entry.hash}), a GTA VI ${info.singular}: its ${info.note === 'model' ? 'model key and ' : ''}hashes for ROME VI scripts.` : '', `/catalog/${kind}/${name}`);
  if (!info || !cards) return <DocsNotFound what="part of the catalog" />;
  if (isPending) return <PageSkeleton />;
  if (error) return <LoadFailed error={error} />;
  if (!entry) return <DocsNotFound what={info.singular} />;
  const stats = entry.stats ? flatten(entry.stats) : [];
  const use = usage(info, entry);
  const number = info.note === 'number' ? entryNumber(entry) : undefined;
  const glyph = info.picture === 'glyph';
  const colour = swatchColour(entry.swatch);
  const swatch = swatchBackground(entry.swatch);
  return (
    <div className={DOC_COLUMN}>
      <Crumbs items={[{ to: '/', label: 'Docs' }, { to: '/catalog', label: 'Game catalog' }, { to: `/catalog/${kind}`, label: info.title }, { label: entryTitle(entry) }]} />
      <PageTitle title={entryTitle(entry)} mono={!entry.display_name}>
        {entry.class && <Badge>{classLabel(info, entry.class)}</Badge>}
        {entry.character && <Badge>{characterLabel(entry.character)}</Badge>}
        {!entry.name && <Badge tone="warn">{number === undefined ? 'Known by its key only' : 'Known by its number only'}</Badge>}
        {entry.name_source === 'concluded' && <Badge tone="warn">Name concluded</Badge>}
      </PageTitle>
      {swatch && (info.picture === 'swatch' || !entry.image) ? (
        <SwatchTile value={swatch} className="mb-6 h-32 w-full border border-line" />
      ) : (
        entry.image && (
          <div className={classNames('relative mb-6 grid place-items-center rounded-lg border border-line p-4', glyph ? 'bg-ground' : pictureGround(entry.image, entry.class))}>
            {colour && <span className="absolute right-3 bottom-3 size-5 rounded-full ring-1 ring-white/30" style={{ backgroundColor: colour }} title={`Colour ${colour}`} />}
            <Picture src={entry.image} alt={entryTitle(entry)} fallback={ICONS[info.kind] ?? Boxes} fallbackClassName="size-12 text-fg-4" className={classNames('object-contain', glyph ? 'size-32 [image-rendering:pixelated]' : 'max-h-[256px] w-auto max-w-full')} />
          </div>
        )
      )}
      {entry.picture_note && <p className="-mt-4 mb-6 text-secondary text-fg-3">{entry.picture_note}</p>}
      {!entry.image && entry.no_picture && <p className="mb-6 rounded-lg border border-line bg-fill-1 px-4 py-3 text-secondary text-fg-3">No picture: {entry.no_picture}.</p>}
      <div className="flex flex-col items-start gap-2">
        {number !== undefined && <CopyValue value={number} label="Number" />}
        {info.classTitle && entry.class && <CopyValue value={entry.class} label={info.classTitle} />}
        {entry.name && <CopyValue value={entry.name} label="Name" />}
        <CopyValue value={entry.hash} label={info.note === 'model' ? 'Model key' : number === undefined ? 'Hash' : 'Hash of its name'} />
        {entry.joaat && <CopyValue value={entry.joaat} label="JOAAT" />}
      </div>
      <div className="mt-4">
        <HashNote note={info.note} takes={info.takes} />
      </div>
      {use && (
        <>
          <PartTitle>Use it</PartTitle>
          <CodeBox code={use.code} label="Lua" />
          <p className="mt-2 text-secondary text-fg-3">{use.note}</p>
          {info.api && <ApiLinks ids={info.api} />}
        </>
      )}
      {entry.no_use && <p className="mt-4 text-secondary text-fg-3">{entry.no_use}</p>}
      {entry.wardrobe && Array.isArray(entry.wardrobe.outfits) && <Wardrobe wardrobe={entry.wardrobe} />}
      <WornBy entry={entry} />
      <EntryParts kind={kind} entry={entry} />
      {stats.length > 0 && (
        <>
          <PartTitle>Data</PartTitle>
          <div className="doc-table">
            <table>
              <tbody>
                {stats.map(([key, value]) => (
                  <tr key={key}>
                    <td className="text-fg-3">{key}</td>
                    <td className="w-full font-mono text-[13px] break-all text-fg-2">
                      <StatValue values={value} links={statLinks(entry, key, value.length)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {(entry.display_name_source || entry.name_source || entry.image_via) && (
        <p className="mt-6 text-caption text-fg-4">
          {entry.display_name_source === 'nothgm-items' && 'Name from NotHGM’s gta6-hash-database (MIT). '}
          {entry.display_name_source === 'dll-cheat-list' && 'Name from the game’s own cheat list. '}
          {entry.display_name_source === 'shop' && 'Titled with the name the game’s shops give it. '}
          {entry.display_name_source === 'colour-set' && 'Titled after the game’s own hair colour set. '}
          {entry.display_name_source === 'description' && 'The title is a description written for this list, not a name from the game. '}
          {entry.display_name_source === 'words' && 'The title is the name in words. '}
          {entry.name_source === 'concluded' && 'The name fits the hash the game holds, but nothing else proves it. '}
          {entry.name_source === 'hash' && 'The name follows the game’s naming for this model, and its hash is this entry’s. '}
          {entry.image_via && `Picture of ${entry.image_via}.`}
        </p>
      )}
      <Credits />
    </div>
  );
}
