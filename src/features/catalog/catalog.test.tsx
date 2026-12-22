// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Boxes } from 'lucide-react';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Pagination, paginationWindow } from '@/ui/pagination';
import { preloadPages } from '@shared/catalog-kinds';
import { pageSearch, readListState, withFilter, withPage, writeListState } from './state';
import { catalogSearchPath, fetchCatalogEntry, isFiltered, namePicture } from '@/data/catalog';
import { joaat } from '@shared/hashes';
import type { CatalogKindInfo } from '@shared/types';
import { CatalogKindPage } from './kind-page';
import { typingIn, useFieldText } from './list';
import { playLine } from './dictionaries';
import { Picture, swatchBackground, swatchColour } from './rows';
import { flatten, statLinks } from './stats';

const kind = (over: Partial<CatalogKindInfo>): CatalogKindInfo => ({
  kind: 'peds',
  title: 'Peds',
  singular: 'ped',
  rows: 'cards',
  pageSize: 60,
  note: 'model',
  use: null,
  picture: 'photo',
  search: true,
  section: 'game',
  count: 2714,
  named: 2495,
  pages: 46,
  images: 226,
  group: 'catalog-peds',
  entries: 'shards',
  classes: [
    { value: 'Gang members', count: 300 },
    { value: 'Amphibians', count: 20 },
  ],
  characters: [],
  ...over,
});

vi.mock('virtual:docs', () => ({
  default: {
    home: {},
    audiences: [],
    extra: [],
    classes: [],
    referenceKinds: [],
    natives: {},
    files: {},
    source: {},
    groups: {
      'catalog-peds': '/docs-data/catalog-peds.0123456789',
      'catalog-objects': '/docs-data/catalog-objects.0123456789',
      'catalog-clothing': '/docs-data/catalog-clothing.0123456789',
      'catalog-animations': '/docs-data/catalog-animations.0123456789',
    },
    catalog: {
      gameBuild: 'test',
      kinds: [
        {
          kind: 'peds', title: 'Peds', singular: 'ped', rows: 'cards', pageSize: 60, note: 'model', use: null, picture: 'photo', search: true, section: 'game',
          count: 2714, named: 2495, pages: 46, images: 226, group: 'catalog-peds', entries: 'shards',
          classes: [{ value: 'Gang members', count: 300 }, { value: 'Amphibians', count: 20 }], characters: [],
        },
        {
          kind: 'objects', title: 'Objects', singular: 'object', rows: 'names', pageSize: 100, note: 'model', use: null, picture: 'photo', search: false, section: 'game',
          count: 240802, named: 240802, pages: 2409, images: 0, group: 'catalog-objects', entries: 'none', classes: [], characters: [],
        },
        {
          kind: 'clothing', title: 'Clothing', singular: 'garment', rows: 'names', pageSize: 100, note: 'hash', use: { kind: 'hash' }, picture: 'photo', search: false, section: 'game',
          count: 150, named: 100, pages: 2, images: 0, group: 'catalog-clothing', entries: 'shards',
          classes: [{ value: 'Tops', count: 100 }, { value: 'Headwear', count: 50 }],
          characters: [{ value: 'Lucia', count: 60 }, { value: 'Unknown', count: 50 }, { value: 'Jason', count: 40 }],
        },
        {
          kind: 'animations', title: 'Animations', singular: 'clip dictionary', rows: 'names', pageSize: 100, note: 'hash', use: null, picture: 'photo', search: false, section: 'game',
          count: 2, named: 2, pages: 1, images: 0, group: 'catalog-animations', entries: 'none', classes: [], characters: [],
        },
      ],
    },
  },
}));

