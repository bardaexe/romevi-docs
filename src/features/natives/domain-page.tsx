// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** /natives/domain/:domain: every native of one domain, as plain links. */

import { useParams, Link } from 'react-router';
import { classNames } from '@/lib/class-names';
import { Crumbs, DOC_COLUMN, DocsNotFound, LoadFailed, PageSkeleton, PageTitle, PartTitle } from '@/layout/page-parts';
import { useNatives, type Natives } from '@/data/natives';
import { useDocMeta } from '@/layout/meta';
import { nativeDomainUrl } from '@shared/native-domains';
import { NativeDataCredit } from './badges';

/** Every domain, each with how many natives it has. */
export function Domains({ domains }: { domains: Natives['domains'] }) {
  return (
    <section>
      <PartTitle id="domains">By domain</PartTitle>
      <ul className="flex flex-wrap gap-2">
        {domains.map((domain) => (
          <li key={domain.name}>
            <Link to={nativeDomainUrl(domain.name)} className="inline-flex items-baseline gap-2 rounded-md border border-line px-2.5 py-1 font-mono text-[13px] text-fg transition-colors hover:border-line-2 hover:bg-fill-1 hover:text-accent-fg">
              {domain.name} <span className="text-caption text-fg-4 tabular-nums">{domain.count.toLocaleString('en')}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function NativeDomainPage() {
  const { domain: asked = '' } = useParams();
  const natives = useNatives();
  const domain = natives.data?.domains.find((candidate) => candidate.name.toLowerCase() === asked.toLowerCase());
  useDocMeta(
    `GTA VI ${domain?.name ?? asked} natives`,
    domain ? `All ${domain.count.toLocaleString('en')} natives of GTA VI’s ${domain.name} domain by name, each with its hash, its parameters and how to call it from a ROME VI server script.` : '',
    nativeDomainUrl(asked),
  );
  if (natives.isPending) return <PageSkeleton />;
  if (natives.error) return <LoadFailed error={natives.error} />;
  if (!domain) return <DocsNotFound what="domain" />;
  const rows = natives.data.rows.filter((row) => row.domain === domain.name);
  return (
    <div className={DOC_COLUMN}>
      <Crumbs items={[{ to: '/', label: 'Docs' }, { to: '/natives', label: 'Game natives' }, { label: domain.name }]} />
      <PageTitle
        title={`${domain.name} natives`}
        lead={
          <>
            The {domain.count.toLocaleString('en')} natives scripts call as <code className="font-mono text-[0.9em] text-fg">Native.{domain.name}.&lt;NAME&gt;(…)</code>.{' '}
            <Link to={`/natives?domain=${domain.name}`} className="text-accent-fg hover:underline">
              Search them
            </Link>
            , or read{' '}
            <Link to="/developers/natives" className="text-accent-fg hover:underline">
              how to call natives
            </Link>
            .
          </>
        }
      />
      <ul className="grid gap-x-6 sm:grid-cols-2">
        {rows.map((row) => (
          <li key={row.name} className="min-w-0">
            <Link to={`/natives/${row.name}`} className={classNames('block truncate py-1 font-mono text-[13px] hover:text-accent-fg', row.refused ? 'text-fg-4 line-through' : 'text-fg-2')}>
              {row.name}
            </Link>
          </li>
        ))}
      </ul>
      <Domains domains={natives.data.domains} />
      <NativeDataCredit />
    </div>
  );
}
