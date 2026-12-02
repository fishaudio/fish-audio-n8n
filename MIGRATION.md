# Move from n8n-nodes-fishaudio to @fishaudio/n8n-nodes-fishaudio

`@fishaudio/n8n-nodes-fishaudio` is the same node as `n8n-nodes-fishaudio`. The two packages can't be installed at the same time: both provide the Fish Audio credential, and n8n 2.50 and later refuse to install the second one. So you replace the old package with the new one. Then you change the node type that each workflow stores, from `n8n-nodes-fishaudio.…` to `@fishaudio/n8n-nodes-fishaudio.…`.

Most workflows are changed in place through n8n's API. They keep their IDs, node IDs, webhook and form URLs, credentials, the items a Remove Duplicates node has already seen, and whether they are published. Your Fish Audio credential stays. Don't export workflows and import them again in the editor: an import gives every node a new ID, so a form's URL changes and Remove Duplicates forgets what it has seen.

Some workflows can't be changed safely through the API. Step 2 lists them, and step 5 changes them in the editor.

## Before you start

- **Where it works.** You need n8n's API: every self-hosted edition, and n8n Cloud Starter, Pro and Enterprise. The Cloud free trial has no API; keep the old package there until your plan has it. On Cloud, the new package must also appear in the nodes panel first. These steps were tested on n8n 2.50.6.
- **Tools.** A terminal with `bash`, `curl` and `jq`. Run the commands in a new, empty folder: they write their files there.
- **Downtime.** From the moment you uninstall the old package in step 3 until step 4 (or step 5) is done for a workflow, its Fish Audio nodes don't run. A published workflow fails with "Unrecognized node type: n8n-nodes-fishaudio.fishaudio". Step 4 takes seconds.
- **Freeze editing.** From step 2 until step 5 is done, nobody edits, publishes or unpublishes these workflows. Step 4 sends the copy saved in step 2, and n8n's API overwrites the workflow without checking for changes made since.
- **When a command stops.** Each command stops at the first request that fails and prints n8n's message. Nothing after that point has run. Fix the cause and run the same command again. Running step 4 again is safe: it sends the same saved copies.

## Steps

1. **Create an API key.** Use an account that can see every project: the instance owner or an admin. The API lists only the workflows that the key's account can see, so another account could miss some. In n8n, open **Settings → n8n API** and create a key. If n8n asks for scopes (n8n 2.14 and later), select `workflow:list`, `workflow:read`, `workflow:update` and `workflow:activate`. Then set your n8n address and the key in the terminal:

   ```bash
   export N8N_URL=https://n8n.example.com
   export N8N_API_KEY=your-api-key
   ```

2. **Find the workflows and save a copy of each.** With the old package still installed, run:

   ```bash
   bash <<'EOF'
   set -euo pipefail
   api() { local out; out=$(curl -sS --fail-with-body -H "X-N8N-API-KEY: $N8N_API_KEY" "$@") || { echo "$out" >&2; return 1; }; echo "$out"; }
   : > api.txt; : > editor.txt; cursor=""
   while :; do
     page=$(api "$N8N_URL/api/v1/workflows?limit=250${cursor:+&cursor=$cursor}")
     ids=$(jq -r '.data[] | select(any((.nodes + (.activeVersion.nodes // []))[]; .type | startswith("n8n-nodes-fishaudio."))) | .id' <<<"$page")
     for id in $ids; do
       api "$N8N_URL/api/v1/workflows/$id" > "backup-$id.json"
       jq -e --arg id "$id" '.id == $id and (.nodes | type == "array")' "backup-$id.json" > /dev/null \
         || { echo "$id: backup-$id.json is not that workflow." >&2; exit 1; }
       if jq -e '(.activeVersionId // .versionId) != .versionId' "backup-$id.json" > /dev/null; then
         echo "$id  unpublished changes" >> editor.txt
       elif jq -e 'any(.nodes[]; has("extendsCredential"))' "backup-$id.json" > /dev/null; then
         echo "$id  HTTP Request node with a predefined credential type" >> editor.txt
       else
         echo "$id" >> api.txt
       fi
     done
     cursor=$(jq -r '.nextCursor // empty' <<<"$page")
     [ -n "$cursor" ] || break
   done
   echo "Through the API: $(grep -c . api.txt). In the editor: $(grep -c . editor.txt)."
   cat editor.txt
   EOF
   ```

   It looks at each workflow's editor version and its published version, on every page. For each workflow that uses the old package, it saves `backup-<id>.json` and checks that the file is that workflow. It sorts them into two lists:
   - `api.txt`: changed in step 4.
   - `editor.txt`: not safe through the API, with the reason.
     - **Unpublished changes.** Step 4 would publish them. Open the workflow, then publish the changes or undo them, and run step 2 again. The workflow then moves to `api.txt`.
     - **HTTP Request node with a predefined credential type** (for example a GitHub credential). The API drops a field of that node that the editor uses to show it. Change this workflow in step 5.

