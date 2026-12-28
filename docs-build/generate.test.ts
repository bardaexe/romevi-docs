// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { catalogRow, checkAliases, encodeName, frontMatter, generateCatalog, guidePath, readAliases, readCatalogDetails, REFERENCE_ALIASES_FILE, REPOSITORY_PATH, refUrl } from './generate/index.ts';
import { createContext } from './generate/context.ts';
import { Files } from './files.ts';
import { renderGuide, slugify } from './markdown';
import { build, groupHash } from './addresses.ts';
import { generatedContent } from './testing/generated';
import { CATALOG_ONE_FILE, catalogShard, hashShard } from '../shared/catalog-kinds';
import { joaat, modelKey } from '../shared/hashes';
import { memberOf, nativeName, refLabel } from '../shared/names';
import type { CatalogEntry, CatalogPageFile, CatalogRow, CatalogWardrobe, ClassPage, GuideData, Native, NativesIndex, RefEntry, SearchDoc } from '../shared/types';

const content = fileURLToPath(new URL('../content', import.meta.url));

describe('addresses', () => {
  it('maps ids and files to the site', () => {
    expect(refUrl('ref:class/Player')).toBe('/reference/class/Player');
    expect(refUrl('ref:method/Player:GetHealth')).toBe('/reference/class/Player#method-GetHealth');
    expect(refUrl('ref:function/Vehicle.Create')).toBe('/reference/class/Vehicle#function-Create');
    expect(refUrl('ref:hook/Player.OnDied')).toBe('/reference/class/Player#hook-OnDied');
    expect(refUrl('ref:property/Player.Name')).toBe('/reference/class/Player#property-Name');
    expect(refUrl('ref:function/Nui.Send@ingame')).toBe('/reference/class/Nui#function-Send-ingame');
    expect(refUrl('ref:page/call')).toBe('/reference/class/Nui#page-call');
    expect(refUrl('ref:shape/PlayerHit')).toBe('/reference/shape/PlayerHit');
    expect(refUrl('ref:command/sv_maxclients')).toBe('/reference/command/sv_maxclients');
    expect(refUrl('ref:native/SET_ENTITY_HEALTH')).toBe('/natives/SET_ENTITY_HEALTH');
    expect(refUrl('ref:principal/group.<name>')).toBe('/reference/principal/group.%3Cname%3E');
    expect(encodeName('identifier.<kind>')).toBe('identifier.%3Ckind%3E');
    expect(memberOf('ref:method/Player:GetHealth')).toEqual({ kind: 'method', className: 'Player', name: 'GetHealth', side: null });
    expect(memberOf('ref:class/Player')).toBeUndefined();
    expect(refLabel('ref:function/Nui.Send@ingame')).toBe('Nui.Send');
    expect(refLabel('ref:page/call')).toBe('Nui.call');
    expect(nativeName('player.Native.Await.Entity.GET_ENTITY_HEALTH(player)')).toBe('GET_ENTITY_HEALTH');
    expect(guidePath('owners/install.md')).toBe('owners/install');
    expect(guidePath('owners/index.md')).toBe('owners');
    expect(guidePath('index.md')).toBe('');
  });

  it('makes GitHub heading ids', () => {
    expect(slugify('6. Let a resource stop and start other resources')).toBe('6-let-a-resource-stop-and-start-other-resources');
    expect(slugify('Numbers, memory and why some calls are refused')).toBe('numbers-memory-and-why-some-calls-are-refused');
    expect(slugify('The `ensure` line')).toBe('the-ensure-line');
  });

  it('reads front matter', () => {
    const { meta, body } = frontMatter('---\ntitle: A: b\norder: 3\naudience: owners\n---\n# A\n');
    expect(meta).toMatchObject({ title: 'A: b', order: 3, audience: 'owners' });
    expect(body).toBe('# A\n');
  });
});

describe('hashes', () => {
  it('match the game’s', () => {
    // The catalog's own example, and a name longer than one 16-byte block.
    expect(modelKey('airbus')).toBe('0xEEBAE6AD3830E800');
    expect(joaat('airbus')).toBe('0x4C80EB0E');
    expect(modelKey('AIRBUS')).toBe('0xEEBAE6AD3830E800');
    expect(modelKey('nm_33d_slod_children_am_fakeint_business_02_5m_lod_cln')).toBe('0x00113DDD5CAD8D6A');
  });
});

