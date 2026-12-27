import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../public/_worker.js';

const origin = 'https://tensear.ch';
const page = '/game/0100ABC000001000/';
const env = {
	ASSETS: {
		async fetch(request: Request) {
			const path = new URL(request.url).pathname;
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
