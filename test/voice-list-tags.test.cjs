// Checks Voice Model > List with the Tags filter. Run with `npm test` (builds first). The API
// reads tags as tag=a&tag=b and ignores n8n's default, tag[0]=a (checked live on 2026-12-23),
// so the requests ask n8n for repeated keys. With tags male and english the API reports a
// total of 111 and serves 110, so Return All also ends on an empty page.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { runNode } = require('./run-node.cjs');

const list = (filters, more = {}) => ({
	resource: 'voiceModel',
	operation: 'list',
	filters,
	...more,
});

test('one tag and several tags go as repeated keys', async () => {
	for (const [tags, want] of [
		['male', ['male']],
		['male, english', ['male', 'english']],
		[' male ,english, ', ['male', 'english']],
	]) {
		const [request] = await runNode(list({ tags }), 1.4, { items: [], total: 0 });
		assert.deepEqual(request.qs.tag, want, tags);
		assert.equal(request.arrayFormat, 'repeat');
	}
});

test('without tags, no tag is sent', async () => {
	const [request] = await runNode(list({}), 1.4, { items: [], total: 0 });
	assert.equal(request.qs.tag, undefined);
	assert.equal(request.qs.page_size, 50);
});

test('Return All asks for repeated keys on every page and ends on an empty page', async () => {
	const pages = [100, 10, 0, 0];
	const requests = [];
	let served = 0;
	const { Fishaudio } = require('../dist/nodes/Fishaudio/Fishaudio.node.js');
	const context = {
		getInputData: () => [{ json: {} }],
		getNodeParameter: (name, _i, fallback) =>
			({
				resource: 'voiceModel',
				operation: 'list',
				returnAll: true,
				filters: { tags: 'male, english' },
			})[name] ?? fallback,
		getNode: () => ({ name: 'Fish Audio', typeVersion: 1.4 }),
		continueOnFail: () => false,
		helpers: {
			httpRequestWithAuthentication: async (_credential, options) => {
				requests.push({ ...options, qs: { ...options.qs } });
				if (requests.length > pages.length) throw new Error('Return All never ends');
				const count = pages[requests.length - 1];
				const items = Array.from({ length: count }, () => ({ _id: String(served++) }));
				return { items, total: 111 };
			},
		},
	};
	const [items] = await new Fishaudio().execute.call(context);
	assert.equal(items.length, 110);
	assert.deepEqual(
		requests.map((r) => r.qs.page_number),
		[1, 2, 3],
	);
	assert.ok(requests.every((r) => r.arrayFormat === 'repeat'));
	assert.ok(requests.every((r) => r.qs.tag.join() === 'male,english'));
});
