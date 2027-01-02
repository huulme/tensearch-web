import { useEffect } from 'preact/hooks';
import { DiscordIcon } from '../components/Icons';
import { gameIndex } from '../search-index';

const POPULAR = [
	{ label: 'Mario', q: 'mario' },
	{ label: 'Pokémon', q: 'pokémon' },
	{ label: 'Zelda', q: 'zelda' },
	{ label: 'Kirby', q: 'kirby' },
	{ label: 'Metroid', q: 'metroid' },
	{ label: 'Xenoblade', q: 'xenoblade' },
];

export function Home() {
	useEffect(() => {
		// Warm the search index while the visitor is still on the landing page so
		// the first search only waits for the local lookup.
		function warm() {
			void gameIndex.load().catch(() => { /* Results retry on mount. */ });
		}
		const idle = (window as Window & { requestIdleCallback?: typeof requestIdleCallback }).requestIdleCallback;
		if (!idle) {
			const timer = window.setTimeout(warm, 500);
			return () => window.clearTimeout(timer);
		}
		const id = idle(warm, { timeout: 2000 });
		return () => window.cancelIdleCallback(id);
	}, []);

	return (
		<section class="relative flex flex-col items-center pb-10 text-center motion-safe:animate-rise">
			<div class="mt-6 flex flex-wrap items-center justify-center gap-2">
				<span class="mr-1 text-sm text-muted">popular:</span>
				{POPULAR.map((item) => (
					<a
						key={item.q}
						href={`/search/${encodeURIComponent(item.q)}`}
						class="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium text-ink transition motion-safe:hover:-translate-y-px hover:border-line-strong hover:bg-surface-hover sm:min-h-9"
					>
						{item.label}
					</a>
				))}
			</div>

			<a
				href="https://discord.com/invite/9xKzzdabKC"
				target="_blank"
				rel="noreferrer"
				class="mt-12 flex max-w-md items-center gap-4 rounded-2xl border border-line bg-surface p-4 text-left transition-colors hover:border-line-strong"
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
