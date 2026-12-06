import { SearchBar } from '../components/SearchBar';
import { DiscordIcon } from '../components/Icons';
import { catalogPath } from '../seo';

const POPULAR = [
	{ label: 'Mario', q: 'mario' },
	{ label: 'Pokémon', q: 'pokémon' },
	{ label: 'Zelda', q: 'zelda' },
	{ label: 'Kirby', q: 'kirby' },
	{ label: 'Metroid', q: 'metroid' },
	{ label: 'Xenoblade', q: 'xenoblade' },
];

export function Home() {
	return (
		<section class="relative flex flex-col items-center pt-20 pb-10 text-center sm:pt-28">

			<h1 class="text-5xl font-extrabold tracking-tight text-ink sm:text-6xl animate-rise">
				Nintendo Switch <span class="text-accent-text">game search</span>
			</h1>
			<p class="mt-4 max-w-xl text-balance text-muted sm:text-lg animate-rise">
				Find Nintendo Switch games by name or title ID and check available base game, update, and DLC sources.
			</p>

			<SearchBar size="lg" autoFocus class="mt-10 w-full max-w-2xl animate-rise" />

			<div class="mt-6 flex flex-wrap items-center justify-center gap-2 animate-rise">
				<span class="mr-1 text-sm text-muted">popular:</span>
				{POPULAR.map((item) => (
					<a
						key={item.q}
						href={`/search/${encodeURIComponent(item.q)}`}
						class="rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium text-ink transition-all hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface-hover"
					>
						{item.label}
					</a>
				))}
			</div>

			<section class="mt-14 max-w-2xl">
				<h2 class="text-xl font-bold text-ink">Find a Nintendo Switch title ID</h2>
				<p class="mt-2 text-sm leading-relaxed text-muted">
					A title ID is a 16-character hexadecimal identifier. Start with a game name to find its base-game
					title ID, or paste an ID into the search box to go directly to that title.
				</p>
				<a href={catalogPath} target="_top" class="mt-3 inline-block font-semibold text-accent-text hover:underline">
					Browse the Nintendo Switch game catalog
				</a>
			</section>

			<a
				href="https://discord.com/invite/9xKzzdabKC"
				target="_blank"
				rel="noreferrer"
				class="mt-12 flex max-w-md items-center gap-4 rounded-2xl border border-line bg-surface p-4 text-left transition-colors hover:border-line-strong animate-rise"
			>
				<span class="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/20 text-accent-text">
					<DiscordIcon class="size-6" />
				</span>
				<span>
					<span class="block font-semibold text-ink">join the discord</span>
					<span class="block text-sm text-muted">report bugs, suggest hosts or request features.</span>
				</span>
			</a>
		</section>
	);
}
