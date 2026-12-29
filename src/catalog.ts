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
export const iconOrigin = 'https://img-eshop.cdn.nintendo.net/i/';
export const imageProxyOrigin = 'https://wsrv.nl';

export function proxiedImage(url: string, width: number) {
	return `${imageProxyOrigin}?url=${encodeURIComponent(url)}&output=webp&w=${width}`;
}

export function catalogIcon(game: CatalogGame) {
	if (!game.icon || game.icon.startsWith('https://')) return game.icon;
	return `${iconOrigin}${game.icon}`;
}

export function gamePath(titleId: string) {
	return `/game/${encodeURIComponent(titleId.toUpperCase())}/`;
}

export function serializePageData(data: CatalogPageData) {
	return JSON.stringify(data).replace(/</g, '\\u003c');
}

function searchText(value: string) {
	return value.replace(/[™®©]/g, '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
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

// A downloaded index stays immutable for the tab's lifetime. Keep derived text
// out of the JSON payload and normalize each title only on the first search.
const normalizedNames = new WeakMap<readonly SearchGame[], string[]>();

export function searchGames(games: readonly SearchGame[], query: string) {
	const needle = searchText(query);
	if (!needle) return [];
	if (/^[a-f0-9]{16}$/.test(needle)) {
		const id = needle.toUpperCase();
		return games.filter(game => game.titleId === id);
	}
	let names = normalizedNames.get(games);
	if (!names) {
		names = games.map(game => searchText(game.name));
		normalizedNames.set(games, names);
	}
	return games.filter((_, i) => names[i]?.includes(needle));
}
