import { useEffect, useMemo, useState } from 'preact/hooks';
import { useLocation, useRoute } from 'preact-iso';
import { catalogIcon, catalogPath, gamePath, proxiedImage, type SearchGame } from '../catalog';
import { findGames } from '../search';
import { gameIcons, gameIndex } from '../search-index';
import { FilterIcon, GridIcon, ListIcon, SearchIcon, WarningIcon } from '../components/Icons';
import { Status, buttonGhost, noTranslate } from '../components/ui';

const pageSize = 25;
const grid = 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5';
const viewKey = 'tensearch:results-view';
type View = 'grid' | 'list';

function preferredView(): View {
	try {
		return localStorage.getItem(viewKey) === 'list' ? 'list' : 'grid';
	} catch {
		return 'grid';
	}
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
	const { path, query, route } = useLocation();
	const { publisher = '', year = '', page: pageParam = '' } = query;
	const requestedPage = Number(pageParam);
	const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
	const limit = page * pageSize;
	const active = Number(!!publisher) + Number(!!year);
	const [filtersOpen, setFiltersOpen] = useState(false);
	const [view, setView] = useState(preferredView);
	// Render the previous list immediately so Back can restore its scroll position.
	const [games, setGames] = useState(gameIndex.current);
	const [icons, setIcons] = useState(gameIcons.current);
	const [failed, setFailed] = useState(false);
	const [attempt, setAttempt] = useState(0);
	const matches = useMemo(() => games && findGames(games, q), [games, q]);
	const items = useMemo(() => !active ? matches?.items : matches?.items.filter(game =>
		(!publisher || game.publisher === publisher) && (!year || game.released?.slice(0, 4) === year)
	), [matches, active, publisher, year]);

	function navigate(publisher: string, year: string, nextPage = 1) {
		const next = new URLSearchParams();
		if (query.q) next.set('q', query.q);
		if (publisher) next.set('publisher', publisher);
		if (year) next.set('year', year);
		if (nextPage > 1) next.set('page', String(nextPage));
		route(next.size ? `${path}?${next}` : path, true);
	}

	function filter(publisher: string, year: string) {
		navigate(publisher, year);
	}

	function showMore() {
		navigate(publisher, year, page + 1);
	}

	function changeView(next: View) {
		setView(next);
		try {
			localStorage.setItem(viewKey, next);
		} catch {
			// Use the selected layout for this page even without storage.
		}
	}

	useEffect(() => {
		if (games) return;
		let cancelled = false;
		setFailed(false);
		gameIndex.load().then(index => {
			if (!cancelled) setGames(index);
		}).catch(() => {
			if (!cancelled) setFailed(true);
		});
		return () => { cancelled = true; };
	}, [games, attempt]);

	const hasResults = !!items?.length;
	useEffect(() => {
		if (!hasResults || icons) return;
		let cancelled = false;
		gameIcons.load().then(data => {
			if (!cancelled) setIcons(data);
		}).catch(() => { /* Keep the results usable without artwork; a new query retries. */ });
		return () => { cancelled = true; };
	}, [hasResults, icons, q]);

	if (failed) {
		return (
			<Status icon={<WarningIcon class="size-7" />} title="couldn’t load the game catalog">
				<p role="status">Check your connection and try again.</p>
				<button type="button" class={`${buttonGhost} mt-3 min-h-11`} onClick={() => setAttempt(n => n + 1)}>try again</button>
			</Status>
		);
	}

	return (
		<section class="py-4 sm:py-7">
			<div class="mb-4 flex items-center justify-between gap-2 sm:mb-5">
				<div class="min-w-0" aria-live="polite" aria-atomic="true">
					<h1 class="wrap-anywhere text-xl font-bold tracking-tight sm:text-2xl">
						<span class="font-medium text-muted">results for </span>“{q}”
					</h1>
					<p class="mt-1 text-sm text-muted">
						{items ? `${items.length.toLocaleString()} ${items.length === 1 ? 'game' : 'games'}` : 'searching…'}
					</p>
				</div>
				<div class="flex shrink-0 items-center gap-2">
					<button type="button" aria-expanded={filtersOpen} aria-controls="search-filters"
						onClick={() => setFiltersOpen(!filtersOpen)}
						class={`flex h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm font-medium hover:bg-surface-hover ${
							filtersOpen || active ? 'border-accent text-accent-text' : 'border-line bg-surface text-muted'
						}`}>
						<FilterIcon class="size-4" /> filters{active > 0 && ` (${active})`}
					</button>
					<div role="group" aria-label="Results layout" class="flex rounded-xl border border-line bg-surface">
						{(['grid', 'list'] as const).map(mode => (
							<button type="button" key={mode} aria-label={`${mode} view`} title={`${mode} view`}
								aria-pressed={view === mode} onClick={() => changeView(mode)}
								class={`grid size-11 cursor-pointer place-items-center rounded-[11px] ${
									view === mode ? 'bg-accent/15 text-accent-text' : 'text-muted hover:bg-surface-hover'
								}`}>
								{mode === 'grid' ? <GridIcon /> : <ListIcon />}
							</button>
						))}
					</div>
				</div>
			</div>

			<div id="search-filters" hidden={!filtersOpen}>
				{filtersOpen && matches && (
					<Filters games={matches.items} publisher={publisher} year={year} onChange={filter} />
				)}
			</div>
			{!filtersOpen && active > 0 && (
				<div class="mb-4 flex items-center justify-between gap-2 text-sm text-muted">
					<span class="wrap-anywhere">{[publisher, year].filter(Boolean).join(' · ')}</span>
					<button type="button" class={`${buttonGhost} min-h-11 shrink-0`} onClick={() => filter('', '')}>clear filters</button>
				</div>
			)}
			{matches?.correction && (
				<p class="mb-4 text-sm text-muted" role="status">
					Showing results for <a class="font-semibold text-accent-text underline" href={`/search/${encodeURIComponent(matches.correction)}`}>{matches.correction}</a>.
				</p>
			)}
			{!items || !matches ? (
				<div aria-hidden="true" class={view === 'grid' ? grid : 'space-y-2'}>
					{Array.from({ length: 10 }, (_, i) => (
						<div key={i} class={`rounded-2xl bg-surface-hover motion-safe:animate-pulse ${view === 'grid' ? 'aspect-[3/4]' : 'h-20'}`} />
					))}
				</div>
			) : items.length === 0 ? (
				<div class="mx-auto max-w-md py-12 text-center">
					<SearchIcon class="mx-auto mb-4 size-8 text-accent-text" />
					{matches.items.length > 0 ? (
						<>
							<h2 class="text-xl font-semibold">no games match these filters</h2>
							<p class="mt-2 text-muted">Change or clear the filters to see the matching games.</p>
						</>
					) : (
						<>
							<h2 class="text-xl font-semibold">no games found</h2>
							<p class="mt-2 wrap-anywhere text-muted">
								{matches.fragment ? 'Check the title ID or try the game’s name.' : `Try fewer words or check the spelling of “${q}”.`}
							</p>
							<div class="mt-4 flex flex-wrap justify-center gap-2">
								{matches.suggestions?.map(word => (
									<a key={word} class={`${buttonGhost} min-h-11 border border-line`} href={`/search/${encodeURIComponent(word)}`}>search “{word}”</a>
								))}
								<a href={catalogPath} class={`${buttonGhost} min-h-11`}>browse all games</a>
							</div>
						</>
					)}
				</div>
			) : (
				<div class={view === 'grid' ? grid : 'flex flex-col gap-2'}>
					{items.slice(0, limit).map((item, i) => (
						<Listing key={item.titleId} item={item} icon={catalogIcon(item, icons)} view={view}
							showId={!!matches.fragment || item.name === items[i - 1]?.name || item.name === items[i + 1]?.name} />
					))}
				</div>
			)}
			{items && items.length > limit && (
				<div class="mt-6 text-center">
					<button class={`${buttonGhost} min-h-11 border border-line`} type="button" onClick={showMore}>show more games</button>
				</div>
			)}
		</section>
	);
}

