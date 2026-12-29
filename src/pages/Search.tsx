import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useState } from 'preact/hooks';
import { useRoute } from 'preact-iso';
import { catalogIcon, gamePath, parseSearchIndex, proxiedImage, searchGames, searchIndexPath, type SearchGame } from '../catalog';
import { SearchIcon, WarningIcon } from '../components/Icons';
import { Status, buttonGhost } from '../components/ui';

const pageSize = 25;
let index: Promise<SearchGame[]> | undefined;
let cachedGames: SearchGame[] | null = null;

function loadIndex() {
	index ??= fetch(searchIndexPath, { signal: AbortSignal.timeout?.(30_000) })
		.then(async res => {
			if (!res.ok) throw new Error(`request failed (${res.status})`);
			cachedGames = parseSearchIndex(await res.json());
			return cachedGames;
		})
		.catch(error => {
			index = undefined;
			throw error;
		});
	return index;
}

export function Search() {
	const { params, query } = useRoute();
	const q = (params.q ?? query.q ?? '').trim();
	if (!q) {
		return (
			<Status icon={<SearchIcon class="size-7" />} title="search for a game">
				type a game name or title id in the search bar above.
			</Status>
		);
	}
	return <Results q={q} />;
}

function Results({ q }: { q: string }) {
	// Render the previous list immediately so Back can restore its scroll position.
	const [games, setGames] = useState(cachedGames);
	const items = useMemo(() => games && searchGames(games, q), [games, q]);
	const [limit, setLimit] = useState(pageSize);
	const [error, setError] = useState<string | null>(null);
	const [attempt, setAttempt] = useState(0);

	useLayoutEffect(() => setLimit(history.state?.searchLimit ?? pageSize), [q]);

	function showMore() {
		const searchLimit = limit + pageSize;
		history.replaceState({ ...history.state, searchLimit }, '');
		setLimit(searchLimit);
	}

	useEffect(() => {
		if (games) return;
		let cancelled = false;
		setError(null);
		loadIndex()
			.then(games => {
				if (!cancelled) setGames(games);
			})
			.catch((err: unknown) => {
				if (!cancelled) setError(err instanceof Error ? err.message : 'search failed');
			});

		return () => {
			cancelled = true;
		};
	}, [games, q, attempt]);

	if (error) {
		return (
			<Status icon={<WarningIcon class="size-7" />} title="search failed">
				<p role="status">{error}</p>
				<button type="button" class={`${buttonGhost} mt-3`} onClick={() => setAttempt(n => n + 1)}>try again</button>
			</Status>
		);
	}

	return (
		<section class="py-8">
			<div aria-live="polite" aria-atomic="true" class="mb-6 flex items-baseline justify-between gap-4">
				<h1 class="min-w-0 truncate text-2xl font-bold tracking-tight text-ink">
					<span class="text-muted font-medium">results for </span>“{q}”
				</h1>
				{items && (
					<span class="shrink-0 text-sm text-muted">
						{items.length} {items.length === 1 ? 'game' : 'games'}
					</span>
				)}
			</div>

			{!items ? (
				<Grid>
					{Array.from({ length: 10 }, (_, i) => (
						<SkeletonCard key={i} />
					))}
				</Grid>
			) : items.length === 0 ? (
				<Status icon={<SearchIcon class="size-7" />} title="no games found">
					nothing matched “{q}”. try a shorter or different name.
				</Status>
			) : (
				<Grid>
					{items.slice(0, limit).map((item, i) => (
						<Listing key={item.titleId} item={item} position={i % pageSize} />
					))}
				</Grid>
			)}
			{items && items.length > limit && (
				<div class="mt-6 text-center">
					<button class={buttonGhost} type="button" onClick={showMore}>
						show more games
					</button>
				</div>
			)}
		</section>
	);
}

function Grid({ children }: { children: ComponentChildren }) {
	return <div class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">{children}</div>;
}

function Listing({ item, position }: { item: SearchGame; position: number }) {
	const icon = catalogIcon(item);
	const year = item.released?.slice(0, 4);
	// Stagger the first cards of each batch, capping the wait at 120ms.
	const delay = Math.min(position, 8) * 15;
	return (
		<a
			href={gamePath(item.titleId)}
			style={{ animationDelay: `${delay}ms` }}
			class="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition motion-safe:animate-rise motion-safe:hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface-hover"
		>
			<div class="aspect-square overflow-hidden bg-surface-hover">
				{icon ? (
					<img
						src={proxiedImage(icon, 512)}
						alt=""
						loading="lazy"
						class="size-full object-cover"
					/>
				) : (
					<div class="grid size-full place-items-center text-muted">
						<SearchIcon class="size-10 opacity-40" />
					</div>
				)}
			</div>
			<div class="flex flex-1 flex-col gap-1 p-3">
				<h2 class="line-clamp-2 text-sm leading-snug font-semibold text-ink" title={item.name}>
					{item.name}
				</h2>
				<p class="mt-auto truncate text-xs text-muted">
					{item.publisher}
					{item.publisher && year && ' · '}{year}
				</p>
			</div>
		</a>
	);
}

function SkeletonCard() {
	return (
		<div class="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
			<div class="aspect-square animate-pulse bg-surface-hover" />
			<div class="flex flex-col gap-2 p-3">
				<div class="h-3.5 w-4/5 animate-pulse rounded bg-surface-hover" />
				<div class="h-3 w-1/2 animate-pulse rounded bg-surface-hover" />
			</div>
		</div>
	);
}
