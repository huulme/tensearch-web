import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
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
	const panelRef = useRef<HTMLDivElement>(null);
	const closeRef = useRef(onClose);
	closeRef.current = onClose;

	useEffect(() => {
		if (!open) return;
		const previous = document.activeElement as HTMLElement | null;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') closeRef.current();
		};
		if (dismissOnBackdropOrEscape) document.addEventListener('keydown', onKey);
		document.body.style.overflow = 'hidden';
		panelRef.current?.focus();
		return () => {
			document.removeEventListener('keydown', onKey);
			document.body.style.overflow = '';
			previous?.focus?.();
		};
	}, [open, dismissOnBackdropOrEscape]);

	if (!open) return null;

	return (
		<div
			class="fixed inset-0 z-50 flex items-end justify-center bg-overlay p-4 backdrop-blur-sm motion-safe:animate-fade-in sm:items-center"
			onClick={dismissOnBackdropOrEscape ? onClose : undefined}
		>
			<div
				ref={panelRef}
				role="dialog"
				aria-modal="true"
				aria-label={title}
				tabIndex={-1}
				class="w-full max-w-md rounded-2xl border border-line bg-surface outline-none motion-safe:animate-dialog-in"
				onClick={(e) => e.stopPropagation()}
			>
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
				{footer && <div class="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
			</div>
		</div>
	);
}

