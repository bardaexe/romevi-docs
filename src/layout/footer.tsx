// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Under every page: the other ROME VI sites, and whose project this is. */

const SITES = [
  { href: 'https://romevi.net/', label: 'romevi.net' },
  { href: 'https://portal.romevi.net/browse', label: 'Server list' },
  { href: 'https://portal.romevi.net/downloads', label: 'Downloads' },
  { href: 'https://portal.romevi.net/privacy', label: 'Privacy' },
  { href: 'https://portal.romevi.net/licenses', label: 'Licenses' },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line px-5 pt-4 pb-10 sm:px-10">
      <nav aria-label="ROME VI" className="flex flex-wrap gap-x-6">
        {SITES.map((site) => (
          <a key={site.href} href={site.href} className="inline-flex min-h-9 items-center text-secondary text-fg-3 transition-colors hover:text-fg pointer-coarse:min-h-11">
            {site.label}
          </a>
        ))}
      </nav>
      <p className="mt-2 text-caption text-fg-4">ROME VI is a community project. It is not affiliated with or endorsed by Rockstar Games or Take-Two Interactive.</p>
    </footer>
  );
}