describe('the pagination window', () => {
  it('shows the ends and the numbers around the current page', () => {
    expect(paginationWindow(1, 1)).toEqual([1]);
    expect(paginationWindow(1, 0)).toEqual([]);
    expect(paginationWindow(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(paginationWindow(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(paginationWindow(1, 8)).toEqual([1, 2, 'gap', 8]);
    expect(paginationWindow(1, 46)).toEqual([1, 2, 'gap', 46]);
    expect(paginationWindow(23, 46)).toEqual([1, 'gap', 22, 23, 24, 'gap', 46]);
    expect(paginationWindow(46, 46)).toEqual([1, 'gap', 45, 46]);
    // A gap never hides a single number.
    expect(paginationWindow(4, 46)).toEqual([1, 2, 3, 4, 5, 'gap', 46]);
    expect(paginationWindow(1200, 2409)).toEqual([1, 'gap', 1199, 1200, 1201, 'gap', 2409]);
    expect(paginationWindow(9999, 2409)).toEqual([1, 'gap', 2408, 2409]);
  });
});

describe('preloading', () => {
  it('asks for the next three, the first and the last, inside the range, once each', () => {
    expect(preloadPages(1, 46)).toEqual([2, 3, 4, 46]);
    expect(preloadPages(2, 46)).toEqual([3, 4, 5, 1, 46]);
    expect(preloadPages(20, 46)).toEqual([21, 22, 23, 1, 46]);
    expect(preloadPages(44, 46)).toEqual([45, 46, 1]);
    expect(preloadPages(46, 46)).toEqual([1]);
    expect(preloadPages(2, 3)).toEqual([3, 1]);
    expect(preloadPages(1, 1)).toEqual([]);
    expect(preloadPages(1, 0)).toEqual([]);
  });
});

describe('the list’s address', () => {
  it('round-trips its state, page 1 and empty filters left out', () => {
    const state = { page: 3, filters: { q: 'chair', class: 'VC_SPORT', character: 'Lucia', pictures: true } };
    expect(readListState(writeListState(state))).toEqual(state);
    expect(writeListState({ page: 1, filters: { q: '', class: '', character: '', pictures: false } }).toString()).toBe('');
    expect(readListState(new URLSearchParams('page=0'))).toMatchObject({ page: 1 });
    expect(readListState(new URLSearchParams('page=2.5'))).toMatchObject({ page: 1 });
    expect(readListState(new URLSearchParams('page=x&pictures=yes'))).toMatchObject({ page: 1, filters: { pictures: false } });
  });

  it('drops the page when the query or a filter changes, and keeps the rest', () => {
    const at = new URLSearchParams('q=a&class=X&page=4');
    expect(withFilter(at, 'q', 'ab').toString()).toBe('q=ab&class=X');
    expect(withFilter(at, 'class', '').toString()).toBe('q=a');
    expect(withFilter(at, 'pictures', true).toString()).toBe('q=a&class=X&pictures=1');
    expect(withPage(at, 5).toString()).toBe('q=a&class=X&page=5');
    expect(withPage(at, 1).toString()).toBe('q=a&class=X');
    expect(pageSearch(new URLSearchParams(), 1)).toBe('?');
    expect(pageSearch(new URLSearchParams('q=a'), 2)).toBe('?q=a&page=2');
  });

  it('asks the API only for a query or a filter', () => {
    const none = { q: '', class: '', character: '', pictures: false };
    expect(isFiltered(none)).toBe(false);
    expect(isFiltered({ ...none, q: '   ' })).toBe(false);
    expect(isFiltered({ ...none, q: 'a' })).toBe(true);
    expect(isFiltered({ ...none, class: 'X' })).toBe(true);
    expect(isFiltered({ ...none, character: 'Jason' })).toBe(true);
    expect(isFiltered({ ...none, pictures: true })).toBe(true);
    expect(catalogSearchPath(kind({}), { ...none, q: ' a ', pictures: true }, 2)).toBe('/catalog/peds?q=a&pictures=1&page=2&size=60');
  });

  it('leaves the arrow keys to fields', () => {
    expect(typingIn(document.createElement('input'))).toBe(true);
    expect(typingIn(document.createElement('select'))).toBe(true);
    expect(typingIn(document.createElement('textarea'))).toBe(true);
    expect(typingIn(document.body)).toBe(false);
    expect(typingIn(null)).toBe(false);
  });
});

describe('the pagination control', () => {
  afterEach(cleanup);

  it('is a named list of links with the current page marked and dead ends out of the tab order', () => {
    const goToPage = vi.fn();
    render(
      <MemoryRouter>
        <Pagination page={1} pages={46} to={(pageNumber) => `?page=${pageNumber}`} onGo={goToPage} />
      </MemoryRouter>,
    );
    const navigation = screen.getByRole('navigation', { name: 'Pagination' });
    expect(navigation.querySelector('[aria-current="page"]')!.textContent).toBe('1');
    expect(screen.getByLabelText('Page 46').getAttribute('href')).toBe('/?page=46');
    expect(screen.getByLabelText('Next page').getAttribute('href')).toBe('/?page=2');
    for (const dead of [screen.getByLabelText('Previous page'), screen.getByLabelText('First page')]) {
      expect(dead.getAttribute('aria-disabled')).toBe('true');
      expect(dead.hasAttribute('href')).toBe(false);
      expect(dead.tabIndex).toBe(-1);
    }
    // More than ten pages: a field goes to any page (Enter), kept inside the range.
    const field = screen.getByLabelText('Go to page');
    fireEvent.change(field, { target: { value: '1200' } });
    fireEvent.submit(field.closest('form')!);
    expect(goToPage).toHaveBeenCalledWith(46);
    fireEvent.change(field, { target: { value: '7' } });
    fireEvent.submit(field.closest('form')!);
    expect(goToPage).toHaveBeenLastCalledWith(7);
  });

  it('has no field for a few pages, and nothing for one', () => {
    const { container } = render(
      <MemoryRouter>
        <Pagination page={2} pages={3} to={(pageNumber) => `?page=${pageNumber}`} onGo={() => {}} />
        <Pagination page={1} pages={1} to={(pageNumber) => `?page=${pageNumber}`} onGo={() => {}} label="Single" />
      </MemoryRouter>,
    );
    expect(screen.queryByLabelText('Go to page')).toBeNull();
    expect(container.querySelectorAll('nav').length).toBe(1);
  });
});

/* The list, against stand-ins for the page files and the API. */

const rows = (page: number, size = 60, total = 2714) =>
  Array.from({ length: Math.max(0, Math.min(size, total - (page - 1) * size)) }, (_, i) => {
    const itemNumber = (page - 1) * size + i;
    return { name: `ped_${String(itemNumber).padStart(4, '0')}`, hash: `0x${itemNumber.toString(16).padStart(16, '0')}`, class: 'Gang members' };
  });

let requests: string[] = [];

/** A dictionary the game's scripts name, with more clips than a closed row shows. */
const WAVE = { name: 'a@wave', clips: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'wave_hello'], scripts: true as const };

function respond(url: string): Response {
  const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  const page = /\/docs-data\/catalog-peds\.\w+\/p\/(\d+)\.json$/.exec(url);
  if (page) return json({ items: rows(Number(page[1])) });
  const objects = /\/docs-data\/catalog-objects\.\w+\/p\/(\d+)\.json$/.exec(url);
  if (objects) return json({ items: Array.from({ length: 100 }, (_, i) => `prop_${objects[1]}_${i}`) });
  const clothing = /\/docs-data\/catalog-clothing\.\w+\/p\/(\d+)\.json$/.exec(url);
  if (clothing) {
    return json({
      items: [
        { name: 'garment_s01_tshirtcrewneck_fr1_015_001_001', hash: '0x11111111', class: 'Tops', character: 'Lucia' },
        { name: null, hash: '0x05A365A9', display_name: 'Unnamed tshirts 0x05A365A9', class: 'Tops', character: 'Unknown' },
      ],
    });
  }
  if (url.startsWith('/api/v1/catalog/clothing?')) {
    return json({ kind: 'clothing', total: 1, page: 1, pages: 1, size: 100, items: [{ name: null, hash: '0x05A365A9', display_name: 'Unnamed tshirts 0x05A365A9', class: 'Tops', character: 'Unknown' }] });
  }
  if (/\/docs-data\/catalog-animations\.\w+\/p\/1\.json$/.test(url)) return json({ items: [WAVE, { name: 'b@unread', clips: [] }] });
  if (/\/docs-data\/catalog-animations\.\w+\/j\/\w\w\.json$/.test(url)) return json({ [joaat(WAVE.name)]: WAVE });
  const lookup = /\/docs-data\/catalog-objects\.\w+\/j\/(\w\w)\.json$/.exec(url);
  if (lookup) return json({ [joaat('prop_chair')]: 'prop_chair' });
  if (url.startsWith('/api/v1/catalog/peds?')) {
    const params = new URLSearchParams(url.split('?')[1]);
    const pageNumber = Number(params.get('page'));
    const total = 150;
    return json({ kind: 'peds', total, page: pageNumber, pages: Math.ceil(total / 60), size: 60, items: rows(pageNumber, 60, total) });
  }
  return new Response('{}', { status: 404 });
}

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.search}</output>;
}

function renderList(at: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route
            path="/catalog/:kind"
            element={
              <>
                <CatalogKindPage />
                <Where />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const where = () => screen.getByTestId('where').textContent;
const pagesAsked = () =>
  requests
    .map((url) => /\/p\/(\d+)\.json$/.exec(url)?.[1])
    .filter(Boolean)
    .map(Number)
    .sort((a, b) => a - b);

describe('an entry’s picture', () => {
  afterEach(cleanup);

  it('loads lazily, and shows the kind’s icon when it cannot load', () => {
    const { container } = render(<Picture src="/catalog/items/missing.webp" alt="A garment" fallback={Boxes} />);
    const image = screen.getByRole('img', { name: 'A garment' });
    expect(image.getAttribute('loading')).toBe('lazy');
    fireEvent.error(image);
    expect(screen.queryByRole('img', { name: 'A garment' })).toBeNull();
    expect(container.querySelector('svg')).not.toBeNull();
  });
});

describe('the search field', () => {
  it('keeps every key typed before the address catches up, and takes an address of its own', () => {
    const write = vi.fn();
    const { result, rerender } = renderHook(({ address }) => useFieldText(address, write), { initialProps: { address: '' } });
    act(() => result.current[1]('f'));
    act(() => result.current[1]('fr'));
    act(() => result.current[1]('fro'));
    expect(result.current[0]).toBe('fro');
    expect(write.mock.calls.map((call) => call[0])).toEqual(['f', 'fr', 'fro']);
    // The address follows a key behind, then catches up: the field keeps what was typed.
    rerender({ address: 'f' });
    expect(result.current[0]).toBe('fro');
    rerender({ address: 'fro' });
    expect(result.current[0]).toBe('fro');
    // Back to an address it never wrote: the field shows it.
    rerender({ address: 'boat' });
    expect(result.current[0]).toBe('boat');
  });
});

describe('a catalog list', () => {
  beforeEach(() => {
    requests = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        // The search goes to the API's origin; the rest of the site's files are its own.
        const url = String(input).replace(/^https:\/\/api\.romevi\.net/, '');
        requests.push(url);
        return respond(url);
      }),
    );
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('shows a page from its file, then loads the next three, the first and the last', async () => {
    renderList('/catalog/peds?page=2');
    expect(await screen.findByText('ped_0060')).toBeTruthy();
    expect(screen.getByText('Page 2 of 46 · 2,714 peds')).toBeTruthy();
    await waitFor(() => expect(pagesAsked()).toEqual([1, 2, 3, 4, 5, 46]));
    expect(requests.some((url) => url.startsWith('/api/'))).toBe(false);
    expect(screen.getAllByRole('navigation', { name: /^Pagination/ }).length).toBe(2);
  });

  it('turns pages with the arrow keys, but not inside a field', async () => {
    renderList('/catalog/peds?page=2');
    await screen.findByText('ped_0060');
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    await waitFor(() => expect(where()).toBe('?page=3'));
    expect(await screen.findByText('ped_0120')).toBeTruthy();
    fireEvent.keyDown(screen.getByLabelText('Search peds'), { key: 'ArrowRight' });
    fireEvent.keyDown(document.body, { key: 'ArrowRight', ctrlKey: true });
    expect(where()).toBe('?page=3');
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' });
    await waitFor(() => expect(where()).toBe('?page=2'));
  });

  it('shows the last page for one past the end, and corrects the address', async () => {
    renderList('/catalog/peds?page=99');
    await waitFor(() => expect(where()).toBe('?page=46'));
    expect(await screen.findByText('ped_2700')).toBeTruthy();
  });

  it('searches with the API from one letter, back on page 1, and loads its pages ahead', async () => {
    renderList('/catalog/peds?page=5');
    await screen.findByText('ped_0240');
    requests = [];
    fireEvent.change(screen.getByLabelText('Search peds'), { target: { value: 'a' } });
    expect(where()).toBe('?q=a');
    await waitFor(() => expect(requests).toContain('/api/v1/catalog/peds?q=a&page=1&size=60'));
    expect(await screen.findByText('Page 1 of 3 · 150 of 2,714 peds')).toBeTruthy();
    await waitFor(() => expect(requests.filter((url) => url.startsWith('/api/')).sort()).toEqual(['/api/v1/catalog/peds?q=a&page=1&size=60', '/api/v1/catalog/peds?q=a&page=2&size=60', '/api/v1/catalog/peds?q=a&page=3&size=60']));
    // A filter is a search too, and drops the page.
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    await waitFor(() => expect(where()).toBe('?q=a&page=2'));
    fireEvent.change(screen.getByLabelText('Class'), { target: { value: 'Amphibians' } });
    expect(where()).toBe('?q=a&class=Amphibians');
    await waitFor(() => expect(requests).toContain('/api/v1/catalog/peds?q=a&class=Amphibians&page=1&size=60'));
  });

  it('looks an object’s key up in its file, without the API', async () => {
    renderList('/catalog/objects');
    await screen.findByText('prop_1_0');
    expect(screen.getByText('Page 1 of 2,409 · 240,802 objects')).toBeTruthy();
    const key = joaat('prop_chair');
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Search objects'), { target: { value: key } });
    });
    expect(await screen.findByText('prop_chair', undefined, { timeout: 5000 })).toBeTruthy();
    expect(requests).toContain(`/docs-data/catalog-objects.0123456789/j/${key.slice(2, 4).toLowerCase()}.json`);
    expect(requests.some((url) => url.startsWith('/api/'))).toBe(false);
  });

  it('lists dictionaries with a few clips, opens the rest with the line that plays each, and looks a hash up to its row', async () => {
    renderList('/catalog/animations');
    expect(await screen.findByText('a@wave')).toBeTruthy();
    expect(screen.getByText('In the game’s scripts')).toBeTruthy();
    expect(screen.getByText('Its clips were not read.')).toBeTruthy();
    expect(screen.queryByText('wave_hello')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show the 7 clips' }));
    expect(screen.getByText('wave_hello')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copy the line that plays wave_hello' })).toBeTruthy();
    expect(playLine('a@wave', 'wave_hello')).toBe("player:PlayAnimation('a@wave', 'wave_hello')");
    const hash = joaat('a@wave');
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Search animations'), { target: { value: hash } });
    });
    await waitFor(() => expect(requests).toContain(`/docs-data/catalog-animations.0123456789/j/${hash.slice(2, 4).toLowerCase()}.json`));
    await waitFor(() => expect(screen.queryByText('b@unread')).toBeNull());
    expect(screen.getByText('a@wave')).toBeTruthy();
    expect(requests.some((url) => url.startsWith('/api/'))).toBe(false);
  });

  it('lists clothing as rows linked to their pages, the unnamed by their label, and asks the API for a hash', async () => {
    renderList('/catalog/clothing');
    const named = await screen.findByText('garment_s01_tshirtcrewneck_fr1_015_001_001');
    expect(named.closest('a')!.getAttribute('href')).toBe('/catalog/clothing/garment_s01_tshirtcrewneck_fr1_015_001_001');
    const unnamed = screen.getByText('Unnamed tshirts 0x05A365A9');
    expect(unnamed.closest('a')!.getAttribute('href')).toBe('/catalog/clothing/0x05A365A9');
    expect(screen.getByText('Character unknown · Tops')).toBeTruthy();
    expect(screen.getByText(/100 have a name\. The other 50 are known by their key only/)).toBeTruthy();
    // Both filters stay; Unknown says what it is.
    expect(screen.getByRole('option', { name: 'Character unknown' })).toBeTruthy();
    expect(screen.getByLabelText('Class')).toBeTruthy();
    requests = [];
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Search clothing'), { target: { value: '0x05A365A9' } });
    });
    await waitFor(() => expect(requests).toContain('/api/v1/catalog/clothing?q=0x05A365A9&page=1&size=100'));
    expect(requests.some((url) => /\/[kj]\/\w\w\.json$/.test(url))).toBe(false);
  });
});

