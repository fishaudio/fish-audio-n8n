import {
	NodeConnectionTypes,
	NodeOperationError,
	type IDataObject,
	type IExecuteFunctions,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
} from 'n8n-workflow';

import { speechDescription } from './resources/speech';
import { accountDescription } from './resources/account';
import { voiceModelDescription } from './resources/voiceModel';
import { listSearch } from './methods';
import {
	API_BASE_URL,
	MIME_TYPES,
	addApiMessage,
	addTraceDetails,
	assertNotBlank,
	continueOnFailJson,
	fishAudioApiRequest,
	isNodeApiError,
	isNodeOperationError,
} from './GenericFunctions';

export class Fishaudio implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Fish Audio',
		name: 'fishaudio',
		icon: { light: 'file:fishaudio.svg', dark: 'file:fishaudio.dark.svg' },
		group: ['transform'],
		version: [1, 1.1, 1.2, 1.3, 1.4],
		defaultVersion: 1.4,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Use Fish Audio for text-to-speech and voice generation',
		defaults: {
			name: 'Fish Audio',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'fishaudioApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Speech',
						value: 'speech',
						description: 'Text-to-speech and speech-to-text conversion',
					},
					{
						name: 'Voice Model',
						value: 'voiceModel',
						description: 'Manage voice models for cloning',
					},
					{
						name: 'Account',
						value: 'account',
						description: 'Account information and credits',
					},
				],
				default: 'speech',
			},
			...speechDescription,
			...voiceModelDescription,
			...accountDescription,
		],
	};

	methods = { listSearch };

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const resource = this.getNodeParameter('resource', 0) as string;
		const operation = this.getNodeParameter('operation', 0) as string;
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				let results: INodeExecutionData[];

				if (resource === 'speech') {
					if (operation === 'generate') {
						results = await executeSpeechGenerate.call(this, i);
					} else if (operation === 'transcribe') {
						results = await executeSpeechTranscribe.call(this, i);
					} else {
						throw new NodeOperationError(
							this.getNode(),
							`Unsupported operation: ${operation}`,
						);
					}
				} else if (resource === 'account') {
					if (operation === 'getCredits') {
						results = await executeAccountGetCredits.call(this, i);
					} else {
						throw new NodeOperationError(
							this.getNode(),
							`Unsupported operation: ${operation}`,
						);
					}
				} else if (resource === 'voiceModel') {
					switch (operation) {
						case 'list':
							results = await executeVoiceModelList.call(this, i);
							break;
						case 'get':
							results = await executeVoiceModelGet.call(this, i);
							break;
						case 'create':
							results = await executeVoiceModelCreate.call(this, i);
							break;
						case 'delete':
							results = await executeVoiceModelDelete.call(this, i);
							break;
						default:
							throw new NodeOperationError(
								this.getNode(),
								`Unsupported operation: ${operation}`,
							);
					}
				} else {
					throw new NodeOperationError(
						this.getNode(),
						`Unsupported resource: ${resource}`,
					);
				}

				returnData.push(...results);
			} catch (error) {
				addApiMessage(error);
				addTraceDetails(error);
				if (this.continueOnFail()) {
					returnData.push({ json: continueOnFailJson(error), pairedItem: { item: i } });
					continue;
				}
				// Keep errors that already carry n8n context; wrap anything else so it shows the item.
				const nodeError =
					isNodeApiError(error) || isNodeOperationError(error)
						? error
						: new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
				// n8n's request helper does not know the item; the error panel shows it only when set.
				nodeError.context.itemIndex ??= i;
				throw nodeError;
			}
		}

		return [returnData];
	}
}

