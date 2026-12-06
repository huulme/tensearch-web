import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { useRoute } from 'preact-iso';
import { gamePath } from '../catalog';
import { SearchIcon, WarningIcon } from '../components/Icons';
import { Status, proxiedImage } from '../components/ui';

type TitledbItem = {
	name: string;
	publisher: string;
	id: string;
	titleId: string;
	iconUrl: string | null;
	releaseDate?: number | null;
};

type TitledbResponse = {
	results?: TitledbItem[];
};

function releaseYear(date: number | null | undefined): string | null {
	if (!date) return null;
	const year = String(date).slice(0, 4);
	return /^\d{4}$/.test(year) ? year : null;
}

export function Search() {
	const { params, query } = useRoute();
	const q = params.q ?? query.q?.trim() ?? '';
	const [items, setItems] = useState<TitledbItem[]>([]);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!q) {
			setItems([]);
			setError(null);
			setLoading(false);
			return;
		}

		let cancelled = false;
		setLoading(true);
		setError(null);

		fetch(`https://api.tensear.ch/titledb?query=${encodeURIComponent(q)}`)
			.then((res) => {
				if (!res.ok) throw new Error(`request failed (${res.status})`);
				return res.json() as Promise<TitledbResponse>;
			})
			.then((data) => {
				if (!cancelled) setItems(data.results ?? []);
			})
			.catch((err: unknown) => {
				if (!cancelled) {
					setItems([]);
					setError(err instanceof Error ? err.message : 'search failed');
				}
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});

		return () => {
			cancelled = true;
		};
	}, [q]);

	if (!q) {
		return (
			<Status icon={<SearchIcon class="size-7" />} title="search for a game">
				type a game name or title id in the search bar above.
			</Status>
		);
	}

	if (error) {
		return (
			<Status icon={<WarningIcon class="size-7" />} title="search failed">
				{error}. please try again in a moment.
			</Status>
		);
	}

	return (
		<section class="py-8">
			<div class="mb-6 flex items-baseline justify-between gap-4">
				<h1 class="min-w-0 truncate text-2xl font-bold tracking-tight text-ink">
					<span class="text-muted font-medium">results for </span>“{q}”
				</h1>
				{!loading && (
					<span class="shrink-0 text-sm text-muted">
						{items.length} {items.length === 1 ? 'game' : 'games'}
					</span>
				)}
			</div>

			{loading ? (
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
					{items.map((item, i) => (
						<Listing key={item.titleId ?? item.id} item={item} index={i} />
					))}
				</Grid>
			)}
		</section>
	);
}

function Grid({ children }: { children: ComponentChildren }) {
	return <div class="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">{children}</div>;
}

function Listing({ item, index }: { item: TitledbItem; index: number }) {
	const titleId = item.titleId ?? item.id;
	const year = releaseYear(item.releaseDate);
	return (
		<a
			href={gamePath(titleId)}
			target="_top"
			style={{ animationDelay: `${Math.min(index, 15) * 30}ms` }}
			class="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-all animate-rise hover:-translate-y-1 hover:border-line-strong hover:shadow-xl hover:shadow-accent/10"
		>
			<div class="aspect-square overflow-hidden bg-surface-hover">
				{item.iconUrl ? (
					<img
						src={proxiedImage(item.iconUrl, 512)}
						alt=""
						loading="lazy"
						class="size-full object-cover transition-transform duration-300 group-hover:scale-105"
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
					{year && <span> · {year}</span>}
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