describe('an entry’s data', () => {
  it('keeps a list’s values apart and names nested stats by their path', () => {
    expect(flatten({ Colour: ['COLOR_RED'], Speed: { Top: 120 }, Parent: 'default' })).toEqual([
      ['Colour', ['COLOR_RED']],
      ['Speed › Top', ['120']],
      ['Parent', ['default']],
    ]);
  });

  it('links a stat’s values to other entries, one address per value', () => {
    const entry = {
      name: 'BLIP_STYLE_WAYPOINT',
      hash: '0x85C4987B',
      links: { Icon: 'blip_icons/blip_waypoint', Colours: ['blip_colors/COLOR_WAYPOINT', 'blip_colors/0x0490DEB3'], Model: 'objects?q=prop_am_ic_cr_ring_1' },
    };
    expect(statLinks(entry, 'Icon', 1)).toEqual(['/catalog/blip_icons/blip_waypoint']);
    expect(statLinks(entry, 'Colours', 3)).toEqual(['/catalog/blip_colors/COLOR_WAYPOINT', '/catalog/blip_colors/0x0490DEB3', null]);
    expect(statLinks(entry, 'Model', 1)).toEqual(['/catalog/objects?q=prop_am_ic_cr_ring_1']);
    expect(statLinks(entry, 'Parent', 1)).toEqual([null]);
  });

  it('takes a swatch only as 8 hex digits', () => {
    expect(swatchColour('ff74a6ff')).toBe('#ff74a6ff');
    expect(swatchColour('red')).toBeUndefined();
    expect(swatchColour(undefined)).toBeUndefined();
  });
});

