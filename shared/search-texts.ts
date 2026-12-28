// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * What search results and shared links show for a page, where the page's own title or description
 * does not do: a title that says what people look for, a description that fits. The sidebar and
 * the page keep their short names. A page that is not listed shows its own.
 */

export interface SearchText {
  title?: string;
  description?: string;
}

/** The longest title search results show whole. */
export const TITLE_MAX = 60;
/** The longest description search results show whole. */
export const DESCRIPTION_MAX = 160;

const SITE_NAME = 'ROME VI Docs';

export const SEARCH_TEXTS: Record<string, SearchText> = {
  '/': {
    title: 'ROME VI docs: GTA VI servers, scripting and natives',
    description: 'Guides for running a GTA VI server with ROME VI, writing resources for it and playing on one, with the scripting reference, the natives and the game catalog.',
  },
  '/ai': { description: 'Connect Claude, Cursor or VS Code to the ROME VI docs through an MCP server, so your assistant reads the classes, natives and guides itself.' },

  // Server owners.
  '/owners': { title: 'Run your own GTA VI server with ROME VI' },
  '/owners/install': { title: 'How to host a GTA VI server on Windows or Linux' },
  '/owners/docker': { title: 'Host a GTA VI server in Docker' },
  '/owners/pterodactyl': { title: 'GTA VI server on Pterodactyl: the ROME VI egg' },
  '/owners/relay': { title: 'Host a GTA VI server at home without an open port' },
  '/owners/anti-cheat': { title: 'Anti-cheat for server owners' },
  '/owners/world-events': { title: 'Street events of the game: for server owners' },
  '/owners/troubleshooting': { title: 'GTA VI server troubleshooting: error messages' },
  '/owners/characters': { description: 'What the server keeps of players’ skins, where it keeps them, how to remove them, and what changed now that it has no character screen of its own.' },
  '/owners/testing-with-bots': { description: 'A development server on your own PC with players that need no game: they stand, walk, replay a path or drive. And the flight recorder of each game.' },

  // Script developers.
  '/developers': { title: 'GTA VI server scripting: how a resource works' },
  '/developers/first-resource': { title: 'Write your first GTA VI server script' },
  '/developers/world-events': { title: 'Street events in your scripts: WorldEvent' },
  '/developers/anti-cheat': { title: 'Anti-cheat in your scripts' },
  '/developers/ai-dev-server': { description: 'An MCP server that lets an AI assistant start your development server, type console commands, read the log and restart resources.' },
  '/developers/blips-and-markers': { description: 'Marks on the players’ map with the Blip class, the player’s own GPS waypoint, and markers in the world with the Marker class and its hooks.' },
  '/developers/characters': { description: 'How GTA VI makes a person: models, wardrobe pieces, hair, make-up and tattoos. Players’ skins, clothing menus and the preview person.' },
  '/developers/custom-assets': { description: 'Stream your own textures, props, models and data files to players’ games, place them on the map, and use the Assets class.' },
  '/developers/emotes-and-item-animations': { description: 'Ready clips of the game for emotes, poses, healing and armour, how to play them with player:PlayAnimation, and the flags that matter.' },
  '/developers/entity-data': { description: 'Values the server keeps on a vehicle, ped, object or pickup for every resource: set and read them, hear every change, save them yourself.' },
  '/developers/example-game-mode': { description: 'One small complete game mode, read top to bottom: spawn points, weapons, kills counted by account, respawns and best scores in Storage.' },
  '/developers/game-systems': { description: 'Turn the phone, the wheels, the law, the prompts, the place icons and other parts of the game on or off for a player or a routing bucket.' },
  '/developers/joining': { description: 'Bans, whitelists and queues: hold a player while they connect with your own words on the loading screen, or refuse them with your own text.' },
  '/developers/migrating': { description: 'What changed for resource authors up to protocol 42, when scripts became Pluto, and what tools that read the reference have to know.' },
  '/developers/money': { description: 'Cash and bank, kept by each server for every portal account: read and change them, move money, accounts that are not online, and the hooks.' },
  '/developers/natives': { title: 'Calling GTA VI natives from a server script', description: 'The game’s own script functions: call them in an in-game function or from the server, and the rules for names, arguments, results and handles.' },
  '/developers/particle-effects': { description: 'The game’s particle effects with the ParticleEffect class: played once or looped, at a place or on an entity, for every player near them.' },
  '/developers/player-data': { description: 'Values the server keeps about each player for every resource: set and read them, save them across visits, and hear every change.' },
  '/developers/recordings': { description: 'Record a player’s microphone or game with RecordVoice and RecordScreen. The player allows it before they join, sees what runs, and can end it.' },
  '/developers/routing-buckets': { description: 'Worlds side by side on one server with the Bucket class: move players and entities, and give each bucket its own streets, time and weather.' },
  '/developers/streets': { description: 'How the pedestrians and traffic every player sees are shared, how to keep models or places clear, and how a bucket turns its streets off.' },
  '/developers/vehicles': { description: 'Shared vehicles with the Vehicle class: create and find them, seats, locks, health, plates and dirt, who simulates them, and when they go.' },
  '/developers/voice': { description: 'How far each voice carries, named ranges, channels for radios and calls, muting, volume and effects such as a radio’s sound.' },

  // Players.
  '/players': { title: 'How to play GTA VI multiplayer on PC' },
  '/players/other-launchers': { title: 'GTA VI multiplayer mod: ROME VI in your runtime' },
  '/players/settings': { title: 'Settings of the launcher and the game' },
  '/players/troubleshooting': { title: 'ROME VI will not start or join: what to do' },

  // The reference, the natives, the catalog.
  '/reference': { title: 'GTA VI scripting API reference', description: 'Every class of ROME VI’s scripting API with its functions, methods, properties and hooks, every command, setting and manifest key.' },
  '/reference/class': { title: 'Classes of the ROME VI scripting API' },
  '/reference/command': { title: 'Console commands of a GTA VI server' },
  '/reference/setting': { title: 'server.toml: every setting of a GTA VI server' },
  '/natives': { title: 'GTA VI natives: names, hashes and parameters', description: 'The GTA VI natives ROME VI knows: search by name or hash, by domain, with how sure each name is and how to call each one.' },
  '/catalog': { title: 'GTA VI game catalog: vehicles, weapons, peds and more', description: 'GTA VI’s vehicles, weapons, peds, clothing, objects, animations, blips and markers: names, model keys and hashes to copy for your scripts.' },
  '/catalog/vehicles': { title: 'GTA VI vehicle list: names, model keys and pictures' },
  '/catalog/weapons': { title: 'GTA VI weapon list: names and hashes' },
  '/catalog/peds': { title: 'GTA VI ped list: names, model keys and pictures' },
};

