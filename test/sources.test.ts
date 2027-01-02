import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	groupDownloads, lookupErrorMessage, lookupSources, LookupError, recentSources, rememberSources, updateVersions, type Sources,
} from '../src/sources.ts';

const titleId = '0100ABC000001000';
const title = 'Écho’s™ & Quest';
const headers = { 'Content-Type': 'application/x-ndjson; charset=utf-8' };
const first = { A: { base: [{ host: 'Écho', url: 'https://example.com/base' }] } };
const line = (hosts: Sources) => JSON.stringify({ titleId, hosts });

test('older versions compare numerically within their format, retaining all unclassified updates', () => {
	const versions = updateVersions(['v1.9.0', '1.10.0', 'v1.10.0', 'v65536', 'v131072', 'beta', null]
		.map((version, i) => ({ url: `https://example.com/file/${i}`, host: 'Files', version })));
	assert.deepEqual(versions.older.map(group => group.key), ['v65536', 'v1.9.0']);
	assert.deepEqual(versions.current.map(group => group.key).sort(), ['', 'beta', 'v1.10.0', 'v131072']);
	assert.equal(versions.current.find(group => group.key === 'v1.10.0')?.items.length, 2);
});

test('recent source results are short-lived, bounded and exclude private, empty and failed providers', t => {
	let now = 1_000;
	t.mock.method(Date, 'now', () => now);
	rememberSources(titleId, { ...first, notUltraNX: first.A, empty: {}, failed: { ...first.A, error: 'timeout' } });
	assert.deepEqual(recentSources(titleId), first);
	assert.deepEqual(recentSources('other'), {});
	now += 5 * 60_000;
	assert.deepEqual(recentSources(titleId), {});
	for (let i = 0; i <= 10; i++) rememberSources(`${i}`, first);
	assert.deepEqual(recentSources('0'), {});
	assert.deepEqual(recentSources('10'), first);
	rememberSources('10', {});
	assert.deepEqual(recentSources('10'), {});
});

test('Sakura DLC revisions share a row by ID even when their names differ', () => {
	const host = 'Sakura Shop';
	const groups = groupDownloads([
		{ host, dlcId: '010074F013263003', name: 'DLC Wave 3', version: 'v65536', url: '/wave3' },
		{ host, dlcId: '010074F013263004', name: 'DLC Wave 4', version: 'v65536', url: '/wave4' },
		{ host, dlcId: '010074F013263004', name: 'Wave 4', version: 'v131072', url: '/wave4-new' },
	]);
	assert.deepEqual(groups.map(group => group.name), ['DLC Wave 3', 'DLC Wave 4']);
	assert.deepEqual(groups[1]?.downloads, [
		{ url: '/wave4', label: 'download v65536' },
		{ url: '/wave4-new', label: 'download v131072' },
	]);
});

test('only explicit parts get part labels, in numeric order', () => {
	const groups = groupDownloads([
		{ host: 'Sakura Shop', url: '/a' },
		{ host: 'Sakura Shop', url: '/b' },
		{ host: 'Mega', url: '/two', part: 2 },
		{ host: 'Mega', url: '/one', part: 1 },
		{ host: 'Other', url: '/single', version: 'v720896' },
	]);
	assert.deepEqual(groups.map(group => group.downloads.map(file => file.label)), [
		['download 1', 'download 2'], ['part 1', 'part 2'], ['download'],
	]);
});

test('shows the first result while the stream is open and merges chunked UTF-8 records', async t => {
	const stream = new TransformStream<Uint8Array, Uint8Array>();
	const writer = stream.writable.getWriter();
	const controller = new AbortController();
	t.mock.method(globalThis, 'fetch', async (input: string, init: RequestInit) => {
		const url = new URL(input);
		assert.equal(url.pathname, '/search');
		assert.equal(url.searchParams.get('titleId'), titleId);
		assert.equal(url.searchParams.get('title'), 'echos quest');
		assert.equal(new Headers(init.headers).get('Accept'), 'application/x-ndjson');
		assert.equal(init.signal, controller.signal);
		return new Response(stream.readable, { headers });
	});
	const updates: Sources[] = [];
	let notify!: () => void;
	const ready = new Promise<void>(resolve => { notify = resolve; });
	const lookup = lookupSources(titleId, title, controller.signal, hosts => {
		updates.push(hosts);
		notify();
	});
	const encoder = new TextEncoder();
	const bytes = encoder.encode(line(first) + '\n');
	const split = bytes.indexOf(0xc3) + 1;
	await writer.write(bytes.slice(0, split));
	await writer.write(bytes.slice(split));
	await ready;
	assert.deepEqual(updates, [first]);

	const second = { B: { error: 'unavailable' } };
	const third = { C: { dlc: [] } };
	await writer.write(encoder.encode(`${line(second)}\n${line(third)}`));
	await writer.close();
	await lookup;
	assert.deepEqual(updates, [first, { ...first, ...second }, { ...first, ...second, ...third }]);
});

test('symbol-only titles still reach ID-based providers', async t => {
	t.mock.method(globalThis, 'fetch', async (input: string) => {
		const params = new URL(input).searchParams;
		assert.equal(params.get('titleId'), titleId);
		assert.equal(params.get('title'), titleId.toLowerCase());
		return Response.json({ titleId, hosts: first });
	});
	await lookupSources(titleId, '★', new AbortController().signal, () => {});
});

