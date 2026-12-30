import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildCatalog, searchAssets } from '../scripts/catalog.ts';
import {
	catalogIcon, catalogPath, gamePath, iconOrigin, parseSearchIndex, searchGames, searchIconsPath,
	searchIndexPath, serializePageData,
} from '../src/catalog.ts';

const id = (n: number) => `0100ABC${n.toString(16).toUpperCase().padStart(6, '0')}000`;

function directoryOf(pages: ReturnType<typeof buildCatalog>['pages']) {
	const directory = pages[catalogPath]?.directory;
	assert.ok(Array.isArray(directory));
	return directory;
}

test('one base-game record feeds the HTML, directory and search index', () => {
	const { pages, index } = buildCatalog({
		game: {
			id: id(1).toLowerCase(), name: '  Écho™   Quest ', publisher: 'Studio', releaseDate: 20171027,
			category: ['Action'], intro: 'Play </script> safely', iconUrl: `${iconOrigin}icon.jpg`,
		},
		duplicate: { id: id(1), name: 'Second name', bannerUrl: 'https://example.com/banner.jpg' },
		sparse: { id: id(2), name: 'A game', releaseDate: 20260229, iconUrl: 'http://example.com/icon.jpg' },
		invalid: { id: 'broken', name: 'Invalid' },
		empty: { id: id(3), name: '  ' },
		update: { id: id(1).slice(0, -3) + '800', name: 'Patch' },
		dlc: { id: id(4), name: 'Add-on', parentId: id(1) },
		demo: { id: id(5), name: 'Game DEMO' },
		trial: { id: id(6), name: 'Trial', isDemo: true },
		next: { id: id(7), name: 'Game – Nintendo Switch 2 Edition' },
		nextId: { id: '0400000000001000', name: 'New' },
	});
	assert.deepEqual(index.map(row => row.titleId), [id(2), id(1)]);
	assert.deepEqual(directoryOf(pages), [
		{ letter: 'A', links: [{ titleId: id(2), label: 'A game' }] },
		{ letter: 'E', links: [{ titleId: id(1), label: 'Écho™ Quest' }] },
	]);
	const page = pages[gamePath(id(1))];
	assert.ok(page && index[0] && index[1]);
	assert.equal(page.game?.name, 'Écho™ Quest');
	assert.equal(page.game?.released, '2017-10-27');
	assert.equal(page.game?.bannerUrl, 'https://example.com/banner.jpg');
	assert.deepEqual(page.game?.categories, ['Action']);
	assert.equal(catalogIcon(index[1]), `${iconOrigin}icon.jpg`);
	assert.equal(index[0].icon, undefined);
	assert.equal(index[0].released, undefined);
	assert.ok(!('summary' in index[1]) && !('bannerUrl' in index[1]));
	assert.ok(!serializePageData(page).includes('</script>'));
	assert.equal(JSON.parse(serializePageData(page)).game.summary, 'Play </script> safely');
	assert.deepEqual(searchGames(index, ' echo quest '), [index[1]]);
	assert.deepEqual(searchGames(index, id(2).toLowerCase()), [index[0]]);
});

test('excludes matching names anywhere, regardless of case or duplicate order', () => {
	const { pages, index } = buildCatalog({
		allowed: { id: id(1), name: 'Allowed' },
		before: { id: id(2), name: 'First name' },
		embedded: { id: id(2), name: 'PrefixHeNtAiSuffix' },
		mixed: { id: id(3), name: 'HENTAI Game' },
		after: { id: id(3), name: 'Alternative' },
		lower: { id: id(4), name: 'Game hentai' },
	});
	assert.deepEqual(Object.keys(pages), [gamePath(id(1)), catalogPath]);
	assert.deepEqual(index.map(game => game.titleId), [id(1)]);
	assert.deepEqual(directoryOf(pages).flatMap(group => group.links.map(game => game.titleId)), [id(1)]);
});

