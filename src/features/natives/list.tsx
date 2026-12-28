// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** /natives: every native, filtered by name, hash or domain. */

import { Check, Search } from 'lucide-react';
import { useDeferredValue, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Virtuoso } from 'react-virtuoso';
import { Input } from '@/ui/input';
import { Switch } from '@/ui/switch';
import { classNames } from '@/lib/class-names';
import { Crumbs, LoadFailed, PageSkeleton, PageTitle } from '@/layout/page-parts';
import { manifest } from '@/data/files';
import { useNatives, type NativeRow } from '@/data/natives';
import { useDocMeta } from '@/layout/meta';
import { nativeName } from '@shared/names';
import { ConfidenceBadge, NativeDataCredit } from './badges';
import { Domains } from './domain-page';
import { Legend } from './legend';

/** How far past the visible rows the list draws, in pixels, so scrolling shows no blank rows. */
const RENDER_AHEAD_PX = 400;

/** The rows a first screen holds, and the least height of one, in pixels. */
const FIRST_ROWS = 24;
const ROW_PX = 40;

function matches(row: NativeRow, query: string, hash: string | null, loose: string[]) {
  if (hash) return row.hash.toLowerCase().startsWith(hash);
  if (row.key.includes(query)) return true;
  const name = row.name.toLowerCase().replace(/_/g, '');
  return loose.every((word) => row.key.includes(word) || name.includes(word));
}