3. **Swap the packages.** Wait until no execution of these workflows is queued, running or waiting (for example at a Wait node or a form): such an execution fails once the old node is gone. Then open **Settings → Community nodes**, uninstall `n8n-nodes-fishaudio`, and install `@fishaudio/n8n-nodes-fishaudio`.

4. **Change the workflows in `api.txt`.** Run:

   ```bash
   bash <<'EOF'
   set -euo pipefail
   api() { local out; out=$(curl -sS --fail-with-body -H "X-N8N-API-KEY: $N8N_API_KEY" "$@") || { echo "$out" >&2; return 1; }; echo "$out"; }
   while read -r id; do
     jq '{name, nodes: (.nodes | map(.type |= sub("^n8n-nodes-fishaudio\\."; "@fishaudio/n8n-nodes-fishaudio."))), connections, settings}' "backup-$id.json" \
       | api -X PUT -H "Content-Type: application/json" --data @- "$N8N_URL/api/v1/workflows/$id" > /dev/null
     api "$N8N_URL/api/v1/workflows/$id" > "after-$id.json"
     published=$(jq '.active' "backup-$id.json")
     if ! jq -e --argjson published "$published" '
         ([.nodes[], (.activeVersion.nodes // [])[]] | all(.type | startswith("n8n-nodes-fishaudio.") | not))
         and .active == $published and (.activeVersionId // .versionId) == .versionId' "after-$id.json" > /dev/null; then
       echo "$id: not finished. n8n's copy is in after-$id.json." >&2
       exit 1
     fi
     echo "$id $(jq -r .name "after-$id.json"): done, published $published"
   done < api.txt
   EOF
   ```

   For each workflow, it sends the saved copy with only the start of each Fish Audio node type changed: the Fish Audio node and the Fish Audio tool of an AI Agent. Then it reads the workflow back. It reports "done" only if no version still uses the old package, the published version is the new one, and a published workflow is still published (an unpublished one stays unpublished). If n8n saved the change but didn't publish it, for example because the key lacks `workflow:activate`, the command stops. The live workflow then still uses the old package; fix the key and run step 4 again.

5. **Change the workflows in `editor.txt` by hand.** For each one:
   1. Open it. Each Fish Audio node shows a question mark. Delete it, add a Fish Audio node in its place, and connect it the same way (a Fish Audio tool to the same AI Agent).
   2. Give the new node the old node's name, operation, fields and credential; `backup-<id>.json` holds them. Set the model too: a new node starts with the newest defaults. Other nodes' expressions find the node by its name.
   3. Publish the workflow if it was published; otherwise save it.

   Only the Fish Audio nodes get new IDs. Webhook and form URLs belong to other nodes and stay.

6. **Check.** Run each workflow once. Then end the editing freeze, and delete the API key if you don't need it any more.

After the switch, executions from before it can't be retried with their original workflow, and restoring a workflow version from before it brings back the old node type.
