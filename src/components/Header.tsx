import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { SearchBar } from './SearchBar';
import { Donate, donationPanelId } from './Donate';
import { Settings } from './Settings';
import { CogIcon, DiscordIcon, HeartIcon, Logo } from './Icons';

const iconButton =
	'grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl text-muted transition-colors hover:bg-surface-hover hover:text-ink';

const DONATION_PROMPT_KEY = 'tensearch:donation-prompt';
const DONATION_PROMPT_DELAY = 10_000;
const DONATION_PROMPT_COOLDOWN = 7 * 24 * 60 * 60 * 1000;

export function Header() {
	const { path } = useLocation();
	const [donationMode, setDonationMode] = useState<'prompt' | 'modal' | null>(null);
	const [settingsOpen, setSettingsOpen] = useState(false);
	const donateButtonRef = useRef<HTMLButtonElement>(null);
	const isHome = path === '/';

	useEffect(() => {
		if (donationMode || settingsOpen) return;

		let timer: number | undefined;
		const schedulePrompt = () => {
			window.clearTimeout(timer);
			if (document.visibilityState !== 'visible') return;

			timer = window.setTimeout(() => {
				if (document.visibilityState !== 'visible') return;

				try {
					const now = Date.now();
					const lastShown = localStorage.getItem(DONATION_PROMPT_KEY);
					if (lastShown !== null && now - Number(lastShown) < DONATION_PROMPT_COOLDOWN) return;
					localStorage.setItem(DONATION_PROMPT_KEY, String(now));
				} catch {
					// Skip automatic prompts if the cooldown cannot be saved.
					return;
				}

				setDonationMode('prompt');
			}, DONATION_PROMPT_DELAY);
		};

		schedulePrompt();
		document.addEventListener('visibilitychange', schedulePrompt);
		return () => {
			window.clearTimeout(timer);
			document.removeEventListener('visibilitychange', schedulePrompt);
		};
	}, [path, donationMode, settingsOpen]);

	function openDonation() {
		try {
			localStorage.setItem(DONATION_PROMPT_KEY, String(Date.now()));
		} catch {
			// The header button still works without storage.
		}
		setDonationMode('modal');
	}

	function closeDonation() {
		if (document.getElementById(donationPanelId)?.contains(document.activeElement)) {
			donateButtonRef.current?.focus();
		}
		setDonationMode(null);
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
							onClick={openDonation}
							aria-label="donate"
							aria-haspopup="dialog"
							title="donate"
						>
							<HeartIcon class="size-5" />
						</button>
						<button
							type="button"
							class={iconButton}
							onClick={() => {
								setDonationMode(null);
								setSettingsOpen(true);
							}}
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
