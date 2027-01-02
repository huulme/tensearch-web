import assert from 'node:assert/strict';
import { test } from 'node:test';
import { popularGameIds } from '../scripts/popularity.ts';

test('popular game IDs aggregate both URL spellings and rank by visitors', () => {
	const a = '0100F2C0115B6000';
	const b = '0100152000022000';
	const c = '01007EF00011E000';
	assert.deepEqual(popularGameIds([
		{ path: '/', visitors: 23_769 },
		{ path: `/game/${b}`, visitors: 996 },
		{ path: `/game/${a}/`, visitors: 600 },
		{ path: `/game/${a}`, visitors: 500 },
		{ path: `/game/${c.toLowerCase()}/`, visitors: 100 },
		{ path: '/search/mario', visitors: 4_369 },
		{ path: '/game/not-an-id/', visitors: 99_999 },
		{ path: `/game/${c}/extra`, visitors: 99_999 },
	]), [a, b, c]);
});
