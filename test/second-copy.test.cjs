// A node folder can hold a second copy of n8n-workflow: `npm i` in ~/.n8n/nodes installs the
// peer dependency of any package that does not mark it optional. n8n then throws errors made
// from its own copy, which are not instances of the classes this node imports. These tests
// load a real second copy of n8n-workflow and throw n8n's errors from it.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { Fishaudio } = require('../dist/nodes/Fishaudio/Fishaudio.node.js');
const nodeCopy = require('n8n-workflow');

function loadSecondCopy() {
	const saved = {};
	for (const key of Object.keys(require.cache)) {
		if (key.includes(`${require('node:path').sep}n8n-workflow${require('node:path').sep}`)) {
			saved[key] = require.cache[key];
			delete require.cache[key];
		}
	}
	const copy = require('n8n-workflow');
	Object.assign(require.cache, saved);
	return copy;
}

const n8nCopy = loadSecondCopy();
const node = { name: 'Fish Audio', type: 'n8n-nodes-fishaudio.fishaudio', typeVersion: 1.4 };

function n8nApiError(status, headers, data) {
	const httpError = Object.assign(new Error(`Request failed with status code ${status}`), {
		name: 'AxiosError',
		isAxiosError: true,
		response: { status, headers, data },
	});
	const error = new n8nCopy.NodeApiError(node, httpError);
	error.cause = httpError;
	return error;
}

async function run(params, error, items = 1) {
	const context = {
		getInputData: () => Array.from({ length: items }, () => ({ json: {} })),
		getNodeParameter: (name, _i, fallback) => params[name] ?? fallback,
		getNode: () => node,
		continueOnFail: () => false,
		helpers: {
			httpRequestWithAuthentication: async () => {
				if (--items > 0) return { credit: '1' };
				throw error;
			},
		},
	};
	try {
		await new Fishaudio().execute.call(context);
	} catch (thrown) {
		return thrown;
	}
	assert.fail('expected an error');
}

test('the copy really is a second one', () => {
	assert.notEqual(n8nCopy.NodeApiError, nodeCopy.NodeApiError);
	assert.ok(!(n8nApiError(400, {}, {}) instanceof nodeCopy.NodeApiError));
});

test("n8n's own error reaches n8n unchanged, with the trace ID added", async () => {
	const error = n8nApiError(
		401,
		{ 'x-fish-trace-id': 'abc123', 'x-fish-error-code': 'invalid_api_key' },
		{ status: 401, message: 'Invalid Token' },
	);
	const thrown = await run({ resource: 'account', operation: 'getCredits' }, error);
	assert.equal(thrown, error);
	assert.ok(thrown instanceof n8nCopy.NodeApiError);
	assert.equal(thrown.httpCode, '401');
	assert.match(thrown.description, /\(Trace ID: abc123 · Error code: invalid_api_key\)$/);
});

test('a refused audio request shows the API message and the trace ID', async () => {
	const body = Buffer.from(JSON.stringify({ status: 400, message: 'Reference not found' }));
	const error = n8nApiError(400, { 'x-fish-trace-id': 'abc123' }, body);
	const thrown = await run(
		{ resource: 'speech', operation: 'generate', text: 'Hello.', model: 's3-pro', format: 'mp3' },
		error,
	);
	assert.equal(thrown, error);
	assert.equal(thrown.description, 'Reference not found (Trace ID: abc123)');
});

test('the error names the input item that failed', async () => {
	const error = n8nApiError(401, { 'x-fish-trace-id': 'abc123' }, { status: 401, message: 'no' });
	const thrown = await run({ resource: 'account', operation: 'getCredits' }, error, 2);
	assert.equal(thrown, error);
	assert.equal(thrown.context.itemIndex, 1);
	assert.match(thrown.description, /Trace ID: abc123/);
});

test('an unrelated error that only borrows the name is wrapped as before', async () => {
	const error = Object.assign(new Error('socket hang up'), { name: 'NodeApiError' });
	const thrown = await run({ resource: 'account', operation: 'getCredits' }, error);
	assert.ok(thrown instanceof nodeCopy.NodeApiError);
	assert.notEqual(thrown, error);
	assert.equal(thrown.context.itemIndex, 0);
});
