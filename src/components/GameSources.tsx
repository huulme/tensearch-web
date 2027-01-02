import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { lookupSources, recentSources, rememberSources, type HostSource, type Sources } from '../sources';
import { donationRequestEvent } from './Donate';
import { ChevronIcon, WarningIcon } from './Icons';
import { SourceCard } from './SourceCard';
import { buttonGhost } from './ui';

const sections = [
	{ key: 'base', label: 'Base game', kind: 'base game' },
	{ key: 'update', label: 'Updates', kind: 'update' },
	{ key: 'dlc', label: 'DLC', kind: 'DLC' },
] as const;
type Section = typeof sections[number]['key'];

function tabFromQuery(value: string | undefined): Section | null {
	return sections.find(({ key }) => key === value)?.key ?? null;
}

type Lookup = {
	hosts: Sources;
	checked: Sources;
	total?: number;
	loading: boolean;
	error?: string;
};

function useSources(titleId: string, name: string) {
	const [attempt, setAttempt] = useState(0);
	const [lookup, setLookup] = useState<Lookup>(() => ({ hosts: recentSources(titleId), checked: {}, loading: true }));
	useEffect(() => {
		const controller = new AbortController();
		setLookup(previous => ({ hosts: previous.hosts, checked: {}, loading: true }));
		function fail(error: string) {
			setLookup(previous => ({ ...previous, error, loading: false }));
		}
		// Allow the upstream deadline plus network overhead.
		const timer = window.setTimeout(() => {
			controller.abort();
			fail('The source check timed out.');
		}, 20_000);
		let hasLinks = false;
		lookupSources(titleId, name, controller.signal, (checked, total) => {
			rememberSources(titleId, checked);
			hasLinks = Object.values(checked).some(source => !!source && sections.some(({ key }) => source[key]?.length));
			// Show the previous cards until their individual providers respond.
			// Only records from this request count toward progress.
			setLookup(previous => ({ hosts: { ...previous.hosts, ...checked }, checked, total, loading: true }));
		}).then(() => {
			if (controller.signal.aborted) return;
			setLookup(previous => ({ ...previous, hosts: previous.checked, loading: false }));
			if (hasLinks) window.dispatchEvent(new Event(donationRequestEvent));
		}).catch((error: unknown) => {
			if (controller.signal.aborted) return;
			fail(error instanceof Error && error.message === 'the source stream ended early'
				? 'The connection closed before all sources responded.'
				: 'Couldn’t finish checking sources. Please try again.');
		}).finally(() => window.clearTimeout(timer));
		return () => {
			window.clearTimeout(timer);
			controller.abort();
		};
	}, [titleId, name, attempt]);
	return { ...lookup, retry: () => setAttempt(n => n + 1) };
}

