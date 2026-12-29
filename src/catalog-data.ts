import { createContext } from 'preact';
import { catalogPath, gamePath, isSearchGame, type CatalogPageData } from './catalog.ts';

export const CatalogData = createContext<CatalogPageData | undefined>(undefined);

// Only these routes have a generated document with catalog data.
export function catalogPagePath(path: string) {
	if (path === '/games' || path === catalogPath) return catalogPath;
	const match = /^\/game\/([a-f0-9]{16})\/?$/i.exec(path);
	if (match?.[1]) return gamePath(match[1]);
}

type PageSource = {
	getElementById(id: string): Pick<Element, 'innerHTML' | 'textContent'> | null;
};

export function readPageData(source: PageSource, path: string): CatalogPageData | undefined {
	const url = catalogPagePath(path);
	if (!url) return;

	// Production renders the whole directory in HTML. Vite dev serves its groups as JSON.
	if (url === catalogPath) {
		const directory = source.getElementById('catalog-directory');
		if (directory) return { directory: { html: directory.innerHTML } };
	}

	const json = source.getElementById('catalog-page-data')?.textContent;
	if (!json) return;
	let data: CatalogPageData;
	try {
		data = JSON.parse(json);
	} catch {
		return;
	}
	if (!data || typeof data !== 'object') return;
	if (url === catalogPath) {
		if (Array.isArray(data.directory)) return { directory: data.directory };
	} else {
		const game = data.game;
		if (!isSearchGame(game) || gamePath(game.titleId) !== url) return;
		if (game.bannerUrl !== undefined && typeof game.bannerUrl !== 'string') return;
		if (game.summary !== undefined && typeof game.summary !== 'string') return;
		if (game.categories !== undefined && (!Array.isArray(game.categories) || !game.categories.every(c => typeof c === 'string'))) return;
		return { game };
	}
}

export async function fetchCatalogPage(url: string, signal: AbortSignal) {
	const response = await fetch(url, { signal, mode: 'same-origin', headers: { Accept: 'text/html' } });
	if (response.status === 404) return;
	if (!response.ok) throw new Error(`request failed (${response.status})`);
	if (response.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase() !== 'text/html') {
		throw new Error('expected a catalog page');
	}
	const source = new DOMParser().parseFromString(await response.text(), 'text/html');
	const data = readPageData(source, url);
	// Vite serves the app shell with status 200 for unknown game routes.
	if (!data && import.meta.env?.DEV && !source.getElementById('catalog-page-data')) return;
	// Only a genuine 404 should be cached as missing. A truncated page or
	// stale response for another title must still be retryable.
	if (!data) throw new Error('invalid catalog page');
	return data;
}
