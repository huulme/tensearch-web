import { ArrowLeftIcon } from '../components/Icons';
import { buttonGhost, buttonPrimary } from '../components/ui';

export function NotFound() {
	return (
		<section class="flex flex-col items-center py-24 text-center">
			<p class="text-8xl font-extrabold tracking-tight text-accent-text">404</p>
			<h1 class="mt-3 text-2xl font-bold text-ink">page not found</h1>
			<p class="mt-2 max-w-sm text-muted">the page you're looking for doesn't exist or has moved.</p>
			<div class="mt-8 flex gap-2">
				<a href="/" class={buttonPrimary}>
					<ArrowLeftIcon class="size-4" />
					back home
				</a>
				<a href="https://discord.com/invite/9xKzzdabKC" target="_blank" rel="noreferrer" class={buttonGhost}>
					ask on discord
				</a>
			</div>
		</section>
	);
}