describe('a names kind’s pictures', () => {
  const info = { kind: 'objects', pictures: 'https://pictures.example.net/objects' } as CatalogKindInfo;

  it('follow the page’s mask, and without one (a search) are tried', () => {
    expect(namePicture(info, 'prop_a', 2, '5')).toBe('https://pictures.example.net/objects/prop_a.webp');
    expect(namePicture(info, 'prop_a', 1, '5')).toBeUndefined();
    expect(namePicture(info, 'prop_a', 9, '5')).toBeUndefined();
    expect(namePicture(info, 'prop_a', 0, '')).toBeUndefined();
    expect(namePicture(info, 'prop_a', 1, undefined)).toBe('https://pictures.example.net/objects/prop_a.webp');
    expect(namePicture({ ...info, pictures: undefined }, 'prop_a', 0, '1')).toBeUndefined();
  });
});

describe('an entry whose name was found later', () => {
  it('is still at the address of its hash', async () => {
    const entry = { name: 'garment_s01_hatbucket_mr1_001_002', hash: '0x5A0365A9' };
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      asked.push(url);
      return new Response(JSON.stringify(url.endsWith('/e/5a.json') ? [entry] : []), { status: 200 });
    });
    const info = { kind: 'clothing', title: 'Clothing', count: 10_659, group: 'catalog-clothing', entries: 'shards' } as CatalogKindInfo;
    expect(await fetchCatalogEntry(info, '0x5a0365a9')).toEqual(entry);
    expect(asked).toHaveLength(2);
    expect(await fetchCatalogEntry(info, 'no_such_garment')).toBeNull();
    expect(asked).toHaveLength(3);
  });
});

describe('a swatch of several colours', () => {
  it('runs from the first to the last, and is nothing when one is no colour', () => {
    expect(swatchBackground('ff74a6ff')).toBe('#ff74a6ff');
    expect(swatchBackground('201810ff-7b6c50ff')).toBe('linear-gradient(100deg, #201810ff, #7b6c50ff)');
    expect(swatchBackground('201810ff-red')).toBeUndefined();
    expect(swatchBackground(undefined)).toBeUndefined();
  });
});
