import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import preact from '@preact/preset-vite';
import { fileURLToPath } from 'node:url';
import { indexablePaths, siteOrigin } from './src/seo';

export default defineConfig({
	plugins: [
		tailwindcss(),
		preact({
			prerender: {
				enabled: true,
				renderTarget: '#app',
				prerenderScript: fileURLToPath(new URL('./src/prerender.tsx', import.meta.url)),
				additionalPrerenderRoutes: [...indexablePaths.slice(1), '/404.html', '/lookup'],
				previewMiddlewareEnabled: true,
				previewMiddlewareFallback: '/lookup',
			},
		}),
		{
			name: 'sitemap',
			apply: 'build',
			generateBundle() {
				const urls = indexablePaths.map((path) => `	<url><loc>${siteOrigin}${path}</loc></url>`).join('\n');
				this.emitFile({
					type: 'asset',
					fileName: 'sitemap.xml',
					source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
				});
			},
		},
	],
});
