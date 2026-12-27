import renderToString from 'preact-render-to-string';
import snapshot from 'virtual:catalog-snapshot';
import { App } from './App';
import { serializePageData } from './catalog';
import { headTags, pageMetadata } from './seo';
import { apiOrigin } from './sources';

export function prerender({ url }: { url: string }) {
	const path = url.replace(/\/+$/, '') || '/';
	const data = snapshot[url];
	const page = pageMetadata(path, undefined, data);
	const tags = headTags(page);
	if (data?.game) {
		tags.push({ type: 'link', props: { rel: 'preconnect', href: apiOrigin, crossorigin: 'anonymous' } });
	}
	if (path === '/') {
		tags.push({
			type: 'meta',
			props: {
				name: 'google-site-verification',
				content: '_sZl7Ge7k2ZVNmTlj8AJNH_fvBRuHCGxglsZWs-kH_Y',
			},
		});
	}
	if (data) {
		tags.push({
			type: 'script',
			props: { id: 'catalog-page-data', type: 'application/json' },
			children: serializePageData(data),
		});
	}
	return {
		html: path === '/lookup' ? '' : renderToString(<><App pageData={data} /><template data-prerendered-path={path} /></>),
		head: { title: page.title, elements: new Set(tags) },
	};
}
