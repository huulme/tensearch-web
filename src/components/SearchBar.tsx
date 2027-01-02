import type { JSX } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { gamePath } from '../catalog';
import { gameIndex } from '../search-index';
import { CloseIcon, SearchIcon } from './Icons';

type SearchBarProps = {
	size?: 'sm' | 'lg';
	autoFocus?: boolean;
	class?: string;
};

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
	const [value, setValue] = useState(routeQuery);
	const inputRef = useRef<HTMLInputElement>(null);
	const homePosition = useRef<DOMRect>();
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
		const input = inputRef.current;
		if (autoFocus && matchMedia('(pointer: fine)').matches) input?.focus({ preventScroll: true });
		const before = homePosition.current;
		homePosition.current = undefined;
		if (before && input?.form && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
			const after = input.form.getBoundingClientRect();
			input.form.animate?.([
				{ transform: `translateY(${before.top - after.top}px)` },
				{ transform: 'translateY(0)' },
			], { duration: 180, easing: 'ease-out' });
		}
	}, [autoFocus]);

	function search(q: string, live: boolean) {
		if (/^[a-f0-9]{16}$/i.test(q)) {
			const target = gamePath(q);
			if (location.pathname !== target) {
				inputRef.current?.blur();
				route(target);
			}
			return;
		}
		if (q === routeQuery) return;

		// Overlap the first name search with the debounce or navigation. A pasted ID
		// skips the index entirely, and the results page handles failures and retries.
		if (!isSearch && !gameIndex.current && !/^[a-f0-9]+$/i.test(q)) {
			void gameIndex.load().catch(() => { /* Results will retry on mount. */ });
		}
		if (live) {
			timer.current = window.setTimeout(() => searchByName(q, true), 100);
		} else {
			searchByName(q, false);
		}
	}

	function searchByName(q: string, live: boolean) {
		if (large) homePosition.current = inputRef.current?.form?.getBoundingClientRect();
		// Browsers resolve these two names as relative path segments.
		const params = new URLSearchParams();
		if (isSearch && query.publisher) params.set('publisher', query.publisher);
		if (isSearch && query.year) params.set('year', query.year);
		const dot = q === '.' || q === '..';
		if (dot) params.set('q', q);
		const target = dot ? '/search' : `/search/${encodeURIComponent(q)}`;
		route(params.size ? `${target}?${params}` : target, live && isSearch);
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
				large ? 'h-14' : 'h-12 sm:h-11'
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
				enterKeyHint="search"
				spellcheck={false}
				class={`h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden ${
					large ? 'px-3 text-lg' : 'px-2.5 text-base sm:text-sm'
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
					class="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-muted transition-colors hover:bg-surface-hover hover:text-ink"
				>
					<CloseIcon class="size-4" />
				</button>
			)}
			{large && (
				<button
					type="submit"
					class="mr-1.5 hidden h-11 shrink-0 cursor-pointer rounded-xl bg-accent px-5 font-semibold text-on-accent transition-colors hover:bg-accent-hover sm:block"
				>
					search
				</button>
			)}
		</form>
	);
}
