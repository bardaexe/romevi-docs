// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** A list's rows: cards with pictures or swatches, names with their keys. */

import { Boxes } from 'lucide-react';
import { useMemo, useState, type ComponentType } from 'react';
import { Link } from 'react-router';
import { namePicture } from '@/data/catalog';
import { classNames } from '@/lib/class-names';
import { CopyValue } from '@/layout/page-parts';
import { type CatalogKindSpec } from '@shared/catalog-kinds';
import { catalogSlug } from '@shared/names';
import { joaat, modelKey } from '@shared/hashes';
import type { CatalogKindInfo, CatalogItem, CatalogRow } from '@shared/types';
import { DictionaryRow } from './dictionaries';
import { characterLabel, classLabel, entryNumber, entryTitle, ICONS, prettyClass } from './labels';

/** `ff74a6ff` → `#ff74a6ff`, or nothing for a value that is not 8 hex digits. */
export function swatchColour(value: string | undefined) {
  return value && /^[0-9a-f]{8}$/i.test(value) ? `#${value}` : undefined;
}

/** A colour's tile: the colour over a checkerboard, so its alpha shows. */
/** A swatch of one colour or several (hair: from root to tip), as a CSS background; nothing for anything else. */
export function swatchBackground(value: string | undefined) {
  const colours = value?.split('-').map(swatchColour);
  if (!colours?.every((colour) => colour)) return undefined;
  return colours.length === 1 ? colours[0] : `linear-gradient(100deg, ${colours.join(', ')})`;
}

export function SwatchTile({ value, className }: { value: string; className?: string }) {
  return (
    <div className={classNames('overflow-hidden rounded-md bg-[repeating-conic-gradient(#808080_0%_25%,#c0c0c0_0%_50%)] bg-[length:16px_16px]', className)}>
      <div className="size-full" style={{ background: value }} />
    </div>
  );
}

/**
 * An entry's picture, loaded only when it scrolls near; if it fails to load, the kind's icon in
 * its place instead of a broken image.
 */
export function Picture({ src, alt = '', className, fallback: Fallback, fallbackClassName }: { src: string; alt?: string; className?: string; fallback: ComponentType<{ className?: string; strokeWidth?: number }>; fallbackClassName?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (failed === src) return <Fallback className={fallbackClassName ?? 'size-7 text-fg-4'} strokeWidth={1.25} />;
  return <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(src)} className={className} />;
}

/** What a picture stands on: a middle grey for a render (from the pictures' storage) and a tattoo's drawing, which may be black. */
export function pictureGround(src: string | undefined, entryClass?: string) {
  return src && (src.startsWith('https://') || entryClass === 'Tattoos') ? 'bg-render' : 'bg-fill-1';
}

function Thumb({ entry, info, className }: { entry: CatalogRow; info: CatalogKindSpec; className?: string }) {
  const Icon = ICONS[info.kind] ?? Boxes;
  const glyph = info.picture === 'glyph';
  const colour = swatchColour(entry.swatch);
  if (info.picture === 'swatch' && colour) return <SwatchTile value={colour} className={className} />;
  return (
    <div className={classNames('relative grid place-items-center overflow-hidden rounded-md', glyph ? 'bg-ground' : 'bg-fill-1', className)}>
      {colour && <span className="absolute right-2 bottom-2 size-3 rounded-full ring-1 ring-white/30" style={{ backgroundColor: colour }} title={`Colour ${colour}`} />}
      {entry.image ? (
        <Picture src={entry.image} fallback={Icon} className={classNames('object-contain', glyph ? 'size-16 [image-rendering:pixelated]' : 'size-full p-2')} />
      ) : (
        <Icon className="size-7 text-fg-4" strokeWidth={1.25} />
      )}
    </div>
  );
}

