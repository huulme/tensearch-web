import { useContext } from 'preact/hooks';
import { useRoute } from 'preact-iso';
import { catalog, catalogPagePath, gamePath } from '../catalog';
import { CatalogData } from '../catalog-data';
import { NotFound } from './_404';

const sortedGames = [...catalog].sort((a, b) => a.name.localeCompare(b.name, 'en'));

export function Catalog() {
	const { params } = useRoute();
	const page = params.page ? Number(params.page) : 1;
	const listing = useContext(CatalogData)?.listing;
	if (params.page && (page < 2 || listing?.page !== page)) return <NotFound />;

	const games = listing?.games ?? sortedGames;
	const pageCount = listing?.pageCount ?? 1;
	return (
		<section class="mx-auto max-w-4xl py-10">
			<h1 class="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Nintendo Switch game catalog</h1>
			<p class="mt-3 max-w-2xl text-muted">
				Browse Nintendo Switch games by name and find their base-game title IDs.
				Use the search bar to look up a title that isn’t listed here.
			</p>
			{pageCount > 1 && <Pagination page={page} pageCount={pageCount} position="top" />}
			<ul class="mt-8 grid gap-3 sm:grid-cols-2">
				{games.map((game) => (
					<li key={game.titleId}>
						<a href={gamePath(game.titleId)} target="_top" class="block h-full rounded-xl border border-line bg-surface p-4 transition-colors hover:border-line-strong hover:bg-surface-hover">
							<h2 class="font-semibold text-ink">{game.name}</h2>
							{(game.publisher || game.released) && (
								<p class="mt-1 text-sm text-muted">
									{game.publisher}{game.publisher && game.released && ' · '}
									{game.released && <time dateTime={game.released}>{game.released.slice(0, 4)}</time>}
								</p>
							)}
							<p class="mt-2 font-mono text-xs text-muted">{game.titleId}</p>
						</a>
					</li>
				))}
			</ul>
			{pageCount > 1 && <Pagination page={page} pageCount={pageCount} position="bottom" />}
		</section>
	);
}

function Pagination({ page, pageCount, position }: { page: number; pageCount: number; position: 'top' | 'bottom' }) {
	return (
		<nav aria-label={`Catalog pages (${position})`} class="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
			{page > 2 && <a href={catalogPagePath()} target="_top" class="text-accent-text hover:underline">First</a>}
			{page > 1 && <a href={catalogPagePath(page - 1)} target="_top" rel="prev" class="text-accent-text hover:underline">Previous</a>}
			<span class="text-muted">Page {page} of {pageCount}</span>
			{page < pageCount && <a href={catalogPagePath(page + 1)} target="_top" rel="next" class="text-accent-text hover:underline">Next</a>}
			{page < pageCount - 1 && <a href={catalogPagePath(pageCount)} target="_top" class="text-accent-text hover:underline">Last</a>}
		</nav>
	);
}