describe('aliases of ids that are gone', () => {
  it('keep an alias from an id the reference lacks to one it has, and warn about the others', () => {
    const context = createContext({}, new Set(['ref:command/sv_hostname', 'ref:hook/Player.OnSpawned', 'ref:command/ensure']));
    const aliases = checkAliases(context, {
      'ref:command/hostname': 'ref:command/sv_hostname',
      'ref:event/romevi:playerSpawned': 'ref:hook/Player.OnSpawned',
      'ref:command/ensure': 'ref:command/start',
      'ref:command/gone': 'ref:command/nowhere',
    });
    expect(aliases).toEqual({ 'ref:command/hostname': 'ref:command/sv_hostname', 'ref:event/romevi:playerSpawned': 'ref:hook/Player.OnSpawned' });
    expect(context.warnings).toEqual([
      'The alias ref:command/ensure → ref:command/start is not used: the reference has ref:command/ensure again',
      'The alias ref:command/gone → ref:command/nowhere leads nowhere: the reference has no ref:command/nowhere',
    ]);
  });

  it('are read from their file, and none when there is no file', () => {
    const directory = mkdtempSync(join(tmpdir(), 'romevi-aliases-'));
    const file = join(directory, 'aliases.json');
    expect(readAliases(new Files(), file)).toEqual({});
    writeFileSync(file, JSON.stringify({ about: 'test', aliases: { 'ref:command/hostname': 'ref:command/sv_hostname' } }));
    expect(readAliases(new Files(), file)).toEqual({ 'ref:command/hostname': 'ref:command/sv_hostname' });
    rmSync(directory, { recursive: true, force: true });
  });
});

describe('guides', () => {
  const context = {
    file: 'developers/natives.md',
    resolveRef: (id: string) => (id === 'ref:method/Player:GetHealth' || id === 'ref:principal/group.<name>' ? refUrl(id) : undefined),
    guideUrl: (file: string) => (file === 'owners/server-toml.md' ? '/owners/server-toml' : undefined),
    warn: () => {},
  };

  it('rewrites links, anchors headings and wraps code', () => {
    const page = renderGuide(
      '# Title\n\nSee [`player:GetHealth`](ref:method/Player:GetHealth), [groups](ref:principal/group.<name>), [gone](ref:function/Nope) and [population](../owners/server-toml.md#population).\n\n## Two words\n\n```lua\nprint(1)\n```\n\n| a | b |\n| - | - |\n| 1 | 2 |\n',
      context,
    );
    expect(page.title).toBe('Title');
    expect(page.html).not.toContain('<h1');
    expect(page.html).toContain('href="/reference/class/Player#method-GetHealth"');
    expect(page.html).toContain('href="/reference/principal/group.%3Cname%3E"');
    expect(page.html).toContain('<span class="doc-dead-link" title="Not in the reference yet">gone</span>');
    expect(page.html).toContain('href="/owners/server-toml#population"');
    expect(page.html).toContain('<h2 id="two-words">');
    expect(page.html).toContain('class="doc-copy"');
    expect(page.html).toContain('hljs language-lua');
    expect(page.html).toContain('<div class="doc-table"><table>');
    expect(page.headings).toEqual([{ id: 'two-words', text: 'Two words', level: 2 }]);
  });
});

