import { catalog, catalogPagePath, gamePath, type CatalogGame, type CatalogPageData } from '../src/catalog';

// Leave room under the Cloudflare Pages file limit for assets and catalog listings.
const maxGames = 17_000;
const titlesPerPage = 120;
const titleIdPattern = /^[0-9A-F]{16}$/;

type CatalogRow = {
	titleId: string;
	name: string;
	publisher: string | null;
	releaseDate: string | null;
	intro: string | null;
	categories: string[] | null;
	iconUrl: string | null;
	bannerUrl: string | null;
};

function text(value: unknown, maxLength: number) {
	if (typeof value !== 'string') return undefined;
	const clean = value.replace(/\s+/g, ' ').trim();
	return clean.length > maxLength ? `${clean.slice(0, maxLength - 1).trimEnd()}…` : clean || undefined;
}

function imageUrl(value: unknown) {
	if (typeof value !== 'string') return undefined;
	try {
		const url = new URL(value);
		if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
	} catch {
		// Skip invalid artwork URLs.
	}
}

function releaseDate(value: unknown) {
	if (typeof value !== 'string' || !/^\d{8}$/.test(value)) return undefined;
	const iso = `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6)}`;
	const date = new Date(`${iso}T00:00:00Z`);
	if (!Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso)) return iso;
}

async function loadGames() {
	const games: CatalogGame[] = [];
	const endpoint = new URL('/catalog', process.env.CATALOG_API_ORIGIN ?? 'https://api.tensear.ch');
	endpoint.searchParams.set('limit', '500');
	let after = '';

	while (true) {
		if (after) endpoint.searchParams.set('after', after);
		const response = await fetch(endpoint, { signal: AbortSignal.timeout(20_000) });
		if (!response.ok) throw new Error(`Catalog API returned HTTP ${response.status}`);
		const { results, nextCursor } = await response.json() as { results: CatalogRow[]; nextCursor: string | null };
		if (!Array.isArray(results) || results.length > 500) throw new Error('Invalid catalog results');

		for (const row of results) {
			if (!titleIdPattern.test(row.titleId) || row.titleId <= after) throw new Error('Catalog results are not in title ID order');
			after = row.titleId;

			const name = text(row.name, 240);
			if (!name) continue;
			const publisher = text(row.publisher, 120);
			const released = releaseDate(row.releaseDate);
			const icon = imageUrl(row.iconUrl);
			const bannerUrl = imageUrl(row.bannerUrl);
			const summary = text(row.intro, 260);
			const categories = Array.isArray(row.categories)
				? row.categories.slice(0, 8).flatMap(category => text(category, 60) ?? [])
				: [];
			if (publisher || released || summary || categories.length) {
				games.push({ titleId: row.titleId, name, publisher, released, icon, bannerUrl, summary, categories });
			}
		}

		if (nextCursor === null) break;
		if (results.length === 0 || nextCursor !== after) throw new Error('Invalid catalog pagination cursor');
	}

	if (!games.length) throw new Error('Catalog API returned no usable games');
	return games;
}

export async function buildCatalog(offline: boolean): Promise<Record<string, CatalogPageData>> {
	const featured = new Map(catalog.map(game => [game.titleId, game]));
	const remote = offline ? [] : (await loadGames()).filter(game => !featured.has(game.titleId));
	if (remote.length + featured.size > maxGames) {
		remote.sort((a, b) => (b.released ?? '').localeCompare(a.released ?? ''));
	}
	const games = [...featured.values(), ...remote.slice(0, maxGames - featured.size)];
	const byName = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
	games.sort((a, b) => byName.compare(a.name, b.name) || a.titleId.localeCompare(b.titleId));

	const pages: Record<string, CatalogPageData> = {};
	for (const game of games) pages[gamePath(game.titleId)] = { game };
	const pageCount = Math.ceil(games.length / titlesPerPage);
	for (let page = 1; page <= pageCount; page++) {
		const start = (page - 1) * titlesPerPage;
		const rows = games.slice(start, start + titlesPerPage).map(({ titleId, name, released, publisher }) => ({
			titleId, name, released, publisher,
		}));
		pages[catalogPagePath(page)] = { listing: { page, pageCount, games: rows } };
	}
	console.log(`Catalog snapshot: ${games.length} games, ${pageCount} listing pages${offline ? ' (offline)' : ''}.`);
	return pages;
}
