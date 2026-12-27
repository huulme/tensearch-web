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
	[key: string]: unknown;
};

export type Sources = Record<string, HostSource | null>;
type SourceResponse = { titleId: string; hosts: Sources; error?: string };

export const apiOrigin = import.meta.env?.VITE_API_ORIGIN || 'https://api.tensear.ch';
const streamType = 'application/x-ndjson';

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
		return { key, name: items[0].name || key, downloads };
	});
}

export async function lookupSources(titleId: string, title: string, signal: AbortSignal, onUpdate: (hosts: Sources) => void) {
	const params = new URLSearchParams({ titleId, title });
	const accept = typeof TextDecoderStream === 'undefined' ? 'application/json' : streamType;
	const response = await fetch(`${apiOrigin}/search?${params}`, { signal, headers: { Accept: accept } });
	let hosts: Sources | undefined;

	function receive(body: SourceResponse | null) {
		if (signal.aborted) throw signal.reason;
		if (!response.ok) throw new Error(body?.error ?? `request failed (${response.status})`);
		if (body?.titleId !== titleId || !body.hosts || typeof body.hosts !== 'object' || Array.isArray(body.hosts)) {
			throw new Error('invalid source response');
		}
		hosts = { ...hosts, ...body.hosts };
		onUpdate(hosts);
	}

	// Older Workers and validation errors return a single JSON response.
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
}
