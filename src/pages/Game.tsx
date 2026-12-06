import { useContext, useEffect, useState } from 'preact/hooks';
import { useRoute } from 'preact-iso';
import { catalogIcon, findCatalogGame, gamePath, type CatalogGame } from '../catalog';
import { CatalogData } from '../catalog-data';
import {
	ArrowLeftIcon,
	CheckIcon,
	CopyIcon,
	DownloadIcon,
	ExternalIcon,
	InfoIcon,
	SearchIcon,
	WarningIcon,
} from '../components/Icons';
import { Status, proxiedImage } from '../components/ui';
import { catalogPath, pageMetadata, updatePageHead } from '../seo';
import { NotFound } from './_404';

type GameLink = {
	url: string;
	host: string | null;
	version?: string | null;
	part?: number;
};

type HostSource = {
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

type GameResponse = {
	titleId: string;
	query: string;
	iconUrl: string | null;
	bannerUrl: string | null;
	hosts: Record<string, HostSource | null>;
};

type ErrorResponse = {
	error: string;
};

const SUBSECTIONS = [
	{ key: 'base', label: 'base game' },
	{ key: 'update', label: 'update' },
	{ key: 'dlc', label: 'dlc' },
] as const;

type SubsectionKey = (typeof SUBSECTIONS)[number]['key'];

function linksOf(source: HostSource | null | undefined, key: SubsectionKey): GameLink[] {
	const links = source?.[key];
	return Array.isArray(links) ? (links as GameLink[]) : [];
}

function countLinks(source: HostSource | null | undefined): number {
	if (!source) return 0;
	return linksOf(source, 'base').length + linksOf(source, 'update').length + linksOf(source, 'dlc').length;
}

/** Groups items by a key while preserving first-seen order. */
function groupBy<T, K>(items: T[], keyOf: (item: T) => K): { key: K; items: T[] }[] {
	const groups: { key: K; items: T[] }[] = [];
	const index = new Map<K, T[]>();
	for (const item of items) {
		const key = keyOf(item);
		let bucket = index.get(key);
		if (!bucket) {
			bucket = [];
			index.set(key, bucket);
			groups.push({ key, items: bucket });
		}
		bucket.push(item);
	}
	return groups;
}

function textOf(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const trimmed = value.trim();
	return trimmed || null;
}

function formatDate(value: unknown): string | null {
	const text = textOf(value);
	if (!text) return null;
	const date = new Date(text);
	if (Number.isNaN(date.getTime())) return null;
	return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function Game() {
	const { params } = useRoute();
	const titleId = params.q ?? '';
	const game = useContext(CatalogData)?.game;
	if (titleId && !/^[a-f0-9]{16}$/i.test(titleId)) return <NotFound />;
	const profile = game?.titleId === titleId.toUpperCase() ? game : findCatalogGame(titleId);
	return <GameDetails key={titleId} titleId={titleId} featured={profile} />;
}

function GameDetails({ titleId, featured }: { titleId: string; featured?: CatalogGame }) {
	const [data, setData] = useState<GameResponse | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!titleId) return;

		let cancelled = false;

		fetch(`https://api.tensear.ch/search?titleId=${encodeURIComponent(titleId)}`)
			.then(async (res) => {
				const body = await res.json().catch(() => null);
				if (!res.ok || !body?.query) {
					throw new Error((body as ErrorResponse | null)?.error ?? `request failed (${res.status})`);
				}
				return body as GameResponse;
			})
			.then((game) => {
				if (!cancelled) setData(game);
			})
			.catch((err: unknown) => {
				if (!cancelled) setError(err instanceof Error ? err.message : 'failed to load links');
			});

		return () => {
			cancelled = true;
		};
	}, [titleId]);

	useEffect(() => {
		if (featured) return;
		if (data) {
			updatePageHead({
				title: `${data.query} – Switch Title ID, Updates & DLC | tensearch`,
				description: `Nintendo Switch title ID for ${data.query}: ${titleId.toUpperCase()}. Check available game, update, and DLC sources.`,
				path: gamePath(titleId),
				image: data.iconUrl ? proxiedImage(data.iconUrl, 512) : undefined,
				imageAlt: data.iconUrl ? `${data.query} cover art` : undefined,
			});
		} else if (error) {
			updatePageHead({ ...pageMetadata(gamePath(titleId).slice(0, -1)), robots: 'noindex,follow' });
		}
	}, [featured, data, error, titleId]);

	if (!titleId) {
		return (
			<Status icon={<SearchIcon class="size-7" />} title="no game selected">
				search for a game first, then pick it from the results.
			</Status>
		);
	}

	if (!featured && !data) {
		return error ? (
			<Status icon={<WarningIcon class="size-7" />} title={`couldn't load ${titleId}`}>{error}</Status>
		) : <GameSkeleton titleId={titleId} />;
	}

	const hostEntries = Object.entries(data?.hosts ?? {}).filter(
		(entry): entry is [string, HostSource] => entry[1] != null && typeof entry[1] === 'object',
	);
	const available = hostEntries.filter(([, source]) => countLinks(source) > 0);
	const unavailable = hostEntries.filter(([, source]) => countLinks(source) === 0);
	const totalLinks = available.reduce((sum, [, source]) => sum + countLinks(source), 0);

	return (
		<section class="mx-auto max-w-4xl py-6">
			<div class="flex items-baseline justify-between gap-3">
				<BackLink />
				<a href={catalogPath} target="_top" class="text-sm font-medium text-accent-text hover:underline">Nintendo Switch game catalog</a>
			</div>
			<GameHero
				name={featured?.name ?? data?.query ?? titleId}
				titleId={featured?.titleId ?? (data?.titleId || titleId)}
				iconUrl={(featured && catalogIcon(featured)) ?? data?.iconUrl}
				bannerUrl={featured?.bannerUrl ?? data?.bannerUrl}
				featured={featured}
			/>

			<h2 class="mt-8 text-xl font-bold text-ink">Base game, updates, and DLC sources</h2>
			{error ? (
				<p role="status" class="mt-3 text-sm text-muted">Couldn’t load sources: {error}</p>
			) : !data ? (
				<p role="status" class="mt-3 text-sm text-muted">Searching hosts for {titleId}…</p>
			) : available.length === 0 ? (
				<p class="mt-3 text-sm text-muted">None of our hosts have links for this title yet.</p>
			) : (
				<>
					<p class="mt-2 text-sm text-muted">
						{totalLinks} {totalLinks === 1 ? 'link' : 'links'} · {available.length} {available.length === 1 ? 'source' : 'sources'}
					</p>
					<div class="mt-4 flex flex-col gap-5">
						{available.map(([name, source], i) => (
							<HostCard key={name} name={name} source={source} index={i} />
						))}
					</div>
				</>
			)}

			{unavailable.length > 0 && (
				<div class="mt-8">
					<h2 class="mb-3 text-sm font-semibold tracking-wide text-muted uppercase">unavailable sources</h2>
					<ul class="flex flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
						{unavailable.map(([name, source]) => {
							const reason = textOf(source.error) ?? 'no links found for this game';
							const note = textOf(source.notes);
							return (
								<li key={name} class="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-baseline sm:gap-3">
									<span class="shrink-0 font-semibold text-ink">{name}</span>
									<span class="text-sm text-muted">
										{reason}
										{note && <span class="block text-xs opacity-80">{note}</span>}
									</span>
								</li>
							);
						})}
					</ul>
				</div>
			)}
		</section>
	);
}

