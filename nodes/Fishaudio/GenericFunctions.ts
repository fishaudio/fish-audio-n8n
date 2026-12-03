import type {
	IExecuteFunctions,
	ILoadOptionsFunctions,
	IHttpRequestMethods,
	IDataObject,
	IHttpRequestOptions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

export const API_BASE_URL = 'https://api.fish.audio';

export const MIME_TYPES: Record<string, string> = {
	mp3: 'audio/mpeg',
	wav: 'audio/wav',
	opus: 'audio/opus',
	pcm: 'audio/pcm',
};

export async function fishAudioApiRequest(
	this: IExecuteFunctions | ILoadOptionsFunctions,
	method: IHttpRequestMethods,
	endpoint: string,
	body?: IDataObject,
	qs?: IDataObject,
	options?: Partial<IHttpRequestOptions>,
): Promise<unknown> {
	const requestOptions: IHttpRequestOptions = {
		method,
		baseURL: API_BASE_URL,
		url: endpoint,
		json: true,
		...options,
	};

	if (body && Object.keys(body).length > 0) {
		requestOptions.body = body;
	}

	if (qs && Object.keys(qs).length > 0) {
		requestOptions.qs = qs;
	}

	try {
		return await this.helpers.httpRequestWithAuthentication.call(
			this,
			'fishaudioApi',
			requestOptions,
		);
	} catch (error) {
		throw new NodeApiError(this.getNode(), error as JsonObject);
	}
}

/**
 * Puts the API's own error message in the description when n8n could not read it. A
 * request made for binary audio (Speech > Generate) gets its error body as raw bytes, so
 * n8n shows only "Bad request - please check your parameters" and drops the reason, such
 * as "Invalid sample rate 8000 for format audio/mpeg. Supported sample rates: 32000,
 * 44100". JSON responses are already read by n8n and are left unchanged.
 */
export function addApiMessage(error: unknown): void {
	if (!(error instanceof NodeApiError)) {
		return;
	}
	// n8n 2.34 and later keep the HTTP error as the cause; older versions keep only the body.
	const body =
		(error.cause as { response?: { data?: unknown } } | undefined)?.response?.data ??
		error.context?.data;
	let text: string;
	if (body instanceof Uint8Array) {
		text = Buffer.from(body).toString('utf8');
	} else if (body instanceof ArrayBuffer) {
		text = Buffer.from(body).toString('utf8');
	} else {
		return; // JSON responses: n8n has already read the message.
	}
	let message: unknown;
	try {
		message = (JSON.parse(text) as { message?: unknown }).message;
	} catch {
		return;
	}
	if (typeof message !== 'string' || message === '' || error.description?.includes(message)) {
		return;
	}
	// What n8n found without the body ("Request failed with status code 400") says less.
	error.description = message;
}

/**
 * Adds the Fish Audio trace ID and error code to an API error's description, when the
 * response carries them, so users can quote them to support. n8n keeps the HTTP error
 * as the error's cause. Responses without these headers leave the error unchanged.
 */
export function addTraceDetails(error: unknown): void {
	if (!(error instanceof NodeApiError)) {
		return;
	}
	const headers = (error.cause as { response?: { headers?: Record<string, unknown> } } | undefined)
		?.response?.headers;
	const header = (name: string) => {
		const value = headers?.[name];
		return typeof value === 'string' && value !== '' ? value : undefined;
	};
	const details = [
		['Trace ID', header('x-fish-trace-id')],
		['Error code', header('x-fish-error-code')],
	]
		.filter(([, value]) => value !== undefined)
		.map(([label, value]) => `${label}: ${value}`)
		.join(' · ');
	if (details === '' || error.description?.includes(details)) {
		return;
	}
	error.description = error.description ? `${error.description} (${details})` : details;
}
