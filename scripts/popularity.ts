// Plausible's all-time most-visited /game/ pages decide which game pages stay
// static once the catalog outgrows the Cloudflare Pages file budget.
const defaultOrigin = 'https://plausible.canine.tools';
const defaultSite = 'tensear.ch';
const pageSize = 10_000;

export type PageVisits = { path: string; visitors: number };

// Sum both URL spellings (/game/<id> and /game/<id>/) and rank by visitors.
export function popularGameIds(pages: Iterable<PageVisits>): string[] {
	const totals = new Map<string, number>();
	for (const { path, visitors } of pages) {
		const match = /^\/game\/([0-9a-f]{16})\/?$/i.exec(path);
		if (!match?.[1]) continue;
		const id = match[1].toUpperCase();
		totals.set(id, (totals.get(id) ?? 0) + (Number.isFinite(visitors) ? visitors : 0));
	}
	return [...totals].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return !!value && typeof value === 'object' && !Array.isArray(value);
}

// The public dashboard (Website settings → Visibility → Public stats) serves
// its own page breakdown, so no API key is needed.
async function fetchPublicPages(origin: string, site: string): Promise<PageVisits[]> {
	const response = await fetch(`${origin}/api/stats/${encodeURIComponent(site)}/pages?period=all&limit=100000`, {
		headers: { Accept: 'application/json' },
		signal: AbortSignal.timeout(30_000),
	});
	if (!response.ok) throw new Error(`Plausible request failed (HTTP ${response.status})`);
	const body: unknown = await response.json();
	const results = isRecord(body) ? body.results : undefined;
	if (!Array.isArray(results)) throw new Error('unexpected response');
	const pages: PageVisits[] = [];
	for (const row of results) {
		if (isRecord(row) && typeof row.name === 'string') pages.push({ path: row.name, visitors: Number(row.visitors) || 0 });
	}
	return pages;
}

// Optional documented Stats API path (PLAUSIBLE_API_KEY), used instead of the
// dashboard endpoint when a key is configured.
async function fetchKeyedPages(origin: string, site: string, key: string): Promise<PageVisits[]> {
	const pages: PageVisits[] = [];
	for (let offset = 0; offset < 50_000; offset += pageSize) {
		const response = await fetch(`${origin}/api/v2/query`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
			body: JSON.stringify({
				site_id: site,
				metrics: ['visitors'],
				date_range: 'all',
				dimensions: ['event:page'],
				filters: [['matches', 'event:page', ['^/game/[0-9a-fA-F]{16}/?$']]],
				order_by: [['visitors', 'desc']],
				pagination: { limit: pageSize, offset },
			}),
			signal: AbortSignal.timeout(30_000),
		});
		if (!response.ok) throw new Error(`Plausible request failed (HTTP ${response.status})`);
		const body: unknown = await response.json();
		const results = isRecord(body) ? body.results : undefined;
		if (!Array.isArray(results)) throw new Error('unexpected response');
		for (const row of results) {
			const dimensions = isRecord(row) ? row.dimensions : undefined;
			const metrics = isRecord(row) ? row.metrics : undefined;
			if (Array.isArray(dimensions) && typeof dimensions[0] === 'string') {
				pages.push({ path: dimensions[0], visitors: Array.isArray(metrics) ? Number(metrics[0]) || 0 : 0 });
			}
		}
		if (results.length < pageSize) break;
	}
	return pages;
}

// A private or unreachable dashboard is not fatal: the catalog then falls
// back to alphabetical ordering for the prerendered pages.
export async function loadPopularGameIds(): Promise<string[]> {
	const origin = (process.env.PLAUSIBLE_API_ORIGIN || defaultOrigin).replace(/\/+$/, '');
	const site = process.env.PLAUSIBLE_SITE_ID || defaultSite;
	const key = process.env.PLAUSIBLE_API_KEY?.trim();
	try {
		const pages = key ? await fetchKeyedPages(origin, site, key) : await fetchPublicPages(origin, site);
		return popularGameIds(pages);
	} catch (error) {
		console.warn(`Could not read Plausible page stats (${error instanceof Error ? error.message : error}); prerender priority is alphabetical only.`);
		return [];
	}
}
