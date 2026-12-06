import { catalog, gamePath } from '../catalog';

const sortedGames = [...catalog].sort((a, b) => a.name.localeCompare(b.name, 'en'));

export function Catalog() {
	return (
		<section class="mx-auto max-w-4xl py-10">
			<h1 class="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Nintendo Switch game catalog</h1>
			<p class="mt-3 max-w-2xl text-muted">
				Browse selected Nintendo Switch games and copy their base-game title IDs from the game pages.
				Use the search bar to look up a title that isn’t listed here.
			</p>
			<ul class="mt-8 grid gap-3 sm:grid-cols-2">
				{sortedGames.map((game) => (
					<li key={game.titleId}>
						<a href={gamePath(game.titleId)} class="block h-full rounded-xl border border-line bg-surface p-4 transition-colors hover:border-line-strong hover:bg-surface-hover">
							<h2 class="font-semibold text-ink">{game.name}</h2>
							<p class="mt-1 text-sm text-muted">{game.publisher} · <time dateTime={game.released}>{game.released.slice(0, 4)}</time></p>
							<p class="mt-2 font-mono text-xs text-muted">{game.titleId}</p>
						</a>
					</li>
				))}
			</ul>
		</section>
	);
}
