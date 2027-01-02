import { normalizeTitle } from './search';

export type GameLink = {
	url: string;
	host: string | null;
	version?: string | null;
	part?: number;
	dlcId?: string;
	name?: string;
};

export type HostSource = {
	base?: GameLink[];
	update?: GameLink[];
	dlc?: GameLink[];
	notes?: string | null;
	error?: string | null;
	title?: string;
	link?: string;
	pubDate?: string;
};

export type Sources = Record<string, HostSource | null>;

export const apiOrigin = (import.meta.env?.VITE_API_ORIGIN || 'https://api.tensear.ch').replace(/\/+$/, '');
const streamType = 'application/x-ndjson';

function isRecord(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isHttps(value: unknown): value is string {
	if (typeof value !== 'string') return false;
	try {
		const url = new URL(value);
		return url.protocol === 'https:' && !url.username && !url.password;
	} catch {
		return false;
	}
}

function isGameLink(value: unknown): value is GameLink {
	return isRecord(value) && isHttps(value.url) &&
		(value.host === null || typeof value.host === 'string') &&
		(value.version == null || typeof value.version === 'string') &&
		(value.name === undefined || typeof value.name === 'string') &&
		(value.dlcId === undefined || typeof value.dlcId === 'string') &&
		(value.part === undefined || (typeof value.part === 'number' && Number.isSafeInteger(value.part) && value.part > 0));
}

// A malformed mirror must not prevent the rest of a streamed result rendering.
function parseSource(value: unknown): HostSource | null {
	if (value === null) return null;
	if (!isRecord(value)) return { error: 'invalid source data' };
	const source: HostSource = {};
	for (const key of ['title', 'pubDate'] as const) {
		if (typeof value[key] === 'string') source[key] = value[key];
	}
	for (const key of ['notes', 'error'] as const) {
		if (value[key] === null || typeof value[key] === 'string') source[key] = value[key];
	}
	if (isHttps(value.link)) source.link = value.link;
	for (const key of ['base', 'update', 'dlc'] as const) {
		const links = value[key];
		if (links === undefined) continue;
		const valid = Array.isArray(links) ? links.filter(isGameLink) : [];
		if (!Array.isArray(links) || links.length !== valid.length) source.error ||= 'some links were invalid';
		source[key] = valid;
	}
	return source;
}

/** Groups items by a key while preserving first-seen order. */
export function groupBy<T, K>(items: T[], keyOf: (item: T) => K) {
	const groups = new Map<K, T[]>();
	for (const item of items) {
		const key = keyOf(item);
		const bucket = groups.get(key);
		if (bucket) bucket.push(item);
		else groups.set(key, [item]);
	}
	return Array.from(groups, ([key, items]) => ({ key, items }));
}

export function groupDownloads(links: GameLink[]) {
	// DLC names can vary between revisions of the same title ID.
	const groups = groupBy(links, ({ dlcId, name, host }) => {
		const mirror = typeof host === 'string' ? host.trim() : '';
		return dlcId || name || mirror || 'download';
	});
	return groups.map(({ key, items }) => {
		items.sort((a, b) => (a.part ?? 0) - (b.part ?? 0));
		const downloads = items.map((link, index) => {
			let label = items.length > 1 ? `download ${index + 1}` : 'download';
			if (link.part != null) label = `part ${link.part}`;
			else if ((link.dlcId || link.name) && link.version) label = `download ${link.version}`;
			return { url: link.url, label };
		});
		return { key, name: items[0]?.name || key, downloads };
	});
}

const versionOrder = new Intl.Collator('en', { numeric: true });

// Providers can mix build numbers (v65536) and release versions (v1.2.0).
// Only collapse older entries within the same numbering system.
export function updateVersions(links: GameLink[]) {
	const versions = groupBy(links, link => link.version?.trim().replace(/^v?(?=\d)/i, 'v') || '');
	const current: typeof versions = [];
	const older: typeof versions = [];
	const seen = new Set<string>();
	versions.sort((a, b) => versionOrder.compare(b.key, a.key));
	for (const version of versions) {
		const kind = /^v\d+$/.test(version.key) ? 'build' : /^v\d+(?:\.\d+)+$/.test(version.key) ? 'release' : '';
		if (kind && seen.has(kind)) older.push(version);
		else current.push(version);
		seen.add(kind);
	}
	return { current, older };
}

// Reuse public results only within this tab, never in the persistent catalog
// cache. notUltraNX may use a private session and must be looked up afresh.
const recent = new Map<string, { expires: number; hosts: Sources }>();

export function rememberSources(titleId: string, hosts: Sources) {
	const usable = Object.entries(hosts).filter(([name, source]) =>
		name !== 'notUltraNX' && source && !source.error && (source.base?.length || source.update?.length || source.dlc?.length)
	);
	recent.delete(titleId);
	if (!usable.length) return;
	if (recent.size >= 10) recent.delete(recent.keys().next().value!);
	recent.set(titleId, { expires: Date.now() + 5 * 60_000, hosts: Object.fromEntries(usable) });
}

export function recentSources(titleId: string): Sources {
	const saved = recent.get(titleId);
	if (saved && saved.expires > Date.now()) return saved.hosts;
	recent.delete(titleId);
	return {};
}

export class LookupError extends Error {
	// API validation errors describe a specific, safe problem the visitor can act on.
	readonly fromApi: boolean;

	constructor(message: string, fromApi = false) {
		super(message);
		this.name = 'LookupError';
		this.fromApi = fromApi;
	}
}

export function lookupErrorMessage(error: unknown) {
	if (error instanceof LookupError) {
		if (error.message === 'the source stream ended early') return 'The connection closed before all sources responded.';
		if (error.fromApi) return error.message;
	}
	return 'Couldn’t finish checking sources. Please try again.';
}

export async function lookupSources(titleId: string, title: string, signal: AbortSignal, onUpdate: (hosts: Sources, total?: number) => void) {
	// Symbol-only titles can still be looked up by ID.
	const params = new URLSearchParams({ titleId, title: normalizeTitle(title) || titleId.toLowerCase() });
	const accept = typeof TextDecoderStream === 'undefined' ? 'application/json' : streamType;
	const response = await fetch(`${apiOrigin}/search?${params}`, { signal, headers: { Accept: accept } });
	const count = Number(response.headers.get('X-Provider-Count'));
	const expected = Number.isSafeInteger(count) && count > 0 ? count : undefined;
	let hosts: Sources | undefined;

	function receive(body: unknown) {
		if (signal.aborted) throw signal.reason;
		if (!response.ok) {
			throw isRecord(body) && typeof body.error === 'string'
				? new LookupError(body.error, true)
				: new Error(`request failed (${response.status})`);
		}
		if (!isRecord(body) || body.titleId !== titleId || !isRecord(body.hosts)) {
			throw new Error('invalid source response');
		}
		const entries = Object.entries(body.hosts);
		if (entries.length === 0) throw new Error('empty source response');
		hosts = { ...hosts, ...Object.fromEntries(entries.map(([key, value]) => [key, parseSource(value)])) };
		onUpdate(hosts, expected);
	}

	// The combined response and validation errors use a single JSON document.
	if (!response.ok || !response.body || !response.headers.get('Content-Type')?.startsWith(streamType)) {
		receive(await response.json().catch(() => null));
		return;
	}

	// UTF-8 characters and complete host records can both span network chunks.
	let pending = '';
	await response.body.pipeThrough(new TextDecoderStream()).pipeTo(new WritableStream({
		write(chunk) {
			const lines = (pending + chunk).split('\n');
			pending = lines.pop()!;
			for (const line of lines) {
				if (line.trim()) receive(JSON.parse(line));
			}
		},
	}), { signal });
	if (pending.trim()) receive(JSON.parse(pending));
	if (!hosts) throw new Error('empty source response');
	// A proxy can close a stream on a complete line. Keep the partial results
	// visible and offer a retry if any advertised provider is missing.
	if (expected && expected > Object.keys(hosts).length) {
		throw new LookupError('the source stream ended early');
	}
}
