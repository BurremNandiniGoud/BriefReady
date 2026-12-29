# G. Karthik Goud — Frontend and Algorithm Development

Team Sigma · CodePulse 48 Hackathon · Round 2

[Public workspace](https://briefready-team-sigma.metricchart16.chatgpt.site) · [Run and test](README.md) · [Integration notes](API.md) · [Three Round 2 slides](../output/pdf/Karthik_Round2.pdf)

## First-person submission

I built BriefReady’s responsive workspace, source-linked requirement review and editable project brief. I implemented a directed graph and breadth-first search to trace the impact of decisions, then used a binary heap to prioritise client questions. My readiness calculation reproduces the proposal’s 50% to 75% example without counting checklist completion. I deployed the frontend, tested eight screen widths and verified the sample workflow without signing in. Live analysis still depends on backend integration.

## Completed frontend work

- Built a request form with paste, clear, count, explicit consent and a local manual editor. Three prewritten sample workspaces require no network analysis.
- Created a split review and stacked mobile layout. Requirements can be expanded, edited and navigated from the original quotations. The view uses supplied message ranges first and literal quotation positioning second. Exclusions, conflicts and unsupported suggestions have separate review areas.
- Connected a React Flow graph to structured items, with automatic layers, focus and full views, directed edges, selection, viewport controls, minimap and an accessible list. Alternative previews compare possible deliverables, decisions, questions and readiness without changing the document.
- Added ranked question groups, single and bulk copying, manual resolutions, structured reply updates and a timestamped change history. A linked decision can be explicitly marked resolved by the reviewer. That answer is labelled as manual.
- Built a draft editor with editable title and headings, item changes, reordering, undo/redo, section collapse, checklist, reset confirmation, preview, copy and text/Markdown downloads. Blank sections are omitted from exports. User edits retain distinct provenance.
- Prepared deployment, exercised keyboard navigation, inspected browser screenshots, and tested recoverable failures and the anonymous public workflow.

## Architecture and stack

React, strict TypeScript and Vite power the browser application. Tailwind and component styles define the dark theme. Inter is served locally. Lucide supplies interface icons. Zustand holds one in-memory session. Zod checks incoming data shape. The graph loads separately when opened. React Testing Library, Vitest and Playwright cover the interface and algorithms.

The original analysis remains separate from the current structured state. Replies replace only the supplied node IDs and apply explicit edge changes. The editor overlays text, headings, item order, removals and checks by ID. Undo and redo apply to the draft, independently of later analysis updates. Clearing the workspace cancels pending requests and discards the in-memory session. There is no client-message persistence or logging in the application.

### Dependency graph and BFS

Edges point from prerequisite to dependent. Outgoing and incoming adjacency sets support downstream impact, direct prerequisites and reverse traversal for indirect prerequisites. Duplicate edges share one set entry. Node deletion updates both directions. A queue with a moving head and a visited set prevent repeated counting in diamonds, self-loops and cycles.

One BFS takes O(V + E) time and O(V) auxiliary space. Storing the graph costs O(V + E). Impact counts only unique active unresolved decisions reachable by active paths. Confirmed intermediate nodes can still lead to unresolved decisions. Possible branches use dashed edges and remain outside current impact. A preview treats the linked choice as settled and includes only the selected branch’s additional decisions in a temporary calculation.

### Question prioritisation

The dependency factor is 100 × affected open decisions ÷ the largest active question impact, with a denominator of at least one. Blocking importance, scope impact and urgency are supplied on a 0–100 scale. Weight the factors by 40%, 30%, 20% and 10% respectively. Divide by the sum of weights actually present and round the score. Missing metadata never introduces an assumed urgency or scope value.

Critical starts at 85, high at 65, medium at 40 and low below 40. A binary max-heap uses score, then higher impact, then ascending question ID. An ID-to-index map permits replacement without duplicates. Insert, replacement and removal of the maximum are O(log Q). Rebuilding and draining the queue after a change costs O(Q log Q) for heap operations, plus up to O(Q × (V + E)) for the searches. Resolved and inapplicable questions leave the active queue.

### Readiness

**Confirmed applicable decisions ÷ total applicable decisions × 100.** The calculation uses unique decision IDs. Unclear and missing items stay outstanding. Explicit exclusions, unsupported items, inactive branches and inapplicable items are omitted. Zero applicable decisions yields “Not enough information”. Checklist completion is independent. Human approval is still required at 100%.

The restaurant sample initially confirms page count, online booking, photo provider and photo deadline. The structured reply confirms staff confirmation and launch on 24 January. Website text ownership and approval criteria remain open. The photo deadline remains 10 January.

| State | Confirmed | Applicable | Readiness |
| --- | ---: | ---: | ---: |
| Original request | 4 | 8 | 50% |
| After sample reply | 6 | 8 | 75% |

## Verification and deployment

Verified on 29 December 2026 with Node 22.19.0 and npm 11.5.2.

| Check | Result |
| --- | --- |
| Install and lockfile | Completed |
| Strict TypeScript and ESLint | Passed |
| Vitest and React Testing Library | 32 passed, including 19 algorithm/data tests and 13 frontend/service tests |
| Playwright on production preview | 13 passed in Chromium, including checks at 320, 375, 390, 768, 1024, 1366, 1440 and 1920 px |
| Production build | Passed. Main JS 112.15 kB gzip and lazy graph JS 60.59 kB gzip |
| Anonymous public smoke test | Passed access, source selection, graph, sample reply, preview, and empty workspace after reload |

Browser checks cover layout overflow, selected control overlaps, clipboard, navigation, sample switching, graph controls, checklist changes, editor actions and console errors. Automated usability checks and visual review do not establish results from the proposed five-freelancer study. No participant study or model accuracy evaluation is claimed.

The public deployment uses the connected Sites static host. Only compiled files and a hosting manifest were staged. Netlify configuration is also included. The live demonstration supports local samples and manual drafts. The real-input workflow remains pending.

## Differences from Round 1 and dependencies

The supplied workspace contained only the Round 1 PDF. There was no server, API contract or shared Python interface. I therefore implemented the graph, queue and readiness algorithms in independent TypeScript modules instead of NetworkX. No Python implementation was duplicated. I used controlled React fields and CSS transitions for this interface.

The backend owner needs to share the deployed endpoint, accepted request format, structured response and reply examples, stable IDs, source references, applicability and branch data, and permit the deployed origin. The provisional paths are POST /analyse and POST /reply. I can adapt the frontend mapping to the established contract. No extraction, requirement validation, conflict detection, evidence verification or accuracy evaluation was implemented here. The samples are illustrative.

## Three Round 3 proposals

1. **Compare combined scope choices.** Let users pin several decisions simultaneously and compare paths, additional questions and affected deliverables between two versions. Use only supplied dependencies and estimates.
2. **Review and restore versions.** Capture named snapshots, show a side-by-side diff down to individual checklist rows and sources, and restore selected changes. Any cross-session storage would need explicit retention choices.
3. **Client approval review.** Offer a per-item review link, requests for changes and an approval summary. Coordinate server-side access controls, expiring links and approval records with the backend owner.

## File inventory

All frontend files were new. The supplied proposal was untouched.

- Project files comprise package.json, package-lock.json, .env.example, .gitignore, .prettierrc.json, index.html, tsconfig.json, eslint.config.js, vite.config.ts, playwright.config.ts, .openai/hosting.json and netlify.toml.
- Public visuals are public/logo.svg and public/workflow.svg.
- Entry and presentation files are src/main.tsx, src/App.tsx, src/styles/base.css and src/styles/workspace.css.
- The src/components directory contains common.tsx, RequestForm.tsx, Evidence.tsx, Requirements.tsx, Graph.tsx, Questions.tsx and Editor.tsx.
- The src/algorithms directory contains directedGraph.ts, priorityQueue.ts, questionRanking.ts, readinessScore.ts and scenarioEngine.ts.
- State and data files are src/store/workspace.ts, src/features/document.ts, src/features/updates.ts, src/services/apiClient.ts, src/services/contract.ts and src/fixtures/index.ts.
- Test files are src/tests/algorithms.test.ts, src/tests/workspace.test.tsx, e2e/preview.ts, e2e/workspace.spec.ts and e2e/public.mjs.
- Handoff files are README.md, API.md, this report and the separate PDF under output/pdf. The generated dist directory is deployable.
