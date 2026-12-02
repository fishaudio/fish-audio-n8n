// Checks the Model options of Speech > Generate. Run with `npm test` (builds first).
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { generateDescription } = require('../dist/nodes/Fishaudio/resources/speech/generate.js');
const { Fishaudio } = require('../dist/nodes/Fishaudio/Fishaudio.node.js');
const { runNode } = require('./run-node.cjs');

const modelFields = generateDescription.filter((p) => p.name === 'model');

test('every node version offers S3 Pro', () => {
	assert.equal(modelFields.length, 3);
	for (const field of modelFields) {
		assert.ok(
			field.options.some((o) => o.value === 's3-pro'),
			`s3-pro missing for @version ${JSON.stringify(field.displayOptions.show['@version'])}`,
		);
	}
});

test('every node version offers S3 Pro Free and keeps S2.1 Pro Free', () => {
	for (const field of modelFields) {
		const values = field.options.map((o) => o.value);
		const version = JSON.stringify(field.displayOptions.show['@version']);
		assert.ok(values.includes('s3-pro-free'), `s3-pro-free missing for @version ${version}`);
		assert.ok(values.includes('s2.1-pro-free'), `s2.1-pro-free missing for @version ${version}`);
	}
});

test('saved nodes keep their default; new nodes default to s3-pro', () => {
	const byVersion = Object.fromEntries(
		modelFields.map((f) => [JSON.stringify(f.displayOptions.show['@version']), f.default]),
	);
	assert.deepEqual(byVersion, {
		'[{"_cnd":{"lt":1.1}}]': 's2-pro',
		'[1.1,1.2]': 's2.1-pro',
		'[{"_cnd":{"gte":1.3}}]': 's3-pro',
	});
});

test('new nodes are created at version 1.4', () => {
	const { description } = new Fishaudio();
	assert.deepEqual(description.version, [1, 1.1, 1.2, 1.3, 1.4]);
	assert.equal(description.defaultVersion, 1.4);
});

// Returns the model that Generate sends for a node saved without a Model value.
async function sentModel(typeVersion, { operation = 'generate', raw = false } = {}) {
	const requests = await runNode(
		{ resource: 'speech', operation, text: 'Hello', format: 'mp3', additionalOptions: {} },
		typeVersion,
		undefined,
		{ raw },
	);
	assert.equal(requests.length, 1);
	return requests[0].headers?.model ?? requests[0].body?.model;
}

test('a node saved without a version sends s2-pro, as before', async () => {
	assert.equal(await sentModel(undefined), 's2-pro');
});

test('an operation set by an expression keeps the default of the node version', async () => {
	const operation = '={{ "generate" }}';
	assert.equal(await sentModel(1, { operation }), 's2-pro');
	assert.equal(await sentModel(1, { operation, raw: true }), 's2-pro');
	assert.equal(await sentModel(1.2, { operation, raw: true }), 's2.1-pro');
	assert.equal(await sentModel(1.4, { operation, raw: true }), 's3-pro');
});
