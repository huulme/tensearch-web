import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { SearchBar } from './SearchBar';
import { Donate, donationPanelId, donationRequestEvent, type DonationMode } from './Donate';
import { Settings } from './Settings';
import { CogIcon, DiscordIcon, HeartIcon, Logo } from './Icons';

const iconButton =
	'grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-muted transition-colors hover:bg-surface-hover hover:text-ink';

const DONATION_PROMPT_KEY = 'tensearch:donation-prompt';
const DONATION_MODE_KEY = 'tensearch:donation-mode';
const DONATION_PROMPT_COOLDOWN = 24 * 60 * 60 * 1000;

export function Header() {
	const { path } = useLocation();
	const [donationMode, setDonationMode] = useState<DonationMode | null>(null);
	const [settingsOpen, setSettingsOpen] = useState(false);
	const donateButtonRef = useRef<HTMLButtonElement>(null);
	const isHome = path === '/';

	// Restore this tab's open popup after a reload or a return from the back-forward cache.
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

	// Ask for support once the visitor has actually received game links,
	// not on a timer before they have found anything.
	useEffect(() => {
		if (settingsOpen) return;
		function onDonationRequest() {
			openDonation('prompt');
		}
		window.addEventListener(donationRequestEvent, onDonationRequest);
		return () => window.removeEventListener(donationRequestEvent, onDonationRequest);
	}, [settingsOpen]);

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
		// Never interrupt someone who is typing in the search field.
		if (mode === 'prompt' && document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'search') return;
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
			<header class={isHome
				? 'relative before:absolute before:inset-x-0 before:top-16 before:border-b before:border-line'
				: 'sticky -top-16 z-40 border-b border-line bg-canvas/95 backdrop-blur-md sm:top-0'}>
				<div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 px-4">
					<a href="/" class="group flex h-16 shrink-0 items-center gap-2.5 rounded-xl" aria-label="tensearch home">
						<Logo class="size-9" />
						<span class={`text-lg font-bold tracking-tight text-wordmark transition-colors group-hover:text-accent-text ${isHome ? '' : 'hidden md:inline'}`}>
							tensearch
						</span>
					</a>
	
					{/* Keep one real input mounted across routes, including while the phone keyboard is open. */}
					<div class={`order-last flex w-full min-w-0 flex-col items-center ${
						isHome ? 'pt-14 text-center sm:pt-28' : 'py-2 sm:order-none sm:flex-1 sm:py-0'
					}`}>
						{isHome && (
							<div>
								<h1 class="text-5xl font-extrabold tracking-tight text-wordmark sm:text-6xl">tensearch</h1>
								<p class="mt-4 max-w-xl text-balance text-muted sm:text-lg">
									Find Nintendo Switch games by name or title ID and check available base game, update, and DLC sources.
								</p>
							</div>
						)}
						<SearchBar size={isHome ? 'lg' : 'sm'} autoFocus={isHome}
							class={`w-full ${isHome ? 'mt-8 max-w-2xl sm:mt-10' : 'max-w-xl'}`} />
					</div>
	
					<nav class="flex shrink-0 items-center gap-0.5" aria-label="Community and settings">
						<a
							href="https://discord.com/invite/9xKzzdabKC"
							target="_blank"
							rel="noreferrer"
							class={iconButton}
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
							aria-haspopup="dialog"
							aria-expanded={settingsOpen}
							title="settings"
						>
							<CogIcon class="size-5" />
						</button>
					</nav>
				</div>
			</header>
			{/* rendered outside <header>: its backdrop-filter would otherwise trap position:fixed children */}
			<Donate mode={donationMode} onClose={closeDonation} />
			<Settings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
		</>
	);
}
