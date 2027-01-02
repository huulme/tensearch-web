import { useContext } from 'preact/hooks';
import { gamePath, type CatalogGroup } from '../catalog';
import { CatalogData } from '../catalog-data';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { NotFound } from './_404';

export function Catalog() {
	const directory = useContext(CatalogData)?.directory;
	if (!directory) return <NotFound />;

	return (
		<section class="mx-auto max-w-5xl py-10">
			<Breadcrumbs />
			<h1 class="mt-4 text-3xl font-bold tracking-tight text-balance text-ink sm:text-4xl">Nintendo Switch game catalog</h1>
			<p class="mt-3 max-w-3xl text-pretty text-muted">
				Choose a letter or search by name or title ID. Open a game for release details, updates and DLC.
			</p>
			{Array.isArray(directory) ? (
				<div id="catalog-directory"><Directory groups={directory} /></div>
			) : (
				// Only the static markup rendered by Directory is reused here, never raw TitleDB text.
				<div id="catalog-directory" dangerouslySetInnerHTML={{ __html: directory.html }} />
			)}
		</section>
	);
}

function Directory({ groups }: { groups: CatalogGroup[] }) {
	return (
		<>
			<nav aria-label="Browse games by first letter" class="sticky top-16 z-10 mt-4 -mx-4 flex gap-1 overflow-x-auto border-b border-line bg-canvas px-4 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:grid sm:grid-cols-14 sm:gap-0 sm:overflow-visible sm:px-0 lg:grid-cols-27">
				{groups.map(({ letter }) => (
					<a
						key={letter}
						href={`#${letter}`}
						aria-label={letter === 'other' ? 'Numbers, symbols and other titles' : undefined}
						class="grid h-9 min-w-9 shrink-0 place-items-center rounded-lg font-semibold text-accent-text hover:bg-surface-hover sm:h-8 sm:min-w-0"
					>
						{letter === 'other' ? '#' : letter}
					</a>
				))}
			</nav>
			{groups.map(({ letter, links }) => (
				<section key={letter} id={letter} class="mt-8 scroll-mt-32 sm:scroll-mt-40 lg:scroll-mt-32">
					<h2 class="mb-2 flex items-baseline gap-3 text-2xl font-bold text-ink">
						{letter === 'other' ? 'Other titles' : letter}
						<span class="text-sm font-normal text-muted">{links.length.toLocaleString('en-US')} {links.length === 1 ? 'game' : 'games'}</span>
					</h2>
					<div class="catalog-links">
						{links.map(({ titleId, label }) => (
							<a key={titleId} href={gamePath(titleId)}>{label}</a>
						))}
					</div>
				</section>
			))}
		</>
	);
}