function Filters({ games, publisher, year, onChange }: {
	games: SearchGame[];
	publisher: string;
	year: string;
	onChange: (publisher: string, year: string) => void;
}) {
	const { publishers, years } = useMemo(() => {
		const publishers = new Set<string>();
		const years = new Set<string>();
		for (const game of games) {
			if (game.publisher) publishers.add(game.publisher);
			if (game.released) years.add(game.released.slice(0, 4));
		}
		if (publisher) publishers.add(publisher);
		if (year) years.add(year);
		return { publishers: [...publishers].sort((a, b) => a.localeCompare(b)), years: [...years].sort().reverse() };
	}, [games, publisher, year]);
	const select = 'mt-1 block h-11 w-full rounded-lg border border-line-strong bg-canvas px-2 text-base text-ink sm:text-sm';
	return (
		<div class="mb-5 flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface p-3 text-sm text-muted sm:p-4">
			<label class="min-w-0 flex-1">publisher
				<select class={select} value={publisher} onChange={e => onChange(e.currentTarget.value, year)}>
					<option value="">all publishers</option>
					{publishers.map(p => <option key={p} value={p}>{p}</option>)}
				</select>
			</label>
			<label class="w-28 sm:w-40">release year
				<select class={select} value={year} onChange={e => onChange(publisher, e.currentTarget.value)}>
					<option value="">all years</option>
					{years.map(y => <option key={y} value={y}>{y}</option>)}
				</select>
			</label>
			{(publisher || year) && <button type="button" class={`${buttonGhost} min-h-11 max-sm:w-full`} onClick={() => onChange('', '')}>clear filters</button>}
		</div>
	);
}

