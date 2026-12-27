import { readFile } from 'node:fs/promises';
import { catalogPagePath, gamePath, iconOrigin, type CatalogGame, type CatalogPageData, type SearchGame } from '../src/catalog.ts';

// Keep the listing count small enough for Cloudflare Pages' 20,000-file limit.
const titlesPerPage = 300;
const rawBase = 'https://raw.githubusercontent.com/blawar/titledb/master';

function text(value: unknown, maxLength: number) {
	if (typeof value !== 'string') return undefined;
	const clean = value.replace(/\s+/g, ' ').trim();
	return clean.length > maxLength ? `${clean.slice(0, maxLength - 1).trimEnd()}…` : clean || undefined;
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

export function buildCatalog(dump: unknown) {
	if (!dump || typeof dump !== 'object' || Array.isArray(dump)) throw new Error('Expected a TitleDB object');

	const games = new Map<string, CatalogGame>();
	const excluded = new Set<string>();
	for (const row of Object.values(dump)) {
		if (typeof row?.id !== 'string' || typeof row.name !== 'string') continue;
		const titleId = row.id.toUpperCase();
		if (!/^[0-9A-F]{13}000$/.test(titleId) || titleId.startsWith('0400') ||
			row.parentId != null || row.isDemo === true || /\bdemo\b|\bswitch\s*2\b/i.test(row.name)) continue;

		// An ID can have multiple store listings. Exclude the whole game if any name matches.
		if (/hentai/i.test(row.name.normalize('NFKC'))) {
			excluded.add(titleId);
			games.delete(titleId);
			continue;
		}
		const name = text(row.name, 256);
		if (!name || excluded.has(titleId)) continue;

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
			summary: text(row.intro, 260) ?? text(row.description, 260),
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
	const pageCount = Math.ceil(sorted.length / titlesPerPage);
	for (let page = 1; page <= pageCount; page++) {
		const start = (page - 1) * titlesPerPage;
		const rows = sorted.slice(start, start + titlesPerPage).map(({ titleId, name, released, publisher }) => ({
			titleId, name, released, publisher,
		}));
		pages[catalogPagePath(page)] = { listing: { page, pageCount, games: rows } };
	}
	return { pages, index, pageCount };
}

export async function loadCatalog() {
	const file = process.env.TITLEDB_FILE || (process.env.CATALOG_OFFLINE === '1' && '.catalog/US.en.json');
	if (file) return buildCatalog(JSON.parse(await readFile(file, 'utf8')));

	const base = (process.env.TITLEDB_RAW_BASE || rawBase).replace(/\/+$/, '');
	const response = await fetch(`${base}/US.en.json`, { signal: AbortSignal.timeout(120_000) });
	if (!response.ok) throw new Error(`TitleDB download failed (HTTP ${response.status})`);
	return buildCatalog(await response.json());
}
