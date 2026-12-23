import type {
	IExecuteFunctions,
	ILoadOptionsFunctions,
	IHttpRequestMethods,
	IDataObject,
	IHttpRequestOptions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';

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
		// n8n's request helper already throws a NodeApiError that holds the API's reply. Keep
		// it: wrapping it again drops the reply when it comes from another copy of n8n-workflow.
		const apiError = isNodeApiError(error)
			? error
			: new NodeApiError(this.getNode(), error as JsonObject);
		throw apiError;
	}
}

/**
 * Stops an item whose required text resolved to nothing or only spaces, before any request.
 * n8n's own "required" check sees only a field left empty in the editor; an expression that
 * reads an empty or missing field gets through. The API would then make a near-silent file
 * from empty text, or answer "Not Found" for an empty voice model ID.
 */
export function assertNotBlank(
	this: IExecuteFunctions,
	value: unknown,
	field: string,
	itemIndex: number,
	hint = '',
): void {
	if (typeof value === 'string' ? value.trim() !== '' : value !== undefined && value !== null) {
		return;
	}
	throw new NodeOperationError(this.getNode(), `${field} is empty`, {
		itemIndex,
		description: `${field} is empty or only spaces for this item.${hint} If it is an expression, check that the field it reads has a value for this item.`,
	});
}

/**
 * The output item for a failed item under Continue On Fail. `error` keeps n8n's message, as
 * before. `message` adds what the error panel shows below it: the API's reason and the trace
 * ID. Only these two keys are used: with "Continue (using error output)", n8n sends an item to
 * the error output only when its JSON holds `error`, or `error` and `message`, and nothing
 * else (n8n 1.x and 2.x; newer versions also allow `details`).
 */
export function continueOnFailJson(error: unknown): IDataObject {
	const json: IDataObject = { error: (error as Error).message };
	const description = (error as { description?: unknown }).description;
	if (typeof description === 'string' && description !== '' && description !== json.error) {
		json.message = description;
	}
	return json;
}

/**
 * n8n's errors are checked by name, not with `instanceof`. A node folder can hold a second
 * copy of n8n-workflow (another package installed by hand with npm can bring one), and then
 * n8n's errors are not instances of the classes this node imports.
 */
export function isNodeApiError(error: unknown): error is NodeApiError {
	return error instanceof NodeApiError || isNamedN8nError(error, 'NodeApiError');
}

export function isNodeOperationError(error: unknown): error is NodeOperationError {
	return error instanceof NodeOperationError || isNamedN8nError(error, 'NodeOperationError');
}

function isNamedN8nError(error: unknown, name: string): boolean {
	return (
		error instanceof Error &&
		error.name === name &&
		typeof (error as { context?: unknown }).context === 'object'
	);
}

/**
 * Puts the API's own error message in the description when n8n could not read it. A
 * request made for binary audio (Speech > Generate) gets its error body as raw bytes, so
 * n8n shows only "Bad request - please check your parameters" and drops the reason, such
 * as "Invalid sample rate 8000 for format audio/mpeg. Supported sample rates: 32000,
 * 44100". JSON responses are already read by n8n and are left unchanged.
 */
export function addApiMessage(error: unknown): void {
	if (!isNodeApiError(error)) {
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
	if (!isNodeApiError(error)) {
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