function Listing({ item, icon, view, showId }: { item: SearchGame; icon?: string; view: View; showId: boolean }) {
	const [broken, setBroken] = useState(false);
	const [loaded, setLoaded] = useState(false);
	const list = view === 'list';
	const subtitle = [item.publisher, item.released?.slice(0, 4)].filter(Boolean).join(' · ');
	return (
		<a href={gamePath(item.titleId)}
			class={`flex min-w-0 overflow-hidden rounded-2xl border border-line bg-surface transition [content-visibility:auto] hover:border-line-strong hover:bg-surface-hover ${
				list ? 'items-center gap-3 p-2.5 [contain-intrinsic-size:auto_5.25rem]' : 'flex-col [contain-intrinsic-size:auto_21rem] motion-safe:hover:-translate-y-0.5'
			}`}>
			<div class={`shrink-0 overflow-hidden bg-surface-hover ${list ? 'size-16 rounded-lg' : 'aspect-square'}`}>
				{icon && !broken ? (
					<img src={proxiedImage(icon, list ? 128 : 256)} alt="" width={list ? 128 : 256} height={list ? 128 : 256}
						loading="lazy" decoding="async" onLoad={() => setLoaded(true)} onError={() => setBroken(true)}
						class={`size-full object-cover transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`} />
				) : (
					<div class="grid size-full place-items-center text-muted"><SearchIcon class="size-7 opacity-40" /></div>
				)}
			</div>
			<div class={`flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere ${list ? 'pr-1' : 'p-3'}`}>
				<h2 class="text-sm leading-snug font-semibold text-ink">{item.name}</h2>
				{subtitle && <p class="mt-auto text-xs text-muted">{subtitle}</p>}
				{(showId || list) && <p class="font-mono text-xs text-muted" {...noTranslate}>{item.titleId}</p>}
			</div>
		</a>
	);
}
