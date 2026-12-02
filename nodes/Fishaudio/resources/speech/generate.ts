import type { INodeProperties } from 'n8n-workflow';

const displayOptions = {
	show: {
		resource: ['speech'],
		operation: ['generate'],
	},
};

// The Model field is declared once per node version below so that its default can
// change for new nodes without changing the model used by saved workflows: n8n
// does not store a parameter whose value equals the default.
const modelProperty: INodeProperties = {
	displayName: 'Model',
	name: 'model',
	type: 'options',
	// n8n's verification scanner requires alphabetical order and ignores eslint-disable comments.
	// The default is preselected, so its position in the list doesn't matter.
	options: [
		{
			name: 'Drama 3',
			value: 'drama-3',
			description:
				'Model you direct in plain language, with sounds, pauses and tags for specific words. Billed at a higher rate than the S2 models.',
		},
		{
			name: 'S1 (Retiring December 31, 2026)',
			value: 's1',
			description:
				'Deprecated. After December 31, 2026, requests are served by S3 Pro. Uses (parenthesis) emotion tags.',
		},
		{
			name: 'S2 Pro',
			value: 's2-pro',
			description: 'Previous-generation S2 model',
		},
		{
			name: 'S2.1 Pro',
			value: 's2.1-pro',
			description:
				'Production model with improved quality and latency over S2 Pro. Default of node versions 1.1 and 1.2.',
		},
		{
			name: 'S2.1 Pro Free',
			value: 's2.1-pro-free',
			description:
				'Earlier name of S3 Pro Free, still accepted. Requests are served by S3 Pro Free at no cost under fair-use limits.',
		},
		{
			name: 'S3 Pro',
			value: 's3-pro',
			description:
				'Recommended model and the default for new nodes. Direct the delivery with natural-language cues in brackets, such as [whispering], and write multi-speaker dialogue.',
		},
		{
			name: 'S3 Pro Free',
			value: 's3-pro-free',
			description:
				'Same model as S3 Pro at no cost under fair-use limits. For testing and development.',
		},
		{
			name: 'Speech 1.5 (Legacy)',
			value: 'speech-1.5',
			description: 'Deprecated since February 28, 2026. Kept so that saved workflows stay valid.',
		},
		{
			name: 'Speech 1.6 (Legacy)',
			value: 'speech-1.6',
			description: 'Deprecated since February 28, 2026. Kept so that saved workflows stay valid.',
		},
	],
	default: 's3-pro',
	description: 'TTS model to use for speech generation',
};

const sampleRateOption: INodeProperties = {
	displayName: 'Sample Rate',
	name: 'sampleRate',
	type: 'options',
	options: [],
	default: 44100,
	description: 'Audio sample rate. The choices depend on the output format.',
};

