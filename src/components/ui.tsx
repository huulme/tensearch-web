import type { ComponentChildren } from 'preact';

export const buttonPrimary =
	'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-hover';
export const buttonGhost =
	'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-muted transition-colors hover:bg-surface-hover hover:text-ink';

export function proxiedImage(url: string, width: number): string {
	return `https://wsrv.nl?url=${encodeURIComponent(url)}&output=webp&w=${width}`;
}

type StatusProps = {
	icon: ComponentChildren;
	title: string;
	children?: ComponentChildren;
};

export function Status({ icon, title, children }: StatusProps) {
	return (
		<div class="flex flex-col items-center py-20 text-center animate-rise">
			<span class="grid size-14 place-items-center rounded-2xl border border-line bg-surface text-accent-text">{icon}</span>
			<h1 class="mt-5 text-xl font-semibold text-ink">{title}</h1>
			{children && <div class="mt-2 max-w-sm text-muted">{children}</div>}
		</div>
	);
}