async function executeSpeechGenerate(
	this: IExecuteFunctions,
	itemIndex: number,
): Promise<INodeExecutionData[]> {
	const text = this.getNodeParameter('text', itemIndex) as string;
	assertNotBlank.call(this, text, 'Text', itemIndex);
	const voiceIdParam = this.getNodeParameter('voiceId', itemIndex, {
		value: '',
	}) as string | { value: string };
	const voiceId = typeof voiceIdParam === 'string' ? voiceIdParam : voiceIdParam.value;
	// n8n fills a missing value with the default of the node's version, so nodes keep the
	// model they were saved with: s2-pro before 1.1, s2.1-pro on 1.1 and 1.2, s3-pro from 1.3.
	const model = this.getNodeParameter('model', itemIndex) as string;
	const format = this.getNodeParameter('format', itemIndex, 'mp3') as string;
	const binaryPropertyName = this.getNodeParameter(
		'binaryPropertyName',
		itemIndex,
		'data',
	) as string;
	const additionalOptions = this.getNodeParameter('additionalOptions', itemIndex, {}) as {
		latency?: string;
		speed?: number;
		sampleRate?: number;
		normalize?: boolean;
		temperature?: number;
		topP?: number;
		volume?: number;
		mp3Bitrate?: number;
		opusBitrate?: number;
		chunkLength?: number;
		language?: string;
	};

	const body: IDataObject = {
		text,
		format,
	};

	if (voiceId) {
		body.reference_id = voiceId;
	}

	// Sent as given; the API checks the tag. Empty means not set, so nothing is sent.
	if (additionalOptions.language) {
		body.language = additionalOptions.language;
	}
	if (additionalOptions.latency) {
		body.latency = additionalOptions.latency;
	}
	if (additionalOptions.speed !== undefined || additionalOptions.volume !== undefined) {
		const prosody: IDataObject = {};
		if (additionalOptions.speed !== undefined) {
			prosody.speed = additionalOptions.speed;
		}
		if (additionalOptions.volume !== undefined) {
			prosody.volume = additionalOptions.volume;
		}
		body.prosody = prosody;
	}
	if (additionalOptions.mp3Bitrate !== undefined) {
		body.mp3_bitrate = additionalOptions.mp3Bitrate;
	}
	if (additionalOptions.opusBitrate !== undefined) {
		// The API takes the Opus bitrate in bits per second; -1000 means automatic.
		body.opus_bitrate =
			additionalOptions.opusBitrate > 0
				? additionalOptions.opusBitrate * 1000
				: additionalOptions.opusBitrate;
	}
	if (additionalOptions.chunkLength !== undefined) {
		body.chunk_length = additionalOptions.chunkLength;
	}
	// 0 is Format Default: the API picks the rate for the output format. An expression can
	// return it as text ("0"), so compare as a number.
	if (Number(additionalOptions.sampleRate ?? 0) !== 0) {
		body.sample_rate = additionalOptions.sampleRate;
	}
	if (additionalOptions.normalize !== undefined) {
		body.normalize = additionalOptions.normalize;
	}
	if (additionalOptions.temperature !== undefined) {
		body.temperature = additionalOptions.temperature;
	}
	if (additionalOptions.topP !== undefined) {
		body.top_p = additionalOptions.topP;
	}

	const response = await fishAudioApiRequest.call(this, 'POST', '/v1/tts', body, undefined, {
		encoding: 'arraybuffer',
		json: false,
		headers: { model },
	});

	const binaryData = await this.helpers.prepareBinaryData(
		Buffer.from(response as ArrayBuffer),
		`output.${format}`,
		MIME_TYPES[format] || 'audio/mpeg',
	);

	return [
		{
			json: { model, format, voiceId, textLength: text.length },
			binary: { [binaryPropertyName]: binaryData },
			pairedItem: { item: itemIndex },
		},
	];
}

