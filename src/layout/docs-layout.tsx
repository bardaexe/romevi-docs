// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The docs' frame: the sidebar, the top bar on small screens, search, and the page. */

import { Dialog } from '@base-ui/react/dialog';
import { ChevronRight, Menu as MenuIcon, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { classNames } from '@/lib/class-names';
import { guideByPath } from '@/data/guides';
import { clearDocMeta } from './meta';
import { SiteFooter } from './footer';
import { SearchDialog } from '@/features/search';
import { type AudienceId, DocsMark, DocsNav, PORTAL, SearchButton } from './sidebar';

const SIDEBAR = 'w-[clamp(240px,22vw,280px)]';

const SIDEBAR_PAD = 'lg:pl-[clamp(240px,22vw,280px)]';

function audienceFor(pathname: string): AudienceId | undefined {
  const guide = guideByPath(pathname.replace(/^\//, ''));
  const audience = guide?.audience;
  return audience === 'owners' || audience === 'developers' || audience === 'players' ? audience : undefined;
}

export function DocsLayout() {
  const location = useLocation();
  const [audience, setAudience] = useState<AudienceId>(() => audienceFor(location.pathname) ?? 'developers');
  const [searching, setSearching] = useState(false);
  const [menu, setMenu] = useState(false);
  const shown = useRef(false);
  // The page the visit began on is there from the start (src/app/main.tsx): only later ones fade in.
  const firstPath = useRef(location.pathname);
  const moved = useRef(false);
  if (location.pathname !== firstPath.current) moved.current = true;

  useEffect(() => {
    const pathAudience = audienceFor(location.pathname);
    if (pathAudience) setAudience(pathAudience);
    setMenu(false);
    // Not for the page the visit began on: the browser has put it where the reader was.
    if (!location.hash && shown.current) window.scrollTo(0, 0);
    shown.current = true;
  }, [location.pathname, location.hash]);

  useEffect(() => clearDocMeta, []);

  // The menu closes when the window grows wide enough for the sidebar (as the portal's does).
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1024px)');
    const close = () => wide.matches && setMenu(false);
    wide.addEventListener('change', close);
    return () => wide.removeEventListener('change', close);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearching(true);
      } else if (e.key === '/' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        setSearching(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className={classNames('min-h-dvh bg-page lg:pt-16', SIDEBAR_PAD)}>
      {/* Wide screens: the bar over everything. */}
      <header className="fixed inset-x-0 top-0 z-30 hidden h-16 items-center gap-6 border-b border-line bg-page/85 pr-8 pl-4 backdrop-blur-md lg:flex">
        <Link to="/" aria-label="ROME VI Docs" className={classNames('shrink-0 rounded-md', SIDEBAR)}>
          <DocsMark />
        </Link>
        <SearchButton onClick={() => setSearching(true)} />
        <nav aria-label="Elsewhere" className="ml-auto flex items-center gap-[34px]">
          <NavLink to="/natives" className={({ isActive }) => classNames('font-display text-[14px] font-bold tracking-[0.1em] uppercase transition-colors', isActive ? 'text-fg' : 'text-fg-3 hover:text-fg-2')}>
            Natives
          </NavLink>
          <NavLink to="/reference" className={({ isActive }) => classNames('font-display text-[14px] font-bold tracking-[0.1em] uppercase transition-colors', isActive ? 'text-fg' : 'text-fg-3 hover:text-fg-2')}>
            Reference
          </NavLink>
          <a href={PORTAL} className="font-display text-[14px] font-bold tracking-[0.1em] text-fg-3 uppercase transition-colors hover:text-fg-2">
            Portal
          </a>
        </nav>
      </header>

      <aside className={classNames('fixed top-16 bottom-0 left-0 hidden flex-col overflow-y-auto border-r border-line pt-5 lg:flex', SIDEBAR)}>
        <DocsNav audience={audience} setAudience={setAudience} />
      </aside>

      {/* Phones and tablets: a bar with the mark, the search and the menu. */}
      <header className="sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between gap-2 border-b border-line bg-page/85 pt-[env(safe-area-inset-top)] pr-[max(8px,env(safe-area-inset-right))] pl-[max(16px,env(safe-area-inset-left))] backdrop-blur-md lg:hidden">
        <Link to="/" aria-label="ROME VI Docs" className="rounded-md">
          <DocsMark />
        </Link>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setSearching(true)} aria-label="Search" className="pressable grid size-9 pointer-coarse:size-11 cursor-pointer place-items-center rounded-md text-fg-2 hover:bg-fill-2 hover:text-fg">
            <Search className="size-5" strokeWidth={1.75} />
          </button>
          <Dialog.Root open={menu} onOpenChange={setMenu}>
            <Dialog.Trigger className="pressable grid size-9 pointer-coarse:size-11 cursor-pointer place-items-center rounded-md text-fg-2 hover:bg-fill-2 hover:text-fg" aria-label="Open menu">
              <MenuIcon className="size-5" strokeWidth={1.75} />
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Backdrop className="backdrop-motion fixed inset-0 z-40 bg-black/45" />
              <Dialog.Popup className="sheet-motion fixed inset-y-0 left-0 z-50 flex w-[min(300px,88vw)] flex-col border-r border-line bg-ground pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] focus:outline-none">
                <Dialog.Title className="sr-only">Documentation menu</Dialog.Title>
                <div className="flex h-14 shrink-0 items-center justify-between pr-2 pl-4">
                  <DocsMark />
                  <Dialog.Close className="grid size-9 pointer-coarse:size-11 cursor-pointer place-items-center rounded-md text-fg-3 hover:bg-fill-2 hover:text-fg" aria-label="Close menu">
                    <X className="size-4" />
                  </Dialog.Close>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto pt-2">
                  <DocsNav audience={audience} setAudience={setAudience} onNavigate={() => setMenu(false)} />
                </div>
                <div className="border-t border-line px-[22px] py-3">
                  <a href={PORTAL} className="flex min-h-9 items-center gap-1 text-secondary text-fg-3 hover:text-fg pointer-coarse:min-h-11">
                    The portal <ChevronRight className="size-3.5" />
                  </a>
                </div>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </header>

      <main className="w-full px-5 pb-20 sm:px-10">
        <div key={location.pathname} className={moved.current ? 'page-enter' : undefined}>
          <Outlet />
        </div>
      </main>
      <SiteFooter />
      <SearchDialog open={searching} onOpenChange={setSearching} />
    </div>
  );
}