export function GameSources({ titleId, name }: { titleId: string; name: string }) {
	const { hosts, checked, total, loading, error, retry } = useSources(titleId, name);
	const { path, query, route } = useLocation();
	const [choice, setChoice] = useState<Section | null>(() => tabFromQuery(query.tab));
	const container = useRef<HTMLElement>(null);
	const entries = Object.entries(hosts);
	const available = entries.filter((entry): entry is [string, HostSource] =>
		!!entry[1] && sections.some(({ key }) => entry[1]?.[key]?.length)
	);
	const responses = Object.entries(checked);
	const failed = responses.filter(([, source]) => !source || source.error);
	const empty = responses.filter(([, source]) =>
		source && !source.error && !sections.some(({ key }) => source[key]?.length)
	);
	const tabs = sections.map(section => ({
		...section, providers: available.filter(([, source]) => source[section.key]?.length),
	}));
	// Start with the first usable provider. A late response for another type
	// must not replace the links someone is already reading.
	const first = available[0]?.[1];
	const active = choice ?? sections.find(({ key }) => first?.[key]?.length)?.key ?? 'base';
	const completed = new Set(Object.keys(checked));
	const count = completed.size;
	const refreshing = available.some(([host]) => !completed.has(host));
	const progress = total ? `${count} of ${total}` : `${count}`;
	const status = loading
		? `${refreshing ? 'Refreshing' : 'Checking'} sources…${count ? ` ${progress} checked` : ''}`
		: `${progress} ${(total ?? count) === 1 ? 'source' : 'sources'} checked`;

	function select(section: Section) {
		// When the tabs are pinned, start the newly selected list at its first provider.
		const element = container.current;
		if (section !== active && element && element.getBoundingClientRect().top < parseFloat(getComputedStyle(element).scrollMarginTop)) {
			element.scrollIntoView({ block: 'start' });
		}
		setChoice(section);
		if (section !== tabFromQuery(query.tab)) {
			const params = new URLSearchParams(query);
			params.set('tab', section);
			route(`${path}?${params}`, true);
		}
	}

	function navigate(event: JSX.TargetedKeyboardEvent<HTMLButtonElement>, index: number) {
		let next: number;
		switch (event.key) {
			case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
			case 'ArrowRight': next = (index + 1) % tabs.length; break;
			case 'Home': next = 0; break;
			case 'End': next = tabs.length - 1; break;
			default: return;
		}
		event.preventDefault();
		const section = tabs[next]!.key;
		select(section);
		document.getElementById(`tab-${section}`)?.focus();
	}

	return (
		<section ref={container} class="mt-5 scroll-mt-16 sm:mt-6" aria-label="Game sources">
			<h2 class="sr-only">Base game, updates, and DLC sources</h2>
			<div role="tablist" aria-label="Content type" class="sticky top-16 z-10 grid grid-cols-3 gap-1 rounded-2xl border border-line bg-surface p-1">
				{tabs.map(({ key, label, providers }, i) => (
					<button type="button" key={key} id={`tab-${key}`} role="tab"
						aria-controls={`sources-${key}`} aria-selected={active === key} tabIndex={active === key ? 0 : -1}
						onClick={() => select(key)} onKeyDown={e => navigate(e, i)}
						class={`flex min-h-11 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-xs font-semibold transition-colors min-[370px]:text-sm sm:flex-row sm:gap-2 ${
							active === key ? 'bg-accent text-on-accent' : 'text-muted hover:bg-surface-hover hover:text-ink'
						}`}>
						{label}
						<span class={`rounded-md px-1.5 py-0.5 text-xs font-medium tabular-nums ${active === key ? 'bg-on-accent/15' : 'bg-canvas'}`}>
							{providers.length} {providers.length === 1 ? 'source' : 'sources'}
						</span>
					</button>
				))}
			</div>
			<div class="my-3 px-1 text-sm text-muted" data-nosnippet="">
				<div class="flex flex-wrap items-center justify-between gap-x-2">
					<div role="status" aria-atomic="true" class="py-1">
						<p>{status}{!!failed.length && ` · ${failed.length} failed`}</p>
						{error && <p class="mt-1 text-ink">{error}</p>}
					</div>
					{!loading && (error || failed.length > 0) && (
						<button type="button" class={`${buttonGhost} min-h-11 text-accent-text`} onClick={retry}>retry sources</button>
					)}
				</div>
				{loading && (
					<div role="progressbar" aria-label="Sources checked" aria-valuemin={0} aria-valuemax={total}
						aria-valuenow={total ? Math.min(count, total) : undefined}
						class="@container mt-1 h-1 overflow-hidden rounded-full bg-line">
						<div class={`h-full origin-left rounded-full bg-accent transition-transform ${total ? '' : 'motion-safe:animate-checking'}`}
							style={total
								? { width: '100%', transform: `scaleX(${Math.min(1, count / total)})` }
								: { width: '30%' }} />
					</div>
				)}
			</div>
			{tabs.map(({ key, kind, providers }) => (
				<div key={key} id={`sources-${key}`} role="tabpanel" aria-labelledby={`tab-${key}`} hidden={active !== key}
					class="[&_a]:scroll-mt-32 [&_summary]:scroll-mt-32">
					{active === key && (providers.length ? (
						<div class="space-y-4">
							{providers.map(([host, source]) => (
								<SourceCard key={host} name={host} source={source} section={key} previous={!completed.has(host)} />
							))}
						</div>
					) : (
						<div class="rounded-2xl border border-dashed border-line bg-surface px-4 py-7 text-center text-sm text-muted">
							{loading ? `Checking for ${kind} links…`
								: error || failed.length ? 'No links here yet. Some sources could not be checked.'
								: `No ${kind} links found for this game.`}
						</div>
					))}
				</div>
			))}
			{failed.length + empty.length > 0 && (
				<details class="group mt-5 rounded-2xl border border-line bg-surface text-sm text-muted">
					<summary class="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 font-medium">
						<span>{[failed.length ? `${failed.length} failed` : '', empty.length ? `${empty.length} with no links` : ''].filter(Boolean).join(' · ')}</span>
						<ChevronIcon class="size-4 transition-transform group-open:rotate-180" />
					</summary>
					<ul class="divide-y divide-line border-t border-line">
						{[...failed, ...empty].map(([host, source]) => (
							<li key={host} class="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3 wrap-anywhere">
								<span class="font-semibold text-ink">{host}</span>
								{!source || source.error ? (
									<span><WarningIcon class="mr-1 inline size-4" />{source?.error || 'Invalid source response'}</span>
								) : 'No links found for this game'}
							</li>
						))}
					</ul>
				</details>
			)}
		</section>
	);
}
