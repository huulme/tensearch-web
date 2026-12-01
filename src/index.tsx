import { render } from 'preact';
import { LocationProvider, Router, Route } from 'preact-iso';
import { Header } from './components/Header.jsx';
import { Footer } from './components/Footer.js';
import { Home } from './pages/Home.js';
import { Search } from './pages/Search.js';
import { Game } from './pages/Game.js';
import { NotFound } from './pages/_404.jsx';
import { applyTheme, getThemePreference } from './theme';
import './global.css';

applyTheme(getThemePreference());

export function App() {
	return (
		<LocationProvider>
			<Header />
			<main class="mx-auto w-full max-w-6xl flex-1 px-4">
				<Router onRouteChange={() => window.scrollTo(0, 0)}>
					<Route path="/" component={Home} />
					<Route path="/search/:q?" component={Search} />
					<Route path="/game/:q?" component={Game} />
					<Route default component={NotFound} />
				</Router>
			</main>
			<Footer />
		</LocationProvider>
	);
}

const root = document.getElementById('app');
if (root) render(<App />, root);
