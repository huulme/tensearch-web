import { useEffect } from 'preact/hooks';
import { CloseIcon, HeartIcon } from './Icons';
import { Modal } from './Modal';
import { buttonGhost, buttonPrimary } from './ui';

export const donationPanelId = 'donation-panel';
export const donationRequestEvent = 'tensearch:donate-request';
export type DonationMode = 'prompt' | 'modal';

type DonateProps = {
	mode: DonationMode | null;
	onClose: () => void;
};

export function Donate({ mode, onClose }: DonateProps) {
	// Escape dismisses the non-modal prompt unless a modal dialog is already handling it.
	useEffect(() => {
		if (mode !== 'prompt') return;
		function onKeyDown(e: KeyboardEvent) {
			if (e.key === 'Escape' && !document.querySelector('dialog[open]')) onClose();
		}
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, [mode, onClose]);

	if (!mode) return null;

	const title = 'support tensearch';
	const message = (
		<>
			tensearch is free software maintained entirely by{' '}
			<a class="text-accent-text underline underline-offset-2 hover:no-underline" href="https://hulme.rocks/" target="_blank" rel="noreferrer">
				one 15-year-old developer
			</a>{' '}
			running at a loss. if you have found it helpful in any way, please consider donating to cover the (currently)
			small hosting cost and my personal expenses.
		</>
	);
	const actions = (
		<>
			<button type="button" class={buttonGhost} onClick={onClose}>
				maybe later
			</button>
			<a href="https://ko-fi.com/hulme" target="_blank" rel="noreferrer" class={buttonPrimary}>
				<HeartIcon class="size-4" />
				donate on ko-fi
			</a>
		</>
	);

	if (mode === 'modal') {
		return (
			<Modal open onClose={onClose} title={title} footer={actions}>
				<p class="leading-relaxed">{message}</p>
			</Modal>
		);
	}

	return (
		<aside
			id={donationPanelId}
			role="dialog"
			aria-labelledby="donation-panel-title"
			class="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-line-strong bg-surface p-4 motion-safe:animate-rise sm:bottom-6 sm:left-6 sm:right-auto sm:w-96"
		>
			<div class="flex items-center justify-between gap-3">
				<h2 id="donation-panel-title" class="font-semibold text-ink">{title}</h2>
				<button
					type="button"
					onClick={onClose}
					aria-label="dismiss donation prompt"
					class="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-surface-hover hover:text-ink"
				>
					<CloseIcon class="size-5" />
				</button>
			</div>
			<p class="mt-1 text-sm leading-relaxed text-muted">{message}</p>
			<div class="mt-3 flex flex-wrap justify-end gap-2">{actions}</div>
		</aside>
	);
}
