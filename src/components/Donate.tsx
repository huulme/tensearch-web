import { HeartIcon } from './Icons';
import { Modal } from './Modal';
import { buttonGhost, buttonPrimary } from './ui';

type DonateProps = {
	open: boolean;
	onClose: () => void;
};

export function Donate({ open, onClose }: DonateProps) {
	return (
		<Modal
			open={open}
			onClose={onClose}
			title="support tensearch"
			footer={
				<>
					<button type="button" class={buttonGhost} onClick={onClose}>
						maybe later
					</button>
					<a href="https://ko-fi.com/hulme" target="_blank" rel="noreferrer" class={buttonPrimary} onClick={onClose}>
						<HeartIcon class="size-4" />
						donate on ko-fi
					</a>
				</>
			}
		>
			<p class="leading-relaxed">
				tensearch is free software maintained entirely by{' '}
				<a class="text-accent-text underline underline-offset-2 hover:no-underline" href="https://hulme.rocks/" target="_blank" rel="noreferrer">
					one 15-year-old developer
				</a>{' '}
				running at a loss. if you have found it helpful in any way, please consider donating to cover the (currently)
				small hosting cost and my personal expenses.
			</p>
		</Modal>
	);
}
