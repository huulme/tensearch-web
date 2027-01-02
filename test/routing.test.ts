import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../public/_worker.js';
import { gamePath, proxiedImage } from '../src/catalog.ts';
import { pageMetadata } from '../src/seo.ts';

const origin = 'https://tensear.ch';
const page = '/game/0100ABC000001000/';
const env = {
	ASSETS: {
		async fetch(input: Request | URL) {
			const path = new URL(input instanceof Request ? input.url : input.href).pathname;
			if (path === page || path === '/lookup/') return new Response(path);
			return new Response('page not found', { status: 404 });
		},
	},
};

const request = (path: string) => worker.fetch(new Request(origin + path), env);

test('game URLs serve generated HTML or a real 404', async () => {
	assert.equal(await (await request(page)).text(), page);
	assert.equal((await request('/game/0100ABC000002000/')).status, 404);
	for (const path of [page.toLowerCase(), '/search/0100abc000001000', '/search?q=0100ABC000001000']) {
		const response = await request(path);
		assert.equal(response.status, 308);
		assert.equal(response.headers.get('Location'), origin + page);
	}
});

test('name searches use the interactive lookup shell', async () => {
	const response = await request('/search/test');
	assert.equal(await response.text(), '/lookup/');
	assert.equal(response.headers.get('X-Robots-Tag'), 'noindex, follow');
});

test('old numeric catalog pages permanently redirect to the A–Z directory', async () => {
	for (const path of ['/games/page/2/', '/games/page/67']) {
		const response = await request(path);
		assert.equal(response.status, 308);
		assert.equal(response.headers.get('Location'), `${origin}/games/`);
	}
	assert.equal((await request('/games/page/missing/')).status, 404);
});

const dynamicId = '0100ABC000003000';
const dynamicGame = {
	titleId: dynamicId, name: 'Quest & Co.', released: '2026-01-12', publisher: 'Studio Inc.',
	summary: 'An adventure.', categories: ['Action', 'Adventure'],
	bannerUrl: 'https://example.com/banner.jpg', icon: 'cover.jpg',
};
const shell = '<!DOCTYPE html><html><head><title>Nintendo Switch Game Lookup | tensearch</title>' +
	'<meta data-seo="" name="description" content="Lookup"><meta data-seo="" name="robots" content="noindex,follow"></head>' +
	'<body><div id="app"></div></body></html>';
const dynamicEnv = {
	ASSETS: {
		async fetch(input: Request | URL) {
			const path = new URL(input instanceof Request ? input.url : input.href).pathname;
			if (path === '/catalog-fallback.json') {
				return Response.json({
					[dynamicId]: [dynamicGame.titleId, dynamicGame.name, dynamicGame.released, dynamicGame.publisher,
						dynamicGame.summary, dynamicGame.categories, dynamicGame.bannerUrl, dynamicGame.icon],
				});
			}
			if (path === '/lookup/') return new Response(shell, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
			if (path === page) return new Response('static page');
			return new Response('page not found', { status: 404 });
		},
	},
};
const escapeHtml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;')
	.replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

test('games without a static page get page metadata and data from the shared shell', async () => {
	const response = await worker.fetch(new Request(`${origin}/game/${dynamicId}/`), dynamicEnv);
	assert.equal(response.status, 200);
	assert.equal(response.headers.get('Content-Type'), 'text/html; charset=utf-8');
	const html = await response.text();
	const expected = pageMetadata(gamePath(dynamicId), undefined, { game: dynamicGame });
	assert.ok(html.includes(`<title>${escapeHtml(expected.title)}</title>`));
	assert.ok(html.includes(`name="description" content="${escapeHtml(expected.description)}"`));
	assert.ok(html.includes(`rel="canonical" href="${origin}${gamePath(dynamicId)}"`));
	assert.ok(html.includes(`property="og:image" content="${escapeHtml(proxiedImage(dynamicGame.bannerUrl, 1280))}"`));
	assert.ok(!html.includes('noindex'));
	assert.ok(!html.includes('Nintendo Switch Game Lookup'));
	const data = /<script id="catalog-page-data" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
	assert.deepEqual(JSON.parse(data![1]!), { game: dynamicGame });
	const schemas = [...html.matchAll(/<script data-seo="" type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
		.map(match => JSON.parse(match[1]!));
	assert.deepEqual(schemas, expected.structuredData!.map(item => ({ '@context': 'https://schema.org', ...item })));
});

test('unknown games without a static page stay 404', async () => {
	const response = await worker.fetch(new Request(`${origin}/game/0100000000000000/`), dynamicEnv);
	assert.equal(response.status, 404);
});
