// Checks the items Continue On Fail outputs. Run with `npm test` (builds first). A failed
// item keeps n8n's message in `error` and carries the API's reason and the trace ID in
// `message`, so each item says why it failed. n8n sends an item to the error output
// ("Continue (using error output)") only when its JSON holds nothing but `error` and
// `message` (n8n 1.x and 2.x) or also `details` (newer 2.x); both rules are checked here.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { NodeApiError } = require('n8n-workflow');
const { Fishaudio } = require('../dist/nodes/Fishaudio/Fishaudio.node.js');

const node = { name: 'Fish Audio', type: 'n8n-nodes-fishaudio.fishaudio', typeVersion: 1.4 };

// n8n-core's handleNodeErrorOutput, n8n 1.50 to 2.20, and from the version that allows `details`.
const routedToErrorOutput = {
	older: (json) =>
		Boolean(json.error) &&
		(Object.keys(json).length === 1 || (Boolean(json.message) && Object.keys(json).length === 2)),
	newer: (json) =>
		Boolean(json.error) &&
		Object.keys(json).every((key) => ['error', 'message', 'details'].includes(key)),
};

// A refused audio request, as n8n's request helper throws it: the body is raw bytes.
function refusal(message, traceId) {
	const httpError = Object.assign(new Error('Request failed with status code 400'), {
		name: 'AxiosError',
		isAxiosError: true,
		response: {
			status: 400,
			headers: { 'x-fish-trace-id': traceId },
			data: Buffer.from(JSON.stringify({ status: 400, message })),
		},
	});
	const error = new NodeApiError(node, httpError);
	error.cause = httpError;
	return error;
}

// The audit's four items: good text, empty text, an unknown voice, a bad sample rate.
const inputs = [
	{ text: 'First item works.', voice: '', sampleRate: 0 },
	{ text: '', voice: '', sampleRate: 0 },
	{ text: 'Unknown voice.', voice: '0123456789abcdef0123456789abcdef', sampleRate: 0 },
	{ text: 'Bad sample rate.', voice: '', sampleRate: 8000 },
];

async function run() {
	const requests = [];
	const context = {
		getInputData: () => inputs.map((json) => ({ json })),
		getNodeParameter: (name, i, fallback) => {
			const item = inputs[i];
			const values = {
				resource: 'speech',
				operation: 'generate',
				text: item.text,
				voiceId: { __rl: true, mode: 'id', value: item.voice },
				model: 's3-pro-free',
				additionalOptions: { sampleRate: item.sampleRate },
			};
			return values[name] ?? fallback;
		},
		getNode: () => node,
		continueOnFail: () => true,
		helpers: {
			prepareBinaryData: async () => ({ data: '' }),
			httpRequestWithAuthentication: async (_credential, options) => {
				requests.push(options.body);
				if (options.body.reference_id) {
					throw refusal('Reference not found', 'trace-voice');
				}
				if (options.body.sample_rate) {
					throw refusal(
						'Invalid sample rate 8000 for format audio/mpeg. Supported sample rates: 32000, 44100',
						'trace-rate',
					);
				}
				return new ArrayBuffer(1);
			},
		},
	};
	const [items] = await new Fishaudio().execute.call(context);
	return { items, requests };
}

test('each failed item says why it failed, with its trace ID', async () => {
	const { items } = await run();
	assert.deepEqual(
		items.map((item) => item.json),
		[
			{ model: 's3-pro-free', format: 'mp3', voiceId: '', textLength: 17 },
			{
				error: 'Text is empty',
				message:
					'Text is empty or only spaces for this item. If it is an expression, check that the field it reads has a value for this item.',
			},
			{
				error: 'Bad request - please check your parameters',
				message: 'Reference not found (Trace ID: trace-voice)',
			},
			{
				error: 'Bad request - please check your parameters',
				message:
					'Invalid sample rate 8000 for format audio/mpeg. Supported sample rates: 32000, 44100 (Trace ID: trace-rate)',
			},
		],
	);
	assert.deepEqual(
		items.map((item) => item.pairedItem),
		[0, 1, 2, 3].map((item) => ({ item })),
	);
});

test('the empty item makes no request; the others still run', async () => {
	const { requests } = await run();
	assert.deepEqual(
		requests.map((body) => body.text),
		['First item works.', 'Unknown voice.', 'Bad sample rate.'],
	);
});

test('failed items still go to the error output, on older and newer n8n', async () => {
	const { items } = await run();
	for (const [version, isError] of Object.entries(routedToErrorOutput)) {
		assert.deepEqual(
			items.map((item) => isError(item.json)),
			[false, true, true, true],
			version,
		);
	}
});

test('an error without a description keeps only the message', async () => {
	const context = {
		getInputData: () => [{ json: {} }],
		getNodeParameter: (name, _i, fallback) =>
			({ resource: 'account', operation: 'getCredits' })[name] ?? fallback,
		getNode: () => node,
		continueOnFail: () => true,
		helpers: {
			httpRequestWithAuthentication: async () => {
				throw new Error('socket hang up');
			},
		},
	};
	const [[item]] = await new Fishaudio().execute.call(context);
	assert.deepEqual(item.json, { error: 'socket hang up' });
});
