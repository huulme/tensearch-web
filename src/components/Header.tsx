import { useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { SearchBar } from './SearchBar';
import { Donate } from './Donate';
import { Settings } from './Settings';
import { CogIcon, DiscordIcon, HeartIcon, Logo } from './Icons';

const iconButton =
	'grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl text-muted transition-colors hover:bg-surface-hover hover:text-ink';

export function Header() {
	const { path } = useLocation();
	const [donateOpen, setDonateOpen] = useState(false);
	const [settingsOpen, setSettingsOpen] = useState(false);
	const isHome = path === '/';

	return (
		<>
			<header class="sticky top-0 z-40 border-b border-line bg-canvas/80 backdrop-blur-md">
				<nav class="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
					<a href="/" class="flex shrink-0 items-center gap-2.5 rounded-xl" aria-label="tensearch home">
						<Logo class="size-9" />
						<span class={`text-lg font-bold tracking-tight text-ink ${isHome ? '' : 'hidden md:inline'}`}>
							ten<span class="text-accent-text">search</span>
						</span>
					</a>
	
					<div class="flex min-w-0 flex-1 justify-center">
						{!isHome && <SearchBar class="w-full max-w-xl" />}
					</div>
	
					<div class="flex shrink-0 items-center gap-0.5">
						<a
							href="https://discord.com/invite/9xKzzdabKC"
							target="_blank"
							rel="noreferrer"
							class={`${iconButton} max-sm:hidden`}
							aria-label="discord"
							title="discord"
						>
							<DiscordIcon class="size-5" />
						</a>
						<button type="button" class={iconButton} onClick={() => setDonateOpen(true)} aria-label="donate" title="donate">
							<HeartIcon class="size-5" />
						</button>
						<button type="button" class={iconButton} onClick={() => setSettingsOpen(true)} aria-label="settings" title="settings">
							<CogIcon class="size-5" />
						</button>
					</div>
				</nav>
			</header>
			{/* rendered outside <header>: its backdrop-filter would otherwise trap position:fixed children */}
			<Donate open={donateOpen} onClose={() => setDonateOpen(false)} />
			<Settings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
		</>
	);
}
