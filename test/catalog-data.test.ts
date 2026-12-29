import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogPath, gamePath, serializePageData, type CatalogPageData } from '../src/catalog.ts';
import { catalogPagePath, fetchCatalogPage, readPageData } from '../src/catalog-data.ts';

const game = { titleId: '0100ABC000001000', name: 'Quest & Co.', summary: 'Play </script> safely.' };
const path = gamePath(game.titleId);

function source(data?: CatalogPageData, directory?: string) {
	return {
		getElementById(id: string) {
			if (id === 'catalog-page-data' && data) return { textContent: serializePageData(data), innerHTML: '' };
			if (id === 'catalog-directory' && directory) return { textContent: '', innerHTML: directory };
			return null;
		},
	};
}

test('only game and directory routes resolve to generated catalog documents', () => {
	assert.equal(catalogPagePath('/games'), catalogPath);
	assert.equal(catalogPagePath(catalogPath), catalogPath);
	assert.equal(catalogPagePath(path.toLowerCase().slice(0, -1)), path);
	assert.equal(catalogPagePath(path), path);
	for (const other of ['/', '/search', '/search/mario', '/game', '/game/invalid/', `${path}extra`, '/games/page/2/', '//other.test/games/']) {
		assert.equal(catalogPagePath(other), undefined, other);
	}
});

test('game data must belong to the destination, including after a previous game was open', () => {
	const document = source({ game });
	assert.deepEqual(readPageData(document, path), { game });
	assert.equal(readPageData(document, '/game/0100ABC000002000/'), undefined);
	assert.equal(readPageData(document, catalogPath), undefined);
	assert.equal(readPageData(document, '/search/quest'), undefined);
	assert.equal(readPageData(source(), path), undefined);
	for (const json of ['{', 'null', '{"game":{"titleId":123}}', `{"game":{"titleId":"${game.titleId}"}}`,
		JSON.stringify({ game: { ...game, categories: 'action' } }), JSON.stringify({ game: { ...game, icon: 42 } })]) {
		assert.equal(readPageData({ getElementById: () => ({ textContent: json, innerHTML: '' }) }, path), undefined);
	}
});

test('the directory uses prerendered links or development groups, never raw HTML from JSON', () => {
	const html = `<a href="${path}">Quest &amp; Co.</a>`;
	const directory = [{ letter: 'Q', links: [{ titleId: game.titleId, label: game.name }] }];
	assert.deepEqual(readPageData(source(undefined, html), catalogPath), { directory: { html } });
	assert.deepEqual(readPageData(source({ directory }), '/games'), { directory });
	assert.equal(readPageData(source({ directory: { html } }), catalogPath), undefined);
	assert.equal(readPageData(source(undefined, html), path), undefined);
});

test('page requests accept same-origin HTML and distinguish missing pages from retryable failures', async t => {
	const { signal } = new AbortController();
	const fetch = t.mock.method(globalThis, 'fetch', async (input: string, init: RequestInit) => {
		assert.equal(input, path);
		assert.equal(init.signal, signal);
		assert.equal(init.mode, 'same-origin');
		assert.equal(new Headers(init.headers).get('Accept'), 'text/html');
		return new Response(null, { status: 404 });
	});
	assert.equal(await fetchCatalogPage(path, signal), undefined);
	fetch.mock.mockImplementation(async () => new Response(null, { status: 503 }));
	await assert.rejects(fetchCatalogPage(path, signal), /503/);
	fetch.mock.mockImplementation(async () => Response.json({ status: 'ok' }));
	await assert.rejects(fetchCatalogPage(path, signal), /expected a catalog page/);
});
