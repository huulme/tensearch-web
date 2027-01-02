import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import { useLocation, useRoute } from 'preact-iso';
import { catalogIcon, proxiedImage, type CatalogGame } from '../catalog';
import { CatalogData } from '../catalog-data';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { GameSources } from '../components/GameSources';
import { ArrowLeftIcon, CheckIcon, ChevronIcon, CopyIcon, SearchIcon } from '../components/Icons';
import { Status, noTranslate } from '../components/ui';
import { NotFound } from './_404';

const releaseDateFormat = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });

function formatReleaseDate(value: string) {
	const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value);
	return Number.isNaN(date.getTime()) ? value : releaseDateFormat.format(date);
}

export function Game() {
	const { params } = useRoute();
	const { back, route } = useLocation();
	const game = useContext(CatalogData)?.game;
	if (!params.q) {
		return (
			<Status icon={<SearchIcon class="size-7" />} title="no game selected">
				search for a game first, then pick it from the results.
			</Status>
		);
	}
	if (!game || game.titleId !== params.q.toUpperCase()) return <NotFound />;
	return (
		<section key={game.titleId} class="mx-auto max-w-4xl pt-2 pb-6 sm:pt-4">
			<div class="mb-2 flex items-center gap-3 sm:mb-3">
				<button type="button" onClick={() => (history.length > 1 ? back() : route('/'))}
					class="-ml-2 inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted hover:bg-surface-hover hover:text-ink">
					<ArrowLeftIcon class="size-4" /> back
				</button>
				<Breadcrumbs game={game} />
			</div>
			<GameHero game={game} />
			<GameSources titleId={game.titleId} name={game.name} />
		</section>
	);
}

function GameHero({ game }: { game: CatalogGame }) {
	const { name, titleId, bannerUrl, publisher, released, summary, categories } = game;
	const icon = catalogIcon(game);
	const [failed, setFailed] = useState(false);
	const [loaded, setLoaded] = useState(false);
	const iconRef = useRef<HTMLImageElement>(null);
	useEffect(() => {
		// A prerendered icon can finish loading before hydration attaches its handlers.
		const img = iconRef.current;
		if (!img?.complete) return;
		if (img.naturalWidth > 0) setLoaded(true);
		else setFailed(true);
	}, [game.titleId]);
	const subtitle = [publisher, released?.slice(0, 4)].filter(Boolean).join(' · ');
	return (
		<div class="overflow-hidden rounded-2xl border border-line bg-surface">
			<div class="relative">
				{bannerUrl && (
					<div class="absolute inset-y-0 right-0 hidden w-2/5 sm:block">
						<img src={proxiedImage(bannerUrl, 1280)} alt="" width={1280} height={720} fetchpriority="high" decoding="async" class="size-full object-cover" />
						<div class="absolute inset-0 bg-linear-to-r from-surface via-surface/30 to-transparent" />
					</div>
				)}
				<div class={`relative grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 p-4 sm:gap-x-5 sm:p-6 ${
					bannerUrl ? 'sm:w-2/3' : ''
				}`}>
					<div class="size-16 overflow-hidden rounded-xl bg-surface-hover min-[370px]:size-20 sm:row-span-2 sm:size-28">
						{icon && !failed ? (
							<img ref={iconRef} src={proxiedImage(icon, 256)} alt="" width={256} height={256} fetchpriority="high"
								onLoad={() => setLoaded(true)} onError={() => setFailed(true)}
								class={`size-full object-cover transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`} />
						) : (
							<div class="grid size-full place-items-center text-muted"><SearchIcon class="size-8 opacity-50" /></div>
						)}
					</div>
					<div class="min-w-0 wrap-anywhere">
						<h1 class="text-xl leading-tight font-bold tracking-tight text-balance sm:text-2xl">{name}</h1>
						{subtitle && <p class="mt-1 text-sm text-muted">{subtitle}</p>}
					</div>
					<div class="col-span-2 flex flex-wrap items-center gap-x-2 text-sm text-muted sm:col-span-1">
						<span>Title ID</span>
						<CopyChip value={titleId} />
					</div>
				</div>
			</div>
			{(summary || released || !!categories?.length) && (
				<details class="group border-t border-line text-sm">
					<summary class="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 font-medium hover:bg-surface-hover sm:px-6">
						About this game
						<ChevronIcon class="size-4 text-muted transition-transform group-open:rotate-180" />
					</summary>
					<div class="space-y-2 px-4 pt-1 pb-4 wrap-anywhere text-muted sm:px-6">
						{summary && <p class="leading-relaxed text-ink">{summary}</p>}
						{released && <p>Switch release: <time dateTime={released}>{formatReleaseDate(released)}</time></p>}
						{!!categories?.length && <p>Genres: {categories.join(', ')}</p>}
					</div>
				</details>
			)}
		</div>
	);
}

function CopyChip({ value }: { value: string }) {
	const [status, setStatus] = useState('');
	useEffect(() => {
		if (!status) return;
		const id = window.setTimeout(() => setStatus(''), 2000);
		return () => window.clearTimeout(id);
	}, [status]);

	async function copy() {
		try {
			await navigator.clipboard.writeText(value);
			setStatus('Copied');
		} catch {
			setStatus('Select the ID to copy it manually.');
		}
	}

	return (
		<>
			<button type="button" title="copy title ID" aria-label={`Copy title ID ${value}`} onClick={copy}
				class="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-1.5 font-mono text-xs text-ink hover:bg-surface-hover">
				<span class="select-all" {...noTranslate}>{value}</span>
				{status === 'Copied' ? <CheckIcon class="size-4 text-accent-text" /> : <CopyIcon class="size-4 text-accent-text" />}
			</button>
			<span role="status" class="text-xs">{status}</span>
		</>
	);
}
