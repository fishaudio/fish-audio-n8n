// Checks that required text which resolves to nothing stops the item before any request.
// Run with `npm test` (builds first). n8n's "required" check sees only a field left empty
// in the editor; an expression that reads an empty or missing field gets through. The API
// answers empty text with a 0.05 s MP3 (checked live on 2026-12-23) and an empty voice
// model ID with "Not Found".
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { Fishaudio } = require('../dist/nodes/Fishaudio/Fishaudio.node.js');
const { runNode } = require('./run-node.cjs');

const BLANK = ['', '   ', '\n\t ', '={{ "" }}', '={{ "  " }}', '={{ $json.missing }}'];

async function refusal(parameters) {
	const thrown = await runNode(parameters, 1.4).then(
		() => assert.fail('the item ran'),
		(error) => error,
	);
	assert.equal(thrown.name, 'NodeOperationError');
	assert.equal(thrown.context.itemIndex, 0);
	return thrown;
}

test('Speech > Generate: blank text is an error for the item', async () => {
	for (const text of BLANK) {
		const thrown = await refusal({ resource: 'speech', operation: 'generate', text });
		assert.equal(thrown.message, 'Text is empty', JSON.stringify(text));
		assert.match(thrown.description, /check that the field it reads has a value/);
	}
});

test('Speech > Generate: text with spaces around it is sent as it is', async () => {
	const [request] = await runNode(
		{ resource: 'speech', operation: 'generate', text: '  Hello.\n' },
		1.4,
	);
	assert.equal(request.body.text, '  Hello.\n');
});

test('Voice Model > Create: a blank title is an error for the item', async () => {
	for (const title of BLANK) {
		const thrown = await refusal({ resource: 'voiceModel', operation: 'create', title });
		assert.equal(thrown.message, 'Title is empty', JSON.stringify(title));
	}
});

test('Voice Model > Get and Delete: a blank voice model is an error for the item', async () => {
	for (const operation of ['get', 'delete']) {
		for (const value of BLANK) {
			const thrown = await refusal({
				resource: 'voiceModel',
				operation,
				modelId: { __rl: true, mode: 'id', value },
			});
			assert.equal(thrown.message, 'Voice Model is empty', `${operation} ${JSON.stringify(value)}`);
			assert.match(thrown.description, /Pick a voice model from the list or enter its/);
		}
	}
});

test('without Continue On Fail, the first blank item stops the run', async () => {
	const texts = ['One.', ' ', 'Three.'];
	const requests = [];
	const context = {
		getInputData: () => texts.map(() => ({ json: {} })),
		getNodeParameter: (name, i, fallback) =>
			({ resource: 'speech', operation: 'generate', text: texts[i], model: 's3-pro' })[name] ??
			fallback,
		getNode: () => ({ name: 'Fish Audio', typeVersion: 1.4 }),
		continueOnFail: () => false,
		helpers: {
			prepareBinaryData: async () => ({ data: '' }),
			httpRequestWithAuthentication: async (_credential, options) => {
				requests.push(options.body.text);
				return new ArrayBuffer(1);
			},
		},
	};
	const thrown = await new Fishaudio().execute.call(context).catch((error) => error);
	assert.equal(thrown.message, 'Text is empty');
	assert.equal(thrown.context.itemIndex, 1);
	assert.deepEqual(requests, ['One.']);
});