const ENTITIES: Record<string, string> = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&amp;': '&' };

/** One line of at most `DESCRIPTION_MAX` characters, cut at the end of a sentence or a word. */
export function fittedDescription(text: string) {
  // Summaries come from the reference as HTML without its tags: their entities are still in.
  const line = text.replace(/&(?:lt|gt|quot|#39|amp);/g, (entity) => ENTITIES[entity]!).replace(/\s+/g, ' ').trim();
  if (line.length <= DESCRIPTION_MAX) return line;
  const sentence = line.slice(0, DESCRIPTION_MAX).lastIndexOf('. ');
  if (sentence >= DESCRIPTION_MAX / 2) return line.slice(0, sentence + 1);
  const cut = line.slice(0, DESCRIPTION_MAX - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:.]+$/, '')}…`;
}

/** The page's whole title and its description, as search results show them. */
export function searchText(path: string, title: string, description: string): Required<SearchText> {
  const own = SEARCH_TEXTS[path];
  const name = own?.title ?? title;
  const whole = name ? `${name} · ${SITE_NAME}` : SITE_NAME;
  const namesUs = name.includes('ROME VI');
  return { title: name && (namesUs || whole.length > TITLE_MAX) ? name : whole, description: fittedDescription(own?.description ?? description) };
}
