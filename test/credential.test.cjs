// Checks the API key handling and the credential test of the built credential. Run with
// `npm test` (builds first). A pasted key often brings spaces or a line break along, which
// the API refuses ("Invalid token"). The credential test runs through authenticate() too.
// The API answers 401 for a wrong or empty key on the test's endpoint (checked live on
// 2026-12-23), and n8n then shows the rule's message instead of "Unauthorized".
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { FishaudioApi } = require('../dist/credentials/FishaudioApi.credentials.js');

const KEY = '0123456789abcdef0123456789abcdef';

async function authorization(apiKey) {
	const { headers } = await new FishaudioApi().authenticate({ apiKey }, { url: '/x' });
	return headers.Authorization;
}

test('spaces and line breaks around the key are ignored', async () => {
	for (const pasted of [KEY, ` ${KEY}`, `${KEY} `, `  ${KEY}\n`, `\t${KEY}\r\n`, `\u00a0${KEY}`]) {
		assert.equal(await authorization(pasted), `Bearer ${KEY}`, JSON.stringify(pasted));
	}
});

test('an empty or missing key sends an empty token', async () => {
	assert.equal(await authorization(''), 'Bearer ');
	assert.equal(await authorization('   '), 'Bearer ');
	assert.equal(await authorization(undefined), 'Bearer ');
});

test('the credential test says what to do on a 401 and on nothing else', () => {
	const { test: credentialTest } = new FishaudioApi();
	assert.equal(credentialTest.request.url, '/wallet/self/api-credit');
	assert.deepEqual(credentialTest.rules, [
		{
			type: 'responseCode',
			properties: {
				value: 401,
				message:
					'The API key was not accepted. Create a key at https://fish.audio/app/api-keys, copy it and paste it here.',
			},
		},
	]);
});
