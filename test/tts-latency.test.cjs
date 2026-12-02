// Checks the Latency Mode, Temperature and Top P fields of Speech > Generate and
// what is sent. Run with `npm test` (builds first).
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { generateDescription } = require('../dist/nodes/Fishaudio/resources/speech/generate.js');
const { Fishaudio } = require('../dist/nodes/Fishaudio/Fishaudio.node.js');

const optionsField = generateDescription.find((p) => p.name === 'additionalOptions');
const field = (name) => optionsField.options.find((o) => o.name === name);

async function generateBody(additionalOptions, typeVersion) {
	const params = {
		resource: 'speech',
		operation: 'generate',
		text: 'Hello',
		format: 'mp3',
		binaryPropertyName: 'data',
		additionalOptions,
	};
	const requests = [];
	const context = {
		getInputData: () => [{ json: {} }],
		getNodeParameter: (name, _i, fallback) => (name in params ? params[name] : fallback),
		getNode: () => ({ name: 'Fish Audio', typeVersion }),
		continueOnFail: () => false,
		helpers: {
			httpRequestWithAuthentication: async (_credential, options) => {
				requests.push(options);
				return new ArrayBuffer(1);
			},
			prepareBinaryData: async () => ({ data: '' }),
		},
	};
	await new Fishaudio().execute.call(context);
	assert.equal(requests.length, 1);
	return requests[0].body;
}

test('Latency Mode offers low, keeps balanced and normal, and still defaults to balanced', () => {
	const latency = field('latency');
	assert.deepEqual(
		latency.options.map((o) => o.value),
		['balanced', 'low', 'normal'],
	);
	assert.equal(latency.default, 'balanced');
});

test('low is sent as "low" on every node version', async () => {
	for (const version of [1, 1.1, 1.2, 1.3, 1.4]) {
		assert.equal((await generateBody({ latency: 'low' }, version)).latency, 'low');
	}
});

test('saved values balanced and normal are sent unchanged', async () => {
	assert.equal((await generateBody({ latency: 'balanced' }, 1.2)).latency, 'balanced');
	assert.equal((await generateBody({ latency: 'normal' }, 1.2)).latency, 'normal');
});

test('the Top P editor starts above 0, which the API rejects', () => {
	assert.equal(field('topP').typeOptions.minValue, 0.01);
	assert.equal(field('topP').typeOptions.maxValue, 1);
});

test('Temperature and Top P say that S3 Pro does not use them', () => {
	for (const name of ['temperature', 'topP']) {
		assert.ok(
			field(name).description.endsWith(
				' S3 Pro sets its own sampling, so this value does not change its audio.',
			),
		);
	}
});