describe('the synced content', () => {
  const generated = generatedContent();
  const json = <T,>(name: string): T => JSON.parse(generated.files.get(name)!) as T;

  it('reads the reference of schema version 3', () => {
    const api = JSON.parse(readFileSync(`${content}/romevi-api.json`, 'utf8'));
    expect(api.schema_version).toBe(4);
  });

  it('sends every old id of the aliases file to one the reference has', () => {
    const listed = readAliases(new Files(), REFERENCE_ALIASES_FILE);
    // Every alias holds (checkAliases warns otherwise, and the warnings are empty below).
    expect(generated.manifest.aliases).toEqual(listed);
    expect(generated.manifest.aliases['ref:command/maxclients']).toBe('ref:command/sv_maxclients');
    expect(generated.manifest.aliases['ref:command/voice_radius']).toBe('ref:setting/voice_radius');
    expect(generated.manifest.aliases['ref:event/romevi:playerSpawned']).toBe('ref:hook/Player.OnSpawned');
  });

  it('has every guide of the sidebar, in its order', () => {
    expect(generated.manifest.home.url).toBe('/');
    expect(generated.manifest.audiences.map((audience) => audience.id)).toEqual(['owners', 'developers', 'players']);
    for (const audience of generated.manifest.audiences) {
      for (const section of audience.sections) for (const page of section.pages) expect(generated.files.has(page.file), page.file).toBe(true);
    }
    const install = json<GuideData>('guide/owners/install.json');
    expect(install.html.length).toBeGreaterThan(1000);
    expect(install.headings.length).toBeGreaterThan(2);
  });

  it('resolves every link of the guides', () => {
    // A warning is a link the source has wrong; the site would render it as plain text.
    expect(generated.warnings).toEqual([]);
    const natives = json<GuideData>('guide/developers/natives.json');
    expect(natives.html).toContain('href="/natives/');
    expect(natives.html).toContain('href="/reference/class/');
  });

  it('makes a page per class with every member, its tables and what it inherits', () => {
    expect(generated.manifest.classes.length).toBe(generated.manifest.referenceKinds.find((kindInfo) => kindInfo.kind === 'class')!.count);
    for (const classInfo of generated.manifest.classes) expect(generated.files.has(classInfo.file), classInfo.file).toBe(true);
    const player = json<ClassPage>('class/Player.json');
    const health = player.methods.find((member) => member.name === 'GetHealth')!;
    expect(health.anchor).toBe('method-GetHealth');
    expect(health.signature).toMatch(/^player:GetHealth\(\) → number/);
    expect(health.examples[0]!.html).toContain('language-lua');
    const died = player.hooks.find((member) => member.name === 'OnDied')!;
    expect(died.signature).toBe('Player.OnDied(function(player, death) end)');
    expect(died.args.map((member) => member.name)).toEqual(['player', 'death']);
    expect(player.functions.find((member) => member.name === 'Get')!.signature).toBe('Player.Get(id: integer) → Player?');
    expect(player.properties.find((property) => property.name === 'Name')!.signature).toBe('player.Name: string');
    expect(player.shapes.map((shape) => shape.name)).toContain('PlayerHit');
    // Types link to their classes and tables.
    expect(died.args[1]!.type).toContain('href="/reference/shape/');
    // Every member's examples come through, as many as the reference has.
    const api = JSON.parse(readFileSync(`${content}/romevi-api.json`, 'utf8'));
    for (const classInfo of api.classes) {
      const page = json<ClassPage>(`class/${classInfo.name}.json`);
      const shown = new Map([...page.properties, ...page.functions, ...page.methods, ...page.hooks].map((member) => [member.id, member.examples.length]));
      for (const key of ['properties', 'functions', 'methods', 'hooks']) for (const member of classInfo[key]) expect(shown.get(member.id), member.id).toBe(member.examples.length);
      expect(page.examples.length, classInfo.id).toBe(classInfo.examples.length);
    }

    const vehicle = json<ClassPage>('class/Vehicle.json');
    expect(vehicle.extends).toEqual(['Entity']);
    expect(vehicle.inherited[0]!.members.some((member) => member.id === 'ref:method/Entity:GetPosition')).toBe(true);
    expect(json<ClassPage>('class/Pickup.json').extends).toEqual(['Object', 'Entity']);

    // The page's object is on the Nui group's page, its examples with the page's JavaScript.
    const nui = json<ClassPage>('class/Nui.json');
    expect(nui.page.map((member) => member.anchor)).toContain('page-call');
    expect(nui.functions.some((member) => member.anchor === 'function-Send-ingame')).toBe(true);
    expect(nui.hooks.find((member) => member.name === 'OnCallback')!.examples[0]!.page).toContain('language-javascript');

    const vector = json<ClassPage>('class/Vector3.json');
    expect(vector.call!.signature).toBe('Vector3(x: number, y: number, z: number) → Vector3');
    expect(vector.operators.map((operator) => operator.symbol)).toContain('+');
  });

  it('turns the other entries into pages', () => {
    const reference = json<RefEntry[]>('reference.json');
    const kinds = new Set(reference.map((entry) => entry.kind));
    for (const kind of ['shape', 'reason', 'global', 'command', 'setting', 'convar', 'manifest', 'ace', 'principal']) expect(kinds.has(kind), kind).toBe(true);
    expect(kinds.has('function')).toBe(false);
    const rays = reference.find((entry) => entry.id === 'ref:setting/visibility_rays')!;
    expect(rays.signature).toBe('[visibility]\nrays = <integer>');
    expect(rays.facts.find(([label]) => label === 'Console')![1]).toContain('set visibility_rays');
    const key = reference.find((entry) => entry.id === 'ref:setting/license_key')!;
    expect(key.facts.find(([label]) => label === 'File')![1]).toContain('secrets.toml');
    expect(key.facts.some(([label]) => label === 'Console')).toBe(false);
    expect(reference.find((entry) => entry.id === 'ref:setting/variables')!.signature).toBe('[variables]');
    const hit = reference.find((entry) => entry.id === 'ref:shape/PlayerHit')!;
    expect(hit.fields.length).toBeGreaterThan(0);
    expect(hit.facts.find(([label]) => label === 'Used by')![1]).toContain('#hook-OnDamaged');
    const dead = reference.find((entry) => entry.id === 'ref:reason/dead')!;
    expect(dead.facts.find(([label]) => label === 'Given by')![1]).toContain('/reference/class/');
    expect(generated.manifest.referenceKinds.filter((kindInfo) => kindInfo.kind !== 'class').reduce((total, kindInfo) => total + kindInfo.count, 0)).toBe(reference.length);
  });

  it('shows no file of a repository and names no other platform', () => {
    expect(REPOSITORY_PATH.test('see docs/HOSTING.md')).toBe(true);
    expect(REPOSITORY_PATH.test('read the README')).toBe(true);
    expect(REPOSITORY_PATH.test('the player.api.toml file')).toBe(true);
    expect(REPOSITORY_PATH.test('write it in secrets.toml')).toBe(false);
    expect(REPOSITORY_PATH.test('a player.Name and a Vector3')).toBe(false);
    const platforms = /\b(?:fivem|redm|cfx\.re|citizenfx|alt:v|rage ?mp)\b/i;
    // The porting guides are the ones that name other platforms, and search finds them by their words.
    const porting = (searchDoc: SearchDoc) => searchDoc.u.startsWith('/developers/porting');
    for (const searchDoc of json<SearchDoc[]>('search.json').filter((candidate) => !porting(candidate))) expect(platforms.exec(JSON.stringify(searchDoc))?.[0], searchDoc.u).toBeUndefined();
    for (const [name, data] of generated.files) {
      if (name.startsWith('guide/developers/porting') || name === 'search.json') continue;
      // The reference's descriptions and the pages; no file the site serves says where in a repository it came from.
      expect(platforms.exec(data)?.[0], name).toBeUndefined();
      if (name.startsWith('class/') || name === 'reference.json' || name.startsWith('natives/')) {
        expect(data, name).not.toMatch(/defined_in|docs_page|\.api\.toml/);
      }
    }
  });

  it('gives each native its domain and examples', () => {
    const index = json<NativesIndex>('natives-index.json');
    expect(index.rows.length).toBe(generated.manifest.natives.count);
    expect(index.domains).toContain('Entity');
    expect(generated.manifest.natives.domains).toBe(index.domains.length);
    for (const domain of index.domains) expect(generated.files.has(`natives/${domain}.json`), domain).toBe(true);
    const health = json<Native[]>('natives/Entity.json').find((native) => native.name === 'GET_ENTITY_HEALTH')!;
    expect(health.domain).toBe('Entity');
    expect(health.examples[0]!.html).toContain('Native');
    // The index stays small: what the list needs, no more.
    expect(generated.files.get('natives-index.json')!.length).toBeLessThan(700_000);
  });

  // Checks every entry of every kind, tens of thousands of assertions: longer than the default timeout.
  it('pages every kind of the catalog in a group of files', () => {
    const catalog = generated.manifest.catalog;
    if (!catalog) return; // No catalog synced yet: the pages say it is coming.
    const data = JSON.parse(readFileSync(`${content}/catalog/catalog.json`, 'utf8'));
    for (const kindInfo of catalog.kinds) {
      const group = generated.groups.get(kindInfo.group)!;
      expect(group, kindInfo.kind).toBeDefined();
      expect(kindInfo.pages).toBe(Math.ceil(kindInfo.count / kindInfo.pageSize));
      const pages = Array.from({ length: kindInfo.pages }, (_, i) => (JSON.parse(group.get(`p/${i + 1}.json`)!) as CatalogPageFile).items);
      // Full pages, the last one the rest; nothing past it.
      for (const items of pages.slice(0, -1)) expect(items.length, kindInfo.kind).toBe(kindInfo.pageSize);
      expect(pages.at(-1)!.length).toBe(kindInfo.count - (kindInfo.pages - 1) * kindInfo.pageSize);
      expect(group.has(`p/${kindInfo.pages + 1}.json`)).toBe(false);
      // Every entry on exactly one page, in the data's order.
      const listed = pages.flat().map((item) => (typeof item === 'string' ? item : 'clips' in item ? item.name : (item.name ?? item.hash)));
      expect(new Set(listed).size, kindInfo.kind).toBe(kindInfo.count);
      if (kindInfo.entries === 'none') continue;
      const entries = data[kindInfo.kind] as CatalogEntry[];
      expect(listed).toEqual(entries.map((entry) => entry.name ?? entry.hash));
      // …and in exactly one shard, the one its slug's JOAAT names.
      const sharded = new Map<string, string>();
      for (const [path, json] of group) {
        if (!path.startsWith('e/')) continue;
        for (const entry of JSON.parse(json) as CatalogEntry[]) {
          const slug = entry.name ?? entry.hash;
          expect(sharded.has(slug), slug).toBe(false);
          sharded.set(slug, path);
        }
      }
      expect(sharded.size).toBe(kindInfo.count);
      for (const [slug, path] of sharded) expect(path).toBe(`e/${catalogShard(kindInfo.count, joaat(slug))}.json`);
      expect(kindInfo.entries).toBe(kindInfo.count < CATALOG_ONE_FILE ? 'all' : 'shards');
      // The rows are the slim list form: no stats.
      const first = pages[0]![0] as CatalogRow;
      expect(first).toEqual(catalogRow(entries[0]!));
      expect('stats' in first).toBe(false);
      // Pictured first, then those with a display name, then by name; clothing, the styles, the blip and
      // marker kinds but the icons, and the weapon attachments and vehicle parts by name alone,
      // those known by their key only last
      // (scripts/sync-docs.py's order). Ammunition, effects, explosions and ped flags keep an order of their own.
      const ownOrder = ['ammo', 'particles', 'explosions', 'ped_flags'].includes(kindInfo.kind);
      const byName = ['clothing', 'styles', 'blip_styles', 'blip_modifiers', 'blip_colors', 'marker_types', 'marker_colors', 'weapon_attachments', 'vehicle_parts'].includes(kindInfo.kind);
      const rank = (entry: CatalogEntry) => (byName ? 0 : (entry.image ? 0 : 2) + (entry.display_name ? 0 : 1));
      for (let i = 1; !ownOrder && i < entries.length; i++) {
        const [previous, current] = [entries[i - 1]!, entries[i]!];
        expect(rank(previous) < rank(current) || (rank(previous) === rank(current) && (previous.name ?? '~') <= (current.name ?? '~')), `${kindInfo.kind}: ${previous.name} before ${current.name}`).toBe(true);
      }
      expect(kindInfo.named).toBe(entries.filter((entry) => entry.name).length);
    }
    const peds = catalog.kinds.find((kindInfo) => kindInfo.kind === 'peds');
    if (peds) {
      expect(peds.pageSize).toBe(60);
      expect(peds.classes.reduce((total, classInfo) => total + classInfo.count, 0)).toBeLessThanOrEqual(peds.count);
      // The wardrobes: in full in the entry shards, every piece an outfit names in its list, the
      // counts the pages show taken from them; catalog.json keeps a summary of each.
      const wardrobes = [...generated.groups.get(peds.group)!]
        .filter(([path]) => path.startsWith('e/'))
        .flatMap(([, json]) => JSON.parse(json) as CatalogEntry[])
        .map((entry) => entry.wardrobe)
        .filter((wardrobe): wardrobe is CatalogWardrobe => !!wardrobe);
      if (wardrobes.length) {
        expect(peds.wardrobes).toEqual({
          peds: wardrobes.length,
          outfits: wardrobes.reduce((total, wardrobe) => total + wardrobe.outfits.length, 0),
          named: wardrobes.reduce((total, wardrobe) => total + wardrobe.outfits.filter((outfit) => outfit[1]).length, 0),
          pieces: wardrobes.reduce((total, wardrobe) => total + wardrobe.outfits.reduce((pieceTotal, outfit) => pieceTotal + outfit[5].length, 0), 0),
        });
        for (const wardrobe of wardrobes) {
          for (const outfit of wardrobe.outfits) {
            expect(outfit[0]).toMatch(/^0x[0-9A-F]{8}$/);
            if (outfit[1]) expect(joaat(outfit[1])).toBe(outfit[0]);
            for (const i of outfit[5]) expect(wardrobe.pieces[i]).toBeDefined();
          }
        }
        const summaries = (data.peds as { wardrobe?: { outfits: number; names: string[] } }[]).filter((entry) => entry.wardrobe);
        expect(summaries.length).toBe(wardrobes.length);
        expect(summaries.every((summary) => typeof summary.wardrobe!.outfits === 'number' && summary.wardrobe!.names.length === summary.wardrobe!.outfits)).toBe(true);
      }
    }
    const objects = catalog.kinds.find((kindInfo) => kindInfo.kind === 'objects');
    if (objects) {
      expect(objects).toMatchObject({ rows: 'names', pageSize: 100, entries: 'none' });
      const group = generated.groups.get(objects.group)!;
      const name = (JSON.parse(group.get('p/1.json')!) as CatalogPageFile).items[0] as string;
      // Keys look up their names in their prefix's file.
      const key = modelKey(name);
      expect((JSON.parse(group.get(`k/${key.slice(2, 4).toLowerCase()}.json`)!) as Record<string, string>)[key]).toBe(name);
      const hash = joaat(name);
      expect((JSON.parse(group.get(`j/${hash.slice(2, 4).toLowerCase()}.json`)!) as Record<string, string>)[hash]).toBe(name);
      // Every prefix has its file, so none is answered with the site's page.
      for (let i = 0; i < 256; i++) expect(group.has(`k/${i.toString(16).padStart(2, '0')}.json`)).toBe(true);
    }
  }, 30_000);

  it('builds a search index of guides, classes and members, without natives', () => {
    const search = json<SearchDoc[]>('search.json');
    expect(search.some((searchDoc) => searchDoc.k === 'section' && searchDoc.u.includes('#'))).toBe(true);
    expect(search.find((searchDoc) => searchDoc.t === 'Player:GetHealth')).toMatchObject({ k: 'method', n: 'GetHealth', u: '/reference/class/Player#method-GetHealth' });
    expect(search.find((searchDoc) => searchDoc.t === 'Player' && searchDoc.k === 'class')).toMatchObject({ u: '/reference/class/Player' });
    expect(search.find((searchDoc) => searchDoc.t === 'Nui.call')).toMatchObject({ k: 'page' });
    expect(search.some((searchDoc) => searchDoc.k === 'native')).toBe(false);
  });

  it('puts one address per kind in the manifest, none per file', () => {
    if (!generated.manifest.catalog) return;
    expect([...generated.files.keys()].filter((file) => file.startsWith('catalog'))).toEqual([]);
    const built = build(generated);
    expect(Object.keys(built.groups).sort()).toEqual(generated.manifest.catalog.kinds.map((kindInfo) => kindInfo.group).sort());
    for (const kindInfo of generated.manifest.catalog.kinds) {
      const base = built.groups[kindInfo.group]!;
      expect(base).toMatch(new RegExp(`^/docs-data/catalog-${kindInfo.kind}\\.[0-9a-f]{10}$`));
      expect(built.served.has(`${base}/p/1.json`)).toBe(true);
      expect(built.served.has(`${base}/p/${kindInfo.pages}.json`)).toBe(true);
    }
    expect(Object.values(built.addresses).some((address) => address.includes('catalog'))).toBe(false);
  });
});

