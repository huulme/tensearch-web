import { catalogIcon, catalogPagePath, findCatalogGame, gamePath, type CatalogPageData } from './catalog';
import { proxiedImage } from './components/ui';

export const siteOrigin = 'https://tensear.ch';
export const catalogPath = catalogPagePath();

type PageMetadata = {
	title: string;
	description: string;
	path?: string;
	image?: string;
	imageAlt?: string;
	robots?: string;
	structuredData?: Record<string, unknown>;
};

export function pageMetadata(path: string, searchQuery?: string, data?: CatalogPageData): PageMetadata {
	if (path === '/') {
		return {
			title: 'Nintendo Switch Game Search & Title ID Lookup | tensearch',
			description: 'Search Nintendo Switch games by name or title ID. Find game details and browse available base game, update, and DLC sources.',
			path: '/',
			structuredData: {
				'@context': 'https://schema.org',
				'@type': 'WebSite',
				name: 'tensearch',
				url: `${siteOrigin}/`,
			},
		};
	}

	const listing = data?.listing;
	const pageNumber = listing && catalogPagePath(listing.page) === `${path}/` ? listing.page : 1;
	if (path === '/games' || pageNumber > 1) {
		return {
			title: `Nintendo Switch Game Catalog & Title IDs${pageNumber > 1 ? ` – Page ${pageNumber}` : ''} | tensearch`,
			description: 'Browse Nintendo Switch titles with their base-game title IDs, publishers, and release dates. Open a game to check available updates and DLC sources.',
			path: catalogPagePath(pageNumber),
		};
	}

	const gameMatch = /^\/game\/([a-f0-9]{16})$/i.exec(path);
	const titleId = gameMatch?.[1].toUpperCase();
	const game = titleId && (data?.game?.titleId === titleId ? data.game : findCatalogGame(titleId));
	if (game) {
		const canonicalPath = gamePath(game.titleId);
		const icon = catalogIcon(game);
		const image = icon ? proxiedImage(icon, 512) : undefined;
		return {
			title: `${game.name} – Switch Title ID, Updates & DLC | tensearch`,
			description: `Nintendo Switch title ID for ${game.name}: ${game.titleId}. See release details and check available game, update, and DLC sources.`,
			path: canonicalPath,
			image,
			imageAlt: image ? `${game.name} cover art` : undefined,
			structuredData: {
				'@context': 'https://schema.org',
				'@type': 'VideoGame',
				name: game.name,
				url: `${siteOrigin}${canonicalPath}`,
				image,
				description: game.summary,
				gamePlatform: 'Nintendo Switch',
				identifier: { '@type': 'PropertyValue', propertyID: 'Nintendo Switch Title ID', value: game.titleId },
				datePublished: game.released,
				genre: game.categories?.length ? game.categories : undefined,
				publisher: game.publisher ? { '@type': 'Organization', name: game.publisher } : undefined,
			},
		};
	}

	if (/^\/search(?:\/[^/]+)?$/.test(path)) {
		return {
			title: searchQuery ? `Search results for ${searchQuery} | tensearch` : 'Search Nintendo Switch Games | tensearch',
			description: 'Search the Nintendo Switch catalog by game name or title ID.',
		};
	}

	if (gameMatch || path === '/game' || path === '/lookup' || path === '/lookup.html') {
		return {
			title: gameMatch ? `Switch Title ID ${gameMatch[1].toUpperCase()} | tensearch` : 'Nintendo Switch Game Lookup | tensearch',
			description: 'Look up a Nintendo Switch title and check available game, update, and DLC sources.',
			robots: gameMatch || path === '/lookup' ? '' : 'noindex,follow',
		};
	}

	return {
		title: 'Page Not Found | tensearch',
		description: 'This page does not exist. Return to tensearch to search for Nintendo Switch games.',
	};
}

type HeadTag = { type: 'link' | 'meta' | 'script'; props: Record<string, string>; children?: string };

export function headTags(page: PageMetadata): HeadTag[] {
	const meta = (key: string, content: string): HeadTag => ({
		type: 'meta',
		props: { 'data-seo': '', [key.startsWith('og:') ? 'property' : 'name']: key, content },
	});
	const tags = [meta('description', page.description)];
	if (!page.path) return page.robots === '' ? tags : [...tags, meta('robots', page.robots ?? 'noindex,follow')];

	const url = `${siteOrigin}${page.path}`;
	const image = page.image ?? `${siteOrigin}/social-card.png`;
	const imageAlt = page.imageAlt ?? 'tensearch – Nintendo Switch game search';
	tags.push(
		{ type: 'link', props: { 'data-seo': '', rel: 'canonical', href: url } },
		meta('robots', 'max-image-preview:large'),
		meta('og:type', 'website'),
		meta('og:site_name', 'tensearch'),
		meta('og:locale', 'en_US'),
		meta('og:title', page.title),
		meta('og:description', page.description),
		meta('og:url', url),
		meta('og:image', image),
		meta('og:image:alt', imageAlt),
		meta('twitter:card', 'summary_large_image'),
	);
	if (!page.image) tags.push(meta('og:image:width', '1200'), meta('og:image:height', '630'));
	if (page.structuredData) {
		tags.push({
			type: 'script',
			props: { 'data-seo': '', type: 'application/ld+json' },
			children: JSON.stringify(page.structuredData).replace(/</g, '\\u003c'),
		});
	}
	return tags;
}

export function updatePageHead(page: PageMetadata) {
	document.title = page.title;
	for (const tag of document.head.querySelectorAll('[data-seo]')) tag.remove();
	for (const tag of headTags(page)) {
		const element = document.createElement(tag.type);
		for (const [name, value] of Object.entries(tag.props)) element.setAttribute(name, value);
		if (tag.children) element.textContent = tag.children;
		document.head.append(element);
	}
}
