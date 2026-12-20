// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { ChevronRight, Search } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Badge } from '@/ui/badge';
import { Input } from '@/ui/input';
import { Pagination } from '@/ui/pagination';
import { classNames } from '@/lib/class-names';
import { CopyValue, PartTitle } from '@/layout/page-parts';
import { QUERY_MAX_LENGTH, readPage, withPage } from './state';
import { encodeName } from '@shared/names';
import { type CatalogEntry, type CatalogWardrobe, OUTFIT_FIELD, PIECE_FIELD, type WardrobeOutfit, type WardrobePiece } from '@shared/types';

/*
 * A ped's wardrobe on its page: its outfits, a page of them at a time, each opening onto the
 * pieces it holds; and on a garment's page, the peds whose wardrobes hold it. The page's address
 * keeps the state: `page`, `q` (narrows the outfits) and `outfit` (the one open).
 */

/** A piece's key, category, description and state: what a search looks in (not its clothing address). */
const SEARCHED_PIECE_FIELDS = PIECE_FIELD.clothing;

/** Outfits a page. */
export const OUTFITS_PAGE = 20;

/** An outfit as the page names it: its name, or its hash when the game's data spells none. */
export function outfitLabel(outfit: WardrobeOutfit) {
  return outfit[OUTFIT_FIELD.name] ?? outfit[OUTFIT_FIELD.hash];
}

/**
 * The outfits a query keeps, with their place in the wardrobe: by the outfit's name, hash or
 * description, or by a piece it holds (its key, state, description or category). Upper and
 * lower case alike; an empty query keeps them all.
 */
export function findOutfits(wardrobe: CatalogWardrobe, query: string): { outfit: WardrobeOutfit; at: number }[] {
  const all = wardrobe.outfits.map((outfit, at) => ({ outfit, at }));
  const lowerQuery = query.trim().toLowerCase();
  if (!lowerQuery) return all;
  const piece = (wardrobePiece: WardrobePiece | undefined) => !!wardrobePiece && wardrobePiece.slice(0, SEARCHED_PIECE_FIELDS).some((field) => typeof field === 'string' && field.toLowerCase().includes(lowerQuery));
  return all.filter(({ outfit }) => [outfit[OUTFIT_FIELD.hash], outfit[OUTFIT_FIELD.name], outfit[OUTFIT_FIELD.description]].some((field) => field?.toLowerCase().includes(lowerQuery)) || outfit[OUTFIT_FIELD.pieces].some((i) => piece(wardrobe.pieces[i])));
}

/** The page an outfit is on, among `list`; 1 when it is not in it. */
export function pageOf(list: { outfit: WardrobeOutfit }[], wanted: string) {
  const i = list.findIndex(({ outfit }) => outfit[OUTFIT_FIELD.hash] === wanted || outfit[OUTFIT_FIELD.name] === wanted);
  return i < 0 ? 1 : Math.floor(i / OUTFITS_PAGE) + 1;
}

