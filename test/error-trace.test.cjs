// Checks that a failed request shows the Fish Audio trace ID and error code in the
// error description. Run with `npm test` (builds first). n8n's request helper throws a
// NodeApiError whose cause is the HTTP error (n8n-workflow 2.34 and later; older versions
// drop the cause). The n8n-workflow installed here is older, so the tests set the cause
// the way n8n 2.34+ does.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { NodeApiError } = require('n8n-workflow');
const { Fishaudio } = require('../dist/nodes/Fishaudio/Fishaudio.node.js');

const node = { name: 'Fish Audio', type: 'n8n-nodes-fishaudio.fishaudio', typeVersion: 1.2 };

function apiError(status, headers, data = { status, message: 'refused' }) {
	const httpError = Object.assign(new Error(`Request failed with status code ${status}`), {
		name: 'AxiosError',
		isAxiosError: true,
		response: { status, headers, data },
	});
	const error = new NodeApiError(node, httpError);
	error.cause = httpError;
	return error;
}

async function runFailing(error, continueOnFail = false) {
	const context = {
		getInputData: () => [{ json: {} }],
		getNodeParameter: (name, _i, fallback) =>
			({ resource: 'account', operation: 'getCredits' })[name] ?? fallback,
		getNode: () => node,
		continueOnFail: () => continueOnFail,
		helpers: {
			httpRequestWithAuthentication: async () => {
				throw error;
			},
		},
	};
	try {
		return await new Fishaudio().execute.call(context);
	} catch (thrown) {
		return thrown;
	}
}

test('a refused request shows the trace ID and the error code', async () => {
	const thrown = await runFailing(
		apiError(401, { 'x-fish-trace-id': 'abc123', 'x-fish-error-code': 'invalid_api_key' }),
	);
	assert.ok(thrown instanceof NodeApiError);
	assert.match(thrown.description, /\(Trace ID: abc123 · Error code: invalid_api_key\)$/);
});

test('only the trace ID when there is no error code', async () => {
	const thrown = await runFailing(apiError(400, { 'x-fish-trace-id': 'abc123' }));
	assert.match(thrown.description, /\(Trace ID: abc123\)$/);
	assert.doesNotMatch(thrown.description, /Error code/);
});

test('on an n8n that drops the cause (n8n-workflow before 2.34), nothing is added', async () => {
	// Build the error as such a version leaves it: without a cause.
	const httpError = Object.assign(new Error('Request failed with status code 401'), {
		name: 'AxiosError',
		isAxiosError: true,
		response: { status: 401, headers: { 'x-fish-trace-id': 'abc123' }, data: {} },
	});
	const error = new NodeApiError(node, httpError);
	error.cause = undefined;
	const before = error.description;
	const thrown = await runFailing(error);
	assert.equal(thrown, error);
	assert.equal(thrown.description, before);
});

test('nothing is added when the response has neither header', async () => {
	const error = apiError(401, { 'content-type': 'application/json' });
	const before = error.description;
	const thrown = await runFailing(error);
	assert.equal(thrown.description, before);
});

test('an error without a response is left alone', async () => {
	const error = new NodeApiError(
		node,
		Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' }),
	);
	const before = error.description;
	const thrown = await runFailing(error);
	assert.equal(thrown.description, before);
});

test('with Continue On Fail, the output item keeps the message and adds the trace ID', async () => {
	const error = apiError(401, { 'x-fish-trace-id': 'abc123' });
	const [[item]] = await runFailing(error, true);
	assert.equal(item.json.error, 'Authorization failed - please check your credentials');
	assert.match(item.json.message, /\(Trace ID: abc123\)$/);
	assert.deepEqual(Object.keys(item.json), ['error', 'message']);
});

// Speech > Generate asks for binary audio, so an error body arrives as raw bytes.
const sampleRateRefusal = Buffer.from(
	JSON.stringify({
		message: 'Invalid sample rate 8000 for format audio/mpeg. Supported sample rates: 32000, 44100',
		status: 400,
	}),
);

test('a refused audio request shows the API message, then the trace ID', async () => {
	const thrown = await runFailing(
		apiError(400, { 'x-fish-trace-id': 'abc123' }, sampleRateRefusal),
	);
	assert.equal(thrown.message, 'Bad request - please check your parameters');
	assert.equal(
		thrown.description,
		'Invalid sample rate 8000 for format audio/mpeg. Supported sample rates: 32000, 44100 (Trace ID: abc123)',
	);
});

test('on an n8n that drops the cause, the API message is read from the error context', async () => {
	const httpError = Object.assign(new Error('Request failed with status code 400'), {
		name: 'AxiosError',
		isAxiosError: true,
		response: { status: 400, headers: {}, data: sampleRateRefusal },
	});
	const error = new NodeApiError(node, httpError);
	error.cause = undefined;
	const thrown = await runFailing(error);
	assert.match(thrown.description, /^Invalid sample rate 8000 for format audio\/mpeg\./);
});

test('a binary error body that is not JSON leaves the error unchanged', async () => {
	const error = apiError(502, {}, Buffer.from('<html>Bad gateway</html>'));
	const before = error.description;
	const thrown = await runFailing(error);
	assert.equal(thrown.description, before);
});
