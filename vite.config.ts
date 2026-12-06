import { defineConfig, normalizePath, type UserConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import preact from '@preact/preset-vite';
import { fileURLToPath } from 'node:url';
import { siteOrigin } from './src/seo';
import { buildCatalog } from './scripts/catalog';

const prerenderScript = fileURLToPath(new URL('./src/prerender.tsx', import.meta.url));
const snapshotModule = 'virtual:catalog-snapshot';

export default defineConfig(async ({ command }): Promise<UserConfig> => {
	const snapshot = command === 'build' ? await buildCatalog(process.env.CATALOG_OFFLINE === '1') : {};
	const paths = Object.keys(snapshot);

	return {
		logLevel: command === 'build' ? 'warn' : 'info',
		build: { reportCompressedSize: false },
		plugins: [
			tailwindcss(),
			preact({
				prerender: {
					enabled: true,
					renderTarget: '#app',
					prerenderScript,
					additionalPrerenderRoutes: [...paths, '/404.html', '/lookup'],
					previewMiddlewareEnabled: true,
					previewMiddlewareFallback: '/lookup',
				},
			}),
			{
				name: 'catalog-snapshot',
				apply: 'build',
				resolveId(id) {
					if (id === snapshotModule) return `\0${id}`;
				},
				load(id) {
					if (id === `\0${snapshotModule}`) return `export default ${JSON.stringify(snapshot)};`;
				},
				generateBundle: {
					order: 'post',
					handler(_options, bundle) {
						for (const [filename, output] of Object.entries(bundle)) {
							if (output.type === 'chunk' && output.facadeModuleId === normalizePath(prerenderScript)) delete bundle[filename];
						}
						const urls = ['/', ...paths].map(path => `\t<url><loc>${siteOrigin}${path}</loc></url>`).join('\n');
						this.emitFile({
							type: 'asset',
							fileName: 'sitemap.xml',
							source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
						});
					},
				},
			},
		],
	};
});
