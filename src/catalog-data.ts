import { createContext } from 'preact';
import { catalogPath, gamePath, type CatalogPageData } from './catalog.ts';

export const CatalogData = createContext<CatalogPageData | undefined>(undefined);

// Only these routes have a generated document with catalog data.
export function catalogPagePath(path: string) {
	if (path === '/games' || path === catalogPath) return catalogPath;
	const match = /^\/game\/([a-f0-9]{16})\/?$/i.exec(path);
	if (match) return gamePath(match[1]);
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
	const data: CatalogPageData = JSON.parse(json);
	if (url === catalogPath) {
		if (Array.isArray(data.directory)) return { directory: data.directory };
	} else if (data.game && gamePath(data.game.titleId) === url) {
		return { game: data.game };
	}
}

export async function fetchCatalogPage(url: string, signal: AbortSignal) {
	const response = await fetch(url, { signal, mode: 'same-origin', headers: { Accept: 'text/html' } });
	if (response.status === 404) return;
	if (!response.ok) throw new Error(`request failed (${response.status})`);
	const source = new DOMParser().parseFromString(await response.text(), 'text/html');
	return readPageData(source, url);
}
