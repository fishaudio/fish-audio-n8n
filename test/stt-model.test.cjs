// Checks the Model options of Speech > Transcribe. Run with `npm test` (builds first).
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { transcribeDescription } = require('../dist/nodes/Fishaudio/resources/speech/transcribe.js');

const modelFields = transcribeDescription.filter((p) => p.name === 'sttModel');

test('every node version offers Transcribe 2 Pro', () => {
	assert.equal(modelFields.length, 2);
	for (const field of modelFields) {
		assert.ok(
			field.options.some((o) => o.value === 'transcribe-2-pro'),
			`transcribe-2-pro missing for @version ${JSON.stringify(field.displayOptions.show['@version'])}`,
		);
	}
});

test('saved nodes keep their default model', () => {
	const byVersion = Object.fromEntries(
		modelFields.map((f) => [JSON.stringify(f.displayOptions.show['@version']), f.default]),
	);
	assert.deepEqual(byVersion, {
		'[1,1.1]': 'transcribe-1',
		'[{"_cnd":{"gte":1.2}}]': 'transcribe-1-pro',
	});
});
