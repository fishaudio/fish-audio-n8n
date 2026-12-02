// Checks Sample Rate in Speech > Generate. Run with `npm test` (builds first).
// The API's rules, checked live on 2026-12-02 for s3-pro and s2.1-pro: MP3 takes 32000
// and 44100; WAV and PCM 8000, 16000, 24000, 32000 and 44100; Opus 48000 only. Without
// sample_rate the API uses a rate the format takes. n8n's editor shows only the first of
// several fields with the same name when it adds an option (n8n 1.x), and cannot tell
// which field applies when the format is an expression, so there is one Sample Rate
// field, and its default sends no sample_rate.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { generateDescription } = require('../dist/nodes/Fishaudio/resources/speech/generate.js');
const { runNode } = require('./run-node.cjs');

const sampleRates = generateDescription
	.find((p) => p.name === 'additionalOptions')
	.options.filter((o) => o.name === 'sampleRate');

async function sentBody(format, additionalOptions) {
	const requests = await runNode(
		{ resource: 'speech', operation: 'generate', text: 'Hello', format, additionalOptions },
		1.4,
	);
	assert.equal(requests.length, 1);
	return requests[0].body;
}

test('there is one Sample Rate field, shown for every format', () => {
	assert.equal(sampleRates.length, 1);
	assert.equal(sampleRates[0].displayOptions, undefined);
});

test('Sample Rate added with its default sends no sample_rate, for every format', async () => {
	for (const format of ['mp3', 'wav', 'pcm', 'opus']) {
		const body = await sentBody(format, { sampleRate: sampleRates[0].default });
		assert.equal('sample_rate' in body, false, `${format}: sample_rate sent`);
	}
});

test('Format Default from an expression, as text "0" or empty, sends no sample_rate', async () => {
	for (const sampleRate of ['0', '']) {
		const body = await sentBody('mp3', { sampleRate });
		assert.equal('sample_rate' in body, false, `${JSON.stringify(sampleRate)}: sample_rate sent`);
	}
});

test('a chosen rate is sent as it is, including 48 kHz for Opus', async () => {
	assert.equal((await sentBody('opus', { sampleRate: 48000 })).sample_rate, 48000);
	assert.equal((await sentBody('wav', { sampleRate: 8000 })).sample_rate, 8000);
	assert.equal((await sentBody('mp3', { sampleRate: 44100 })).sample_rate, 44100);
});

test('the description gives the rates each format takes', () => {
	const { description } = sampleRates[0];
	assert.match(description, /MP3 takes 32 or 44\.1 kHz/);
	assert.match(description, /WAV and PCM 8 to 44\.1 kHz/);
	assert.match(description, /Opus 48 kHz only/);
});
