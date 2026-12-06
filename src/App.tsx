import { useEffect } from 'preact/hooks';
import { LocationProvider, Router, Route, useLocation } from 'preact-iso';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { Home } from './pages/Home';
import { Search } from './pages/Search';
import { Catalog } from './pages/Catalog';
import { Game } from './pages/Game';
import { NotFound } from './pages/_404';
import { pageMetadata, updatePageHead } from './seo';
import type { CatalogPageData } from './catalog';
import { CatalogData } from './catalog-data';

function PageHead({ pageData }: { pageData?: CatalogPageData }) {
	const { path, query } = useLocation();
	const searchQuery = path === '/search' ? query.q : path.startsWith('/search/') ? decodeURIComponent(path.slice(8)) : undefined;

	useEffect(() => updatePageHead(pageMetadata(path, searchQuery, pageData)), [path, searchQuery, pageData]);

	return null;
}

export function App({ pageData }: { pageData?: CatalogPageData }) {
	return (
		<LocationProvider>
			<CatalogData.Provider value={pageData}>
				<PageHead pageData={pageData} />
				<Header />
				<main class="mx-auto w-full max-w-6xl flex-1 px-4">
					<Router onRouteChange={() => window.scrollTo(0, 0)}>
						<Route path="/" component={Home} />
						<Route path="/games" component={Catalog} />
						<Route path="/games/page/:page" component={Catalog} />
						<Route path="/search/:q?" component={Search} />
						<Route path="/game/:q?" component={Game} />
						<Route default component={NotFound} />
					</Router>
				</main>
				<Footer />
			</CatalogData.Provider>
		</LocationProvider>
	);
}
