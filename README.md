# BriefReady

**[Interactive demo](https://briefready-team-sigma.metricchart16.chatgpt.site)** · [Worked example](#worked-example) · [System design](#system-design) · [Run locally](#run-locally) · [Verification](#verification)

BriefReady turns client messages into editable software project briefs. It links requirements to their sources, shows how a decision changes the scope of work and ranks the questions worth asking before implementation.

[![BriefReady links the phrase “online table booking” to a confirmed feature and flags an open question about who confirms reservations.](frontend/public/proof-desk.jpg)](https://briefready-team-sigma.metricchart16.chatgpt.site)

The **public demo** includes three prewritten projects and a manual editor. No account or API key is required. [Live analysis](#live-analysis) uses a separately configured FastAPI service and Gemini.

## Worked example

> We need a one-page restaurant website with online table booking. I’ll send the photos by 10 January. Please launch ASAP.

**Who confirms a booking?** A request form may be enough if staff call each guest. Instant confirmation requires the site to check live availability and prevent double bookings. Both interpretations fit the client’s words.

Open **Restaurant website** in the [demo](https://briefready-team-sigma.metricchart16.chatgpt.site) and follow the evidence from the original request to the revised brief.

| What to try | Readiness |
| --- | ---: |
| Select **by 10 January**. The date applies to the photos. The client has yet to set a launch date. | 4/8 · 50% |
| In **Dependency graph**, preview **Automatic confirmation**. This settles one decision but adds another about where to check availability. The active brief stays at 50%. | 5/9 · 56% in preview |
| Select **Reset scenario**, then **Apply sample reply**. Staff will confirm bookings by phone and the site will launch on 24 January. | 6/8 · 75% |

The **Questions** view now shows two open decisions — who supplies the website text and what needs approval before launch. Record the answers, then use **Brief editor** to revise and export the brief as Markdown or plain text.

## System design

Gemini proposes findings. The backend checks the evidence. The browser computes question priority and brief readiness deterministically from the resulting graph.

### Evidence and scope

The [FastAPI endpoint](backend/main.py) checks consent before sending a message to Gemini. The [backend](backend/analysis.py) validates the response with Pydantic and matches quotations against the original text. A conflict requires two distinct quotations.

A literal match can still mislead. The word “login” appears in “no login”. If the model quotes only “login” as a confirmed feature, the backend flags the omitted negation for review. This rule catches common patterns. A reviewer still needs to check context and completeness.

### Which question comes first?

For each open question, the [graph traversal](frontend/src/algorithms/directedGraph.ts) uses breadth-first search to count distinct unresolved decisions reachable from it. A visited set prevents double counting across paths and cycles. [Hypothetical branches](frontend/src/algorithms/scenarioEngine.ts) are excluded from the count.

The [ranking function](frontend/src/algorithms/questionRanking.ts) uses a weighted mean of dependency impact (40%), blocking importance (30%), scope impact (20%) and urgency (10%). These weights are heuristics. Missing factors drop out of both the numerator and denominator.

<details>
<summary><strong>Why booking confirmation scores 85/100 and website text scores 66/100</strong></summary>

Dependency impact is proportional to the number of open decisions a question reaches. In the [restaurant sample](frontend/src/fixtures/index.ts), the maximum is three, which gives an impact of 100. Neither question below has an urgency value, so the available weights sum to 90.

| Question | Weighted mean, rounded |
| --- | --- |
| Who confirms bookings? | (40 × 100 × ⅔ + 30 × 100 + 20 × 100) ÷ 90 ≈ **85** |
| Who supplies the text? | (40 × 100 + 30 × 40 + 20 × 35) ÷ 90 ≈ **66** |

The text question reaches three decisions. The booking question reaches two, but its higher blocking and scope values put it first.

A [binary max-heap](frontend/src/algorithms/priorityQueue.ts) orders questions by score, breaking ties by higher impact and then ascending question ID.

For V nodes, E edges and Q active questions, one traversal takes O(V + E) time. Computing all impacts and ordering the queue takes O(Q(V + E) + Q log Q) time in the worst case.

</details>

### What readiness measures

[Readiness](frontend/src/algorithms/readinessScore.ts) is the percentage of **distinct, applicable decisions** marked confirmed. Missing and unclear decisions count towards the total. Exclusions, unsupported suggestions and inactive alternatives do not. With no applicable decisions, the interface shows **Not enough information**.

Checking off a task leaves readiness unchanged. A brief can reach 100% and still omit a requirement that nobody identified.

## Run locally

The React and TypeScript frontend requires **Node.js 22.19+** and **npm**.

```sh
git clone https://github.com/BurremNandiniGoud/BriefReady.git
cd BriefReady/frontend
npm ci
npm run dev
```

Open the URL printed by Vite. Choose a sample or enter a request and select **Edit manually without AI**. Drafts live in the current tab. Export your work before refreshing or closing it.

### Live analysis

1. Follow the [backend guide](backend/README.md) to install the dependencies with Python 3.10+ and set `GEMINI_API_KEY` in `backend/.env`. Keep the key on the server.
2. In a second terminal, run `python -m uvicorn main:app --reload` from `backend/`.
3. Set `VITE_API_BASE_URL=http://127.0.0.1:8000` in `frontend/.env.local` and restart Vite.
4. Enter a non-confidential request, consent to external processing and select **Analyse request**.

The server supports initial analysis through `POST /analyse`. It links decisions to deliverables but omits the richer dependencies and priority factors present in the samples. As a result, live questions can receive identical scores. Enter follow-up answers manually in **Questions**. The [API handoff](frontend/API.md) describes the proposed `POST /reply` endpoint.

## Verification

Start each sample from its original request and select **Apply sample reply**. These checks verify the review workflow and scoring. Assessing extraction accuracy would require independently labelled client messages.

| Sample | Expected behaviour | Score |
| --- | --- | ---: |
| Restaurant website | The client sets a launch date. The photo deadline stays fixed. | 50% → 75% |
| E-commerce application | Customers pay on delivery. Overseas shipping stays out of scope. | 50% → 67% |
| Portfolio website | Projects stay on the main page, resolving the page-count conflict. | 40% → 60% |

Run the [frontend checks](frontend/src/tests/) from `frontend/`.

```sh
npm run lint
npm test
npm run build
```

The build checks TypeScript and writes to `frontend/dist/`. The [frontend guide](frontend/README.md) covers [Playwright tests](frontend/e2e/) and deployment.

From `backend/`, run `python -m unittest -v test_analysis` after installing dependencies. The [backend tests](backend/test_analysis.py) use simulated Gemini responses to check consent, unsupported quotations, negation and malformed output without an API key.

## Project materials

**Team Sigma** · CodePulse 48 Hackathon · Round 2

[Team proposal](BriefReady_Round1_Team.pdf) · [Frontend slides](output/pdf/Karthik_Round2.pdf) · [G. Karthik Goud’s contribution report](frontend/KARTHIK_CONTRIBUTIONS.md) · [Frontend source and production build](output/BriefReady_Round2_Frontend.zip)
