# Notices and credits

Copyright (c) 2026 ROME VI and the ROME VI contributors.

The ROME VI documentation site (docs.romevi.net), its code and the documentation text, is free
software under the GNU General Public License, version 3 or later (`LICENSE`); its source is at
https://github.com/bardaexe/romevi-docs. This page credits what it holds or is built with that is
not ROME VI's own work. The site's Credits page (`players/credits`, written in the romevi-server
repository) credits everyone whose work is in any part of ROME VI.

## Credits

| Who | What the site uses | License |
|---|---|---|
| ScriptHook VI contributors | The native reference data (below) | CC BY 4.0 |
| VISE, by letilav0, https://github.com/letilav0/VISE | Native names and aliases (below) | MIT |
| gta6-hash-database, by NotHGM, https://github.com/NotHGM/gta6-hash-database | Native aliases, and some vehicle names in the game catalog | MIT |
| DurtyFree's GTA VI data dumps, https://github.com/DurtyFree/gta-vi-data-dumps | The vehicle, weapon and ped stats in the game catalog | No license file published; used as data, with credit |
| The fonts and libraries below | The site's look and code | Their own licenses |

## Native reference data

The natives in `content/romevi-api.json`, and the native pages the site builds from them, come
from the ROME VI server's native table.

| Source | License and credit |
|---|---|
| The ScriptHook VI NativeDB (https://github.com/modpapi/scripthook-vi, `nativedb/`) | **CC BY 4.0** (`LICENSES/CC-BY-4.0.txt`). Credit: "NativeDB for Xbox build 1.0.2.1, ScriptHook VI contributors". Changed by ROME VI: reduced to each native's id, handler offset, domain, name, parameters and result, with names added from the two sources below; ROME VI's version is under GPL-3.0-or-later (CC BY 4.0, section 3(b)). Every native page shows this credit |
| **VISE** (https://github.com/letilav0/VISE) | MIT, Copyright (c) 2026 letilav0: names for natives the primary table leaves unnamed, and aliases |
| **gta6-hash-database** (https://github.com/NotHGM/gta6-hash-database) | MIT, Copyright (c) 2026 NotHGM (openrage, Copyright (c) 2026 OpenRage contributors; GTAVI-Native-Database, Copyright (c) 2026 RAGEngineer & Contributors): more aliases |

The MIT License's text is in `LICENSES/MIT.txt`; its copyright lines are the ones above.

## Game catalog

The names and pictures of the game catalog (`content/catalog/`, `public/catalog/`) come from
the game. They belong to their owners and are shown to help people write scripts for it; the GPL
does not cover them. The vehicle, weapon and ped stats come from DurtyFree's GTA VI data dumps,
and some vehicle names from gta6-hash-database (MIT, Copyright (c) 2026 NotHGM).

## Fonts

Installed from npm (Fontsource) and served with the site.

| Font | Copyright | License |
|---|---|---|
| Inter | Copyright 2016 The Inter Project Authors (https://github.com/rsms/inter) | SIL Open Font License 1.1 (`LICENSES/OFL-1.1.txt`) |
| Schibsted Grotesk | Copyright 2023 The Schibsted-Grotesk Project Authors (https://github.com/schibsted/schibsted-grotesk) | SIL Open Font License 1.1 (`LICENSES/OFL-1.1.txt`) |
| Yellowtail | By Astigmatic (Brian J. Bonislawsky); the font ships no copyright line | Apache License 2.0 (`LICENSES/Apache-2.0.txt`) |

## Libraries

The site is built with React, React Router, TanStack Query, Base UI, Lucide, Sonner, React
Virtuoso, clsx, class-variance-authority and Vercel Analytics and Speed Insights (MIT, ISC,
Apache-2.0), and its pages with markdown-it and highlight.js (MIT, BSD-3-Clause) at build time.
Every package the built site contains, with its license text, is listed in
`THIRD-PARTY-LICENSES.txt`, which `npm run build` makes (`scripts/third-party-notices.mjs`) and
the site serves at https://docs.romevi.net/THIRD-PARTY-LICENSES.txt.

## Names and pictures

The names "ROME VI" and "Rage Online Modding Engine VI" and the ROME VI logos are not covered by
the GPL: see `TRADEMARKS.md`. ROME VI is not affiliated with or
endorsed by Rockstar Games or Take-Two Interactive; game names, pictures and marks belong to
their owners.
