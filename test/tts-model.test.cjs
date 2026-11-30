// Checks the Model options of Speech > Generate. Run with `npm test` (builds first).
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { generateDescription } = require('../dist/nodes/Fishaudio/resources/speech/generate.js');

const modelFields = generateDescription.filter((p) => p.name === 'model');

test('every node version offers S3 Pro', () => {
	assert.equal(modelFields.length, 2);
	for (const field of modelFields) {
		assert.ok(
			field.options.some((o) => o.value === 's3-pro'),
			`s3-pro missing for @version ${JSON.stringify(field.displayOptions.show['@version'])}`,
		);
	}
});

test('defaults are unchanged: s2-pro on version 1, s2.1-pro from 1.1', () => {
	const byVersion = Object.fromEntries(
		modelFields.map((f) => [JSON.stringify(f.displayOptions.show['@version']), f.default]),
	);
	assert.deepEqual(byVersion, {
		'[1]': 's2-pro',
		'[{"_cnd":{"gte":1.1}}]': 's2.1-pro',
	});
});