export function Wardrobe({ wardrobe }: { wardrobe: CatalogWardrobe }) {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const open = params.get('outfit') ?? '';
  const found = useMemo(() => findOutfits(wardrobe, query), [wardrobe, query]);
  const pages = Math.max(1, Math.ceil(found.length / OUTFITS_PAGE));
  // An outfit opened by its address, with no page given, is shown on its own page.
  const asked = params.get('page');
  const page = Math.min(asked ? readPage(asked) : open ? pageOf(found, open) : 1, pages);
  const shown = found.slice((page - 1) * OUTFITS_PAGE, page * OUTFITS_PAGE);
  const picked = wardrobe.outfits.filter((outfit) => outfit[OUTFIT_FIELD.picked]).length;
  const used = useMemo(() => new Set(wardrobe.outfits.flatMap((outfit) => outfit[OUTFIT_FIELD.pieces].map((i) => wardrobe.pieces[i]?.[PIECE_FIELD.key]))).size, [wardrobe]);

  const set = (change: (searchParams: URLSearchParams) => void, replace = true) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        change(next);
        return next;
      },
      { replace, preventScrollReset: true },
    );
  const toggle = (outfit: WardrobeOutfit) =>
    set((searchParams) => {
      if (open === outfit[OUTFIT_FIELD.hash] || open === outfit[OUTFIT_FIELD.name]) searchParams.delete('outfit');
      else searchParams.set('outfit', outfitLabel(outfit));
    });
  const search = (value: string) =>
    set((searchParams) => {
      if (value) searchParams.set('q', value);
      else searchParams.delete('q');
      searchParams.delete('page');
    });
  const to = (pageNumber: number) => ({ search: `?${withPage(params, pageNumber).toString()}` });

  // The outfit opened by the address comes into view once.
  const target = useRef<HTMLLIElement>(null);
  const scrolled = useRef(false);
  useEffect(() => {
    if (scrolled.current || !open || !target.current) return;
    scrolled.current = true;
    target.current.scrollIntoView?.({ block: 'start' });
  }, [open]);

  return (
    <>
      <PartTitle id="wardrobe">Wardrobe</PartTitle>
      <p className="text-body text-fg-2">
        {wardrobe.outfits.length.toLocaleString('en')} {wardrobe.outfits.length === 1 ? 'outfit' : 'outfits'}
        {picked > 0 && `, ${picked.toLocaleString('en')} of them picked by the game`}. They use {used.toLocaleString('en')} of the {wardrobe.items.toLocaleString('en')} items its wardrobe kit holds.
      </p>
      <p className="mt-2 text-secondary text-fg-3">
        The game dresses a ped of this model in one of these outfits. <b className="font-semibold text-fg-2">Picked by the game</b> marks the outfits the game itself may choose for a ped of this model; the number is the weight of that choice. An outfit is
        known by its name hash; its name is shown where the hash spells one (<code className="font-mono text-[13px]">outfit_03</code>). Its pieces are items of the wardrobe kit, each in a state; the garment words come from the labels of their models.
      </p>
      {(wardrobe.outfits.length > OUTFITS_PAGE || query) && (
        <div className="relative mt-4">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-4" />
          <Input type="search" value={query} onChange={(e) => search(e.target.value)} maxLength={QUERY_MAX_LENGTH} placeholder="Outfit, garment or key (0x…)" aria-label="Search the outfits" className="pl-9" />
        </div>
      )}
      <div className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-caption text-fg-4" aria-live="polite" aria-atomic="true">
          {found.length === 0 ? 'No outfit matches.' : `${pages > 1 ? `Page ${page} of ${pages} · ` : ''}${query ? `${found.length.toLocaleString('en')} of ` : ''}${wardrobe.outfits.length.toLocaleString('en')} outfits`}
        </p>
        {pages > 1 && <Pagination page={page} pages={pages} to={to} onGo={(pageNumber) => set((searchParams) => searchParams.set('page', String(pageNumber)), false)} label="Outfit pages" />}
      </div>
      {shown.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {shown.map(({ outfit, at }) => {
            const isOpen = open === outfit[OUTFIT_FIELD.hash] || open === outfit[OUTFIT_FIELD.name];
            return (
              <li key={`${outfit[OUTFIT_FIELD.hash]}-${at}`} ref={isOpen ? target : undefined} className="scroll-mt-24">
                <button type="button" onClick={() => toggle(outfit)} aria-expanded={isOpen} className="flex w-full items-start gap-2 px-3 py-2.5 text-left hover:bg-fill-1">
                  <ChevronRight className={classNames('mt-0.5 size-4 shrink-0 text-fg-4 transition-transform', isOpen && 'rotate-90')} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <code className="font-mono text-[13px] text-fg">{outfitLabel(outfit)}</code>
                      {outfit[OUTFIT_FIELD.picked] === 1 && <Badge tone="accent">Picked by the game{outfit[OUTFIT_FIELD.weight] !== null ? ` · ${outfit[OUTFIT_FIELD.weight]}` : ''}</Badge>}
                      <span className="text-caption text-fg-4">{outfit[OUTFIT_FIELD.pieces].length} pieces</span>
                    </span>
                    {outfit[OUTFIT_FIELD.description] && <span className="block truncate text-caption text-fg-3">{outfit[OUTFIT_FIELD.description]}</span>}
                  </span>
                </button>
                {isOpen && <OutfitPieces wardrobe={wardrobe} outfit={outfit} query={query} />}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

/**
 * An outfit's pieces grouped by category: the categories by word (those known by hash only
 * last), each piece keeping its place in the outfit within its category.
 */
export function byCategory(pieces: WardrobePiece[]): WardrobePiece[] {
  const rank = (piece: WardrobePiece) => {
    const category = piece[PIECE_FIELD.category];
    return `${category.startsWith('0x') ? 1 : 0}${category}`;
  };
  return pieces
    .map((piece, at) => ({ piece, at }))
    .sort((a, b) => (rank(a.piece) < rank(b.piece) ? -1 : rank(a.piece) > rank(b.piece) ? 1 : a.at - b.at))
    .map(({ piece }) => piece);
}

function OutfitPieces({ wardrobe, outfit, query }: { wardrobe: CatalogWardrobe; outfit: WardrobeOutfit; query: string }) {
  const pieces = byCategory(outfit[OUTFIT_FIELD.pieces].map((i) => wardrobe.pieces[i]).filter((piece): piece is WardrobePiece => !!piece));
  const outfitName = outfit[OUTFIT_FIELD.name];
  const lowerQuery = query.trim().toLowerCase();
  const marked = (piece: WardrobePiece) => !!lowerQuery && piece.slice(0, SEARCHED_PIECE_FIELDS).some((field) => typeof field === 'string' && field.toLowerCase().includes(lowerQuery));
  return (
    <div className="border-t border-line bg-fill-1/40 px-3 pt-3 pb-4">
      <div className="flex flex-wrap gap-1.5">
        {outfitName && <CopyValue value={outfitName} label="Name" />}
        <CopyValue value={outfit[OUTFIT_FIELD.hash]} label="Hash" />
      </div>
      <div className="doc-table mt-3">
        <table>
          <thead>
            <tr>
              <th>Item key</th>
              <th>Garment</th>
              <th>Category</th>
              <th>State</th>
            </tr>
          </thead>
          <tbody>
            {pieces.map((piece, i) => {
              const clothing = piece[PIECE_FIELD.clothing];
              return (
                <tr key={`${piece[PIECE_FIELD.key]}-${piece[PIECE_FIELD.state] ?? ''}-${i}`} className={classNames(marked(piece) && 'bg-accent-soft')} aria-current={marked(piece) || undefined}>
                  <td className="font-mono text-[13px] whitespace-nowrap">
                    {clothing ? (
                      <Link to={`/catalog/clothing/${encodeName(clothing)}`} className="text-accent-fg hover:underline">
                        {piece[PIECE_FIELD.key]}
                      </Link>
                    ) : (
                      <span className="text-fg-2">{piece[PIECE_FIELD.key]}</span>
                    )}
                  </td>
                  <td className="text-fg-2">{piece[PIECE_FIELD.description] ?? <span className="text-fg-4">no label</span>}</td>
                  <td className={classNames('text-fg-3', piece[PIECE_FIELD.category].startsWith('0x') && 'font-mono text-[13px]')}>{piece[PIECE_FIELD.category]}</td>
                  <td className="font-mono text-[13px] text-fg-3">{piece[PIECE_FIELD.state] ?? 'base'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pieces.some((piece) => piece[PIECE_FIELD.clothing]) && <p className="mt-2 text-caption text-fg-4">A linked key is in the clothing list.</p>}
    </div>
  );
}

/** On a garment's page: the peds whose wardrobe kits hold it, each linked, and how many more. */
export function WornBy({ entry }: { entry: CatalogEntry }) {
  const peds = entry.peds ?? [];
  if (!peds.length) return null;
  const more = (entry.peds_count ?? peds.length) - peds.length;
  return (
    <>
      <PartTitle id="peds">In the wardrobes of</PartTitle>
      <p className="mb-3 text-secondary text-fg-3">
        {(entry.peds_count ?? peds.length).toLocaleString('en')} {(entry.peds_count ?? peds.length) === 1 ? 'ped’s wardrobe kit holds' : 'peds’ wardrobe kits hold'} this item
        {more > 0 ? `; the first ${peds.length}, the story protagonists first:` : ':'}
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {peds.map((slug) => (
          <li key={slug}>
            <Link to={`/catalog/peds/${encodeName(slug)}?q=${encodeURIComponent(entry.hash)}`} className="inline-flex h-7 items-center rounded-md border border-line px-2 font-mono text-[13px] text-fg-2 hover:border-line-2 hover:text-accent-fg">
              {slug}
            </Link>
          </li>
        ))}
        {more > 0 && <li className="inline-flex h-7 items-center px-1 text-caption text-fg-4">and {more.toLocaleString('en')} more</li>}
      </ul>
    </>
  );
}