describe('a kind with details', () => {
  const directory = mkdtempSync(join(tmpdir(), 'romevi-details-'));
  const wardrobe: CatalogWardrobe = {
    items: 9,
    outfits: [
      ['0x31979DC0', 'outfit_00', 1, 0.973, 'tshirtpolo · pantscargo', [0, 1]],
      ['0x459CAB43', null, 0, null, null, [1, 2]],
    ],
    pieces: [['0x00000010', 'tshirts', 'tshirtpolo', null, 'garment_a'], ['0x00000011', '0x00001234'], ['0x00000012', 'pants', 'pantscargo', '0x00000077']],
  };
  const summary = { items: 9, outfits: 2, picked: 1, names: ['outfit_00', '0x459CAB43'] };
  writeFileSync(
    join(directory, 'catalog.json'),
    JSON.stringify({
      game_build: 'test',
      peds: [
        { name: 'g_m_y_guard_00', hash: '0x000000000000000C', joaat: '0x000000C0', wardrobe: summary },
        { name: null, hash: '0x000000000000000D', joaat: '0x000000D0', wardrobe: summary },
        { name: 'a_m_y_plain_00', hash: '0x000000000000000E', joaat: '0x000000E0' },
      ],
    }),
  );
  writeFileSync(join(directory, 'peds-details.jsonl'), [{ slug: 'g_m_y_guard_00', wardrobe }, { slug: '0x000000000000000D', wardrobe: { ...wardrobe, outfits: wardrobe.outfits.slice(0, 1) } }].map((line) => JSON.stringify(line)).join('\n') + '\n');
  const { catalog, groups } = generateCatalog(directory, [], []);
  const group = groups.get('catalog-peds')!;
  const entries = JSON.parse(group.get('e/all.json')!) as CatalogEntry[];

  it('gives the entry pages the details in place of their summaries', () => {
    expect(readCatalogDetails(directory, 'peds').size).toBe(2);
    expect(entries[0]!.wardrobe).toEqual(wardrobe);
    expect(entries[1]!.wardrobe!.outfits).toHaveLength(1);
    expect('wardrobe' in entries[2]!).toBe(false);
  });

  it('keeps the lists slim and counts the wardrobes for the pages', () => {
    const rows = (JSON.parse(group.get('p/1.json')!) as CatalogPageFile).items as CatalogRow[];
    expect(rows.some((row) => 'wardrobe' in row)).toBe(false);
    expect(catalog!.kinds[0]!.wardrobes).toEqual({ peds: 2, outfits: 3, named: 2, pieces: 6 });
    rmSync(directory, { recursive: true, force: true });
  });
});

