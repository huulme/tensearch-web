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

export function parseSearchIndex(value: unknown): SearchGame[] {
	if (!Array.isArray(value) || !value.length || !value.every(isSearchGame)) throw new Error('invalid search index');
	return value;
}

export { searchGames } from './search.ts';
