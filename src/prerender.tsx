import renderToString from 'preact-render-to-string';
import { App } from './App';
import { headTags, pageMetadata } from './seo';

export function prerender({ url }: { url: string }) {
	const path = url.replace(/\/+$/, '') || '/';
	const page = pageMetadata(path);
	return {
		html: path === '/lookup' ? '' : renderToString(<><App /><template data-prerendered-path={path} /></>),
		head: { title: page.title, elements: new Set(headTags(page)) },
	};
}