async function executeSpeechTranscribe(
	this: IExecuteFunctions,
	itemIndex: number,
): Promise<INodeExecutionData[]> {
	const binaryPropertyName = this.getNodeParameter(
		'binaryPropertyName',
		itemIndex,
		'data',
	) as string;
	const options = this.getNodeParameter('options', itemIndex, {}) as {
		language?: string;
		includeTimestamps?: boolean;
	};
	// n8n fills a missing value with the default of the node's version: transcribe-1 (the
	// API default) before 1.2, transcribe-1-pro on 1.2 and 1.3, transcribe-2-pro from 1.4.
	const sttModel = this.getNodeParameter('sttModel', itemIndex) as string;

	const binaryData = this.helpers.assertBinaryData(itemIndex, binaryPropertyName);
	const audioBuffer = await this.helpers.getBinaryDataBuffer(itemIndex, binaryPropertyName);

	// Build multipart form data
	const formData = new FormData();
	formData.append(
		'audio',
		new Blob([audioBuffer], { type: binaryData.mimeType || 'audio/mpeg' }),
		binaryData.fileName || 'audio.mp3',
	);

	if (options.language) {
		formData.append('language', options.language);
	}
	// The API leaves timestamps out unless asked, so send the option either way.
	formData.append('ignore_timestamps', String(options.includeTimestamps === false));

	const response = await this.helpers.httpRequestWithAuthentication.call(this, 'fishaudioApi', {
		method: 'POST',
		baseURL: API_BASE_URL,
		url: '/v1/asr',
		body: formData,
		headers: { model: sttModel },
	});

	return [
		{
			json: response as IDataObject,
			pairedItem: { item: itemIndex },
		},
	];
}

async function executeAccountGetCredits(
	this: IExecuteFunctions,
	itemIndex: number,
): Promise<INodeExecutionData[]> {
	const accountData = await fishAudioApiRequest.call(this, 'GET', '/wallet/self/api-credit');

	return [{ json: accountData as IDataObject, pairedItem: { item: itemIndex } }];
}

// Voice Model Operations

const MODEL_ID_HINT = ' Pick a voice model from the list or enter its 32-character ID.';

async function executeVoiceModelList(
	this: IExecuteFunctions,
	itemIndex: number,
): Promise<INodeExecutionData[]> {
	const returnAll = this.getNodeParameter('returnAll', itemIndex) as boolean;
	const limit = this.getNodeParameter('limit', itemIndex, 50) as number;
	const filters = this.getNodeParameter('filters', itemIndex, {}) as {
		selfOnly?: boolean;
		title?: string;
		tags?: string;
		language?: string;
		sortBy?: string;
	};

	const qs: IDataObject = {
		page_size: returnAll ? 100 : limit,
		page_number: 1,
	};

	if (filters.selfOnly) {
		qs.self = true;
	}
	if (filters.title) {
		qs.title = filters.title;
	}
	if (filters.tags) {
		qs.tag = filters.tags
			.split(',')
			.map((t) => t.trim())
			.filter((t) => t !== '');
	}
	if (filters.language) {
		qs.language = filters.language;
	}
	if (filters.sortBy) {
		qs.sort_by = filters.sortBy;
	}

	// The API reads several tags as tag=a&tag=b. n8n's default, tag[0]=a, is ignored by the API.
	const requestOptions = { arrayFormat: 'repeat' as const };
	const returnData: INodeExecutionData[] = [];

	if (returnAll) {
		let hasMore = true;
		while (hasMore) {
			const response = (await fishAudioApiRequest.call(
				this,
				'GET',
				'/model',
				undefined,
				qs,
				requestOptions,
			)) as {
				items: IDataObject[];
				total: number;
			};
			for (const item of response.items) {
				returnData.push({ json: item, pairedItem: { item: itemIndex } });
			}
			// The total can be larger than what the API serves (111 for the tags male and
			// english, with 110 voices served), so an empty page also ends the list.
			if (response.items.length === 0 || returnData.length >= response.total) {
				hasMore = false;
			} else {
				qs.page_number = (qs.page_number as number) + 1;
			}
		}
	} else {
		const response = (await fishAudioApiRequest.call(
			this,
			'GET',
			'/model',
			undefined,
			qs,
			requestOptions,
		)) as {
			items: IDataObject[];
		};
		for (const item of response.items) {
			returnData.push({ json: item, pairedItem: { item: itemIndex } });
		}
	}

	return returnData;
}

