export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'tensearch:theme';

export function getThemePreference(): ThemePreference {
	if (typeof window === 'undefined') return 'system';
	try {
		const stored = localStorage.getItem(STORAGE_KEY);
		if (stored === 'light' || stored === 'dark') return stored;
	} catch {
		// storage unavailable
	}
	return 'system';
}

export function applyTheme(pref: ThemePreference) {
	const root = document.documentElement;
	if (pref === 'system') root.removeAttribute('data-theme');
	else root.setAttribute('data-theme', pref);
}

export function setThemePreference(pref: ThemePreference) {
	try {
		if (pref === 'system') localStorage.removeItem(STORAGE_KEY);
		else localStorage.setItem(STORAGE_KEY, pref);
	} catch {
		// storage unavailable
	}
	applyTheme(pref);
}
