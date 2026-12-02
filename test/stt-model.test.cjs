// Checks the Model options of Speech > Transcribe. Run with `npm test` (builds first).
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { transcribeDescription } = require('../dist/nodes/Fishaudio/resources/speech/transcribe.js');
const { Fishaudio } = require('../dist/nodes/Fishaudio/Fishaudio.node.js');

const modelFields = transcribeDescription.filter((p) => p.name === 'sttModel');

// Runs Transcribe as a node saved at `typeVersion` without a Model value (n8n does not
// store a value equal to the default) and returns the model header that is sent.
async function sentModel(typeVersion) {
	const params = { resource: 'speech', operation: 'transcribe', binaryPropertyName: 'data' };
	const requests = [];
	const context = {
		getInputData: () => [{ json: {}, binary: { data: {} } }],
		getNodeParameter: (name, _i, fallback) => (name in params ? params[name] : fallback),
		getNode: () => ({ name: 'Fish Audio', typeVersion }),
		continueOnFail: () => false,
		helpers: {
			assertBinaryData: () => ({ mimeType: 'audio/mpeg', fileName: 'a.mp3' }),
			getBinaryDataBuffer: async () => Buffer.from('audio'),
			httpRequestWithAuthentication: async (_credential, options) => {
				requests.push(options);
				return { text: '' };
			},
		},
	};
	await new Fishaudio().execute.call(context);
	assert.equal(requests.length, 1);
	return requests[0].headers.model;
}

test('every node version offers Transcribe 2 Pro', () => {
	assert.equal(modelFields.length, 3);
	for (const field of modelFields) {
		assert.ok(
			field.options.some((o) => o.value === 'transcribe-2-pro'),
			`transcribe-2-pro missing for @version ${JSON.stringify(field.displayOptions.show['@version'])}`,
		);
	}
});

test('saved nodes keep their default model; new nodes default to transcribe-2-pro', () => {
	const byVersion = Object.fromEntries(
		modelFields.map((f) => [JSON.stringify(f.displayOptions.show['@version']), f.default]),
	);
	assert.deepEqual(byVersion, {
		'[1,1.1]': 'transcribe-1',
		'[1.2,1.3]': 'transcribe-1-pro',
		'[{"_cnd":{"gte":1.4}}]': 'transcribe-2-pro',
	});
});

test('a node saved without a model sends the default of its version', async () => {
	assert.equal(await sentModel(1), 'transcribe-1');
	assert.equal(await sentModel(1.1), 'transcribe-1');
	assert.equal(await sentModel(1.2), 'transcribe-1-pro');
	assert.equal(await sentModel(1.3), 'transcribe-1-pro');
	assert.equal(await sentModel(1.4), 'transcribe-2-pro');
});