test('search results work before artwork loads and join icons by ID across catalog revisions', () => {
	const { index } = buildCatalog({
		first: { id: id(1), name: 'Echo', iconUrl: `${iconOrigin}a.jpg`, publisher: 'Studio', releaseDate: 20250201 },
		second: { id: id(2), name: 'Echo', iconUrl: 'https://example.com/b.jpg' },
		sparse: { id: id(3), name: 'Echo' },
	});
	const assets = searchAssets(index);
	assert.equal(searchAssets([...index].reverse())[searchIconsPath], assets[searchIconsPath]);
	const games = parseSearchIndex(JSON.parse(assets[searchIndexPath]));
	assert.ok(games.every(game => !('icon' in game)));
	assert.deepEqual(searchGames(games, 'echo')[0], { titleId: id(1), name: 'Echo', publisher: 'Studio', released: '2025-02-01' });
	const icons = JSON.parse(searchAssets(index.slice(1).reverse())[searchIconsPath]);
	assert.equal(catalogIcon(games[0]!, icons), undefined);
	assert.equal(catalogIcon(games[1]!, icons), 'https://example.com/b.jpg');
	assert.equal(catalogIcon(games[2]!, icons), undefined);
	assert.equal(catalogIcon(games[0]!, JSON.parse(assets[searchIconsPath])), `${iconOrigin}a.jpg`);
});

test('the directory groups nonletters, orders titles naturally and distinguishes duplicate names', () => {
	const { pages } = buildCatalog({
		symbol: { id: id(1), name: '★' },
		other: { id: id(2), name: '物語' },
		number: { id: id(3), name: '2048' },
		later: { id: id(4), name: 'game 10' },
		first: { id: id(5), name: 'Game 2' },
		second: { id: id(6), name: 'Game 2' },
	});
	const groups = directoryOf(pages);
	assert.deepEqual(groups.map(group => group.letter), ['G', 'other']);
	assert.ok(groups[0] && groups[1]);
	assert.deepEqual(groups[0].links.map(link => link.label), [`Game 2 · ${id(5)}`, `Game 2 · ${id(6)}`, 'game 10']);
	assert.deepEqual(groups[1].links.map(link => link.titleId).sort(), [id(1), id(2), id(3)]);
});

test('one directory links every eligible game exactly once, including titles beyond the former 17,000 limit', () => {
	const count = 19_895;
	const dump = Object.fromEntries(Array.from({ length: count }, (_, i) => [i, { id: id(i), name: `Game ${i}` }]));
	const { pages, index } = buildCatalog(dump);
	assert.equal(index.length, count);
	assert.equal(Object.keys(pages).length, count + 1);
	assert.equal(pages[gamePath(id(count - 1))]?.game?.name, `Game ${count - 1}`);
	const listed = directoryOf(pages).flatMap(group => group.links.map(game => game.titleId));
	assert.deepEqual(listed, index.map(game => game.titleId));
});

test('game pages prefer a descriptive excerpt, falling back to usable introductions', () => {
	const sentence = 'Explore the island and solve puzzles with your friends to find the hidden treasure in the caves.';
	const { pages, index } = buildCatalog({
		full: { id: id(1), name: 'Island', intro: 'Adventure awaits!', description: `${sentence}\n\n${'More '.repeat(100)}` },
		fallback: { id: id(2), name: 'Story', intro: 'A short story…', description: 'Placeholder' },
		sparse: { id: id(3), name: 'Racer', description: 'Racer' },
	});
	assert.equal(pages[gamePath(id(1))]?.game?.summary, sentence);
	assert.equal(pages[gamePath(id(2))]?.game?.summary, 'A short story…');
	assert.equal(pages[gamePath(id(3))]?.game?.summary, undefined);
	assert.equal(index.length, 3);
});

test('an invalid or empty dump fails the build', () => {
	assert.throws(() => buildCatalog([]), /Expected a TitleDB object/);
	assert.throws(() => buildCatalog({}), /no usable games/);
});

test('search validates rows before caching and keeps separate indexes independent', () => {
	const game = { titleId: id(1), name: 'Écho™ Quest' };
	for (const data of [null, [], [null], [game, {}], [{ ...game, name: 2 }], [{ ...game, icon: {} }], [{ ...game, released: 2026 }]]) {
		assert.throws(() => parseSearchIndex(data), /invalid search index/);
	}
	const games = parseSearchIndex([game]);
	const other = parseSearchIndex([{ ...game, name: 'Island' }]);
	assert.deepEqual(searchGames(games, 'ÉCHO'), [game]);
	assert.deepEqual(searchGames(games, 'echo quest'), [game]);
	assert.deepEqual(searchGames(other, 'echo'), []);
	assert.deepEqual(searchGames(games, '™'), []);
	assert.deepEqual(searchGames(games, id(1).toLowerCase()), [game]);
});
