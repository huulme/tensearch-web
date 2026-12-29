import { useState } from 'preact/hooks';
import { getThemePreference, setThemePreference, type ThemePreference } from '../theme';
import { DesktopIcon, MoonIcon, SunIcon } from './Icons';
import { Modal } from './Modal';
import { buttonPrimary } from './ui';

type SettingsProps = {
	open: boolean;
	onClose: () => void;
};

const THEMES: { value: ThemePreference; label: string; Icon: typeof SunIcon }[] = [
	{ value: 'system', label: 'system', Icon: DesktopIcon },
	{ value: 'light', label: 'light', Icon: SunIcon },
	{ value: 'dark', label: 'dark', Icon: MoonIcon },
];

export function Settings({ open, onClose }: SettingsProps) {
	const [theme, setTheme] = useState<ThemePreference>(getThemePreference);

	function choose(value: ThemePreference) {
		setTheme(value);
		setThemePreference(value);
	}

	return (
		<Modal
			open={open}
			onClose={onClose}
			title="settings"
			footer={
				<button type="button" class={buttonPrimary} onClick={onClose}>
					done
				</button>
			}
		>
			<fieldset>
				<legend class="mb-2 text-sm font-medium text-ink">theme</legend>
				<div class="grid grid-cols-3 gap-2">
					{THEMES.map(({ value, label, Icon }) => {
						const active = theme === value;
						return (
							<label
								key={value}
								class={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border-2 px-3 py-3 text-sm font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-text ${
									active
										? 'border-accent bg-accent/15 text-ink'
										: 'border-line text-muted hover:border-line-strong hover:text-ink'
								}`}
							>
								<input type="radio" name="theme" class="sr-only" value={value} checked={active} onChange={() => choose(value)} />
								<Icon class="size-5" />
								{label}
							</label>
						);
					})}
				</div>
			</fieldset>
			<p class="mt-4 text-xs">more settings coming soon.</p>
		</Modal>
	);
}