function BackLink() {
	return (
		<button
			type="button"
			onClick={() => (history.length > 1 ? history.back() : location.assign('/'))}
			class="mb-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 -ml-2 text-sm font-medium text-muted transition-colors hover:bg-surface-hover hover:text-ink"
		>
			<ArrowLeftIcon class="size-4" />
			back
		</button>
	);
}

type GameHeroProps = {
	name: string;
	titleId: string;
	iconUrl?: string | null;
	bannerUrl?: string | null;
	featured?: CatalogGame;
};

function GameHero({ name, titleId, iconUrl, bannerUrl, featured }: GameHeroProps) {
	return (
		<div class="overflow-hidden rounded-3xl border border-line bg-surface animate-rise">
			<div class="relative h-40 bg-linear-to-br from-accent/20 to-surface-hover sm:h-64">
				{bannerUrl && (
					<img src={proxiedImage(bannerUrl, 1280)} alt="" class="size-full object-cover" />
				)}
				<div class="absolute inset-0 bg-linear-to-t from-surface via-surface/40 to-transparent" />
			</div>
			<div class="relative -mt-14 flex flex-col gap-4 px-5 pb-5 sm:-mt-16 sm:flex-row sm:items-end sm:px-6 sm:pb-6">
				{iconUrl ? (
					<img
						src={proxiedImage(iconUrl, 256)}
						alt={`${name} cover art`}
						width="128"
						height="128"
						class="size-24 shrink-0 rounded-2xl border-4 border-surface object-cover shadow-xl sm:size-32"
					/>
				) : (
					<div class="grid size-24 shrink-0 place-items-center rounded-2xl border-4 border-surface bg-surface-hover text-muted shadow-xl sm:size-32">
						<SearchIcon class="size-10 opacity-40" />
					</div>
				)}
				<div class="min-w-0 flex-1">
					<h1 class="text-2xl leading-tight font-bold tracking-tight text-balance text-ink sm:text-3xl">{name}</h1>
					<div class="mt-3 flex flex-wrap items-center gap-2 text-sm">
						<span class="text-muted">Nintendo Switch title ID:</span>
						<CopyChip value={titleId} />
					</div>
				</div>
			</div>
			{featured && (
				<div class="border-t border-line px-5 py-4 text-sm sm:px-6">
					{featured.summary && <p class="text-ink">{featured.summary}</p>}
					{(featured.publisher || featured.released) && (
						<p class="mt-2 text-muted">
							{featured.publisher && `Published by ${featured.publisher}`}
							{featured.publisher && featured.released && ' · '}
							{featured.released && <>Switch release: <time dateTime={featured.released}>{featured.released}</time></>}
						</p>
					)}
					{!!featured.categories?.length && <p class="mt-2 text-muted">Genres: {featured.categories.join(', ')}</p>}
				</div>
			)}
		</div>
	);
}

