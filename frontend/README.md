# BriefReady

From vague requests to actionable project briefs.

Team Sigma · CodePulse 48, Round 2 · G. Karthik Goud’s frontend and algorithms.

[Open the public demo](https://briefready-team-sigma.metricchart16.chatgpt.site). To repeat the anonymous smoke test, run `node e2e/public.mjs https://briefready-team-sigma.metricchart16.chatgpt.site` from the frontend directory with Chromium installed.

## Run locally

Use Node 22.19+ and npm. From the workspace root run

```powershell
cd frontend
npm ci
npm run dev
```

Open the local address printed by Vite. **Sample request** opens the sample picker. **New brief** focuses the request form when the workspace is empty. No account, backend, key or Python service is required for samples and manual editing. Client text lives in memory. Copy or download work before closing or refreshing the tab.

To connect a live service, copy `.env.example` to `.env.local`, set `VITE_API_BASE_URL` to the public API root, then restart Vite. Rebuild static files after changes. All VITE values can appear in browser code. Never put a secret in this file. [Integration handoff](API.md) covers the proposed payloads and response adapter. Without a configured service, the form offers manual editing and local examples. When connected, analysis requires consent for the current request.

## Judge walkthrough

1. On the landing page, select **Trace a requirement** to see the source of the photo deadline. Under **How it works**, **Add sample reply** updates the preview without touching your draft. Choose **Start with this sample** to open the original restaurant project at four of eight decisions confirmed.
2. Choose **Online table booking** or its highlighted quotation. Open **View dependencies**, inspect adjacent items and switch between the full graph and the list.
3. Compare staff and automatic confirmation in **What if?**. Reset the preview. Explore prioritised questions and copy a client message.
4. Edit a requirement or tick a deliverable. Readiness stays at 50%. Choose **Apply sample reply** before manually resolving questions to reproduce the exact proposal example. On narrow screens open **Request** to find the reply.
5. Readiness rises to 75%. Review the change history, the unchanged photo deadline and the inactive live-availability question.
6. Edit, reorder, preview and copy the brief. Ctrl/Cmd + Z undoes editor changes. Ctrl/Cmd + Shift + Z or Ctrl/Cmd + Y redoes them. Reset restores the current analysis. Clear workspace removes the session.
7. The other examples show exclusions, unsupported suggestions and conflict review. Paste your own request and choose **Edit manually without AI** to work locally.

## Checks

```powershell
npm run typecheck
npm run lint
npm test
$env:VITE_API_BASE_URL = 'http://127.0.0.1:8000'
npm run build
npx playwright install chromium
npm run test:e2e
npm run preview
```

Build before Playwright. Its setup starts and closes a production preview on 127.0.0.1 port 4173. The API recovery test intercepts the browser request, so it needs a nonempty API URL in the test build. The server and Gemini key are optional for the suite. Use a separate PowerShell session for this test setting and rebuild with the intended environment before deployment. Screenshots are generated under test-results.

For the local service follow the [backend setup guide](../backend/README.md). The included FastAPI server implements initial analysis. Live follow-up processing depends on a separate implementation of `/reply`. You can always record answers manually in the Questions view.

The single-page app supports direct links to `/#how-it-works`, `/#features`, `/#start` and `/#faq`. The sharing image is served at `/proof-desk.jpg`. When the final domain is known, use its absolute image URL for social crawlers that require one.

## Deployment

The deployable folder is `frontend/dist`. Serve at the site root over HTTPS for the clipboard API. No runtime server, login or database is included. The app uses one URL and keeps tab state in memory.

The public demo is a static Sites deployment. Its project identifier and static folder are recorded in `.openai/hosting.json`. For a subsequent Sites release, use the existing project, rebuild locally and replace the static dist folder in a separate hosting checkout. Keep tests, the original proposal, private configuration and node_modules outside that checkout.

For Netlify select the frontend directory as base, use `npm run build`, set the publish directory to `dist` relative to that base, and use the free static tier. The included netlify.toml provides SPA fallback. For manual upload build locally and upload only dist. For live requests provide VITE_API_BASE_URL at build time, permit the deployed origin on the existing API, rebuild and verify a consented test request with non-confidential text. The host must allow anonymous access. Keep all provider credentials on the server.

In a fresh browser check the three samples, 50% to 75% update, clipboard and downloads, and ensure a blank session after refresh. A backend failure should leave the original message and editor available. See [the individual report](KARTHIK_CONTRIBUTIONS.md) for the actual deployment and integration status.
