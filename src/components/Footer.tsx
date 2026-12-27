import { catalogPath } from '../catalog';

export function Footer() {
	return (
		<footer class="mt-16 border-t border-line">
			<div class="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-sm text-muted sm:flex-row">
				<p>&copy; tensearch project</p>
				<nav aria-label="Footer" class="flex flex-wrap justify-center gap-4">
					<a class="transition-colors hover:text-ink" href={catalogPath} target="_top">game catalog</a>
					<a class="transition-colors hover:text-ink" href="https://github.com/huulme/tensearch-web" target="_blank" rel="noreferrer">
						source code
					</a>
					<a class="transition-colors hover:text-ink" href="https://discord.com/invite/9xKzzdabKC" target="_blank" rel="noreferrer">
						discord
					</a>
				</nav>
			</div>
		</footer>
	);
}