function CopyChip({ value }: { value: string }) {
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		if (!copied) return;
		const id = window.setTimeout(() => setCopied(false), 1500);
		return () => window.clearTimeout(id);
	}, [copied]);

	return (
		<button
			type="button"
			title="copy title id"
			onClick={() => {
				navigator.clipboard?.writeText(value).then(() => setCopied(true), () => {});
			}}
			class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 font-mono text-xs text-muted transition-colors hover:border-line-strong hover:text-ink"
		>
			{value}
			{copied ? <CheckIcon class="size-3.5 text-accent-text" /> : <CopyIcon class="size-3.5" />}
		</button>
	);
}

function HostCard({ name, source, index }: { name: string; source: HostSource; index: number }) {
	const note = textOf(source.notes);
	const sourceLink = textOf(source.link);
	const date = formatDate(source.pubDate);
	const total = countLinks(source);

	return (
		<article
			style={{ animationDelay: `${index * 60}ms` }}
			class="overflow-hidden rounded-2xl border border-line bg-surface animate-rise"
		>
			<header class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-5 py-4">
				<h3 class="text-lg font-bold text-ink">{name}</h3>
				<span class="rounded-md bg-surface-hover px-2 py-0.5 text-xs font-medium text-muted">
					{total} {total === 1 ? 'link' : 'links'}
				</span>
				<div class="ml-auto flex items-center gap-3 text-xs text-muted">
					{date && <span>updated {date}</span>}
					{sourceLink && (
						<a
							href={sourceLink}
							target="_blank"
							rel="noreferrer"
							class="inline-flex items-center gap-1 font-medium text-accent-text hover:underline"
						>
							source page
							<ExternalIcon class="size-3.5" />
						</a>
					)}
				</div>
			</header>

			<div class="flex flex-col gap-5 p-5">
				{note && (
					<div class="flex gap-3 rounded-xl bg-accent/10 p-3 text-sm text-ink">
						<InfoIcon class="size-5 shrink-0 text-accent-text" />
						<p>{note}</p>
					</div>
				)}

				{SUBSECTIONS.map((sub) => {
					const links = linksOf(source, sub.key);
					if (links.length === 0) return null;
					const versions = sub.key === 'update' ? groupBy(links, (l) => textOf(l.version)) : [{ key: null, items: links }];
					return (
						<div key={sub.key}>
							<h4 class="mb-2.5 text-xs font-semibold tracking-wider text-muted uppercase">{sub.label}</h4>
							<div class="flex flex-col gap-3">
								{versions.map((version) => (
									<div key={version.key ?? 'default'}>
										{version.key && (
											<p class="mb-2 inline-block rounded-md border border-line px-2 py-0.5 font-mono text-xs text-ink">
												{version.key}
											</p>
										)}
										<MirrorList links={version.items} />
									</div>
								))}
							</div>
						</div>
					);
				})}

				{textOf(source.error) && (
					<p class="flex items-center gap-2 text-sm text-muted">
						<WarningIcon class="size-4 shrink-0" />
						{source.error}
					</p>
				)}
			</div>
		</article>
	);
}

