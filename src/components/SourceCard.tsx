import { groupDownloads, updateVersions, type GameLink, type HostSource } from '../sources';
import { ChevronIcon, ExternalIcon, InfoIcon, WarningIcon } from './Icons';

type Props = {
	name: string;
	source: HostSource;
	section: 'base' | 'update' | 'dlc';
	previous: boolean;
};

export function SourceCard({ name, source, section, previous }: Props) {
	const links = source[section] ?? [];
	const date = source.pubDate ? new Date(source.pubDate) : null;
	return (
		<article class="overflow-hidden rounded-2xl border border-line bg-surface wrap-anywhere">
			<header class="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
				<div class="min-w-0">
					<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
						<h3 class="text-lg font-bold">{name}</h3>
						<span class="rounded-md bg-surface-hover px-2 py-0.5 text-xs font-medium text-muted">
							{links.length} {links.length === 1 ? 'link' : 'links'}
						</span>
						{previous && <span class="text-xs text-muted">previous result</span>}
					</div>
					{date && !Number.isNaN(date.getTime()) && (
						<p class="text-xs text-muted">updated {date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</p>
					)}
				</div>
				{source.link && (
					<a href={source.link} target="_blank" rel="noreferrer" aria-label={`${name} source page (opens in a new tab)`}
						class="inline-flex min-h-11 shrink-0 items-center gap-1 text-xs font-medium text-accent-text hover:underline">
						source page <ExternalIcon class="size-3.5" />
					</a>
				)}
			</header>
			{source.notes && (
				<p class="flex items-start gap-2 bg-accent/5 px-4 py-2.5 text-sm text-muted sm:px-5">
					<InfoIcon class="mt-0.5 size-4 shrink-0 text-accent-text" />{source.notes}
				</p>
			)}
			{section === 'update' ? <Updates links={links} /> : <MirrorList links={links} />}
			{source.error && (
				<p class="flex items-center gap-2 px-4 py-2 text-sm text-muted sm:px-5">
					<WarningIcon class="size-4 shrink-0" />{source.error}
				</p>
			)}
		</article>
	);
}

function Updates({ links }: { links: GameLink[] }) {
	const { current, older } = updateVersions(links);
	function version({ key, items }: typeof current[number]) {
		return (
			<section key={key}>
				<h4 class="border-y border-line bg-canvas px-4 py-2 font-mono text-sm font-semibold sm:px-5">
					{key || 'Version not listed'}
				</h4>
				<MirrorList links={items} />
			</section>
		);
	}
	return (
		<>
			{current.map(version)}
			{older.length > 0 && (
				<details class="group border-t border-line">
					<summary class="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-sm font-medium text-accent-text hover:bg-surface-hover sm:px-5">
						Older versions ({older.length}) <ChevronIcon class="size-4 transition-transform group-open:rotate-180" />
					</summary>
					{older.map(version)}
				</details>
			)}
		</>
	);
}

function MirrorList({ links }: { links: GameLink[] }) {
	return (
		<ul class="divide-y divide-line">
			{groupDownloads(links).map(({ key, name, downloads }, groupIndex) => {
				// Some mirrors lead through another site. Show the actual destination
				// before a user opens it, even when a host supplies a friendlier name.
				const domains = downloads.map(({ url }) => new URL(url).hostname);
				const common = domains.every(domain => domain === domains[0]) ? domains[0] : undefined;
				const title = name === 'download' ? common || 'External links' : name;
				return (
					<li key={key} class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5 sm:px-5">
						<div class="min-w-0 flex-1 basis-28">
							<p class="text-sm font-semibold">{title}</p>
							{common && !title.toLowerCase().includes(common) && <p class="text-xs text-muted">{common}</p>}
						</div>
						<div class="flex max-w-full flex-wrap gap-2">
							{downloads.map(({ url, label }, i) => {
								const action = label === 'download' ? 'open' : label;
								// Keep one accent button per list so the mirrors stay secondary.
								const primary = groupIndex === 0 && i === 0;
								return (
									<a key={url} href={url} target="_blank" rel="noreferrer"
										aria-label={`${action} · ${title} via ${domains[i]} (opens in a new tab)`}
										class={`inline-flex min-h-11 max-w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
											primary
												? 'bg-accent text-on-accent hover:bg-accent-hover'
												: 'border border-line bg-surface text-accent-text hover:border-line-strong hover:bg-surface-hover'
										}`}>
										{!common && `${domains[i]} · `}{action} <ExternalIcon class="size-4 shrink-0" />
									</a>
								);
							})}
						</div>
					</li>
				);
			})}
		</ul>
	);
}
