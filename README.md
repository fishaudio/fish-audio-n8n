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
- **n8n Cloud:** switch once `@fishaudio/n8n-nodes-fishaudio` appears in the nodes panel. Cloud installs only nodes that n8n has verified. The switch needs n8n's API, which the Cloud free trial doesn't have.

The two packages can't be installed at the same time, so the switch replaces the package and then changes the node type stored in each workflow. Follow [the migration guide](https://github.com/fishaudio/fish-audio-n8n/blob/main/MIGRATION.md): it keeps your workflows' IDs, URLs, credentials and published state, and stops at the first error.

## Resources

- [Fish Audio](https://fish.audio)
- [Fish Audio API documentation](https://docs.fish.audio)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/community-nodes/)
- [Releasing this package](RELEASING.md)
