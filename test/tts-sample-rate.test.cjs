// Checks that Sample Rate in Speech > Generate offers only the rates the API accepts
// for the chosen output format. Run with `npm test` (builds first). The API's rules,
// checked live on 2026-12-02 for s3-pro and s2.1-pro: MP3 32000 and 44100; WAV and PCM
// 8000, 16000, 24000, 32000 and 44100; Opus 48000 only.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { generateDescription } = require('../dist/nodes/Fishaudio/resources/speech/generate.js');

const formats = generateDescription.find((p) => p.name === 'format').options.map((o) => o.value);
const sampleRates = generateDescription
	.find((p) => p.name === 'additionalOptions')
	.options.filter((o) => o.name === 'sampleRate');

const accepted = {
	mp3: [32000, 44100],
	wav: [8000, 16000, 24000, 32000, 44100],
	pcm: [8000, 16000, 24000, 32000, 44100],
	opus: [48000],
};

test('each output format shows one Sample Rate with only the rates the API accepts', () => {
	for (const format of formats) {
		const shown = sampleRates.filter((o) =>
			(o.displayOptions?.show?.['/format'] ?? formats).includes(format),
		);
		assert.equal(shown.length, 1, `${format}: ${shown.length} Sample Rate fields`);
		assert.deepEqual(
			shown[0].options.map((o) => o.value),
			accepted[format],
			`${format} offers rates the API rejects`,
		);
		assert.ok(accepted[format].includes(shown[0].default), `${format}: default not accepted`);
	}
});
