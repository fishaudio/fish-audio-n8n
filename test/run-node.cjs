// Runs the Fish Audio node's execute() on one item, as n8n would for a node saved with
// `parameters` at `typeVersion`, and returns the HTTP requests it makes. n8n's own
// Workflow class fills in every value the node does not store, with the default of
// that node version, exactly as it does before a real execution. getNodeParameter reads a
// value as n8n-core's node execution context does: the stored value or the fallback, an
// error if both are missing, then n8n's expression resolver.
const { Workflow } = require('n8n-workflow');
const { Fishaudio } = require('../dist/nodes/Fishaudio/Fishaudio.node.js');

async function runNode(
	parameters,
	typeVersion,
	response = new ArrayBuffer(1),
) {
	const nodeType = new Fishaudio();
	const workflow = new Workflow({
		nodes: [
			{
				id: '1',
				name: 'Fish Audio',
				type: '@fishaudio/n8n-nodes-fishaudio.fishaudio',
				...(typeVersion === undefined ? {} : { typeVersion }),
				position: [0, 0],
				parameters,
			},
		],
		connections: {},
		active: false,
		nodeTypes: { getByName: () => nodeType, getByNameAndVersion: () => nodeType },
	});
	const node = workflow.getNode('Fish Audio');
	const requests = [];
	const context = {
		getInputData: () => [{ json: {}, binary: { data: {} } }],
		getNodeParameter: (name, itemIndex, fallback) => {
			const value = node.parameters[name] ?? fallback;
			if (value === undefined) throw new Error(`Could not get parameter "${name}"`);
			return workflow.expression.getParameterValue(
				value,
				null,
				0,
				itemIndex,
				node.name,
				[{ json: {} }],
				'manual',
				{},
			);
		},
		getNode: () => node,
		continueOnFail: () => false,
		helpers: {
			assertBinaryData: () => ({ mimeType: 'audio/mpeg', fileName: 'a.mp3' }),
			getBinaryDataBuffer: async () => Buffer.from('audio'),
			prepareBinaryData: async () => ({ data: '' }),
			httpRequestWithAuthentication: async (_credential, options) => {
				requests.push(options);
				return response;
			},
		},
	};
	await nodeType.execute.call(context);
	return requests;
}

module.exports = { runNode };
