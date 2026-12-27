import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildCatalog } from '../scripts/catalog.ts';
import { catalogIcon, catalogPagePath, gamePath, iconOrigin, searchGames, serializePageData } from '../src/catalog.ts';

const id = (n: number) => `0100ABC${n.toString(16).toUpperCase().padStart(6, '0')}000`;

test('one base-game record feeds the HTML, listings and search index', () => {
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
	assert.deepEqual(pages[catalogPagePath()].listing?.games.map(row => row.titleId), [id(2), id(1)]);
	const page = pages[gamePath(id(1))];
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
	assert.deepEqual(Object.keys(pages), [gamePath(id(1)), catalogPagePath()]);
	assert.deepEqual(index.map(game => game.titleId), [id(1)]);
	assert.deepEqual(pages[catalogPagePath()].listing?.games.map(game => game.titleId), [id(1)]);
});

test('all eligible games get pages, including those beyond the former 17,000 limit', () => {
	const count = 19_895;
	const dump = Object.fromEntries(Array.from({ length: count }, (_, i) => [i, { id: id(i), name: `Game ${i}` }]));
	const { pages, index, pageCount } = buildCatalog(dump);
	assert.equal(index.length, count);
	assert.equal(Object.keys(pages).length, count + pageCount);
	assert.equal(pages[gamePath(id(count - 1))].game?.name, `Game ${count - 1}`);
	const listed = Object.values(pages).flatMap(page => page.listing?.games.map(game => game.titleId) ?? []);
	assert.deepEqual(listed, index.map(game => game.titleId));
});

test('an invalid or empty dump fails the build', () => {
	assert.throws(() => buildCatalog([]), /Expected a TitleDB object/);
	assert.throws(() => buildCatalog({}), /no usable games/);
});
