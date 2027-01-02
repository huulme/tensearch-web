import { useLayoutEffect, useState } from 'preact/hooks';
import { LocationProvider, Router, Route, useLocation } from 'preact-iso';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { WarningIcon } from './components/Icons';
import { buttonPrimary, Status } from './components/ui';
import { Home } from './pages/Home';
import { Search } from './pages/Search';
import { Catalog } from './pages/Catalog';
import { Game } from './pages/Game';
import { NotFound } from './pages/_404';
import { pageMetadata, updatePageHead } from './seo';
import type { CatalogPageData } from './catalog';
import { CatalogData, catalogPagePath, fetchCatalogPage } from './catalog-data';

function usePage(initialData?: CatalogPageData) {
	const destination = useLocation();
	const [page, setPage] = useState({ location: destination, data: initialData, failed: false });
	const [retrying, setRetrying] = useState(false);
	const loading = page.location !== destination || retrying;
	const [cache] = useState(() => {
		const pages = new Map<string, CatalogPageData | undefined>();
		// The first document is already available, including on direct visits to a 404.
		const url = catalogPagePath(destination.path);
		if (url) pages.set(url, initialData);
		return pages;
	});

	useLayoutEffect(() => {
		if (!loading) return;
		const url = catalogPagePath(destination.path);
		function show(data?: CatalogPageData, failed = false) {
			setPage({ location: destination, data, failed });
			setRetrying(false);
		}
		if (!url || cache.has(url)) {
			show(url ? cache.get(url) : undefined);
			return;
		}

		const controller = new AbortController();
		const timer = window.setTimeout(() => {
			controller.abort();
			show(undefined, true);
		}, 20_000);
		fetchCatalogPage(url, controller.signal)
			.then(data => {
				if (controller.signal.aborted) return;
				cache.set(url, data);
				show(data);
			})
			.catch(() => {
				if (!controller.signal.aborted) show(undefined, true);
			})
			.finally(() => window.clearTimeout(timer));
		return () => {
			window.clearTimeout(timer);
			controller.abort();
		};
	}, [destination, loading, cache]);

	return { page, loading, retry: () => setRetrying(true) };
}

function Site({ initialData }: { initialData?: CatalogPageData }) {
	const { page, loading, retry } = usePage(initialData);
	useLayoutEffect(() => {
		const { path, query } = page.location;
		const searchQuery = path === '/search' ? query.q : path.startsWith('/search/') ? decodeURIComponent(path.slice(8)) : undefined;
		updatePageHead(page.failed ? {
			title: 'Couldn’t load page | tensearch',
			description: 'The requested page could not be loaded.',
		} : pageMetadata(path, searchQuery, page.data));
	}, [page]);

	// Give the header and router the same location until the destination's data is ready.
	return (
		<LocationProvider.ctx.Provider value={page.location}>
			<CatalogData.Provider value={page.data}>
				<a href="#main"
					class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-4 focus:z-50 focus:rounded-lg focus:border focus:border-line-strong focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink">
					skip to content
				</a>
				<Header />
				<main id="main" tabIndex={-1} class="mx-auto w-full max-w-6xl flex-1 px-4 outline-none" aria-busy={loading}>
					{page.failed ? (
						<Status icon={<WarningIcon class="size-7" />} title="couldn’t load this page">
							<button type="button" disabled={loading} class={buttonPrimary} onClick={retry}>try again</button>
						</Status>
					) : (
						<Router>
							<Route path="/" component={Home} />
							<Route path="/games" component={Catalog} />
							<Route path="/search/:q?" component={Search} />
							<Route path="/game/:q?" component={Game} />
							<Route default component={NotFound} />
						</Router>
					)}
				</main>
				<Footer />
			</CatalogData.Provider>
		</LocationProvider.ctx.Provider>
	);
}

export function App({ pageData }: { pageData?: CatalogPageData }) {
	return (
		<LocationProvider>
			<Site initialData={pageData} />
		</LocationProvider>
	);
}
