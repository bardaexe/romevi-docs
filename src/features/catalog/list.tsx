// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** A kind's list: its search, filters, pages and rows. */

import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Input } from '@/ui/input';
import { Pagination } from '@/ui/pagination';
import { Switch } from '@/ui/switch';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useDebounced } from '@/lib/use-debounced';
import { Crumbs, LoadFailed, PageSkeleton, PageTitle } from '@/layout/page-parts';
import { preloadPages } from '@shared/catalog-kinds';
import { pageSearch, readListState, withFilter, withPage } from './state';
import { isFiltered, type CatalogFilters } from '@/data/catalog';
import type { CatalogKindInfo, CatalogRow } from '@shared/types';
import { catalogQueryKey, loadCatalogPage } from './fetch';
import { characterLabel, prettyClass } from './labels';
import { Credits, HashNote, KeyOnlyNote, WardrobesNote } from './notes';
import { Cards, NameRows } from './rows';

/** How long typing waits before it searches. */
const TYPING_MS = 300;

/** A field the keyboard is typing into: arrow keys stay its own. */
export function typingIn(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/**
 * The search field's text. It is kept here as it is typed and written to the address, which
 * follows a moment later: a field that showed the address would lose the keys typed before it
 * caught up. When the address changes on its own (Back, a link), the field takes it.
 */
export function useFieldText(inAddress: string, write: (value: string) => void) {
  const [text, setText] = useState(inAddress);
  const written = useRef<string[]>([]);
  useEffect(() => {
    const at = written.current.indexOf(inAddress);
    if (at >= 0) {
      written.current.splice(0, at + 1);
      return;
    }
    written.current = [];
    setText(inAddress);
  }, [inAddress]);
  const type = (value: string) => {
    written.current.push(value);
    setText(value);
    write(value);
  };
  return [text, type] as const;
}

export function CatalogList({ info }: { info: CatalogKindInfo }) {
  const [params, setParams] = useSearchParams();
  const { page, filters: typed } = readListState(params);
  const q = useDebounced(typed.q, TYPING_MS);
  const narrowed = useMemo<CatalogFilters | null>(() => {
    const f = { q, class: typed.class, character: typed.character, pictures: typed.pictures };
    return isFiltered(f) ? f : null;
  }, [q, typed.class, typed.character, typed.pictures]);
  const queryClient = useQueryClient();
  // Without filters the page count is known: a page past the end shows the last.
  const shown = narrowed ? page : Math.min(page, info.pages);
  const result = useQuery({
    queryKey: catalogQueryKey(info.kind, narrowed, shown),
    queryFn: ({ signal }) => loadCatalogPage(info, narrowed, shown, signal),
    staleTime: Infinity,
    gcTime: 10 * 60_000,
    placeholderData: keepPreviousData,
    retry: (count, error) => count < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
  });
  const data = result.data;
  const settled = result.isSuccess && !result.isPlaceholderData;
  const pages = data?.pages ?? info.pages;

  // A page out of range: the last one, and the address corrected.
  useEffect(() => {
    const last = narrowed ? (settled && data ? data.pages : 0) : info.pages;
    if (last > 0 && page > last) setParams((p) => withPage(p, last), { replace: true });
  }, [page, settled, data, info.pages, narrowed, setParams]);

  // Once the page has arrived: the next three, the first and the last, loaded ahead.
  useEffect(() => {
    if (!settled || !data) return;
    for (const n of preloadPages(shown, data.pages)) {
      void queryClient.prefetchQuery({ queryKey: catalogQueryKey(info.kind, narrowed, n), queryFn: ({ signal }) => loadCatalogPage(info, narrowed, n, signal), staleTime: Infinity, gcTime: 10 * 60_000 });
    }
  }, [settled, shown, data, info, narrowed, queryClient]);

  // A new query or filter: what is still loading for the previous one is dropped.
  useEffect(() => {
    if (!narrowed) return;
    const prefix = catalogQueryKey(info.kind, narrowed, 0).slice(0, -1);
    return () => void queryClient.cancelQueries({ queryKey: prefix, predicate: (query) => query.state.fetchStatus === 'fetching' });
  }, [narrowed, info.kind, queryClient]);

  const go = (n: number) => setParams((p) => withPage(p, n));
  const set = (key: 'q' | 'class' | 'character' | 'pictures', value: string | boolean) => setParams((p) => withFilter(p, key, value), { replace: true });
  const [text, type] = useFieldText(typed.q, (value) => set('q', value));

  // Left and Right turn the page, unless a field has the keyboard.
  const turn = useRef({ shown, pages, go });
  turn.current = { shown, pages, go };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || typingIn(e.target)) return;
      const { shown: at, pages: count, go: to } = turn.current;
      if (e.key === 'ArrowLeft' && at > 1) to(at - 1);
      else if (e.key === 'ArrowRight' && at < count) to(at + 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // A new page: the list's top comes into view.
  const top = useRef<HTMLDivElement>(null);
  const firstPage = useRef(shown);
  useEffect(() => {
    if (firstPage.current === shown) return;
    firstPage.current = -1;
    top.current?.scrollIntoView?.({ block: 'start' });
  }, [shown]);

  const noun = info.title.toLowerCase();
  const status = !data
    ? 'Loading…'
    : data.total === 0
      ? 'Nothing matches.'
      : `Page ${shown.toLocaleString('en')} of ${data.pages.toLocaleString('en')} · ${narrowed ? `${data.total.toLocaleString('en')} of ${info.count.toLocaleString('en')}` : info.count.toLocaleString('en')} ${noun}`;
  const to = (n: number) => ({ search: pageSearch(params, n) });

  return (
    <div className="mx-auto w-full max-w-[1120px]">
      <Crumbs items={[{ to: '/', label: 'Docs' }, { to: '/catalog', label: 'Game catalog' }, { label: info.title }]} />
      <PageTitle
        title={info.title}
        lead={
          <>
            {info.about && <p className="mb-2 text-secondary text-fg-2">{info.about}</p>}
            <HashNote note={info.note} takes={info.takes} />
            <KeyOnlyNote info={info} />
            <WardrobesNote info={info} />
          </>
        }
      />
      <div className="sticky top-14 z-10 -mx-5 flex flex-col gap-3 border-b border-line bg-page/90 px-5 py-3 backdrop-blur-md sm:-mx-10 sm:flex-row sm:items-center sm:px-10 lg:top-16">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-4" />
          <Input
            type="search"
            value={text}
            onChange={(e) => type(e.target.value)}
            maxLength={64}
            placeholder={info.entries === 'none' ? 'A name (chair, barrier…) or a key (0x…)' : 'Name, class or hash (0x…)'}
            aria-label={`Search ${noun}`}
            className="pl-9"
          />
        </div>
        {(info.classes.length > 1 || info.characters.length > 0 || (info.images > 0 && info.rows === 'cards')) && (
          <div className="flex flex-wrap items-center gap-3">
            {info.characters.length > 0 && <Select label="Character" value={typed.character} onChange={(v) => set('character', v)} all="Every character" options={info.characters.map((c) => [c.value, characterLabel(c.value)])} />}
            {info.classes.length > 1 && (
              <Select
                label="Class"
                value={typed.class}
                onChange={(v) => set('class', v)}
                all="Every class"
                options={[...info.classes].sort((a, b) => prettyClass(a.value).localeCompare(prettyClass(b.value))).map((c) => [c.value, prettyClass(c.value)])}
              />
            )}
            {info.images > 0 && info.rows === 'cards' && (
              <label className="flex shrink-0 cursor-pointer items-center gap-2 text-secondary text-fg-2">
                <Switch checked={typed.pictures} onCheckedChange={(v) => set('pictures', v)} label="With a picture only" />
                Pictures
              </label>
            )}
          </div>
        )}
      </div>
      <div ref={top} className="scroll-mt-40 lg:scroll-mt-44" />
      <div className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-caption text-fg-4" aria-live="polite" aria-atomic="true">
          {status}
        </p>
        <Pagination page={shown} pages={pages} to={to} onGo={go} />
      </div>
      {result.isPending ? (
        <PageSkeleton />
      ) : !data ? (
        <LoadFailed error={result.error} />
      ) : data.items.length === 0 ? (
        <p className="py-10 text-center text-body text-fg-3">{data.total === 0 ? 'Nothing matches.' : 'No entries on this page.'}</p>
      ) : (
        <div className={cn('transition-opacity duration-150', result.isPlaceholderData && 'opacity-60')} aria-busy={result.isFetching || undefined}>
          {info.rows === 'names' ? <NameRows info={info} items={data.items} /> : <Cards info={info} items={data.items as CatalogRow[]} />}
        </div>
      )}
      {data && data.pages > 1 && <Pagination page={shown} pages={pages} to={to} onGo={go} label="Pagination, at the end of the list" className="mt-6" />}
      <Credits />
    </div>
  );
}

function Select({ label, value, onChange, all, options }: { label: string; value: string; onChange: (value: string) => void; all: string; options: [string, string][] }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className="h-9 min-w-0 flex-1 cursor-pointer rounded-md border border-line bg-fill-1 px-2.5 text-body text-fg hover:border-line-2 sm:w-[200px] sm:flex-none pointer-coarse:h-11"
    >
      <option value="">{all}</option>
      {options.map(([v, text]) => (
        <option key={v} value={v}>
          {text}
        </option>
      ))}
    </select>
  );
}
