import type { SearchGame } from './catalog';

const aliases = new Map(Object.entries({
	botw: 'breath of the wild',
	totk: 'tears of the kingdom',
	acnh: 'animal crossing new horizons',
	mk8: 'mario kart 8',
	mk8d: 'mario kart 8 deluxe',
	ssbu: 'super smash bros ultimate',
	smo: 'super mario odyssey',
	smbw: 'super mario bros wonder',
	sm3dw: 'super mario 3d world',
	pla: 'pokemon legends arceus',
}));

function normalize(value: string) {
	return value.normalize('NFD').toLowerCase()
		.replace(/[\p{M}™®©'’]/gu, '')
		.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

// Derived data shares the lifetime of the downloaded catalog.
type Index = { names: string[]; joined?: string[] };
const indexes = new WeakMap<readonly SearchGame[], Index>();

function rank(games: readonly SearchGame[], names: string[], query: string, fragment?: string) {
	const terms = query.split(' ');
	const hits: { game: SearchGame; score: number; length: number }[] = [];
	for (const [i, game] of games.entries()) {
		const name = names[i]!;
		let score: number;
		if (name === query) score = 0;
		else if (fragment && game.titleId.startsWith(fragment)) score = 1;
		else if (name.startsWith(query + ' ')) score = 2;
		else if (name.startsWith(query)) score = 3;
		else if (name.includes(' ' + query)) score = 4;
		else if (terms.every(term => name.startsWith(term) || name.includes(' ' + term))) score = 5;
		else if (terms.every(term => name.includes(term) && !/^\d+$/.test(term))) score = 6;
		else if (fragment && fragment.length >= 6 && game.titleId.includes(fragment)) score = 7;
		else continue;
		hits.push({ game, score, length: name.length });
	}
	// Shorter names break ties (e.g. the game before its transfer tool).
	// The original alphabetical catalog order is stable within ties.
	return hits.sort((a, b) => a.score - b.score || a.length - b.length).map(hit => hit.game);
}

// One insertion, deletion, substitution or adjacent transposition.
function near(a: string, b: string) {
	if (Math.abs(a.length - b.length) > 1) return false;
	let i = 0;
	while (i < a.length && a[i] === b[i]) i++;
	if (a.length !== b.length) {
		return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
	}
	return a.slice(i + 1) === b.slice(i + 1) ||
		(a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

export type Matches = {
	items: SearchGame[];
	correction?: string;
	suggestions?: string[];
	fragment?: string;
};

export function findGames(games: readonly SearchGame[], value: string): Matches {
	const query = normalize(value);
	if (!query) return { items: [] };
	if (/^[a-f0-9]{16}$/.test(query)) {
		const id = query.toUpperCase();
		return { items: games.filter(game => game.titleId === id) };
	}
	let index = indexes.get(games);
	if (!index) {
		index = { names: games.map(game => normalize(game.name)) };
		indexes.set(games, index);
	}
	const fragment = /^[a-f0-9]{4,15}$/.test(query) && (query.length >= 6 || /\d/.test(query)) ? query.toUpperCase() : undefined;
	const terms = query.split(' ');
	const expanded = terms.map(term => aliases.get(term) ?? term).join(' ');
	const items = rank(games, index.names, query, fragment);
	if (expanded !== query) {
		const related = rank(games, index.names, expanded);
		// Keep literal matches reachable when an abbreviation is also a prefix.
		if (related.length) return { items: [...new Set([...related, ...items])] };
	}
	if (items.length || fragment || terms.length > 6) return { items, fragment };

	// A missing space or hyphen should still find MarioKart and Pokémon Legends Z-A.
	const joined = terms.join('');
	if (joined.length >= 4) {
		index.joined ??= index.names.map(name => name.replace(/ /g, ''));
		const joinedHits = rank(games, index.joined, joined);
		if (joinedHits.length) return { items: joinedHits };
	}

	// Only correct a word when the rest of the query matches the same title.
	// A valid word can still be a typo in context (e.g. “mario cart”).
	const suggestions = new Set<string>();
	const corrections = new Map<string, number>();
	for (const name of index.names) {
		const missing = terms.filter(term => !name.includes(term));
		if (missing.length !== 1) continue;
		const term = missing[0]!;
		for (const other of terms) {
			if (other !== term && other.length >= 3) suggestions.add(other);
		}
		if (aliases.has(term) || !/^\p{L}{4,32}$/u.test(term)) continue;
		for (const word of name.split(' ')) {
			if (word.length < 4 || !near(term, word)) continue;
			const correction = terms.map(t => t === term ? word : t).join(' ');
			corrections.set(correction, (corrections.get(correction) ?? 0) + 1);
		}
	}
	const correction = [...corrections].sort((a, b) => b[1] - a[1])[0]?.[0];
	if (correction) return { items: rank(games, index.names, correction), correction };
	return { items, suggestions: [...suggestions].slice(0, 3) };
}

export function searchGames(games: readonly SearchGame[], query: string) {
	return findGames(games, query).items;
}
