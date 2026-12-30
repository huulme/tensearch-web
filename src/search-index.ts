import { parseSearchIndex, searchIndexPath, type SearchGame } from './catalog';

const versionHeader = 'X-Catalog-Version';

// Store one validated public snapshot. The version is derived from the exact
// index emitted by Vite, so unrelated site deployments can reuse it.
export async function readSearchIndex(version: string) {
	let cache: Cache | undefined;
	try {
		cache = await globalThis.caches?.open('tensearch:catalog');
		const saved = await cache?.match(searchIndexPath);
		if (saved && saved.headers.get(versionHeader) === version) {
			return parseSearchIndex(await saved.json());
		}
	} catch {
		// Private browsing, storage eviction or a corrupt entry: fetch a fresh copy.
	}
	const response = await fetch(searchIndexPath, { cache: 'no-cache', signal: AbortSignal.timeout?.(30_000) });
	if (!response.ok) throw new Error(`request failed (${response.status})`);
	const json = await response.text();
	const games = parseSearchIndex(JSON.parse(json));
	if (cache) {
		const entry = new Response(json, { headers: { [versionHeader]: version, 'Content-Type': 'application/json' } });
		void cache.put(searchIndexPath, entry).catch(() => { /* Storage is optional. */ });
	}
	return games;
}

export let cachedGames: SearchGame[] | null = null;
let pending: Promise<SearchGame[]> | undefined;

export function loadIndex() {
	pending ??= readSearchIndex(import.meta.env.VITE_INDEX_VERSION)
		.then(games => {
			cachedGames = games;
			return games;
		})
		.catch(error => {
			pending = undefined;
			throw error;
		});
	return pending;
}
