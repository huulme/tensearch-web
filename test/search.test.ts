import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findGames, searchGames } from '../src/search.ts';
import { readSearchIcons, readSearchIndex } from '../src/search-index.ts';

const games = [
	'Animal Crossing: New Horizons Island Transfer Tool',
	'Animal Crossing™: New Horizons',
	'Botworld Odyssey',
	'Days of Doom',
	'DOOM',
	'DOOM (1993)',
	'DOOM 3',
	'Kirby™ and the Forgotten Land',
	'Mario Kart™ 8 Deluxe',
	'Pokémon™ Legends: Arceus',
	'Pokémon™ Legends: Z-A',
	'Shopping Cart',
	'Super Mario Bros.™ Wonder',
	'The Legend of Zelda™: Breath of the Wild',
	'The Legend of Zelda™: Link’s Awakening',
	'The Legend of Zelda™: Tears of the Kingdom',
].map((name, i) => ({ name, titleId: `0100ABC${i.toString(16).toUpperCase().padStart(6, '0')}000` }));
const indexRows = games.map(({ titleId, name }) => [titleId, name, null, null]);

test('catalog search ignores punctuation, missing words, word order and accents', () => {
	for (const [input, expected] of [
		['animal crossing new horizons', 'Animal Crossing™: New Horizons'],
		['zelda tears', 'The Legend of Zelda™: Tears of the Kingdom'],
		['links awakening', 'The Legend of Zelda™: Link’s Awakening'],
		['arceus  pokemon', 'Pokémon™ Legends: Arceus'],
		['pokemon legends za', 'Pokémon™ Legends: Z-A'],
		['kirby forgotten', 'Kirby™ and the Forgotten Land'],
		['MARIO Wonder', 'Super Mario Bros.™ Wonder'],
		['super mario bros wonder', 'Super Mario Bros.™ Wonder'],
		['mariokart', 'Mario Kart™ 8 Deluxe'],
	] as const) {
		assert.equal(searchGames(games, input)[0]?.name, expected, input);
	}
});

test('relevance favors exact titles, shorter prefix matches and common aliases', () => {
	assert.equal(searchGames(games, 'doom')[0]?.name, 'DOOM');
	assert.deepEqual(searchGames(games, 'doom 3').map(game => game.name), ['DOOM 3']);
	assert.equal(searchGames(games, 'animal crossing')[0]?.name, 'Animal Crossing™: New Horizons');
	assert.match(searchGames(games, 'BOTW')[0]!.name, /Breath of the Wild/);
	assert.match(searchGames(games, 'zelda totk')[0]!.name, /Tears of the Kingdom/);
	assert.match(searchGames(games, 'mk8d')[0]!.name, /Mario Kart/);
});

test('ranks word starts ahead of substrings and only matches numbers at word boundaries', () => {
	const titles = ['Cart', 'Art', 'Art Lab', 'Artist', 'Fine Art', 'Test 12', 'Test 2']
		.map((name, i) => ({ ...games[i]!, name }));
	const names = (q: string) => searchGames(titles, q).map(game => game.name);
	assert.deepEqual(names('art'), ['Art', 'Art Lab', 'Artist', 'Fine Art', 'Cart']);
	assert.deepEqual(names('2 test'), ['Test 2']);
	assert.deepEqual(names('art fine'), ['Fine Art']);
});

test('misses recover a single edit in context or suggest recognizable words', () => {
	for (const query of ['zleda', 'zeldas', 'zlda', 'zeldq', 'zeldaa tears']) {
		assert.match(findGames(games, query).correction!, /^zelda/);
	}
	assert.equal(findGames(games, 'mario cart').correction, 'mario kart');
	assert.deepEqual(findGames(games, 'kirby xyzabc').suggestions, ['kirby']);
	assert.deepEqual(searchGames(games, 'zz'), []);
	assert.deepEqual(searchGames(games, '™'), []);
});

test('ID fragments match case-insensitively; exact IDs cannot be corrected into other games', () => {
	const target = games[10]!;
	const fragment = target.titleId.slice(0, 13);
	assert.deepEqual(findGames(games, fragment.toLowerCase()), { items: [target], fragment });
	assert.deepEqual(searchGames(games, target.titleId.slice(6, 14)), [target]);
	assert.deepEqual(searchGames(games, target.titleId.toLowerCase()), [target]);
	assert.deepEqual(searchGames(games, '0100ABC00000FFFF'), []);
});

test('catalog storage reuses one validated revision and recovers from corruption or unavailable storage', async t => {
	const saved = Object.getOwnPropertyDescriptor(globalThis, 'caches');
	let entry: Response | undefined;
	let requests = 0;
	t.mock.method(globalThis, 'fetch', async () => {
		requests++;
		return Response.json(indexRows);
	});
	const cache = {
		match: async () => entry?.clone(),
		put: async (_path: string, response: Response) => { entry = response; },
	};
	try {
		Object.defineProperty(globalThis, 'caches', { configurable: true, value: { open: async () => cache } });
		assert.deepEqual(await readSearchIndex('a'), games);
		assert.deepEqual(await readSearchIndex('a'), games);
		assert.equal(requests, 1);
		await readSearchIndex('b');
		assert.equal(requests, 2);
		entry = new Response('[]', { headers: entry!.headers });
		assert.deepEqual(await readSearchIndex('b'), games);
		assert.equal(requests, 3);
		Object.defineProperty(globalThis, 'caches', { configurable: true, get() { throw new Error('blocked'); } });
		assert.deepEqual(await readSearchIndex('b'), games);
		assert.equal(requests, 4);
	} finally {
		if (saved) Object.defineProperty(globalThis, 'caches', saved);
		else Reflect.deleteProperty(globalThis, 'caches');
	}
});

test('artwork is cached separately and a failed or malformed icon response is retryable', async t => {
	const original = Object.getOwnPropertyDescriptor(globalThis, 'caches');
	const entries = new Map<string, Response>();
	const icons = { [games[0]!.titleId]: 'cover.jpg' };
	let requests = 0;
	t.mock.method(globalThis, 'fetch', async (path: string) => {
		if (path === '/search-index.json') return Response.json(indexRows);
		assert.equal(path, '/search-icons.json');
		requests++;
		if (requests === 1) return new Response(null, { status: 503 });
		return Response.json(requests === 2 ? { wrong: 42 } : icons);
	});
	const cache = {
		match: async (path: string) => entries.get(path)?.clone(),
		put: async (path: string, response: Response) => { entries.set(path, response); },
	};
	try {
		Object.defineProperty(globalThis, 'caches', { configurable: true, value: { open: async () => cache } });
		assert.deepEqual(await readSearchIndex('a'), games);
		assert.equal(requests, 0);
		await assert.rejects(readSearchIcons('b'), /503/);
		await assert.rejects(readSearchIcons('b'), /invalid search icons/);
		assert.deepEqual(await readSearchIcons('b'), icons);
		assert.deepEqual(await readSearchIcons('b'), icons);
		assert.equal(requests, 3);
		assert.equal(entries.size, 2);
		assert.deepEqual(await readSearchIndex('a'), games);
	} finally {
		if (original) Object.defineProperty(globalThis, 'caches', original);
		else Reflect.deleteProperty(globalThis, 'caches');
	}
});
