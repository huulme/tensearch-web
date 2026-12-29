import type { JSX } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { gamePath } from '../catalog';
import { CloseIcon, SearchIcon } from './Icons';

type SearchBarProps = {
	size?: 'sm' | 'lg';
	autoFocus?: boolean;
	class?: string;
};

// The home input is replaced by the header input on the first live search.
let homeDraft: { value: string; start: number | null; end: number | null } | undefined;

function queryFromPath(path: string): string {
	const match = path.match(/^\/search\/(.+)$/);
	if (!match?.[1]) return '';
	try {
		return decodeURIComponent(match[1]);
	} catch {
		return match[1];
	}
}

export function SearchBar({ size = 'sm', autoFocus = false, class: className = '' }: SearchBarProps) {
	const { route, path, query, url } = useLocation();
	const large = size === 'lg';
	const isSearch = path === '/search' || path.startsWith('/search/');
	const routeQuery = path === '/search' ? query.q ?? '' : queryFromPath(path);
	const [value, setValue] = useState(homeDraft?.value ?? routeQuery);
	const inputRef = useRef<HTMLInputElement>(null);
	const timer = useRef<number>();

	function cancelSearch() {
		window.clearTimeout(timer.current);
	}

	useLayoutEffect(() => {
		// Keep spaces typed between words while the URL uses the trimmed query.
		setValue(current => current.trim() === routeQuery ? current : routeQuery);
		return cancelSearch;
	}, [url, routeQuery]);

	useLayoutEffect(() => {
		if (autoFocus || homeDraft) inputRef.current?.focus();
		if (homeDraft) {
			inputRef.current?.setSelectionRange(homeDraft.start, homeDraft.end);
			homeDraft = undefined;
		}
	}, [autoFocus]);

	function search(q: string, live: boolean) {
		if (/^[a-f0-9]{16}$/i.test(q)) {
			const target = gamePath(q);
			if (location.pathname !== target) route(target);
			return;
		}
		if (q === routeQuery) return;

		if (live) {
			timer.current = window.setTimeout(() => searchByName(q, true), 100);
		} else {
			searchByName(q, false);
		}
	}

	function searchByName(q: string, live: boolean) {
		const input = inputRef.current;
		if (live && large && input && input === document.activeElement) {
			homeDraft = { value: input.value, start: input.selectionStart, end: input.selectionEnd };
		}
		// Browsers resolve these two names as relative path segments.
		const target = q === '.' || q === '..' ? `/search?q=${q}` : `/search/${encodeURIComponent(q)}`;
		route(target, live && isSearch);
		if (live && isSearch) window.scrollTo(0, 0);
	}

	function handleInput(next: string, composing = false) {
		setValue(next);
		cancelSearch();
		const q = next.trim();
		if (composing || q === routeQuery) return;
		if (!q) {
			if (isSearch) route('/search', true);
			return;
		}
		search(q, true);
	}

	function handleSubmit(e: Event) {
		e.preventDefault();
		cancelSearch();
		const query = value.trim();
		if (!query) {
			inputRef.current?.focus();
			return;
		}
		inputRef.current?.blur();
		search(query, false);
	}

	// Preact preserves the case of composition event names in Chromium.
	const compositionEvents = {
		oncompositionstart: cancelSearch,
		oncompositionend: (e: JSX.TargetedCompositionEvent<HTMLInputElement>) => handleInput(e.currentTarget.value),
	};

	return (
		<form
			role="search"
			action="/search"
			onSubmit={handleSubmit}
			class={`group relative flex items-center rounded-2xl border-2 border-line bg-surface transition-colors focus-within:border-accent hover:border-line-strong focus-within:hover:border-accent ${
				large ? 'h-14' : 'h-10'
			} ${className}`}
		>
			<SearchIcon
				class={`pointer-events-none shrink-0 text-muted transition-colors group-focus-within:text-accent-text ${
					large ? 'ml-4 size-6' : 'ml-3 size-4.5'
				}`}
			/>
			<input
				ref={inputRef}
				type="search"
				name="q"
				maxLength={256}
				value={value}
				onInput={(e) => handleInput(e.currentTarget.value, e.isComposing)}
				{...compositionEvents}
				placeholder={large ? 'search by game name or title id…' : 'search games…'}
				aria-label="search games"
				autoComplete="off"
				spellcheck={false}
				class={`h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden ${
					large ? 'px-3 text-lg' : 'px-2.5 text-sm'
				}`}
			/>
			{value && (
				<button
					type="button"
					aria-label="clear search"
					onClick={() => {
						handleInput('');
						inputRef.current?.focus();
					}}
					class="mr-1 grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-surface-hover hover:text-ink"
				>
					<CloseIcon class="size-4" />
				</button>
			)}
			{large && (
				<button
					type="submit"
					class="mr-1.5 hidden h-10 shrink-0 cursor-pointer rounded-xl bg-accent px-5 font-semibold text-on-accent transition-colors hover:bg-accent-hover sm:block"
				>
					search
				</button>
			)}
		</form>
	);
}
