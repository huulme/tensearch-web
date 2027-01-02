export type CatalogGame = {
	titleId: string;
	name: string;
	released?: string;
	publisher?: string;
	icon?: string;
	bannerUrl?: string;
	summary?: string;
	categories?: string[];
};

export type SearchGame = Pick<CatalogGame, 'titleId' | 'name' | 'publisher' | 'released' | 'icon'>;
export type SearchIcons = Record<string, string>;

export type CatalogGroup = {
	letter: string;
	links: { titleId: string; label: string }[];
};

export type CatalogPageData = {
	game?: CatalogGame;
	directory?: CatalogGroup[] | { html: string };
};

export const catalogPath = '/games/';
export const searchIndexPath = '/search-index.json';
export const searchIconsPath = '/search-icons.json';
// Game details rendered on demand by the Pages Function for games without a static page.
export const fallbackGamesPath = '/catalog-fallback.json';
export const iconOrigin = 'https://img-eshop.cdn.nintendo.net/i/';
export const imageProxyOrigin = 'https://wsrv.nl';

export function proxiedImage(url: string, width: number) {
	return `${imageProxyOrigin}?url=${encodeURIComponent(url)}&output=webp&w=${width}`;
}

export function catalogIcon(game: CatalogGame, icons?: SearchIcons | null) {
	const icon = game.icon ?? icons?.[game.titleId];
	if (!icon || icon.startsWith('https://')) return icon;
	return `${iconOrigin}${icon}`;
}

export function gamePath(titleId: string) {
	return `/game/${encodeURIComponent(titleId.toUpperCase())}/`;
}

export function serializePageData(data: CatalogPageData) {
	return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function isSearchGame(value: unknown): value is SearchGame {
	if (!value || typeof value !== 'object') return false;
	const game = value as Partial<SearchGame>;
	return typeof game.titleId === 'string' && /^[A-F0-9]{16}$/.test(game.titleId) &&
		typeof game.name === 'string' && game.name.trim().length > 0 &&
		(game.publisher === undefined || typeof game.publisher === 'string') &&
		(game.released === undefined || typeof game.released === 'string') &&
		(game.icon === undefined || typeof game.icon === 'string');
}

// Rows are compact tuples so the shared schema isn't repeated for every game:
// [titleId, name, released, publisher], with null for missing optional fields.
export type SearchIndexRow = [titleId: string, name: string, released: string | null, publisher: string | null];

function isSearchIndexRow(value: unknown): value is SearchIndexRow {
	return Array.isArray(value) && value.length === 4 &&
		typeof value[0] === 'string' && /^[A-F0-9]{16}$/.test(value[0]) &&
		typeof value[1] === 'string' && value[1].trim().length > 0 &&
		(value[2] === null || typeof value[2] === 'string') &&
		(value[3] === null || typeof value[3] === 'string');
}

export function parseSearchIndex(value: unknown): SearchGame[] {
	if (!Array.isArray(value) || !value.length || !value.every(isSearchIndexRow)) throw new Error('invalid search index');
	return value.map(([titleId, name, released, publisher]) => {
		const game: SearchGame = { titleId, name };
		if (released) game.released = released;
		if (publisher) game.publisher = publisher;
		return game;
	});
}

export { searchGames } from './search.ts';