export const generateDescription: INodeProperties[] = [
	{
		displayName: 'Text',
		name: 'text',
		type: 'string',
		typeOptions: {
			rows: 4,
		},
		required: true,
		default: '',
		displayOptions,
		description:
			'The text to convert to speech. S3, S2 and Drama models take directions in square brackets, like [whisper], [laugh] or [excited]. S1 takes tags in parentheses, like (happy) or (whispering).',
	},
	{
		displayName: 'Voice',
		name: 'voiceId',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		displayOptions,
		description: 'The voice model to use for speech synthesis. Leave empty to use the default voice.',
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: {
					searchListMethod: 'voiceSearch',
					searchable: true,
				},
			},
			{
				displayName: 'By ID',
				name: 'id',
				type: 'string',
				placeholder: 'e.g., 802e3bc2b27e49c2995d23ef70e6ac89',
				validation: [
					{
						type: 'regex',
						properties: {
							regex: '^[a-f0-9]{32}$',
							errorMessage: 'Voice ID should be a 32-character hexadecimal string',
						},
					},
				],
			},
		],
	},
	{
		...modelProperty,
		default: 's2-pro',
		displayOptions: { show: { ...displayOptions.show, '@version': [1] } },
	},
	{
		...modelProperty,
		default: 's2.1-pro',
		displayOptions: { show: { ...displayOptions.show, '@version': [1.1, 1.2] } },
	},
	{
		...modelProperty,
		default: 's3-pro',
		displayOptions: { show: { ...displayOptions.show, '@version': [{ _cnd: { gte: 1.3 } }] } },
	},
	{
		displayName: 'Output Format',
		name: 'format',
		type: 'options',
		displayOptions,
		options: [
			{ name: 'MP3', value: 'mp3' },
			{ name: 'WAV', value: 'wav' },
			{ name: 'PCM', value: 'pcm' },
			{ name: 'Opus', value: 'opus' },
		],
		default: 'mp3',
		description: 'Audio output format',
	},
	{
		displayName: 'Put Output in Field',
		name: 'binaryPropertyName',
		type: 'string',
		default: 'data',
		displayOptions,
		description: 'The name of the output binary field to store the audio',
	},
	{
		displayName: 'Additional Options',
		name: 'additionalOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions,
		options: [
			{
				displayName: 'Chunk Length',
				name: 'chunkLength',
				type: 'number',
				typeOptions: {
					minValue: 100,
					maxValue: 300,
				},
				default: 300,
				description:
					'Characters per generation chunk (100 to 300). Lower values start faster, higher values sound more consistent. S3 Pro manages chunking itself, so this value does not change its audio.',
			},
			{
				displayName: 'Language',
				name: 'language',
				type: 'string',
				default: '',
				placeholder: 'e.g. es-MX',
				description:
					'BCP-47 tag of the text\'s language, such as en, es-MX or zh-CN. It changes only how numbers, dates, units and symbols are read out, not the voice. Leave empty to detect the language of each part of the text. <a href="https://docs.fish.audio/features/text-to-speech#supported-normalization-languages">Supported languages</a>.',
			},
			{
				displayName: 'Latency Mode',
				name: 'latency',
				type: 'options',
				options: [
					{ name: 'Balanced (Faster)', value: 'balanced' },
					{
						name: 'Low (Earliest First Audio)',
						value: 'low',
						description:
							'On S3 Pro, the first audio comes sooner; this node returns the completed file. Not available on S3 Pro Free, which accepts it without a speed-up.',
					},
					{ name: 'Normal (Higher Quality)', value: 'normal' },
				],
				default: 'balanced',
				description: 'Trade-off between speed and quality',
			},
			{
				displayName: 'MP3 Bitrate',
				name: 'mp3Bitrate',
				type: 'options',
				options: [
					{ name: '64 Kbps', value: 64 },
					{ name: '128 Kbps', value: 128 },
					{ name: '192 Kbps', value: 192 },
				],
				default: 128,
				description: 'Bitrate of MP3 output. Used only when the output format is MP3.',
			},
			{
				displayName: 'Normalize Text',
				name: 'normalize',
				type: 'boolean',
				default: true,
				description: 'Whether to normalize and clean the input text',
			},
			{
				displayName: 'Opus Bitrate',
				name: 'opusBitrate',
				type: 'options',
				options: [
					{ name: '24 Kbps', value: 24 },
					{ name: '32 Kbps', value: 32 },
					{ name: '48 Kbps', value: 48 },
					{ name: '64 Kbps', value: 64 },
					{ name: 'Automatic', value: -1000 },
				],
				default: -1000,
				description: 'Bitrate of Opus output. Used only when the output format is Opus.',
			},
			// One Sample Rate per output format, offering only the rates the API accepts for it.
			{
				...sampleRateOption,
				options: [
					{ name: '32 kHz', value: 32000 },
					{ name: '44.1 kHz', value: 44100 },
				],
				default: 44100,
				displayOptions: { show: { '/format': ['mp3'] } },
			},
			{
				...sampleRateOption,
				options: [
					{ name: '8 kHz', value: 8000 },
					{ name: '16 kHz', value: 16000 },
					{ name: '24 kHz', value: 24000 },
					{ name: '32 kHz', value: 32000 },
					{ name: '44.1 kHz', value: 44100 },
				],
				default: 44100,
				displayOptions: { show: { '/format': ['wav', 'pcm'] } },
			},
			{
				...sampleRateOption,
				options: [{ name: '48 kHz', value: 48000 }],
				default: 48000,
				displayOptions: { show: { '/format': ['opus'] } },
			},
			{
				displayName: 'Speed',
				name: 'speed',
				type: 'number',
				typeOptions: {
					minValue: 0.5,
					maxValue: 2,
					numberPrecision: 1,
				},
				default: 1,
				description: 'Speech speed multiplier (0.5 to 2.0)',
			},
			{
				displayName: 'Temperature',
				name: 'temperature',
				type: 'number',
				typeOptions: {
					minValue: 0,
					maxValue: 1,
					numberPrecision: 2,
				},
				default: 0.7,
				description:
					'Controls randomness in generation. Higher values produce more varied output. S3 Pro sets its own sampling, so this value does not change its audio.',
			},
			{
				displayName: 'Top P',
				name: 'topP',
				type: 'number',
				typeOptions: {
					minValue: 0.01,
					maxValue: 1,
					numberPrecision: 2,
				},
				default: 0.7,
				description:
					'Nucleus sampling parameter for token selection, above 0 and up to 1. S3 Pro sets its own sampling, so this value does not change its audio.',
			},
			{
				displayName: 'Volume',
				name: 'volume',
				type: 'number',
				typeOptions: {
					minValue: -20,
					maxValue: 20,
					numberPrecision: 1,
				},
				default: 0,
				description: 'Volume change in decibels (-20 to 20). 0 leaves the volume unchanged.',
			},
		],
	},
];