async function executeVoiceModelGet(
	this: IExecuteFunctions,
	itemIndex: number,
): Promise<INodeExecutionData[]> {
	const modelIdParam = this.getNodeParameter('modelId', itemIndex) as
		| string
		| { value: string };
	const modelId = typeof modelIdParam === 'string' ? modelIdParam : modelIdParam.value;
	assertNotBlank.call(this, modelId, 'Voice Model', itemIndex, MODEL_ID_HINT);

	const response = await fishAudioApiRequest.call(this, 'GET', `/model/${modelId}`);

	return [{ json: response as IDataObject, pairedItem: { item: itemIndex } }];
}

async function executeVoiceModelCreate(
	this: IExecuteFunctions,
	itemIndex: number,
): Promise<INodeExecutionData[]> {
	const title = this.getNodeParameter('title', itemIndex) as string;
	assertNotBlank.call(this, title, 'Title', itemIndex);
	const voiceAudioField = this.getNodeParameter('voiceAudioField', itemIndex) as string;
	const options = this.getNodeParameter('options', itemIndex, {}) as {
		description?: string;
		visibility?: string;
		tags?: string;
		coverImageField?: string;
		enhanceAudioQuality?: boolean;
	};

	const formData = new FormData();
	formData.append('title', title);
	formData.append('type', 'tts');
	formData.append('train_mode', 'fast');

	// Add voice audio file(s)
	const binaryData = this.helpers.assertBinaryData(itemIndex, voiceAudioField);
	const audioBuffer = await this.helpers.getBinaryDataBuffer(itemIndex, voiceAudioField);
	formData.append(
		'voices',
		new Blob([audioBuffer], { type: binaryData.mimeType || 'audio/mpeg' }),
		binaryData.fileName || 'voice.mp3',
	);

	if (options.description) {
		formData.append('description', options.description);
	}
	if (options.visibility) {
		// Earlier versions offered 'unlisted', which the API rejects; it expects 'unlist'.
		formData.append(
			'visibility',
			options.visibility === 'unlisted' ? 'unlist' : options.visibility,
		);
	}
	if (options.enhanceAudioQuality !== undefined) {
		formData.append('enhance_audio_quality', String(options.enhanceAudioQuality));
	}
	if (options.tags) {
		const tags = options.tags.split(',').map((t) => t.trim());
		for (const tag of tags) {
			formData.append('tags', tag);
		}
	}
	if (options.coverImageField) {
		const itemBinary = this.getInputData()[itemIndex]?.binary;
		if (itemBinary?.[options.coverImageField]) {
			const coverBuffer = await this.helpers.getBinaryDataBuffer(
				itemIndex,
				options.coverImageField,
			);
			const coverData = this.helpers.assertBinaryData(itemIndex, options.coverImageField);
			formData.append(
				'cover_image',
				new Blob([coverBuffer], { type: coverData.mimeType || 'image/png' }),
				coverData.fileName || 'cover.png',
			);
		}
	}

	const response = await this.helpers.httpRequestWithAuthentication.call(this, 'fishaudioApi', {
		method: 'POST',
		baseURL: API_BASE_URL,
		url: '/model',
		body: formData,
	});

	return [{ json: response as IDataObject, pairedItem: { item: itemIndex } }];
}

async function executeVoiceModelDelete(
	this: IExecuteFunctions,
	itemIndex: number,
): Promise<INodeExecutionData[]> {
	const modelIdParam = this.getNodeParameter('modelId', itemIndex) as
		| string
		| { value: string };
	const modelId = typeof modelIdParam === 'string' ? modelIdParam : modelIdParam.value;
	assertNotBlank.call(this, modelId, 'Voice Model', itemIndex, MODEL_ID_HINT);

	await fishAudioApiRequest.call(this, 'DELETE', `/model/${modelId}`);

	return [{ json: { success: true, deletedModelId: modelId }, pairedItem: { item: itemIndex } }];
}