export function NativesPage() {
  const natives = useNatives();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const domain = params.get('domain') ?? '';
  const documented = params.get('documented') === '1';
  const deferred = useDeferredValue(query);
  useDocMeta(
    'Game natives',
    `All ${manifest.natives.count.toLocaleString('en')} GTA VI natives ROME VI knows (game build ${manifest.natives.gameBuild}): search by name or hash, filter by domain, with how sure each name is and how to call each one.`,
    '/natives',
  );

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const rows = useMemo(() => {
    if (!natives.data) return [];
    const lowerQuery = nativeName(deferred).toLowerCase();
    const hash = /^0x[0-9a-f]+$/.test(lowerQuery) ? lowerQuery : null;
    const loose = lowerQuery.split(/\s+/).filter(Boolean).map((word) => word.replace(/_/g, ''));
    return natives.data.rows.filter((row) => (!domain || row.domain === domain) && (!documented || row.documented) && (!lowerQuery || matches(row, lowerQuery, hash, loose)));
  }, [natives.data, deferred, domain, documented]);

  return (
    <div className="mx-auto w-full max-w-[1120px]">
      <Crumbs items={[{ to: '/', label: 'Docs' }, { to: '/reference', label: 'Reference' }, { label: 'Game natives' }]} />
      <PageTitle
        title="Game natives"
        lead={
          <>
            GTA VI’s own script functions (game build {manifest.natives.gameBuild}), in {manifest.natives.domains} domains. In an in-game function, call one as{' '}
            <code className="font-mono text-[0.9em] text-fg">Native.&lt;Domain&gt;.&lt;NAME&gt;(…)</code>; from the server it runs in one player’s game, as{' '}
            <code className="font-mono text-[0.9em] text-fg">player.Native.&lt;Domain&gt;.&lt;NAME&gt;(…)</code>, or with <code className="font-mono text-[0.9em] text-fg">player.Native.Await…</code> to wait for its result.{' '}
            <Link to="/developers/natives" className="text-accent-fg hover:underline">
              The guide
            </Link>{' '}
            explains how.{' '}
            <Link to="/natives/values" className="text-accent-fg hover:underline">
              Flags and fixed values
            </Link>{' '}
            lists what their parameters take.
          </>
        }
      />
      <div className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-secondary text-fg-3">
        <span>
          <b className="font-semibold text-fg tabular-nums">{manifest.natives.count.toLocaleString('en')}</b> natives
        </span>
        <span>
          <b className="font-semibold text-fg tabular-nums">{manifest.natives.callable.toLocaleString('en')}</b> run
        </span>
        <span>
          <b className="font-semibold text-fg tabular-nums">{manifest.natives.documented.toLocaleString('en')}</b> fully documented
        </span>
      </div>
      {/* Until the server release that has this table: remove it with that release's sync. */}
      <p className="mb-4 text-secondary text-fg-3">
        This list is newer than the current server version: a few names and types only work from the next one on.
      </p>

      <div className="sticky top-14 z-10 -mx-5 flex flex-col gap-3 border-b border-line bg-page/90 px-5 py-3 backdrop-blur-md sm:-mx-10 sm:flex-row sm:items-center sm:px-10 lg:top-16">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-4" />
          <Input
            type="search"
            value={query}
            onChange={(e) => set('q', e.target.value)}
            placeholder="Name, words or hash: GET_ENTITY_COORDS, entity health, 0x…"
            aria-label="Search natives"
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-3">
          <select
            value={domain}
            onChange={(e) => set('domain', e.target.value)}
            aria-label="Domain"
            className="h-9 min-w-0 flex-1 cursor-pointer rounded-md border border-line bg-fill-1 px-2.5 text-body text-fg hover:border-line-2 sm:w-[200px] sm:flex-none"
          >
            <option value="">All domains</option>
            {natives.data?.domains.map((domainInfo) => (
              <option key={domainInfo.name} value={domainInfo.name}>
                {domainInfo.name} ({domainInfo.count})
              </option>
            ))}
          </select>
          <label className="flex shrink-0 cursor-pointer items-center gap-2 text-secondary text-fg-2">
            <Switch checked={documented} onCheckedChange={(checked) => set('documented', checked ? '1' : '')} label="Fully documented only" />
            Documented
          </label>
        </div>
      </div>

      {natives.isPending ? (
        <PageSkeleton />
      ) : natives.error ? (
        <LoadFailed error={natives.error} />
      ) : (
        <>
          <p className="py-3 text-caption text-fg-4" aria-live="polite">
            {rows.length === natives.data!.rows.length ? `${rows.length.toLocaleString('en')} natives` : `${rows.length.toLocaleString('en')} of ${natives.data!.rows.length.toLocaleString('en')}`}
          </p>
          {rows.length === 0 ? (
            <p className="py-10 text-center text-body text-fg-3">No native matches.</p>
          ) : (
            // The list draws itself once it has measured the window: its first screen's room is kept until then.
            <div style={{ minHeight: Math.min(rows.length, FIRST_ROWS) * ROW_PX }}>
              <Virtuoso
                useWindowScroll
                data={rows}
                increaseViewportBy={RENDER_AHEAD_PX}
                computeItemKey={(_, row) => row.name}
                itemContent={(_, row) => (
                  <Link
                    to={`/natives/${row.name}`}
                    className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-0.5 border-b border-line px-1 py-2.5 transition-colors hover:bg-fill-1 sm:grid-cols-[minmax(0,1fr)_120px_170px_96px]"
                  >
                    <span className="min-w-0">
                      <code className={classNames('block truncate font-mono text-[13px] group-hover:text-accent-fg', row.refused ? 'text-fg-4 line-through' : 'text-fg')}>{row.name}</code>
                      <span className="block truncate font-mono text-[11px] text-fg-4 sm:hidden">
                        {row.domain} · {row.hash}
                      </span>
                    </span>
                    <span className="hidden truncate text-secondary text-fg-3 sm:block">{row.domain}</span>
                    <code className="hidden font-mono text-[12px] text-fg-4 sm:block">{row.hash}</code>
                    <span className="flex items-center justify-end gap-1.5">
                      {row.documented && <Check className="size-3.5 text-ok" aria-label="Fully documented" />}
                      <ConfidenceBadge confidence={row.confidence} />
                    </span>
                  </Link>
                )}
              />
            </div>
          )}
        </>
      )}
      {natives.data && <Domains domains={natives.data.domains} />}
      <Legend />
      <NativeDataCredit />
    </div>
  );
}
