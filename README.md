<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/fishaudio/fish-audio-n8n/refs/heads/main/.github/assets/banner-dark.svg" />
  <img alt="Fish Audio n8n Integration" src="https://raw.githubusercontent.com/fishaudio/fish-audio-n8n/refs/heads/main/.github/assets/banner-light.svg" />
</picture>

# Fish Audio for n8n

[![npm version](https://img.shields.io/npm/v/@fishaudio/n8n-nodes-fishaudio)](https://www.npmjs.com/package/@fishaudio/n8n-nodes-fishaudio)
[![License](https://img.shields.io/github/license/fishaudio/fish-audio-n8n)](https://github.com/fishaudio/fish-audio-n8n/blob/main/LICENSE)

The official n8n community node for [Fish Audio](https://fish.audio): text to speech, speech to text and voice cloning in your n8n workflows.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

> **The package is now `@fishaudio/n8n-nodes-fishaudio`.** It was previously published as `n8n-nodes-fishaudio`, which keeps working. See [Move from n8n-nodes-fishaudio](#move-from-n8n-nodes-fishaudio).

## Installation

- **Self-hosted n8n:** open **Settings → Community nodes → Install**, enter `@fishaudio/n8n-nodes-fishaudio` and confirm. For other ways to install, see n8n's [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/).
- **n8n Cloud:** open the nodes panel, search for **Fish Audio** and install it from there. Cloud offers only community nodes that n8n has verified.

## Credentials

1. Create an account at [fish.audio](https://fish.audio).
2. Open [API Keys](https://fish.audio/app/api-keys) and create a key.
3. In n8n, create a **Fish Audio API** credential and paste the key. n8n checks the key when you save.

## Operations

### Speech

| Operation      | Description                                                                                                                                                                        |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Generate**   | Convert text to speech. Choose the model (S3 Pro is recommended), the voice, the output format (MP3, WAV, PCM or Opus) and options such as speed, volume, bitrate and sample rate. |
| **Transcribe** | Convert speech to text. Choose the model (Transcribe 2 Pro is recommended) and the language, and get timestamps for each segment.                                                  |

Transcribe 2 Pro and Transcribe 1 Pro mark speakers in `text` (for example `<|speaker:0|> Hello`) and, with Include Timestamps on, return them in `speaker_turns`.

### Voice Model

| Operation  | Description                             |
| ---------- | --------------------------------------- |
| **List**   | List voice models                       |
| **Get**    | Get the details of a voice model        |
| **Create** | Create a voice model from audio samples |
| **Delete** | Delete a voice model                    |

### Account

| Operation       | Description                   |
| --------------- | ----------------------------- |
| **Get Credits** | Check your API credit balance |

The node can also be used as a tool by n8n's AI Agent.

## Workflow templates

The [`templates`](https://github.com/fishaudio/fish-audio-n8n/tree/main/templates) folder in the GitHub repository has workflows you can import. Download a template's file (open it on GitHub and select **Download raw file**). In n8n, open a new workflow and select **⋯ → Import → From file** (**Import from File** in n8n 1.x), then choose the file. Then follow the setup note in the template: create the credential that protects its webhook or form (Header Auth or Basic Auth), select your Fish Audio credential in each Fish Audio node, and publish the workflow (**Active** toggle in n8n 1.x).

| Template                          | What it does                                                                       | File                                                                                                                         |
| --------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Text to speech API                | A webhook that takes `{"text": "...", "voice_id": "..."}` and returns an MP3 file. | [`text-to-speech-api.json`](https://github.com/fishaudio/fish-audio-n8n/blob/main/templates/text-to-speech-api.json)         |
| Transcribe an uploaded audio file | A form where people upload a recording and see its transcript.                     | [`transcribe-audio-form.json`](https://github.com/fishaudio/fish-audio-n8n/blob/main/templates/transcribe-audio-form.json)   |
| Re-voice a recording              | A form that transcribes a recording and returns the same words in another voice.   | [`revoice-recording-form.json`](https://github.com/fishaudio/fish-audio-n8n/blob/main/templates/revoice-recording-form.json) |

The templates need version 0.5.0 or later; they do not work with the old `n8n-nodes-fishaudio` package.

## Move from n8n-nodes-fishaudio

`@fishaudio/n8n-nodes-fishaudio` is the same node as `n8n-nodes-fishaudio`, published by Fish Audio's npm organization from this repository. New versions are published as `@fishaudio/n8n-nodes-fishaudio`.

**Nothing breaks if you wait.** Workflows that use `n8n-nodes-fishaudio` keep working. From version 0.5.0, that node shows a notice at the top of its settings.

- **Self-hosted n8n:** you can switch now.
- **n8n Cloud:** switch once `@fishaudio/n8n-nodes-fishaudio` appears in the nodes panel. Cloud installs only nodes that n8n has verified.

The two packages can't be installed at the same time. Both provide the Fish Audio credential, and n8n 2.50 and later refuse to install the second one with "Package … cannot be loaded. It declares credential types that already exist". So you replace the old package with the new one, then change the node type that each workflow stores, from `n8n-nodes-fishaudio.…` to `@fishaudio/n8n-nodes-fishaudio.…`.

n8n's API changes the node type in place. Your workflows keep everything else: their IDs, node IDs, webhook and form URLs, credentials, the items a Remove Duplicates node has already seen, and whether they are published. Your Fish Audio credential stays, so you don't need to enter the API key again. Don't export the workflows and import them again in the editor: an import gives every node a new ID, so a form's URL changes and Remove Duplicates forgets what it has seen.

- **Self-hosted n8n:** you can switch now.
- **n8n Cloud:** switch once `@fishaudio/n8n-nodes-fishaudio` appears in the nodes panel. Cloud installs only nodes that n8n has verified. The n8n API is available on the Starter, Pro and Enterprise plans, not on the free trial. On the free trial, keep the old package until your plan has the API.

You need a terminal with `curl` and `jq`. From the moment you uninstall the old package until step 4 has run, the Fish Audio nodes don't run: a published workflow fails with "Unrecognized node type: n8n-nodes-fishaudio.fishaudio". Step 4 takes seconds, so prepare steps 1 and 2 first.

1. In n8n, open **Settings → n8n API** and create an API key. If n8n asks for scopes (n8n 2.14 and later), select `workflow:list`, `workflow:read`, `workflow:update` and `workflow:activate`. Without `workflow:activate`, n8n saves the change as a draft and doesn't publish it. Then, in the terminal, set your n8n address and the key:

   ```bash
   export N8N_URL=https://n8n.example.com
   export N8N_API_KEY=your-api-key
   ```

   If a published workflow shows unpublished changes, publish or discard them now: step 4 publishes the workflow as it is in the editor.

2. List the workflows that use the old package, and save a copy of each as a backup:

   ```bash
   curl -s --fail-with-body -H "X-N8N-API-KEY: $N8N_API_KEY" "$N8N_URL/api/v1/workflows?limit=250" \
     | jq -r '.data[] | select(any(.nodes[]; .type | startswith("n8n-nodes-fishaudio."))) | .id' > fishaudio-workflows.txt
   while read -r id; do
     curl -s --fail-with-body -H "X-N8N-API-KEY: $N8N_API_KEY" "$N8N_URL/api/v1/workflows/$id" > "backup-$id.json"
   done < fishaudio-workflows.txt
   ```

   `fishaudio-workflows.txt` now lists their IDs. The command reads up to 250 workflows; if you have more, see [pagination](https://docs.n8n.io/api/pagination/) in n8n's API documentation.

3. Wait until no execution of these workflows is queued, running or waiting (for example at a Wait node or a form): such an execution fails once the old node is uninstalled. Then open **Settings → Community nodes**, uninstall `n8n-nodes-fishaudio` and install `@fishaudio/n8n-nodes-fishaudio`.
4. Change the node types:

   ```bash
   while read -r id; do
     curl -s --fail-with-body -H "X-N8N-API-KEY: $N8N_API_KEY" "$N8N_URL/api/v1/workflows/$id" \
       | jq '{name, nodes: (.nodes | map(.type |= sub("^n8n-nodes-fishaudio\\."; "@fishaudio/n8n-nodes-fishaudio."))), connections, settings}' \
       | curl -s --fail-with-body -X PUT -H "X-N8N-API-KEY: $N8N_API_KEY" -H "Content-Type: application/json" --data @- "$N8N_URL/api/v1/workflows/$id" \
       | jq -r '"\(.id) \(.name): published \(.active)"'
   done < fishaudio-workflows.txt
   ```

   It prints each workflow and whether it is published. Only the start of each Fish Audio node's type changes, for the Fish Audio node and for the Fish Audio tool of an AI Agent. Names, parameters, versions (and so the model each node uses), settings, notes and credentials stay as they are. A published workflow is published again; an unpublished one stays unpublished. If a line shows an error instead, that workflow is unchanged; the message says why.

5. Run each workflow once to check it. Then delete the API key if you don't need it any more.

After the switch, executions from before it can't be retried with their original workflow, and restoring a workflow version from before it brings back the old node type.

## Resources

- [Fish Audio](https://fish.audio)
- [Fish Audio API documentation](https://docs.fish.audio)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/community-nodes/)
- [Releasing this package](RELEASING.md)
