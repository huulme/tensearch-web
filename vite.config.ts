import { defineConfig, normalizePath, type UserConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import preact from '@preact/preset-vite';
import { createHash } from 'node:crypto';
import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	catalogPath, fallbackGamesPath, gamePath, searchIconsPath, searchIndexPath, serializePageData, type CatalogPageData,
} from './src/catalog';
import { catalogPagePath } from './src/catalog-data';
import { siteOrigin } from './src/seo';
import { fallbackAsset, loadCatalog, prerenderOrder, searchAssets } from './scripts/catalog';
import { loadPopularGameIds } from './scripts/popularity';

const prerenderScript = fileURLToPath(new URL('./src/prerender.tsx', import.meta.url));
const snapshotModule = 'virtual:catalog-snapshot';
// Cloudflare Pages allows 20,000 files per deployment. The remaining budget
// covers the directory, shell, assets, metadata and the on-demand game data.
const maxPrerenderedGames = 19_950;

export default defineConfig(async ({ command, isPreview }): Promise<UserConfig> => {
	const catalog = isPreview ? undefined : await loadCatalog();
	const pages = catalog?.pages ?? {};
	// Most-visited game pages from Plausible are prerendered first, then the
	// rest alphabetically. Games beyond the budget are rendered on demand.
	const order = catalog ? prerenderOrder(catalog.index, await loadPopularGameIds()) : [];
	const prerendered = new Set(order.slice(0, maxPrerenderedGames));
	const onDemand = catalog ? catalog.index.map(game => game.titleId).filter(id => !prerendered.has(id)) : [];
	// The dev server renders every game from the snapshot; builds only embed the selected pages.
	const snapshot: Record<string, CatalogPageData> = {};
	if (catalog && command === 'serve') Object.assign(snapshot, pages);
	if (catalog && command !== 'serve') {
		if (pages[catalogPath]) snapshot[catalogPath] = pages[catalogPath]!;
		for (const id of prerendered) {
			const page = pages[gamePath(id)];
			if (page) snapshot[gamePath(id)] = page;
		}
	}
	const assets = searchAssets(catalog?.index ?? []);
	const version = (json: string) => JSON.stringify(createHash('sha256').update(json).digest('hex').slice(0, 16));
	const paths = Object.keys(snapshot);
	if (catalog) console.log(`TitleDB: ${catalog.index.length} games. Prerendering ${prerendered.size} game pages; ${onDemand.length} rendered on demand.`);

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
						if (catalog) {
							this.emitFile({ type: 'asset', fileName: fallbackGamesPath.slice(1), source: fallbackAsset(pages, onDemand) });
						}
						const urls = ['/', ...Object.keys(pages)].map(path => `\t<url><loc>${siteOrigin}${path}</loc></url>`).join('\n');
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
					if (files > 20_000) this.error('Build exceeds the Cloudflare Pages 20,000-file free plan limit.');
				},
			},
		],
	};
});
