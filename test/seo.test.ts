import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogPath, gamePath, type CatalogPageData } from '../src/catalog.ts';
import { headTags, pageMetadata, siteOrigin } from '../src/seo.ts';

function inspect(path: string, data?: CatalogPageData) {
	const page = pageMetadata(path, undefined, data);
	const tags = headTags(page);
	const meta = (key: string) => tags.find(({ props }) => (props.name ?? props.property) === key)?.props.content;
	const canonicals = tags.filter(tag => tag.props.rel === 'canonical').map(tag => tag.props.href);
	const schemas = tags.filter(tag => tag.props.type === 'application/ld+json').map(tag => {
		assert.doesNotMatch(tag.children!, /</);
		const schema = JSON.parse(tag.children!);
		assert.equal(schema['@context'], 'https://schema.org');
		return schema;
	});
	return { page, meta, canonicals, schemas };
}

const game = {
	name: 'Quest & Co. </script>', titleId: '0100ABC000001000', publisher: 'Studio Inc.', released: '2026-01-12',
	summary: 'An adventure.', bannerUrl: 'https://example.com/banner.jpg', icon: 'cover.jpg',
};

test('game results distinguish same-name titles and use the canonical URL in both schemas', () => {
	const path = gamePath(game.titleId);
	const url = siteOrigin + path;
	const { page, meta, canonicals, schemas: [video, trail] } = inspect(path, { game });
	assert.deepEqual(canonicals, [url]);
	assert.equal(meta('og:url'), url);
	assert.ok(page.title.includes(game.titleId));
	assert.ok(page.description.includes(game.publisher) && page.description.includes(game.released));
	assert.doesNotMatch(page.description, /Inc\.\./);
	assert.equal(video['@type'], 'VideoGame');
	assert.equal(video.url, url);
	assert.equal(video.identifier.value, game.titleId);
	assert.equal(video.description, game.summary);
	assert.equal(video.image, meta('og:image'));
	assert.match(video.image, /^https:\/\/wsrv\.nl\?.*banner\.jpg&output=webp&w=1280$/);
	assert.equal(trail['@type'], 'BreadcrumbList');
	assert.deepEqual(trail.itemListElement.map(({ item, position }: { item: string; position: number }) => [position, item]), [
		[1, `${siteOrigin}/`], [2, `${siteOrigin}/games/`], [3, url],
	]);
	assert.equal(trail.itemListElement[2].name, game.name);

	const sparse = { name: game.name, titleId: '0100ABC000002000' };
	const other = inspect(gamePath(sparse.titleId), { game: sparse });
	assert.notEqual(other.page.title, page.title);
	assert.doesNotMatch(other.page.description, /undefined|Publisher:|Release:/);
	assert.equal(other.meta('og:image'), `${siteOrigin}/social-card.png`);
});

test('the catalog keeps its canonical URL and breadcrumbs after hydration', () => {
	const home = inspect('/');
	assert.deepEqual(home.canonicals, [`${siteOrigin}/`]);
	assert.equal(home.schemas[0]['@type'], 'WebSite');
	const catalog = inspect(catalogPath, { directory: [{ letter: 'Q', links: [{ titleId: game.titleId, label: game.name }] }] });
	const hydrated = inspect('/games', { directory: { html: '<nav>Q</nav>' } });
	assert.deepEqual(hydrated.page, catalog.page);
	assert.deepEqual(catalog.canonicals, [`${siteOrigin}/games/`]);
	assert.equal(catalog.schemas[0]['@type'], 'CollectionPage');
	assert.equal(catalog.schemas[0].url, catalog.canonicals[0]);
	assert.equal(catalog.schemas[1].itemListElement.at(-1).item, catalog.canonicals[0]);
});

test('queries, lookup shells and missing or mismatched pages stay out of the index', () => {
	for (const path of ['/search', '/search/quest', '/lookup/', '/game', '/404.html', '/game/0100ABC000002000/', '/games/', '/games/page/10/']) {
		const { meta, canonicals, schemas } = inspect(path, { game });
		assert.equal(meta('robots'), 'noindex,follow', path);
		assert.deepEqual(canonicals, []);
		assert.deepEqual(schemas, []);
	}
});
