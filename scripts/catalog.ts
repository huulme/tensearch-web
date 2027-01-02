import { readFile } from 'node:fs/promises';
import {
	catalogPath, gamePath, iconOrigin, searchIconsPath, searchIndexPath,
	type CatalogGame, type CatalogGroup, type CatalogPageData, type SearchGame, type SearchIndexRow,
} from '../src/catalog.ts';

const rawBase = 'https://raw.githubusercontent.com/blawar/titledb/master';

function text(value: unknown, maxLength = Infinity) {
	if (typeof value !== 'string') return undefined;
	const clean = value.replace(/\s+/g, ' ').trim();
	return clean.length > maxLength ? `${clean.slice(0, maxLength - 1).trimEnd()}…` : clean || undefined;
}

function gameSummary(description: unknown, intro: unknown, name: string) {
	for (const value of [description, intro]) {
		const summary = text(value);
		if (!summary || summary === name || /^placeholder$/i.test(summary)) continue;
		if (summary.length <= 360) return summary;

		// Prefer complete sentences to cutting a store description mid-word.
		const excerpt = summary.slice(0, 360);
		const sentences = excerpt.match(/^.{80,}[.!?](?=\s)/u);
		if (sentences) return sentences[0];
		const space = excerpt.lastIndexOf(' ');
		return `${excerpt.slice(0, space > 0 ? space : 359)}…`;
	}
}

function imageUrl(value: unknown) {
	if (typeof value !== 'string') return undefined;
	try {
		const url = new URL(value);
		if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
	} catch {
		// Skip invalid artwork URLs.
	}
}

function releaseDate(value: unknown) {
	const date = String(value);
	if (!/^\d{8}$/.test(date)) return undefined;
	const iso = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6)}`;
	const parsed = new Date(`${iso}T00:00:00Z`);
	if (!Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(iso)) return iso;
}

function buildDirectory(index: SearchGame[]): CatalogGroup[] {
	const counts = new Map<string, number>();
	for (const { name } of index) counts.set(name, (counts.get(name) ?? 0) + 1);

	const groups = new Map<string, CatalogGroup['links']>();
	for (const { titleId, name } of index) {
		const letter = name.normalize('NFD').toUpperCase().match(/^[A-Z]/)?.[0] ?? 'other';
		const links = groups.get(letter) ?? [];
		// Only repeat the ID in the link text when two games share a name.
		links.push({ titleId, label: counts.get(name) === 1 ? name : `${name} · ${titleId}` });
		groups.set(letter, links);
	}
	return [...groups.keys()].sort().map(letter => ({ letter, links: groups.get(letter)! }));
}

export function buildCatalog(dump: unknown) {
	if (!dump || typeof dump !== 'object' || Array.isArray(dump)) throw new Error('Expected a TitleDB object');

	const games = new Map<string, CatalogGame>();
	for (const row of Object.values(dump)) {
		if (typeof row?.id !== 'string' || typeof row.name !== 'string') continue;
		const titleId = row.id.toUpperCase();
		if (!/^[0-9A-F]{13}000$/.test(titleId) || titleId.startsWith('0400') ||
			row.parentId != null || row.isDemo === true || /\bdemo\b|\bswitch\s*2\b/i.test(row.name)) continue;

		const name = text(row.name, 256);
		if (!name) continue;

		const url = imageUrl(row.iconUrl);
		const icon = url?.startsWith(iconOrigin) ? url.slice(iconOrigin.length) : url;
		const bannerUrl = imageUrl(row.bannerUrl);
		const existing = games.get(titleId);
		if (existing) {
			existing.icon ??= icon;
			existing.bannerUrl ??= bannerUrl;
			continue;
		}
		games.set(titleId, {
			titleId, name, icon, bannerUrl,
			publisher: text(row.publisher, 120),
			released: releaseDate(row.releaseDate),
			summary: gameSummary(row.description, row.intro, name),
			categories: Array.isArray(row.category)
				? row.category.slice(0, 8).flatMap((category: unknown) => text(category, 60) ?? [])
				: undefined,
		});
	}
	if (!games.size) throw new Error('TitleDB returned no usable games');

	const byName = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
	const sorted = [...games.values()].sort((a, b) => byName.compare(a.name, b.name) || a.titleId.localeCompare(b.titleId));
	const pages: Record<string, CatalogPageData> = {};
	const index: SearchGame[] = [];
	for (const game of sorted) {
		pages[gamePath(game.titleId)] = { game };
		const { titleId, name, released, publisher, icon } = game;
		index.push({ titleId, name, released, publisher, icon });
	}
	pages[catalogPath] = { directory: buildDirectory(index) };
	return { pages, index };
}

// Static game pages are a scarce resource (Cloudflare Pages allows 20,000
// files), so the most-visited games from Plausible come first and the rest
// follow in catalog (alphabetical) order.
export function prerenderOrder(index: SearchGame[], popular: readonly string[]): string[] {
	const available = new Set(index.map(game => game.titleId));
	const seen = new Set<string>();
	const order: string[] = [];
	for (const id of [...popular, ...index.map(game => game.titleId)]) {
		const titleId = id.toUpperCase();
		if (!available.has(titleId) || seen.has(titleId)) continue;
		seen.add(titleId);
		order.push(titleId);
	}
	return order;
}

// Details for games without a static page, keyed by title ID. The Pages
// Function renders them on demand from the shared app shell. Keep the tuple
// layout in sync with public/_worker.js: [titleId, name, released, publisher,
// summary, categories, bannerUrl, icon].
export function fallbackAsset(pages: Record<string, CatalogPageData>, ids: Iterable<string>): string {
	const records: Record<string, unknown[]> = {};
	for (const id of ids) {
		const game = pages[gamePath(id)]?.game;
		if (!game) continue;
		records[id] = [game.titleId, game.name, game.released ?? null, game.publisher ?? null,
			game.summary ?? null, game.categories ?? null, game.bannerUrl ?? null, game.icon ?? null];
	}
	return JSON.stringify(records);
}

// Make names searchable before downloading artwork metadata. Key by title ID
// so a deployment between the two requests can't attach another game's icon.
export function searchAssets(index: SearchGame[]) {
	// Sorting by ID keeps the icon file cacheable when titles are renamed.
	const icons = index.map(game => [game.titleId, game.icon] as const);
	icons.sort(([a], [b]) => a.localeCompare(b));
	const rows: SearchIndexRow[] = index.map(({ titleId, name, released, publisher }) =>
		[titleId, name, released ?? null, publisher ?? null]);
	return {
		[searchIndexPath]: JSON.stringify(rows),
		[searchIconsPath]: JSON.stringify(Object.fromEntries(icons)),
	};
}

export async function loadCatalog() {
	const file = process.env.TITLEDB_FILE || (process.env.CATALOG_OFFLINE === '1' && '.catalog/US.en.json');
	if (file) return buildCatalog(JSON.parse(await readFile(file, 'utf8')));

	const base = (process.env.TITLEDB_RAW_BASE || rawBase).replace(/\/+$/, '');
	const response = await fetch(`${base}/US.en.json`, { signal: AbortSignal.timeout(120_000) });
	if (!response.ok) throw new Error(`TitleDB download failed (HTTP ${response.status})`);
	return buildCatalog(await response.json());
}