test('accepts the combined JSON response and reports API validation errors', async t => {
	const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ titleId, hosts: first }));
	const signal = new AbortController().signal;
	const updates: Sources[] = [];
	await lookupSources(titleId, title, signal, hosts => updates.push(hosts));
	fetch.mock.mockImplementation(async () => Response.json({ error: 'invalid title' }, { status: 400 }));
	await assert.rejects(lookupSources(titleId, title, signal, hosts => updates.push(hosts)), /invalid title/);
	assert.deepEqual(updates, [first]);
});

test('an invalid later record cannot replace valid results or mix in another title', async t => {
	const other = JSON.stringify({ titleId: '0100ABC000002000', hosts: { B: {} } });
	t.mock.method(globalThis, 'fetch', async () => new Response(`${line(first)}\n${other}\n`, { headers }));
	const updates: Sources[] = [];
	await assert.rejects(lookupSources(titleId, title, new AbortController().signal, hosts => updates.push(hosts)));
	assert.deepEqual(updates, [first]);
});

test('a stream ending on a valid line must still deliver every advertised provider', async t => {
	const streaming = { ...headers, 'X-Provider-Count': '2' };
	const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(`${line(first)}\n${line(first)}\n`, { headers: streaming }));
	const updates: Sources[] = [];
	const progress: string[] = [];
	const lookup = () => lookupSources(titleId, title, new AbortController().signal, (hosts, total) => {
		updates.push(hosts);
		progress.push(`${Object.keys(hosts).length}/${total}`);
	});
	await assert.rejects(lookup(), /ended early/);
	assert.deepEqual(updates.at(-1), first);
	const other = { B: { error: 'timeout' } };
	fetch.mock.mockImplementation(async () => new Response(`${line(first)}\n${line(other)}`, { headers: streaming }));
	await lookup();
	assert.deepEqual(updates.at(-1), { ...first, ...other });
	assert.deepEqual(progress, ['1/2', '1/2', '1/2', '2/2']);
});

test('aborting a lookup stops updates even for records in the same chunk', async t => {
	t.mock.method(globalThis, 'fetch', async () => new Response(`${line(first)}\n${line({ B: {} })}\n`, { headers }));
	const controller = new AbortController();
	const updates: Sources[] = [];
	await assert.rejects(lookupSources(titleId, title, controller.signal, hosts => {
		updates.push(hosts);
		controller.abort();
	}), { name: 'AbortError' });
	assert.deepEqual(updates, [first]);
});

test('malformed providers and unsafe URLs are isolated in both response formats', async t => {
	const valid = { url: 'https://example.com/file', host: null, part: 2 };
	const hosts = {
		...first,
		B: {
			link: 'javascript:void(0)',
			base: [null, valid, { ...valid, url: 'data:text/html,example' }, { ...valid, name: {} },
				{ ...valid, url: 'https://user:pass@example.com/' }, { ...valid, part: -1 }],
			dlc: 'invalid',
		},
		C: false,
		D: { base: [], notes: null, error: null },
	};
	const body = JSON.stringify({ titleId, hosts });
	const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(body));
	for (const stream of [false, true]) {
		if (stream) fetch.mock.mockImplementation(async () => new Response(`${body}\n`, { headers }));
		const updates: Sources[] = [];
		await lookupSources(titleId, title, new AbortController().signal, hosts => updates.push(hosts));
		assert.deepEqual(updates, [{
			...first,
			B: { base: [valid], dlc: [], error: 'some links were invalid' },
			C: { error: 'invalid source data' },
			D: { base: [], notes: null, error: null },
		}]);
	}
});

test('only specific API errors and an ended stream get their own visitor-facing message', async t => {
	assert.equal(lookupErrorMessage(new LookupError('Too many searches, please retry', true)), 'Too many searches, please retry');
	assert.equal(lookupErrorMessage(new LookupError('the source stream ended early')), 'The connection closed before all sources responded.');
	assert.equal(lookupErrorMessage(new LookupError('empty source response')), 'Couldn’t finish checking sources. Please try again.');
	assert.equal(lookupErrorMessage(new TypeError('Failed to fetch')), 'Couldn’t finish checking sources. Please try again.');
	const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ error: 'Too many searches, please retry' }, { status: 503 }));
	const error = await lookupSources(titleId, title, new AbortController().signal, () => {}).catch((reason: unknown) => reason);
	assert.ok(error instanceof LookupError && error.fromApi);
	assert.equal(lookupErrorMessage(error), 'Too many searches, please retry');
	fetch.mock.mockImplementation(async () => new Response('<h1>Gateway unavailable</h1>', { status: 502 }));
	const proxy = await lookupSources(titleId, title, new AbortController().signal, () => {}).catch((reason: unknown) => reason);
	assert.equal(lookupErrorMessage(proxy), 'Couldn’t finish checking sources. Please try again.');
});

test('empty responses and non-JSON proxy errors stay retryable', async t => {
	const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ titleId, hosts: {} }));
	const lookup = () => lookupSources(titleId, title, new AbortController().signal, () => assert.fail('unexpected update'));
	await assert.rejects(lookup(), /empty source response/);
	fetch.mock.mockImplementation(async () => new Response('<h1>Gateway unavailable</h1>', { status: 502 }));
	await assert.rejects(lookup(), /502/);
});
