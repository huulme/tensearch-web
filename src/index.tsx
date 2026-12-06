import { hydrate, render } from 'preact';
import { App } from './App';
import { applyTheme, getThemePreference } from './theme';
import './global.css';

applyTheme(getThemePreference());

// Leave the static 404 intact when the router cannot decode a malformed URL.
function hasValidPath(path: string) {
	try {
		decodeURI(path);
		return true;
	} catch {
		return false;
	}
}

const root = document.getElementById('app');
if (root && hasValidPath(location.pathname)) {
	const path = location.pathname.replace(/\/+$/, '') || '/';
	const prerenderedPath = root.querySelector('template[data-prerendered-path]')?.getAttribute('data-prerendered-path');
	if (prerenderedPath === path) {
		const data = document.getElementById('catalog-page-data')?.textContent;
		hydrate(<App pageData={data ? JSON.parse(data) : undefined} />, root);
	} else {
		root.replaceChildren();
		render(<App />, root);
	}
}
