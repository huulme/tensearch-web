import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { CloseIcon } from './Icons';

type ModalProps = {
	open: boolean;
	onClose: () => void;
	dismissOnBackdropOrEscape?: boolean;
	title: string;
	children: ComponentChildren;
	footer?: ComponentChildren;
};

export function Modal({ open, onClose, dismissOnBackdropOrEscape = true, title, children, footer }: ModalProps) {
	const dialogRef = useRef<HTMLDialogElement>(null);

	useLayoutEffect(() => {
		const dialog = dialogRef.current;
		if (!open || !dialog) return;
		const overflow = document.body.style.overflow;
		const trigger = document.activeElement;
		// A modal dialog makes the rest of the document inert for keyboard
		// navigation and assistive technology until it closes.
		dialog.showModal();
		document.body.style.overflow = 'hidden';
		return () => {
			dialog.close();
			document.body.style.overflow = overflow;
			// Preact can detach the dialog before the browser restores focus.
			if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
		};
	}, [open]);

	if (!open) return null;

	return (
		<dialog
			ref={dialogRef}
			aria-label={title}
			class="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none items-end justify-center bg-transparent p-4 text-ink outline-none backdrop:bg-overlay backdrop:backdrop-blur-sm open:flex motion-safe:animate-fade-in sm:items-center"
			onCancel={e => {
				e.preventDefault();
				if (dismissOnBackdropOrEscape) onClose();
			}}
			onClick={e => {
				if (dismissOnBackdropOrEscape && e.target === e.currentTarget) onClose();
			}}
		>
			<div class="max-h-full w-full max-w-md overflow-y-auto rounded-2xl border border-line bg-surface motion-safe:animate-dialog-in">
				<div class="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
					<h2 class="text-lg font-semibold text-ink">{title}</h2>
					<button
						type="button"
						onClick={onClose}
						aria-label="close"
						class="grid size-8 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-surface-hover hover:text-ink"
					>
						<CloseIcon class="size-5" />
					</button>
				</div>
				<div class="px-5 py-4 text-muted">{children}</div>
				{footer && <div class="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
			</div>
		</dialog>
	);
}

