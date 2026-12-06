import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { gamePath } from '../catalog';
import { CloseIcon, SearchIcon } from './Icons';

type SearchBarProps = {
	size?: 'sm' | 'lg';
	autoFocus?: boolean;
	class?: string;
};

function queryFromPath(path: string): string {
	const match = path.match(/^\/search\/(.+)$/);
	if (!match) return '';
	try {
		return decodeURIComponent(match[1]);
	} catch {
		return match[1];
	}
}

export function SearchBar({ size = 'sm', autoFocus = false, class: className = '' }: SearchBarProps) {
	const { route, path, query } = useLocation();
	const routeQuery = path === '/search' ? query.q ?? '' : queryFromPath(path);
	const [value, setValue] = useState(routeQuery);
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		setValue(routeQuery);
	}, [path, routeQuery]);

	useEffect(() => {
		if (autoFocus) inputRef.current?.focus();
	}, [autoFocus]);

	function handleSubmit(e: Event) {
		e.preventDefault();
		const query = value.trim();
		if (!query) {
			inputRef.current?.focus();
			return;
		}
		inputRef.current?.blur();
		if (/^[a-f0-9]{16}$/i.test(query)) location.assign(gamePath(query));
		else route(`/search/${encodeURIComponent(query)}`);
	}

	const large = size === 'lg';

	return (
		<form
			role="search"
			action="/search"
			onSubmit={handleSubmit}
			class={`group relative flex items-center rounded-2xl border-2 border-line bg-surface transition-all focus-within:border-accent hover:border-line-strong focus-within:hover:border-accent ${
				large ? 'h-14 shadow-lg shadow-accent/10 focus-within:shadow-accent/25' : 'h-10'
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
				onInput={(e) => setValue(e.currentTarget.value)}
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
						setValue('');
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
