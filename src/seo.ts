import {
	catalogIcon, catalogPath, gamePath, proxiedImage,
	type CatalogGame, type CatalogPageData,
} from './catalog.ts';

export const siteOrigin = 'https://tensear.ch';

type PageMetadata = {
	title: string;
	description: string;
	path?: string;
	image?: { url: string; alt: string; square: boolean };
	structuredData?: Record<string, unknown>[];
};

export function breadcrumbs(game?: CatalogGame) {
	const trail = [
		{ name: 'Home', path: '/' },
		{ name: 'Game catalog', path: catalogPath },
	];
	if (game) trail.push({ name: game.name, path: gamePath(game.titleId) });
	return trail;
}

function breadcrumbList(game?: CatalogGame) {
	return {
		'@type': 'BreadcrumbList',
		itemListElement: breadcrumbs(game).map(({ name, path }, index) => ({
			'@type': 'ListItem', position: index + 1, name, item: `${siteOrigin}${path}`,
		})),
	};
}

export function pageMetadata(pathname: string, searchQuery?: string, data?: CatalogPageData): PageMetadata {
	const path = pathname.replace(/\/+$/, '') || '/';
	if (path === '/') {
		return {
			title: 'Nintendo Switch Game Search & Title ID Lookup | tensearch',
			description: 'Search Nintendo Switch games by name or title ID. Find game details and browse available base game, update, and DLC sources.',
			path: '/',
			structuredData: [{
				'@type': 'WebSite',
				name: 'tensearch',
				url: `${siteOrigin}/`,
			}],
		};
	}

	if (data?.directory && `${path}/` === catalogPath) {
		const name = 'Nintendo Switch Game Catalog & Title IDs';
		const description = 'Browse Nintendo Switch games from A to Z. Select a game to find its title ID, publisher, release date, updates and DLC.';
		return {
			title: `${name} | tensearch`,
			description,
			path: catalogPath,
			structuredData: [
				{ '@type': 'CollectionPage', name, description, url: `${siteOrigin}${catalogPath}` },
				breadcrumbList(),
			],
		};
	}

	const gameMatch = /^\/game\/([a-f0-9]{16})$/i.exec(path);
	const titleId = gameMatch?.[1]?.toUpperCase();
	const game = data?.game;
	if (game && game.titleId === titleId) {
		const canonicalPath = gamePath(game.titleId);
		const icon = catalogIcon(game);
		const image = game.bannerUrl
			? { url: proxiedImage(game.bannerUrl, 1280), alt: `${game.name} banner`, square: false }
			: icon ? { url: proxiedImage(icon, 512), alt: `${game.name} cover art`, square: true } : undefined;
		const description = [
			`${game.name} for Nintendo Switch (title ID ${game.titleId}).`,
			game.publisher && `Publisher: ${game.publisher.replace(/\.$/, '')}.`,
			game.released && `Release: ${game.released}.`,
			'Check for updates and DLC.',
		].filter(Boolean).join(' ');
		return {
			title: `${game.name} – Switch Title ID ${game.titleId}`,
			description,
			path: canonicalPath,
			image,
			structuredData: [{
				'@type': 'VideoGame',
				name: game.name,
				url: `${siteOrigin}${canonicalPath}`,
				image: image?.url,
				description: game.summary,
				gamePlatform: 'Nintendo Switch',
				identifier: { '@type': 'PropertyValue', propertyID: 'Nintendo Switch Title ID', value: game.titleId },
				datePublished: game.released,
				genre: game.categories?.length ? game.categories : undefined,
				publisher: game.publisher ? { '@type': 'Organization', name: game.publisher } : undefined,
			}, breadcrumbList(game)],
		};
	}

	if (/^\/search(?:\/[^/]+)?$/.test(path)) {
		return {
			title: searchQuery ? `Search results for ${searchQuery} | tensearch` : 'Search Nintendo Switch Games | tensearch',
			description: 'Search the Nintendo Switch catalog by game name or title ID.',
		};
	}

	if (path === '/game' || path === '/lookup' || path === '/lookup.html') {
		return {
			title: 'Nintendo Switch Game Lookup | tensearch',
			description: 'Look up a Nintendo Switch title and check available game, update, and DLC sources.',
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
	if (!page.path) return [...tags, meta('robots', 'noindex,follow')];

	const url = `${siteOrigin}${page.path}`;
	tags.push(
		{ type: 'link', props: { 'data-seo': '', rel: 'canonical', href: url } },
		meta('robots', 'max-image-preview:large'),
		meta('og:type', 'website'),
		meta('og:site_name', 'tensearch'),
		meta('og:locale', 'en_US'),
		meta('og:title', page.title),
		meta('og:description', page.description),
		meta('og:url', url),
		meta('og:image', page.image?.url ?? `${siteOrigin}/social-card.png`),
		meta('og:image:alt', page.image?.alt ?? 'tensearch – Nintendo Switch game search'),
		meta('twitter:card', page.image?.square ? 'summary' : 'summary_large_image'),
	);
	if (!page.image) tags.push(meta('og:image:width', '1200'), meta('og:image:height', '630'));
	for (const item of page.structuredData ?? []) {
		tags.push({
			type: 'script',
			props: { 'data-seo': '', type: 'application/ld+json' },
			children: JSON.stringify({ '@context': 'https://schema.org', ...item }).replace(/</g, '\\u003c'),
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