describe('a catalog of any kind', () => {
  const directory = mkdtempSync(join(tmpdir(), 'romevi-catalog-'));
  const entry = (name: string, extra: Partial<CatalogEntry> = {}): CatalogEntry => ({ name, hash: joaat(name), ...extra });
  const blips = Array.from({ length: 130 }, (_, i) => entry(`blip_test_${String(i).padStart(3, '0')}`, { class: i % 3 ? 'ambient' : 'activity', image: `/catalog/blips/${i}.webp`, ...(i === 0 ? { swatch: 'ff74a6ff', links: { Colour: 'blip_colors/COLOR_OBJECTIVE' } } : {}) }));
  const clothing = [
    ...Array.from({ length: 101 }, (_, i) => entry(`garment_s01_hat_${i % 2 ? 'mr1' : 'fr1'}_${String(i).padStart(3, '0')}_001`, { character: i % 2 ? 'Jason' : 'Lucia', class: 'Headwear' })),
    { name: null, hash: '0x05A365A9', display_name: 'Unnamed hats 0x05A365A9', character: 'Unknown', class: 'Headwear' },
  ];
  const names = Array.from({ length: 250 }, (_, i) => `prop_test_${String(i).padStart(3, '0')}`);
  const write = (catalog: object) => {
    writeFileSync(join(directory, 'catalog.json'), JSON.stringify(catalog));
    writeFileSync(join(directory, 'objects.txt'), names.join('\n') + '\n');
    writeFileSync(join(directory, 'widgets.txt'), 'widget_a\nwidget_b\n');
    writeFileSync(join(directory, 'animations.txt'), 'a@wave\tbase wave_a\t*\nb@sit\tidle\t+\nc@unread\n');
  };
  write({ game_build: 'test', blip_icons: blips, clothing, gizmos: [entry('gizmo_a')] });
  const urls: string[] = [];
  const search: SearchDoc[] = [];
  const { catalog, groups } = generateCatalog(directory, urls, search);

  it('takes every list and names file, the known kinds in their order', () => {
    expect(catalog!.kinds.map((kindInfo) => kindInfo.kind)).toEqual(['clothing', 'objects', 'animations', 'blip_icons', 'gizmos', 'widgets']);
    const blipKind = catalog!.kinds.find((kindInfo) => kindInfo.kind === 'blip_icons')!;
    expect(blipKind).toMatchObject({ title: 'Blip icons', picture: 'glyph', section: 'blips', rows: 'cards', count: 130, pages: 3, images: 130, entries: 'all' });
    expect(blipKind.classes).toEqual([
      { value: 'ambient', count: 86 },
      { value: 'activity', count: 44 },
    ]);
    // A kind nothing describes gets the defaults.
    expect(catalog!.kinds.find((kindInfo) => kindInfo.kind === 'gizmos')).toMatchObject({ title: 'Gizmos', singular: 'gizmo', rows: 'cards', pageSize: 60, pages: 1 });
    expect(catalog!.kinds.find((kindInfo) => kindInfo.kind === 'widgets')).toMatchObject({ rows: 'names', pageSize: 100, pages: 1, entries: 'none' });
  });

  it('pages them: full pages, then the rest', () => {
    const page = (kind: string, pageNumber: number) => (JSON.parse(groups.get(`catalog-${kind}`)!.get(`p/${pageNumber}.json`)!) as CatalogPageFile).items;
    expect([page('blip_icons', 1).length, page('blip_icons', 2).length, page('blip_icons', 3).length]).toEqual([60, 60, 10]);
    // A row carries a colour, not the links (those are the entry's page's).
    expect(page('blip_icons', 1)[0]).toEqual({ name: 'blip_test_000', hash: joaat('blip_test_000'), class: 'activity', image: '/catalog/blips/0.webp', swatch: 'ff74a6ff' });
    expect([page('clothing', 1).length, page('clothing', 2).length]).toEqual([100, 2]);
    expect(page('clothing', 2).at(-1)).toMatchObject({ name: null, hash: '0x05A365A9' });
    expect([page('objects', 1).length, page('objects', 2).length, page('objects', 3).length]).toEqual([100, 100, 50]);
    expect(page('objects', 3).at(-1)).toBe('prop_test_249');
  });

  it('lists dictionaries with their clips and marks, and looks them up by JOAAT to their rows', () => {
    const kind = catalog!.kinds.find((kindInfo) => kindInfo.kind === 'animations')!;
    expect(kind).toMatchObject({ rows: 'names', count: 3, named: 3, entries: 'none' });
    const group = groups.get('catalog-animations')!;
    const wave = { name: 'a@wave', clips: ['base', 'wave_a'], scripts: true };
    expect((JSON.parse(group.get('p/1.json')!) as CatalogPageFile).items).toEqual([wave, { name: 'b@sit', clips: ['idle'], more: true }, { name: 'c@unread', clips: [] }]);
    const hash = joaat('a@wave');
    expect(JSON.parse(group.get(`j/${hashShard(hash)}.json`)!)[hash]).toEqual(wave);
    // Dictionaries go by their JOAAT only: the model key files are there, and empty.
    expect(group.get('k/00.json')).toBe('{}');
  });

  it('lists clothing as rows, counts its characters for its second filter, and leaves it out of search', () => {
    const kind = catalog!.kinds.find((kindInfo) => kindInfo.kind === 'clothing')!;
    expect(kind).toMatchObject({ rows: 'names', pageSize: 100, pages: 2, count: 102, named: 101, entries: 'all' });
    expect(kind.characters).toEqual([
      { value: 'Lucia', count: 51 },
      { value: 'Jason', count: 50 },
      { value: 'Unknown', count: 1 },
    ]);
    expect((JSON.parse(groups.get('catalog-clothing')!.get('p/1.json')!) as CatalogPageFile).items[0]).toMatchObject({ character: 'Lucia' });
    expect(search).toEqual([]);
    expect(urls).toContain('/catalog/clothing');
    expect(urls.some((url) => url.startsWith('/catalog/clothing/'))).toBe(false);
  });

  it('changes a group’s hash when one entry changes, and only that group’s', () => {
    const before = new Map([...groups].map(([name, files]) => [name, groupHash(files)]));
    write({ game_build: 'test', blip_icons: blips.map((blip, i) => (i === 129 ? { ...blip, class: 'emoji' } : blip)), clothing, gizmos: [entry('gizmo_a')] });
    const after = generateCatalog(directory, [], []).groups;
    expect(groupHash(after.get('catalog-blip_icons')!)).not.toBe(before.get('catalog-blip_icons'));
    expect(groupHash(after.get('catalog-clothing')!)).toBe(before.get('catalog-clothing'));
    expect(groupHash(after.get('catalog-objects')!)).toBe(before.get('catalog-objects'));
    rmSync(directory, { recursive: true, force: true });
  });
});
