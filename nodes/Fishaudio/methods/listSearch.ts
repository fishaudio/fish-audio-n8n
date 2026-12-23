import type {
	ILoadOptionsFunctions,
	INodeListSearchItems,
	INodeListSearchResult,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';
import { fishAudioApiRequest, isNodeApiError } from '../GenericFunctions';

interface VoiceModel {
	_id: string;
	title: string;
	task_count?: number;
	author?: { _id?: string; nickname?: string };
}

interface VoiceListResponse {
	items?: VoiceModel[];
	total?: number;
}

const PAGE_SIZE = 50;

/**
 * Where the next page of the list starts. `own` is the next page of the user's own voices, 0
 * once they are all listed; `library` is the next page of the public library; `me` is the
 * user's author ID, read from their own voices, so that their public voices are not listed
 * twice.
 */
interface Position {
	own: number;
	library: number;
	me?: string;
}

function readPosition(token: string | undefined): Position {
	try {
		const { own, library, me } = JSON.parse(token ?? '') as Partial<Position>;
		if (Number.isInteger(own) && Number.isInteger(library)) {
			return { own: own as number, library: library as number, me };
		}
	} catch {
		// No token or not ours: start from the first page.
	}
	return { own: 1, library: 1 };
}

function formatVoiceDisplayName(voice: VoiceModel, own: boolean): string {
	const meta: string[] = [];

	if (own) {
		meta.push('your voice');
	} else if (voice.author?.nickname) {
		meta.push(voice.author.nickname);
	}
	if (voice.task_count) {
		meta.push(`${voice.task_count.toLocaleString()} uses`);
	}

	return meta.length ? `${voice.title} (${meta.join(' · ')})` : voice.title;
}

function toResult(voice: VoiceModel, own: boolean): INodeListSearchItems {
	return {
		name: formatVoiceDisplayName(voice, own),
		value: voice._id,
		url: `https://fish.audio/m/${voice._id}`,
	};
}

/** fishAudioApiRequest already throws n8n's error with the API's reply; that one is kept. */
function toApiError(this: ILoadOptionsFunctions, error: unknown): NodeApiError {
	return isNodeApiError(error) ? error : new NodeApiError(this.getNode(), error as JsonObject);
}

async function listPage(
	this: ILoadOptionsFunctions,
	own: boolean,
	title: string | undefined,
	page: number,
): Promise<{ items: VoiceModel[]; more: boolean }> {
	const response = (await fishAudioApiRequest.call(this, 'GET', '/model', undefined, {
		page_size: PAGE_SIZE,
		page_number: page,
		title,
		...(own ? { self: true } : {}),
	})) as VoiceListResponse;
	const items = response.items ?? [];
	// The library's total can be larger than what it serves, so an empty page also ends it.
	return { items, more: items.length > 0 && page * PAGE_SIZE < (response.total ?? 0) };
}

/**
 * The voices for "From List": the user's own voices first, marked "your voice", then the
 * public library without the user's voices. With no key or a wrong one, the own voices are left
 * out and the library still shows.
 */
export async function voiceSearch(
	this: ILoadOptionsFunctions,
	filter?: string,
	paginationToken?: string,
): Promise<INodeListSearchResult> {
	const title = filter || undefined;
	const position = readPosition(paginationToken);
	let me = position.me;
	const results: INodeListSearchItems[] = [];

	if (position.own > 0) {
		try {
			const page = await listPage.call(this, true, title, position.own);
			results.push(...page.items.map((voice) => toResult(voice, true)));
			me ??= page.items.find((voice) => voice.author?._id)?.author?._id;
			if (page.more) {
				return {
					results,
					paginationToken: JSON.stringify({ own: position.own + 1, library: 1, me }),
				};
			}
		} catch (error) {
			// Own voices need a valid key; the public library does not, so go on with it. Any
			// other failure is shown: the user's voices would be missing without a word.
			const apiError = toApiError.call(this, error);
			if (!['401', '403'].includes(String(apiError.httpCode))) {
				throw apiError;
			}
		}
	}

	let library: { items: VoiceModel[]; more: boolean };
	try {
		library = await listPage.call(this, false, title, position.library);
	} catch (error) {
		if (results.length > 0) {
			return { results };
		}
		const apiError = toApiError.call(this, error);
		throw apiError;
	}
	const listed = new Set(results.map((result) => result.value));
	for (const voice of library.items) {
		if (!listed.has(voice._id) && (me === undefined || voice.author?._id !== me)) {
			listed.add(voice._id);
			results.push(toResult(voice, false));
		}
	}
	return {
		results,
		paginationToken: library.more
			? JSON.stringify({ own: 0, library: position.library + 1, me })
			: undefined,
	};
}
