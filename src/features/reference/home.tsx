// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** /reference */

import { Link } from 'react-router';
import { Crumbs, DOC_COLUMN, PageTitle, Prose } from '@/layout/page-parts';
import { manifest } from '@/data/files';
import { useDocMeta } from '@/layout/meta';
import { CLASS_KIND, classGroups, strip } from './labels';

export function ReferenceHome() {
  useDocMeta('Reference', 'Every class and group of ROME VI’s scripting API with its functions, methods, properties and hooks, every console command, setting and manifest key, and the game natives.', '/reference');
  const groups = classGroups(manifest.classes);
  return (
    <div className={DOC_COLUMN}>
      <Crumbs items={[{ to: '/', label: 'Docs' }, { label: 'Reference' }]} />
      <PageTitle
        title="Reference"
        lead="Every class, function, method, property and hook, every command, setting and manifest key, generated from ROME VI’s code. The guides explain how things fit together; these pages list every parameter, with an example of each."
      />
      <section className="mb-10">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="font-display text-lead font-semibold text-fg">
            <Link to="/reference/class" className="hover:text-accent-fg">
              Classes and groups
            </Link>
          </h2>
          <span className="text-caption text-fg-4 tabular-nums">{manifest.classes.length}</span>
        </div>
        {groups.map(([kind, list]) => (
          <div key={kind} className="mb-4">
            <div className="mb-2 text-[11px] leading-[16px] font-semibold tracking-[0.12em] text-fg-4 uppercase">{CLASS_KIND[kind]?.many ?? kind}</div>
            <div className="flex flex-wrap gap-2">
              {list.map((classInfo) => (
                <Link
                  key={classInfo.name}
                  to={`/reference/class/${classInfo.name}`}
                  title={strip(classInfo.summary)}
                  className="rounded-md border border-line px-2.5 py-1 font-mono text-[13px] text-fg transition-colors hover:border-line-2 hover:bg-fill-1 hover:text-accent-fg"
                >
                  {classInfo.name}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>
      <div className="grid gap-3 sm:grid-cols-2">
        {manifest.referenceKinds
          .filter((kindInfo) => kindInfo.kind !== 'class')
          .map((kindInfo) => (
            <Link key={kindInfo.kind} to={`/reference/${kindInfo.kind}`} className="group rounded-lg border border-line p-4 transition-colors hover:border-line-2 hover:bg-fill-1">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-display text-lead font-semibold text-fg group-hover:text-accent-fg">{kindInfo.title}</span>
                <span className="text-caption text-fg-4 tabular-nums">{kindInfo.count}</span>
              </div>
              <Prose inline html={kindInfo.description} className="mt-1 block text-secondary text-fg-3" />
            </Link>
          ))}
        <Link to="/natives" className="group rounded-lg border border-line p-4 transition-colors hover:border-line-2 hover:bg-fill-1">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-display text-lead font-semibold text-fg group-hover:text-accent-fg">Game natives</span>
            <span className="text-caption text-fg-4 tabular-nums">{manifest.natives.count.toLocaleString('en')}</span>
          </div>
          <p className="mt-1 text-secondary text-fg-3">
            GTA VI’s own script functions in {manifest.natives.domains} domains: <code className="font-mono text-fg-2">Native.&lt;Domain&gt;.&lt;NAME&gt;</code> in a game, <code className="font-mono text-fg-2">player.Native…</code> from the server.
          </p>
        </Link>
      </div>
    </div>
  );
}
