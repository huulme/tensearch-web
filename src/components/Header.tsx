import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { SearchBar } from './SearchBar';
import { Donate, donationPanelId, type DonationMode } from './Donate';
import { Settings } from './Settings';
import { CogIcon, DiscordIcon, HeartIcon, Logo } from './Icons';

const iconButton =
	'grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl text-muted transition-colors hover:bg-surface-hover hover:text-ink';

const DONATION_PROMPT_KEY = 'tensearch:donation-prompt';
const DONATION_MODE_KEY = 'tensearch:donation-mode';
const DONATION_PROMPT_DELAY = 5_000;
const DONATION_PROMPT_COOLDOWN = 24 * 60 * 60 * 1000;

export function Header() {
	const { path } = useLocation();
	const [donationMode, setDonationMode] = useState<DonationMode | null>(null);
	const [settingsOpen, setSettingsOpen] = useState(false);
	const donateButtonRef = useRef<HTMLButtonElement>(null);
	const isHome = path === '/';

	// Game and catalog links load a new document. Restore this tab's open popup
	// on navigation, including when the browser restores a cached history entry.
	useLayoutEffect(() => {
		function restoreDonation() {
			try {
				const mode = sessionStorage.getItem(DONATION_MODE_KEY);
				setDonationMode(mode === 'prompt' || mode === 'modal' ? mode : null);
			} catch {
				// The popup still works on this page without session storage.
			}
		}

		restoreDonation();
		window.addEventListener('pageshow', restoreDonation);
		return () => window.removeEventListener('pageshow', restoreDonation);
	}, []);

	useEffect(() => {
		if (donationMode || settingsOpen) return;
		const timer = window.setTimeout(() => openDonation('prompt'), DONATION_PROMPT_DELAY);
		return () => window.clearTimeout(timer);
	}, [path, donationMode, settingsOpen]);

	function updateDonation(mode: DonationMode | null) {
		try {
			if (mode) sessionStorage.setItem(DONATION_MODE_KEY, mode);
			else sessionStorage.removeItem(DONATION_MODE_KEY);
		} catch {
			// Keep the in-memory state usable when storage is blocked.
		}
		setDonationMode(mode);
	}

	function openDonation(mode: DonationMode) {
		try {
			const now = Date.now();
			if (mode === 'prompt') {
				const lastShown = localStorage.getItem(DONATION_PROMPT_KEY);
				if (lastShown !== null && now - Number(lastShown) < DONATION_PROMPT_COOLDOWN) return;
			}
			localStorage.setItem(DONATION_PROMPT_KEY, String(now));
		} catch {
			// Only automatic prompts require a saved cooldown.
			if (mode === 'prompt') return;
		}
		updateDonation(mode);
	}

	function closeDonation() {
		if (document.getElementById(donationPanelId)?.contains(document.activeElement)) {
			donateButtonRef.current?.focus();
		}
		updateDonation(null);
	}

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
						<button
							ref={donateButtonRef}
							type="button"
							class={iconButton}
							onClick={() => openDonation('modal')}
							aria-label="donate"
							aria-haspopup="dialog"
							title="donate"
						>
							<HeartIcon class="size-5" />
						</button>
						<button
							type="button"
							class={iconButton}
							onClick={() => setSettingsOpen(true)}
							aria-label="settings"
							title="settings"
						>
							<CogIcon class="size-5" />
						</button>
					</div>
				</nav>
			</header>
			{/* rendered outside <header>: its backdrop-filter would otherwise trap position:fixed children */}
			<Donate mode={donationMode} onClose={closeDonation} />
			<Settings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
		</>
	);
}
