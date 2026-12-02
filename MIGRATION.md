# Move from n8n-nodes-fishaudio to @fishaudio/n8n-nodes-fishaudio

`@fishaudio/n8n-nodes-fishaudio` is the same node as `n8n-nodes-fishaudio`, under a new package name. Each workflow stores the package name in its node types: `n8n-nodes-fishaudio.fishaudio` becomes `@fishaudio/n8n-nodes-fishaudio.fishaudio`, and `n8n-nodes-fishaudio.fishaudioTool` becomes `@fishaudio/n8n-nodes-fishaudio.fishaudioTool`.

The two packages can't be installed at the same time: both provide the Fish Audio credential. So you uninstall the old package, install the new one, and replace each Fish Audio node in the editor. After the uninstall, the old nodes stay in your workflows but no longer run: n8n marks them as not installed (on n8n 2.50.6, the Fish Audio icon with a red install badge). Your Fish Audio credential stays.

These steps were walked on self-hosted n8n 2.50.6. On n8n Cloud, wait until `@fishaudio/n8n-nodes-fishaudio` appears in the nodes panel.

## Before the swap

1. **Note the old version.** Open **Settings → Community nodes**. The version is shown next to `n8n-nodes-fishaudio`. You need it to set the model later.
2. **List the affected workflows.** On the same page, open the package's **⋯** menu and choose **Uninstall package**. The dialog lists every workflow that uses the package, archived ones included. Note them, then click **Cancel**. The list misses one case: a Fish Audio node inside an **Execute Sub-workflow** node whose source is **Define Below**. If you use Define Below, open those nodes and look for `n8n-nodes-fishaudio` in their workflow JSON.
3. **Back up each workflow.** Open it and choose **⋯ → Export JSON** (if n8n asks whether the export is for an AI tool, click **Skip**). Keep the files. They hold each old node's fields and settings, which you copy to the new node.
4. **Wait for running executions to finish.** An execution that is running or waiting (for example at a Wait node or a form) fails once the old node is gone.

## Swap the packages

In **Settings → Community nodes**, uninstall `n8n-nodes-fishaudio`, then click **Install** and enter `@fishaudio/n8n-nodes-fishaudio`. From now until you finish a workflow, its Fish Audio nodes don't run, and a published workflow fails when it reaches one.

Don't use any **Install** button that the old nodes or the nodes panel offer for the old package: that brings the old package back. In the nodes panel, pick the **Fish Audio** entry marked **Installed**.

## Replace the nodes in each workflow

Replace every old Fish Audio node in a workflow before you save it: n8n won't save a workflow that still contains one ("Unrecognized node type"). Archived workflows can wait until you restore them.

For each old node, find it in the exported file (its `"type"` starts with `n8n-nodes-fishaudio.`). Then:

1. **Replace it.** Delete the old node. Add **Fish Audio** from the nodes panel with the same action, and connect it where the old one was. A Fish Audio tool goes on the same AI Agent's **Tool** connector.
2. **Give it the old name.** Rename the node to its old `"name"`. Expressions in other nodes find a node by its name.
3. **Copy the fields** from `"parameters"`: text, voice, format, options, and for a tool its description. n8n picks your Fish Audio credential; if you have several, choose the one in `"credentials"`.
4. **Set the model explicitly.** A new node starts with the newest default model. Use `"model"` (Generate) or `"sttModel"` (Transcribe) from the file. If the file has none, the old node used its default:

   | Old package | `"typeVersion"` | Generate used | Transcribe used |
   | --- | --- | --- | --- |
   | 0.3.1 and earlier | 1 | S1 | no model sent (the API chose) |
   | 0.4.0 | 1 | S2 Pro | no model sent (the API chose) |
   | 0.5.0 | 1 | S2 Pro | Transcribe 1 |
   | 0.5.0 | 1.1 | S2.1 Pro | Transcribe 1 |
   | 0.5.0 | 1.2 | S2.1 Pro | Transcribe 1 Pro |

5. **Copy the node settings** on the **Settings** tab: **Execute Once** (`"executeOnce"`), **Retry On Fail** with **Max. Tries** and **Wait Between Tries** (`"retryOnFail"`, `"maxTries"`, `"waitBetweenTries"`), **On Error** (`"onError"`), **Always Output Data** (`"alwaysOutputData"`) and **Notes** (`"notes"`).
6. **Disable it again if it was disabled.** If the old node has `"disabled": true`, deactivate the new node before you test or publish. A new node is always active, so a disabled Delete Voice Model node would run.

Then test and publish:

- If the workflow deletes or changes voice models, test it with throwaway input, such as a voice model you created for the test.
- Publish the workflow if it was published; otherwise save it. Then check it: run it once, or watch its next execution under **Executions**.

Only the Fish Audio nodes get new IDs. Webhook and form URLs belong to other nodes and stay the same.

After the switch, executions from before it can't be retried with their original workflow, and restoring a workflow version from before it brings back the old node type.
