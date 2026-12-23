// Checks the voices "From List" offers (Speech > Generate, Voice Model > Get and Delete).
// Run with `npm test` (builds first). The user's own voices come first (GET /model?self=true),
// then the public library (GET /model) without the user's voices, page after page. The API's
// answers, checked live on 2026-12-23: self=true needs a valid key (401 with none or a wrong
// one); the library answers without a key; the library's total can be larger than what it
// serves, so a page past the end is empty.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { NodeApiError } = require('n8n-workflow');
const { Fishaudio } = require('../dist/nodes/Fishaudio/Fishaudio.node.js');

// The method n8n calls, with the filter and the token of the page before.
const { voiceSearch } = new Fishaudio().methods.listSearch;

const ME = 'a'.repeat(32);
const voice = (n, author, nickname = 'someone') => ({
	_id: n.padStart(32, '0'),
	title: `Voice ${n}`,
	task_count: 1200,
	author: { _id: author, nickname },
});

// own: the account's voices; library: the public library, which also holds the user's
// public voices; fail: which lists answer with an error.
function fakeApi({
	own = [],
	library = [],
	fail = [],
	status = '401',
	libraryTotal = library.length,
}) {
	const calls = [];
	const context = {
		getNode: () => ({ name: 'Fish Audio', typeVersion: 1.4 }),
		helpers: {
			httpRequestWithAuthentication: async (_credential, options) => {
				const { self, page_size: size, page_number: page, title } = options.qs;
				const which = self ? 'own' : 'library';
				calls.push(`${which}:${page}${title ? `:${title}` : ''}`);
				if (fail.includes(which)) {
					throw new NodeApiError(context.getNode(), {
						message: 'refused',
						httpCode: status,
					});
				}
				const all = (self ? own : library).filter((v) => !title || v.title.includes(title));
				return {
					items: all.slice((page - 1) * size, page * size),
					total: self ? all.length : title ? all.length : libraryTotal,
				};
			},
		},
	};
	return {
		calls,
		search: (filter, token) => voiceSearch.call(context, filter, token),
	};
}

async function allPages(api, filter) {
	const names = [];
	let token;
	for (let pages = 0; pages < 50; pages++) {
		const page = await api.search(filter, token);
		names.push(...page.results.map((r) => r.name));
		token = page.paginationToken;
		if (token === undefined) return names;
	}
	assert.fail('the list never ends');
}

test('own voices first, marked, then the library without them', async () => {
	const api = fakeApi({
		own: [voice('1', ME, 'me'), voice('2', ME, 'me')],
		library: [voice('9', 'b'.repeat(32)), voice('2', ME, 'me'), voice('8', 'c'.repeat(32))],
	});
	const { results, paginationToken } = await api.search();
	assert.deepEqual(
		results.map((r) => r.name),
		[
			'Voice 1 (your voice · 1,200 uses)',
			'Voice 2 (your voice · 1,200 uses)',
			'Voice 9 (someone · 1,200 uses)',
			'Voice 8 (someone · 1,200 uses)',
		],
	);
	assert.equal(results[0].value, '1'.padStart(32, '0'));
	assert.equal(results[0].url, `https://fish.audio/m/${'1'.padStart(32, '0')}`);
	assert.equal(paginationToken, undefined);
});

test('the search text goes to both lists', async () => {
	const api = fakeApi({
		own: [voice('1', ME), voice('12', ME)],
		library: [voice('12', ME), voice('120', 'b'.repeat(32)), voice('3', 'b'.repeat(32))],
	});
	const { results } = await api.search('Voice 12');
	assert.deepEqual(
		results.map((r) => r.name),
		['Voice 12 (your voice · 1,200 uses)', 'Voice 120 (someone · 1,200 uses)'],
	);
	assert.deepEqual(api.calls, ['own:1:Voice 12', 'library:1:Voice 12']);
});

test('later pages: all own voices, then the whole library, no voice twice', async () => {
	const own = Array.from({ length: 120 }, (_, i) => voice(`${i + 1}`, ME, 'me'));
	const library = Array.from({ length: 130 }, (_, i) =>
		i % 10 === 0 && i < 120 ? own[i] : voice(`${1000 + i}`, 'b'.repeat(32)),
	);
	const api = fakeApi({ own, library });
	const names = await allPages(api);
	assert.equal(names.length, 120 + 130 - 12);
	assert.equal(new Set(names).size, names.length);
	assert.ok(names.slice(0, 120).every((name) => name.includes('your voice')));
	assert.ok(names.slice(120).every((name) => !name.includes('your voice')));
	assert.deepEqual(api.calls, ['own:1', 'own:2', 'own:3', 'library:1', 'library:2', 'library:3']);
});

test('an account without voices sees the library', async () => {
	const api = fakeApi({ library: [voice('9', 'b'.repeat(32))] });
	const { results } = await api.search();
	assert.deepEqual(
		results.map((r) => r.name),
		['Voice 9 (someone · 1,200 uses)'],
	);
});

test('no key or a wrong key: the own voices fail, the library still shows', async () => {
	const api = fakeApi({ library: [voice('9', 'b'.repeat(32))], fail: ['own'] });
	const { results } = await api.search();
	assert.deepEqual(
		results.map((r) => r.name),
		['Voice 9 (someone · 1,200 uses)'],
	);
});

test('own voices that fail for another reason show the error, not a list without them', async () => {
	for (const status of ['429', '500']) {
		const api = fakeApi({ library: [voice('9', 'b'.repeat(32))], fail: ['own'], status });
		await assert.rejects(api.search(), (error) => error.httpCode === status);
	}
});

test('the library failing keeps the own voices', async () => {
	const api = fakeApi({ own: [voice('1', ME)], fail: ['library'] });
	const { results, paginationToken } = await api.search();
	assert.deepEqual(
		results.map((r) => r.name),
		['Voice 1 (your voice · 1,200 uses)'],
	);
	assert.equal(paginationToken, undefined);
});

test('both failing shows the API error', async () => {
	const api = fakeApi({ fail: ['own', 'library'] });
	await assert.rejects(api.search(), (error) => error.name === 'NodeApiError');
});

test('a library total larger than what it serves still ends', async () => {
	const library = Array.from({ length: 100 }, (_, i) => voice(`${i + 1}`, 'b'.repeat(32)));
	const api = fakeApi({ library, libraryTotal: 1002 });
	const names = await allPages(api);
	assert.equal(names.length, 100);
	assert.deepEqual(api.calls, ['own:1', 'library:1', 'library:2', 'library:3']);
});

test('a token that is not ours starts from the first page', async () => {
	const api = fakeApi({ own: [voice('1', ME)], library: [] });
	const { results } = await api.search(undefined, 'not-a-token');
	assert.deepEqual(
		results.map((r) => r.name),
		['Voice 1 (your voice · 1,200 uses)'],
	);
});
