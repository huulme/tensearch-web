declare module 'virtual:catalog-snapshot' {
	const snapshot: Record<string, import('./catalog').CatalogPageData>;
	export default snapshot;
}