/** Lists links grouped by download host, showing each part as its own button. */
function MirrorList({ links }: { links: GameLink[] }) {
	const mirrors = groupBy(links, (l) => textOf(l.host) ?? 'download');
	return (
		<ul class="flex flex-col gap-2">
			{mirrors.map((mirror) => {
				const sorted = [...mirror.items].sort((a, b) => (a.part ?? 0) - (b.part ?? 0));
				const multipart = sorted.length > 1 || sorted[0]?.part != null;
				return (
					<li
						key={mirror.key}
						class="flex flex-col gap-2 rounded-xl border border-line px-3 py-2.5 sm:flex-row sm:items-center sm:gap-4"
					>
						<span class="min-w-28 text-sm font-semibold text-ink">{mirror.key}</span>
						<div class="flex flex-wrap gap-2 sm:ml-auto">
							{sorted.map((link, i) => (
								<a
									key={link.url}
									href={link.url}
									target="_blank"
									rel="noreferrer"
									class="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-on-accent transition-all hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-md"
								>
									<DownloadIcon class="size-4" />
									{multipart ? `part ${link.part ?? i + 1}` : 'download'}
								</a>
							))}
						</div>
					</li>
				);
			})}
		</ul>
	);
}

function GameSkeleton({ titleId }: { titleId: string }) {
	return (
		<section class="mx-auto max-w-4xl py-6" aria-busy="true" aria-label={`loading links for ${titleId}`}>
			<div class="mb-4 h-7 w-16" />
			<div class="overflow-hidden rounded-3xl border border-line bg-surface">
				<div class="h-40 animate-pulse bg-surface-hover sm:h-64" />
				<div class="flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-end sm:px-6 sm:pb-6 -mt-14 sm:-mt-16 relative">
					<div class="size-24 shrink-0 animate-pulse rounded-2xl border-4 border-surface bg-surface-hover sm:size-32" />
					<div class="flex flex-1 flex-col gap-3">
						<div class="h-7 w-2/3 animate-pulse rounded-lg bg-surface-hover" />
						<div class="h-6 w-48 animate-pulse rounded-lg bg-surface-hover" />
					</div>
				</div>
			</div>
			<p class="mt-6 text-center text-sm text-muted">searching hosts for {titleId}…</p>
			<div class="mt-4 flex flex-col gap-5">
				{[0, 1].map((i) => (
					<div key={i} class="h-48 animate-pulse rounded-2xl border border-line bg-surface" />
				))}
			</div>
		</section>
	);
}
