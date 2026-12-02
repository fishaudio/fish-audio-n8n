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

The [`templates`](https://github.com/fishaudio/fish-audio-n8n/tree/main/templates) folder in the GitHub repository has workflows you can import. In n8n, open a new workflow, select **⋯ → Import → From URL** (**Import from URL** in n8n 1.x) and paste the URL, or download the file and import it from a file. Then follow the setup note in the template: create the credential that protects its webhook or form (Header Auth or Basic Auth), select your Fish Audio credential in each Fish Audio node, and publish the workflow (**Active** toggle in n8n 1.x).

| Template                          | What it does                                                                       | Import URL                                                                                              |
| --------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Text to speech API                | A webhook that takes `{"text": "...", "voice_id": "..."}` and returns an MP3 file. | `https://raw.githubusercontent.com/fishaudio/fish-audio-n8n/main/templates/text-to-speech-api.json`     |
| Transcribe an uploaded audio file | A form where people upload a recording and see its transcript.                     | `https://raw.githubusercontent.com/fishaudio/fish-audio-n8n/main/templates/transcribe-audio-form.json`  |
| Re-voice a recording              | A form that transcribes a recording and returns the same words in another voice.   | `https://raw.githubusercontent.com/fishaudio/fish-audio-n8n/main/templates/revoice-recording-form.json` |

The templates need version 0.5.0 or later; they do not work with the old `n8n-nodes-fishaudio` package.

## Move from n8n-nodes-fishaudio

`@fishaudio/n8n-nodes-fishaudio` is the same node as `n8n-nodes-fishaudio`, published by Fish Audio's npm organization from this repository. New versions are published as `@fishaudio/n8n-nodes-fishaudio`.

**Nothing breaks if you wait.** Workflows that use `n8n-nodes-fishaudio` keep working. From version 0.5.0, that node shows a notice at the top of its settings.

- **Self-hosted n8n:** you can switch now.
- **n8n Cloud:** switch once `@fishaudio/n8n-nodes-fishaudio` appears in the nodes panel. Cloud installs only nodes that n8n has verified.

The two packages can't be installed at the same time. Both provide the Fish Audio credential, and n8n 2.50 and later refuse to install the second one with "Package … cannot be loaded. It declares credential types that already exist". So you export your workflows, replace the old package with the new one, and import the workflows again.

What stays: your Fish Audio credential (you don't need to enter the API key again) and your workflows, with the same IDs. n8n stores the package name in each workflow, so its Fish Audio nodes don't run from the moment you uninstall the old package until you import the changed workflow in step 5. A published workflow fails during that time with "Unrecognized node type: n8n-nodes-fishaudio.fishaudio". Plan the switch for a quiet moment and prepare the files first.

1. Open each workflow that uses Fish Audio and select **⋯ → Export JSON** (**⋯ → Download** in earlier versions). If a published workflow shows unpublished changes, decide about those first: the file holds the draft, and step 6 publishes it. Keep the files as your backup.
2. In each file, replace every `"n8n-nodes-fishaudio.fishaudio"` with `"@fishaudio/n8n-nodes-fishaudio.fishaudio"` and save it. Change nothing else. The nodes keep their names, parameters, version (and so the model they use), settings, notes and credential.
3. Wait until no execution of these workflows is queued, running or waiting (for example at a Wait node or a form). Such an execution runs with the old node and fails once it is uninstalled.
4. Open **Settings → Community nodes**, uninstall `n8n-nodes-fishaudio`, then install `@fishaudio/n8n-nodes-fishaudio`.
5. For each workflow: open it, select all nodes (Ctrl+A, or Cmd+A on macOS), delete them, then select **⋯ → Import → From file** (**Import from File** in earlier versions) and choose the changed file. The Fish Audio nodes now show the Fish Audio icon instead of a question mark.
6. If the workflow is published, **publish** it again (in n8n 1.x, save it while it is active). If it is not published, just save it; publishing would turn it on.
7. Run the workflow once to check it. If it starts with a Webhook or a form, check its production URL: the import gives these nodes new internal IDs, and a URL normally stays the same because its path is saved in the node.

After the switch, executions from before it can't be retried with their original workflow, and restoring a workflow version from before it brings back the old node type.

Don't use the `n8n export:workflow` and `n8n import:workflow` commands to move workflows: by default `import:workflow` unpublishes the workflows it imports, and it overwrites their saved state, such as a polling trigger's position.

## Resources

- [Fish Audio](https://fish.audio)
- [Fish Audio API documentation](https://docs.fish.audio)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/community-nodes/)
- [Releasing this package](RELEASING.md)
