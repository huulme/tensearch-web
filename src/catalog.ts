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

export type CatalogListing = {
	page: number;
	pageCount: number;
	games: Omit<SearchGame, 'icon'>[];
};

export type CatalogPageData = {
	game?: CatalogGame;
	listing?: CatalogListing;
};

export const searchIndexPath = '/search-index.json';
export const iconOrigin = 'https://img-eshop.cdn.nintendo.net/i/';

export function catalogIcon(game: CatalogGame) {
	if (!game.icon || game.icon.startsWith('https://')) return game.icon;
	return `${iconOrigin}${game.icon}`;
}

export function catalogPagePath(page = 1) {
	return page === 1 ? '/games/' : `/games/page/${page}/`;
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

export function searchGames(games: SearchGame[], query: string) {
	const needle = searchText(query);
	if (!needle) return [];
	if (/^[a-f0-9]{16}$/.test(needle)) return games.filter(game => game.titleId === needle.toUpperCase());
	return games.filter(game => searchText(game.name).includes(needle));
}