export function Cards({ info, items }: { info: CatalogKindInfo; items: CatalogRow[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {items.map((entry) => (
        <li key={entry.name ?? entry.hash}>
          <Link to={`/catalog/${info.kind}/${catalogSlug(entry)}`} className="group flex h-full flex-col gap-2 rounded-lg border border-line p-2.5 transition-colors hover:border-line-2 hover:bg-fill-1">
            <Thumb entry={entry} info={info} className="aspect-[2/1] w-full" />
            <span className="min-w-0 px-0.5">
              <span className={classNames('block truncate text-body text-fg group-hover:text-accent-fg', !entry.display_name && 'font-mono text-[13px]')}>{entryTitle(entry)}</span>
              <span className="block truncate text-caption text-fg-3">{[entry.display_name ? entry.name : null, entry.character && characterLabel(entry.character), prettyClass(entry.class)].filter(Boolean).join(' · ') || ' '}</span>
              <code className="block truncate font-mono text-[11px] text-fg-4">{entry.hash}</code>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function NameRows({ info, items, pictures }: { info: CatalogKindInfo; items: CatalogItem[]; pictures?: string }) {
  return (
    <ul className="divide-y divide-line rounded-lg border border-line">
      {items.map((item, index) =>
        typeof item === 'string' ? (
          <NameRow key={item} info={info} name={item} picture={namePicture(info, item, index, pictures)} />
        ) : 'clips' in item ? (
          <DictionaryRow key={item.name} row={item} />
        ) : info.entries !== 'none' ? (
          <EntryRow key={item.name ?? item.hash} info={info} entry={item} />
        ) : (
          <NameRow key={item.name ?? item.hash} info={info} name={item.name ?? ''} hash={item.hash} joaat={item.joaat} picture={item.name ? namePicture(info, item.name, index, pictures) : undefined} />
        ),
      )}
    </ul>
  );
}

/** A row of a kind of full entries: its name (or label), whose it is and its class, linked to its page; and its keys. */
function EntryRow({ info, entry }: { info: CatalogKindInfo; entry: CatalogRow }) {
  const about = [entry.character && characterLabel(entry.character), classLabel(info, entry.class)].filter(Boolean).join(' · ');
  const number = info.note === 'number' ? entryNumber(entry) : undefined;
  // The name under a title that is not it.
  const name = entry.display_name && entry.name;
  const swatch = entry.image ? undefined : swatchBackground(entry.swatch);
  const Icon = ICONS[info.kind] ?? Boxes;
  return (
    <li className="flex flex-col gap-1.5 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-3">
      <Link to={`/catalog/${info.kind}/${catalogSlug(entry)}`} className="group flex min-w-0 flex-1 items-center gap-3">
        {swatch && <SwatchTile value={swatch} className="size-12 shrink-0" />}
        {info.images > 0 && !swatch && (
          <span className={classNames('grid size-12 shrink-0 place-items-center overflow-hidden rounded-md', pictureGround(entry.image, entry.class))}>
            {entry.image ? <Picture src={entry.image} fallback={Icon} fallbackClassName="size-5 text-fg-4" className="size-full object-contain p-0.5" /> : <Icon className="size-5 text-fg-4" strokeWidth={1.25} />}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className={classNames('block truncate text-fg group-hover:text-accent-fg', entry.display_name ? 'text-body' : 'font-mono text-[13px]')}>{entryTitle(entry)}</span>
          {(about || name) && (
            <span className="block truncate text-caption text-fg-3">
              {about}
              {name && <code className={classNames('font-mono text-fg-4', about && 'ml-2')}>{name}</code>}
            </span>
          )}
        </span>
      </Link>
      <span className="flex flex-wrap gap-1.5">
        {number !== undefined ? <CopyValue value={number} label="Number" /> : <CopyValue value={entry.hash} label={info.note === 'model' ? 'Key' : 'Hash'} />}
        {entry.joaat && <CopyValue value={entry.joaat} label="JOAAT" />}
      </span>
    </li>
  );
}

/** A name's picture, opening in full; the kind's icon where there is none. */
function NameThumb({ info, name, picture }: { info: CatalogKindInfo; name: string; picture?: string }) {
  const Icon = ICONS[info.kind] ?? Boxes;
  const tile = classNames('grid size-12 shrink-0 place-items-center overflow-hidden rounded-md', pictureGround(picture));
  if (!picture) return <span className={tile}><Icon className="size-5 text-fg-4" strokeWidth={1.25} /></span>;
  return (
    <a href={picture} target="_blank" rel="noreferrer" aria-label={`Picture of ${name}`} className={classNames(tile, 'transition-opacity hover:opacity-85')}>
      <Picture src={picture} fallback={Icon} fallbackClassName="size-5 text-fg-4" className="size-full object-contain p-0.5" />
    </a>
  );
}

/** A name and its two keys: worked out from the name unless the row carries them. */
function NameRow({ info, name, hash, joaat: given, picture }: { info: CatalogKindInfo; name: string; hash?: string; joaat?: string; picture?: string }) {
  const key = useMemo(() => hash ?? modelKey(name), [name, hash]);
  const nameHash = useMemo(() => given ?? joaat(name), [name, given]);
  return (
    <li className="flex flex-col gap-1.5 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-3">
      <span className="flex min-w-0 flex-1 items-center gap-3">
        {info.pictures && <NameThumb info={info} name={name} picture={picture} />}
        <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-fg">{name}</code>
      </span>
      <span className="flex flex-wrap gap-1.5">
        <CopyValue value={key} label="Key" />
        <CopyValue value={nameHash} label="JOAAT" />
      </span>
    </li>
  );
}
