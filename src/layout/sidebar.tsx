// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The sidebar: the docs' mark, the audience tabs, each audience's guides and the reference's parts. */

import { BookOpen, Boxes, Cpu, Search, Sparkles } from 'lucide-react';
import { type ReactNode } from 'react';
import { NavLink } from 'react-router';
import { Logo } from '@/ui/brand';
import { cn } from '@/lib/cn';
import { manifest } from '@/data/files';
import type { NavAudience } from '@shared/types';

/** The portal: accounts, servers, downloads. */
export const PORTAL = 'https://portal.romevi.net/browse';

/** "ROME VI" then "Docs" in pink script, as the portal sets "Portal". */
export function DocsMark() {
  return (
    <span className="flex items-center gap-2.5">
      <Logo className="h-8 w-auto" />
      <span className="flex items-baseline leading-none">
        <span className="font-display text-[19px] font-extrabold tracking-[-0.02em] text-fg">ROME VI</span>
        <span className="ml-1 font-script text-[22px] text-accent-fg">Docs</span>
      </span>
    </span>
  );
}

function GroupLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('text-[11px] leading-[16px] font-semibold tracking-[0.12em] text-fg-4 uppercase', className)}>{children}</div>;
}

/** A sidebar row, as the portal's: a tile behind it, the accent bar on the current one. */
function NavRow({ to, children, end, onNavigate, icon: Icon }: { to: string; children: ReactNode; end?: boolean; onNavigate?: () => void; icon?: typeof BookOpen }) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn('group relative flex min-h-[34px] items-center pointer-coarse:min-h-11 py-1.5 pr-3 pl-4 text-[14px] leading-[20px] transition-colors duration-150', isActive ? 'font-semibold text-fg' : 'text-fg/70 hover:text-fg')
      }
    >
      {({ isActive }) => (
        <>
          <span aria-hidden className={cn('absolute inset-y-[1px] right-[10px] left-[10px] rounded-lg transition-colors duration-150', isActive ? 'bg-fill-2' : 'group-hover:bg-fill-1')} />
          {isActive && <span aria-hidden className="absolute inset-y-[9px] left-0 w-[3px] rounded-r-full bg-accent" />}
          <span className="relative ml-[6px] flex min-w-0 items-center gap-2">
            {Icon && <Icon className="size-4 shrink-0 text-fg-3" strokeWidth={1.75} />}
            <span className="min-w-0">{children}</span>
          </span>
        </>
      )}
    </NavLink>
  );
}

export type AudienceId = NavAudience['id'];

function AudienceTabs({ value, onChange }: { value: AudienceId; onChange: (a: AudienceId) => void }) {
  const short: Record<AudienceId, string> = { owners: 'Owners', developers: 'Developers', players: 'Players' };
  return (
    <div role="tablist" aria-label="Guides for" className="mx-[14px] grid grid-cols-3 gap-1 rounded-lg bg-fill-1 p-1">
      {manifest.audiences.map((a) => (
        <button
          key={a.id}
          role="tab"
          type="button"
          aria-selected={a.id === value}
          title={a.title}
          onClick={() => onChange(a.id)}
          className={cn(
            'pressable h-7 cursor-pointer rounded-md pointer-coarse:h-10 text-[12px] font-semibold transition-colors',
            a.id === value ? 'bg-fill-3 text-fg' : 'text-fg-3 hover:text-fg-2',
          )}
        >
          {short[a.id]}
        </button>
      ))}
    </div>
  );
}

export function DocsNav({ audience, setAudience, onNavigate }: { audience: AudienceId; setAudience: (a: AudienceId) => void; onNavigate?: () => void }) {
  const current = manifest.audiences.find((a) => a.id === audience) ?? manifest.audiences[0]!;
  return (
    <nav aria-label="Documentation" className="pb-8">
      <NavRow to="/" end onNavigate={onNavigate}>
        Home
      </NavRow>
      <div className="mt-4">
        <AudienceTabs value={current.id} onChange={setAudience} />
      </div>
      <GroupLabel className="pt-4 pb-1 pl-[22px] normal-case tracking-normal text-[12px] text-fg-3">{current.title}</GroupLabel>
      {current.sections.map((s) => (
        <div key={s.title} className="mt-3">
          <GroupLabel className="pb-1 pl-[22px]">{s.title}</GroupLabel>
          {s.pages.map((p) => (
            <NavRow key={p.url} to={p.url} end onNavigate={onNavigate}>
              {p.title}
            </NavRow>
          ))}
        </div>
      ))}
      <div className="mt-6 border-t border-line pt-5">
        <GroupLabel className="pb-1 pl-[22px]">Reference</GroupLabel>
        <NavRow to="/reference" end onNavigate={onNavigate} icon={BookOpen}>
          Overview
        </NavRow>
        {manifest.referenceKinds.slice(0, 6).map((k) => (
          <NavRow key={k.kind} to={`/reference/${k.kind}`} onNavigate={onNavigate}>
            <span className="pl-6">{k.title}</span>
          </NavRow>
        ))}
        <NavRow to="/natives" onNavigate={onNavigate} icon={Cpu}>
          Game natives
        </NavRow>
        <NavRow to="/catalog" onNavigate={onNavigate} icon={Boxes}>
          Game catalog
        </NavRow>
        {manifest.extra.map((p) => (
          <NavRow key={p.url} to={p.url} end onNavigate={onNavigate} icon={Sparkles}>
            {p.title}
          </NavRow>
        ))}
      </div>
    </nav>
  );
}

export function SearchButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('pressable flex h-9 w-full max-w-[420px] cursor-pointer items-center gap-2.5 rounded-md border border-line bg-fill-1 px-3 text-left text-body text-fg-4 hover:border-line-2 hover:text-fg-3', className)}
    >
      <Search className="size-4 shrink-0" strokeWidth={1.75} />
      <span className="flex-1 truncate">Search guides, classes, natives…</span>
      <kbd className="hidden rounded border border-line-2 px-1.5 font-sans text-[11px] text-fg-4 sm:inline">Ctrl K</kbd>
    </button>
  );
}
