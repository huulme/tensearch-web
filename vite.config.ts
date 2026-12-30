import { defineConfig, normalizePath, type UserConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import preact from '@preact/preset-vite';
import { createHash } from 'node:crypto';
import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalogPath, searchIconsPath, searchIndexPath, serializePageData } from './src/catalog';
import { catalogPagePath } from './src/catalog-data';
import { siteOrigin } from './src/seo';
import { loadCatalog, searchAssets } from './scripts/catalog';

const prerenderScript = fileURLToPath(new URL('./src/prerender.tsx', import.meta.url));
const snapshotModule = 'virtual:catalog-snapshot';

export default defineConfig(async ({ command, isPreview }): Promise<UserConfig> => {
	const catalog = isPreview ? undefined : await loadCatalog();
	const snapshot = catalog?.pages ?? {};
	const assets = searchAssets(catalog?.index ?? []);
	const version = (json: string) => JSON.stringify(createHash('sha256').update(json).digest('hex').slice(0, 16));
	const paths = Object.keys(snapshot);
	if (catalog) console.log(`TitleDB: ${catalog.index.length} games.`);

	return {
		define: {
			'import.meta.env.VITE_INDEX_VERSION': version(assets[searchIndexPath]),
			'import.meta.env.VITE_ICONS_VERSION': version(assets[searchIconsPath]),
		},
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
				name: 'catalog-dev',
				apply: 'serve',
				configureServer(server) {
					for (const [path, json] of Object.entries(assets)) {
						server.middlewares.use(path, (_req, res) => {
							res.setHeader('Content-Type', 'application/json');
							res.end(json);
						});
					}
				},
				transformIndexHtml(_html, ctx) {
					const path = catalogPagePath(new URL(ctx.originalUrl ?? ctx.path, siteOrigin).pathname);
					const data = path && snapshot[path];
					if (data) return [{
						tag: 'script',
						attrs: { id: 'catalog-page-data', type: 'application/json' },
						children: serializePageData(data),
					}];
				},
			},
			{
				name: 'catalog-snapshot',
				apply: 'build',
				resolveId(id) {
					if (id === snapshotModule) return `\0${id}`;
				},
				load(id) {
					// Keep the full snapshot out of Rollup's syntax tree and the browser bundle.
					if (id === `\0${snapshotModule}`) return `export default JSON.parse(${JSON.stringify(JSON.stringify(snapshot))});`;
				},
				generateBundle: {
					order: 'post',
					handler(_options, bundle) {
						for (const [filename, output] of Object.entries(bundle)) {
							if (output.type === 'chunk' && output.facadeModuleId === normalizePath(prerenderScript)) delete bundle[filename];
						}
						for (const [path, source] of Object.entries(assets)) {
							this.emitFile({ type: 'asset', fileName: path.slice(1), source });
						}
						const urls = ['/', ...paths].map(path => `\t<url><loc>${siteOrigin}${path}</loc></url>`).join('\n');
						this.emitFile({
							type: 'asset',
							fileName: 'sitemap.xml',
							source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
						});
					},
				},
				async writeBundle({ dir }) {
					if (!dir) return;
					const { size } = await stat(join(dir, catalogPath, 'index.html'));
					console.log(`Catalog HTML: ${size} bytes uncompressed.`);
					if (size > 2_000_000) this.error('Catalog HTML exceeds Googlebot’s 2 MB crawl limit.');
					const entries = await readdir(dir, { recursive: true, withFileTypes: true });
					const files = entries.filter(entry => entry.isFile()).length;
					console.log(`Build output: ${files} files (Cloudflare Pages free plan: 20,000).`);
					if (files > 20_000) this.warn('Build exceeds the Cloudflare Pages free plan file limit.');
				},
			},
		],
	};
});
