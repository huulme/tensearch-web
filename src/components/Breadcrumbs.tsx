import type { CatalogGame } from '../catalog';
import { breadcrumbs } from '../seo';

export function Breadcrumbs({ game }: { game?: CatalogGame }) {
	const trail = breadcrumbs(game);
	return (
		<nav aria-label="Breadcrumb" class="min-w-0 text-sm text-muted">
			<ol class="flex items-center gap-2">
				{trail.map(({ name, path }, index) => index === trail.length - 1 ? (
					<li key={path} aria-current="page" class="truncate">{name}</li>
				) : (
					<li key={path} class="flex shrink-0 items-center gap-2">
						<a href={path} target="_top" class="font-medium text-accent-text hover:underline">{name}</a>
						<span aria-hidden="true">/</span>
					</li>
				))}
			</ol>
		</nav>
	);
}
