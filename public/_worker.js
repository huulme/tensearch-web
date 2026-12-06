export default {
	/**
	 * Static assets serve the prerendered pages and the real 404.
	 * The lookup shell handles interactive routes without a static page.
	 * @param {Request} request
	 * @param {{ ASSETS: { fetch: (request: Request) => Promise<Response> } }} env
	 */
	async fetch(request, env) {
		const url = new URL(request.url);
		const path = url.pathname;
		const game = /^\/game\/([a-f0-9]{16})\/?$/.exec(path.toLowerCase());
		const search = /^\/search(?:\/([^/]+))?\/?$/.exec(path);
		const lookup = () => env.ASSETS.fetch(new Request(new URL('/lookup/', url), request));
		const noindexLookup = async () => {
			const asset = await lookup();
			const response = new Response(asset.body, asset);
			response.headers.set('X-Robots-Tag', 'noindex, follow');
			return response;
		};

		if (search) {
			let query;
			try {
				query = search[1] ? decodeURIComponent(search[1]) : url.searchParams.get('q')?.trim();
			} catch {
				return env.ASSETS.fetch(request);
			}
			if (query && /^[a-f0-9]{16}$/i.test(query)) {
				return Response.redirect(new URL(`/game/${query.toUpperCase()}/`, url), 308);
			}
			return noindexLookup();
		}

		if (game) {
			const canonicalPath = `/game/${game[1].toUpperCase()}/`;
			if (path !== canonicalPath) {
				url.pathname = canonicalPath;
				return Response.redirect(url, 308);
			}
			const response = await env.ASSETS.fetch(request);
			return response.status === 404 ? lookup() : response;
		}

		if (path === '/game' || path === '/game/' || path === '/lookup/' || path === '/lookup') return noindexLookup();
		return env.ASSETS.fetch(request);
	},
};
