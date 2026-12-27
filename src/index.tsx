import { hydrate, render } from 'preact';
import { App } from './App';
import type { CatalogPageData } from './catalog';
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

function readPageData(): CatalogPageData | undefined {
	const data = document.getElementById('catalog-page-data')?.textContent;
	if (data) return JSON.parse(data);

	// Reuse the prerendered links on hydration and when returning from search.
	const directory = document.getElementById('catalog-directory');
	if (directory) return { directory: { html: directory.innerHTML } };
}

const root = document.getElementById('app');
if (root && hasValidPath(location.pathname)) {
	const path = location.pathname.replace(/\/+$/, '') || '/';
	const prerenderedPath = root.querySelector('template[data-prerendered-path]')?.getAttribute('data-prerendered-path');
	const app = <App pageData={readPageData()} />;
	if (prerenderedPath === path) {
		hydrate(app, root);
	} else {
		root.replaceChildren();
		render(app, root);
	}
}
