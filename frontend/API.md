# Frontend integration handoff

No server code, Python module, OpenAPI file or shared interface was present. These paths and JSON fields are **provisional browser adapter expectations**. Map existing responses in `src/services/apiClient.ts` and `contract.ts` when the backend contract is shared. This document does not require a server redesign.

## Transport

Set `VITE_API_BASE_URL` to the API root, including any prefix. Use a local URL for development or HTTPS for a public build. The app trims trailing slashes. Requests use JSON POST with no cookies, secret keys, or automatic retries. The server needs to allow the frontend origin and content type for cross-origin requests. Only consented submissions go to the API. Responses are checked for shape with Zod. Timeouts after 30 seconds and HTTP, JSON and network failures preserve the draft. Clearing or switching invalidates pending requests.

### POST /analyse

The body contains `request: string` (original text including line breaks) and `consent: true`. The response is an AnalysisResult.

```json
{
  "id": "analysis-1",
  "title": "Website",
  "nodes": [
    {"id":"site","type":"requirement","title":"One page","status":"confirmed",
     "sources":[{"messageId":"request","label":"Original request","quote":"One page","start":0,"end":8}]},
    {"id":"launch","type":"decision","title":"Launch date","status":"unclear"},
    {"id":"when","type":"question","title":"When should we launch?","decisionId":"launch","blocking":80},
    {"id":"build","type":"deliverable","title":"Build the page","checked":false}
  ],
  "edges":[{"from":"site","to":"build"},{"from":"launch","to":"build"}]
}
```

Use a stable analysis ID for subsequent requests. Empty node lists show the empty-analysis recovery screen.

### POST /reply

```json
{"analysisId":"analysis-1","reply":"Launch on 24 January.","questionId":"when","consent":true}
```

Omit `questionId` for general follow-ups. The response is a ClientReplyUpdate.

```json
{
  "messageId":"reply-1",
  "upserts":[
    {"id":"launch","type":"decision","title":"Launch on 24 January","status":"confirmed","section":"deadlines",
     "sources":[{"messageId":"reply-1","label":"Client reply","quote":"Launch on 24 January."}]},
    {"id":"when","type":"question","decisionId":"launch","title":"When should we launch?","resolved":true,"answer":"24 January"}
  ],
  "reason":"Client supplied a date",
  "addEdges":[],
  "removeEdges":[]
}
```

Supply a unique nonempty message ID and an array of complete replacement nodes keyed by ID. Preserve still-relevant fields, including sources. Other nodes remain intact. Set `applicable:false` on obsolete items. Optional add/remove edge arrays use the same edge shape. Removal precedes addition. The optional reason is displayed in history. Reply text stays local alongside its ID for navigation. The frontend does not infer changes from text or send the edited document. A manual resolution is local to this tab. Coordinate any required server persistence separately.

## Node contract

All nodes require nonempty strings `id` and `title`, plus a `type` from the table. Use distinct stable IDs, reserving prefixes `local:` and `ref:` for editor rows. Optional common fields are `description` (string), `applicable` (boolean, default true), `sources` (array), `scenarioId` (possible branch only), and `section` (editor destination).

| Type | Additional fields |
| --- | --- |
| decision | Required status. Only this type counts towards readiness. |
| requirement | Required status. Useful for related context without double counting a decision. |
| question | Required decisionId. Optional resolved boolean, answer string and blocking, scope, urgency numbers from 0 to 100. Omit unknown factors. |
| deliverable | Optional checked boolean. Supply only supported tasks for the active scope. |
| scenario | Required decisionId of the choice to simulate. Supply branch items with matching scenarioId. |
| exclusion | Explicitly excluded scope. |
| conflict | Review only. Include both references when available. |
| unsupported | Review only. Kept out of the brief and checklist. |

Status is one of `confirmed`, `unclear`, `missing`, `excluded`, `unsupported`. Optional section values are `overview`, `confirmed`, `functional`, `responsibilities`, `content`, `deadlines`, `constraints`, `acceptance`. Open and excluded items are routed by status. Questions and deliverables use dedicated sections. Mark an unsupported task as type unsupported until accepted upstream. Hypothetical branch nodes must carry scenarioId even if their edges are dashed.

Each SourceReference has a nonempty `messageId` and `label`, and optional `quote`, `start`, `end`. Use `request` for the initial message. Supply a half-open UTF-16 interval into the exact message for accurate positioning, especially for repeated quotations. With no range the view navigates to the first literal occurrence of the supplied quote. This is display positioning only. Evidence verification, requirement classification and conflict detection are upstream responsibilities.

Each DependencyEdge has nonempty `from` and `to` IDs and an optional `hypothetical` flag. Arrows go from prerequisite to dependent. Question → decision, decision → scenario and scenario → branch item links are implicit. Send additional edges for other dependencies. Missing endpoints are ignored. Supply the changed decision, questions, applicability and deliverables when a branch becomes agreed scope. A preview never makes that change.

The three complete examples in `src/fixtures/index.ts` are selected only through the sample UI. The prewritten response and reply never handle typed requests. Use the exported Zod schemas as the exact machine-readable shape reference.
