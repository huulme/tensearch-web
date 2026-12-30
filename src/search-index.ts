import { parseSearchIndex, searchIconsPath, searchIndexPath, type SearchIcons } from './catalog';

const versionHeader = 'X-Catalog-Version';

// Each file has its own content hash so an artwork change doesn't invalidate names.
async function readSnapshot<T>(path: string, version: string, parse: (value: unknown) => T) {
	let cache: Cache | undefined;
	try {
		cache = await globalThis.caches?.open('tensearch:catalog');
		const saved = await cache?.match(path);
		if (saved && saved.headers.get(versionHeader) === version) {
			return parse(await saved.json());
		}
	} catch {
		// Private browsing, storage eviction or a corrupt entry: fetch a fresh copy.
	}
	const response = await fetch(path, { cache: 'no-cache', signal: AbortSignal.timeout?.(30_000) });
	if (!response.ok) throw new Error(`request failed (${response.status})`);
	const json = await response.text();
	const data = parse(JSON.parse(json));
	if (cache) {
		const entry = new Response(json, { headers: { [versionHeader]: version, 'Content-Type': 'application/json' } });
		void cache.put(path, entry).catch(() => { /* Storage is optional. */ });
	}
	return data;
}

export function readSearchIndex(version: string) {
	return readSnapshot(searchIndexPath, version, parseSearchIndex);
}

export function readSearchIcons(version: string) {
	return readSnapshot(searchIconsPath, version, (value): SearchIcons => {
		if (!value || typeof value !== 'object' || Array.isArray(value) ||
			!Object.values(value).every(icon => typeof icon === 'string')) throw new Error('invalid search icons');
		return value as SearchIcons;
	});
}

function sharedSnapshot<T>(read: () => Promise<T>) {
	let current: T | null = null;
	let pending: Promise<T> | undefined;
	return {
		get current() { return current; },
		load() {
			pending ??= read().then(data => {
				current = data;
				return data;
			}).catch(error => {
				pending = undefined;
				throw error;
			});
			return pending;
		},
	};
}

export const gameIndex = sharedSnapshot(() => readSearchIndex(import.meta.env.VITE_INDEX_VERSION));
export const gameIcons = sharedSnapshot(() => readSearchIcons(import.meta.env.VITE_ICONS_VERSION));
