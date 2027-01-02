const siteOrigin = 'https://tensear.ch';
const iconOrigin = 'https://img-eshop.cdn.nintendo.net/i/';
const fallbackGamesPath = '/catalog-fallback.json';
const shellPath = '/lookup/';

export default {
	/**
	 * Static assets serve the prerendered pages and the real 404.
	 * The lookup shell handles interactive routes without a static page.
	 * Games beyond the prerender budget are assembled here from their detail
	 * record and the same shell, so their metadata stays in the HTML.
	 * @param {Request} request
	 * @param {{ ASSETS: { fetch: (input: Request | URL) => Promise<Response> } }} env
	 */
	async fetch(request, env) {
		const url = new URL(request.url);
		const path = url.pathname;
		if (/^\/games\/page\/[1-9]\d*\/?$/.test(path)) {
			url.pathname = '/games/';
			return Response.redirect(url, 308);
		}

		const game = /^\/game\/([a-f0-9]{16})\/?$/.exec(path.toLowerCase());
		const search = /^\/search(?:\/([^/]+))?\/?$/.exec(path);
		const noindexLookup = async () => {
			const asset = await env.ASSETS.fetch(new Request(new URL('/lookup/', url), request));
			const response = new Response(asset.body, asset);
			response.headers.set('X-Robots-Tag', 'noindex, follow');
			return response;
		};

		if (search) {
			let query;
			try {
				query = search[1] ? decodeURIComponent(search[1]) : url.searchParams.get('q')?.trim();
			} catch {
				return env.ASSETS.fetch(request);
			}
			if (query && /^[a-f0-9]{16}$/i.test(query)) {
				return Response.redirect(new URL(`/game/${query.toUpperCase()}/`, url), 308);
			}
			return noindexLookup();
		}

		if (game?.[1]) {
			const titleId = game[1].toUpperCase();
			const canonicalPath = `/game/${titleId}/`;
			if (path !== canonicalPath) {
				url.pathname = canonicalPath;
				return Response.redirect(url, 308);
			}
			const asset = await env.ASSETS.fetch(request);
			if (asset.status !== 404) return asset;
			const rendered = await renderGame(env, url, titleId);
			return rendered ?? asset;
		}

		if (path === '/game' || path === '/game/' || path === '/lookup/' || path === '/lookup') return noindexLookup();
		return env.ASSETS.fetch(request);
	},
};

/** @param {unknown} value */
function escapeHtml(value) {
	return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** @param {unknown} value */
function jsonForHtml(value) {
	return JSON.stringify(value).replace(/</g, '\\u003c');
}

/**
 * @param {string} url
 * @param {number} width
 */
function proxiedImage(url, width) {
	return `https://wsrv.nl?url=${encodeURIComponent(url)}&output=webp&w=${width}`;
}

/**
 * @typedef {{
 *   titleId: string, name: string, released?: string, publisher?: string,
 *   summary?: string, categories?: string[], bannerUrl?: string, icon?: string,
 * }} Game
 */

// Keep the tuple layout in sync with fallbackAsset in scripts/catalog.ts:
// [titleId, name, released, publisher, summary, categories, bannerUrl, icon].
/**
 * @param {unknown} record
 * @returns {Game | undefined}
 */
function fallbackGame(record) {
	if (!Array.isArray(record) || typeof record[0] !== 'string' || typeof record[1] !== 'string') return undefined;
	const [titleId, name, released, publisher, summary, categories, bannerUrl, icon] = record;
	/** @type {Game} */
	const game = { titleId, name };
	if (typeof released === 'string') game.released = released;
	if (typeof publisher === 'string') game.publisher = publisher;
	if (typeof summary === 'string') game.summary = summary;
	if (Array.isArray(categories)) game.categories = categories.filter(category => typeof category === 'string');
	if (typeof bannerUrl === 'string') game.bannerUrl = bannerUrl;
	if (typeof icon === 'string') game.icon = icon;
	return game;
}

// Mirrors the game metadata in src/seo.ts so on-demand pages match
// prerendered ones. All tags carry data-seo so the client can replace them.
/**
 * @param {Game} game
 */
function gameHead(game) {
	const { name, titleId } = game;
	const canonicalPath = `/game/${titleId}/`;
	const pageUrl = siteOrigin + canonicalPath;
	const icon = game.icon ? (game.icon.startsWith('https://') ? game.icon : iconOrigin + game.icon) : undefined;
	const image = game.bannerUrl
		? { url: proxiedImage(game.bannerUrl, 1280), alt: `${name} banner`, square: false }
		: icon ? { url: proxiedImage(icon, 512), alt: `${name} cover art`, square: true } : undefined;
	const title = `${name} – Switch Title ID ${titleId}`;
	const description = [
		`${name} for Nintendo Switch (title ID ${titleId}).`,
		game.publisher && `Publisher: ${game.publisher.replace(/\.$/, '')}.`,
		game.released && `Release: ${game.released}.`,
		'Check for updates and DLC.',
	].filter(Boolean).join(' ');
	const tags = [];
	/** @type {(key: string, content: string) => void} */
	const meta = (key, content) => {
		tags.push(`<meta data-seo="" ${key.startsWith('og:') ? 'property' : 'name'}="${key}" content="${escapeHtml(content)}">`);
	};
	meta('description', description);
	tags.push(`<link data-seo="" rel="canonical" href="${escapeHtml(pageUrl)}">`);
	meta('robots', 'max-image-preview:large');
	meta('og:type', 'website');
	meta('og:site_name', 'tensearch');
	meta('og:locale', 'en_US');
	meta('og:title', title);
	meta('og:description', description);
	meta('og:url', pageUrl);
	meta('og:image', image?.url ?? `${siteOrigin}/social-card.png`);
	meta('og:image:alt', image?.alt ?? 'tensearch – Nintendo Switch game search');
	meta('twitter:card', image?.square ? 'summary' : 'summary_large_image');
	if (!image) {
		meta('og:image:width', '1200');
		meta('og:image:height', '630');
	}
	const trail = [
		{ name: 'Home', path: '/' },
		{ name: 'Game catalog', path: '/games/' },
		{ name, path: canonicalPath },
	].map(({ name: label, path }, index) => ({
		'@type': 'ListItem', position: index + 1, name: label, item: siteOrigin + path,
	}));
	const structuredData = [
		{
			'@context': 'https://schema.org',
			'@type': 'VideoGame',
			name,
			url: pageUrl,
			image: image?.url,
			description: game.summary,
			gamePlatform: 'Nintendo Switch',
			identifier: { '@type': 'PropertyValue', propertyID: 'Nintendo Switch Title ID', value: titleId },
			datePublished: game.released,
			genre: game.categories?.length ? game.categories : undefined,
			publisher: game.publisher ? { '@type': 'Organization', name: game.publisher } : undefined,
		},
		{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: trail },
	];
	for (const item of structuredData) {
		tags.push(`<script data-seo="" type="application/ld+json">${jsonForHtml(item)}</script>`);
	}
	return `<title>${escapeHtml(title)}</title>${tags.join('')}<script id="catalog-page-data" type="application/json">${jsonForHtml({ game })}</script>`;
}

/**
 * @param {{ ASSETS: { fetch: (input: Request | URL) => Promise<Response> } }} env
 * @param {URL} url
 * @param {string} path
 */
async function readJson(env, url, path) {
	const response = await env.ASSETS.fetch(new URL(path, url));
	if (!response.ok) return undefined;
	try {
		return await response.json();
	} catch {
		return undefined;
	}
}

/**
 * @param {{ ASSETS: { fetch: (input: Request | URL) => Promise<Response> } }} env
 * @param {URL} url
 * @param {string} titleId
 */
async function renderGame(env, url, titleId) {
	const records = await readJson(env, url, fallbackGamesPath);
	const record = records && typeof records === 'object' ? records[titleId] : undefined;
	const game = fallbackGame(record);
	if (!game) return undefined;
	const shell = await env.ASSETS.fetch(new URL(shellPath, url));
	if (!shell.ok) return undefined;
	let html = await shell.text();
	// Replace the lookup shell's own head metadata with the game's.
	html = html.replace(/<title>[\s\S]*?<\/title>/, '')
		.replace(/<(?:meta|link) data-seo=""[^>]*>\s*/g, '')
		.replace(/<script data-seo=""[^>]*>[\s\S]*?<\/script>\s*/g, '');
	html = html.replace('</head>', `${gameHead(game)}</head>`);
	return new Response(html, {
		headers: {
			'Content-Type': 'text/html; charset=utf-8',
			'Cache-Control': 'public, max-age=300',
		},
	});
}
