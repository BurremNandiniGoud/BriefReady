<div align="center">

# BriefReady

**Evidence-Linked Requirement Engineering & Deterministic Scope Intelligence**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Render-46E3B7?style=for-the-badge&logo=render&logoColor=white)](https://briefready-etc7.onrender.com/) [![Frontend](https://img.shields.io/badge/Frontend-React_%7C_TypeScript-61DAFB?style=for-the-badge&logo=react&logoColor=black)](#system-architecture) [![Backend](https://img.shields.io/badge/Backend-FastAPI_%7C_Pydantic-009688?style=for-the-badge&logo=fastapi&logoColor=white)](#system-architecture) [![AI Engine](https://img.shields.io/badge/AI-Google_Gemini-8E75B2?style=for-the-badge&logo=google&logoColor=white)](#evidence-validation--guardrails) [![Tests](https://img.shields.io/badge/Tests-Vitest_%7C_Playwright_%7C_Unittest-2EA043?style=for-the-badge)](#verification--quality-assurance)

[Interactive Demo](https://briefready-etc7.onrender.com/) • [Worked Example](#worked-example) • [System Architecture](#system-architecture) • [Local Setup](#local-development) • [Verification](#verification--quality-assurance)

<br />

<a href="https://briefready-etc7.onrender.com/"> <img src="frontend/public/briefready-hero.png" alt="BriefReady — Turn vague requests into clear briefs" width="100%" style="border-radius: 10px;" /> </a>

</div>

---

## Executive Summary

**BriefReady** transforms ambiguous client messages into structured, editable, and verifiable software project briefs. Built on a hybrid **Neuro-Symbolic architecture**, it pairs LLM-driven semantic extraction with deterministic backend guardrails and client-side graph algorithms.

Every extracted requirement is cryptographically and textually anchored to its exact source quotation. Stakeholders can simulate scope trade-offs in real time, quantify project readiness, and prioritize the highest-leverage clarifying questions before a single line of production code is written.

* **Zero-Friction Public Demo:** Explore three pre-loaded enterprise scenarios or use the manual brief editor instantly—no account or API key required.
* **Live AI Analysis:** Connect to the FastAPI backend powered by Google Gemini for real-time extraction from raw client communications.

---

## Worked Example

Consider the following raw client request from the **Restaurant Website** scenario:

> *"We need a one-page restaurant website with online table booking. I’ll send the photos by 10 January. Please launch ASAP."*

**The Ambiguity:** *Who confirms a booking?* A simple request form suffices if staff call each guest manually. Instant confirmation requires real-time availability checks and concurrency controls to prevent double bookings. Both interpretations are valid under the client's phrasing.

| Interactive Action | System State & Analytical Insight | Readiness Score |
| :--- | :--- | ---: |
| **Inspect Evidence**<br>Select *"by 10 January"* | Anchors the date strictly to **photo delivery**. Launch date remains unresolved and flagged as open. | `4/8` · **50%** |
| **Simulate Branch**<br>Preview *Automatic Confirmation* | Resolves booking confirmation but spawns a downstream dependency (*where to check live availability*). Active brief remains unaffected. | `5/9` · **56%** *(preview)* |
| **Apply Client Reply**<br>Select *Reset scenario → Apply sample reply* | Staff confirm bookings via phone; launch date is locked to **24 January**. Graph resolves downstream ambiguity. | `6/8` · **75%** |

After applying the reply, the **Questions** view isolates the remaining two blockers (*website copy ownership* and *pre-launch sign-off*). Once recorded, export the finalized brief directly to **Markdown** or **Plain Text**.

---

## System Architecture

BriefReady enforces a strict separation of concerns across three layers: **Probabilistic Extraction**, **Deterministic Validation**, and **Client-Side Graph Computation**.

```text
[ Client Request ] 
        │
        ▼  (Explicit User Consent Gate)
┌───────────────────────────────────────────────┐
│  FastAPI Backend (backend/main.py)            │
│  ├─ Google Gemini (Semantic Proposal)         │
│  ├─ Pydantic Schema Validation                │
│  └─ Quotation & Negation Guardrails           │
└───────────────────────────────────────────────┘
        │
        ▼  (Validated Evidence Payload)
┌───────────────────────────────────────────────┐
│  React + TypeScript Engine (frontend/src/)    │
│  ├─ Directed Graph (BFS Dependency Traversal) │
│  ├─ Binary Max-Heap (Question Prioritization) │
│  ├─ Scenario Engine (Isolated Branch Preview) │
│  └─ Readiness Calculator (Deterministic %)    │
└───────────────────────────────────────────────┘
```

### Evidence Validation & Guardrails

Implemented in [`backend/main.py`](backend/main.py) and [`backend/analysis.py`](backend/analysis.py), the validation pipeline ensures AI proposals never silently hallucinate scope:

* **Consent-First Processing:** The `POST /analyse` endpoint strictly enforces explicit user consent before transmitting any text to external LLM APIs.
* **Strict Schema & Citation Matching:** Responses are validated via Pydantic. Every claimed requirement must map to a literal substring in the source text; conflicts require two distinct, non-overlapping quotations.
* **Omitted Negation Detection:** A literal substring match can still mislead—for example, `"login"` appears inside `"no login"`. If the model extracts `"login"` as a confirmed feature, the backend flags the omitted negation context for mandatory human review.

### Algorithmic Question Prioritization

To prevent discovery fatigue, BriefReady ranks open questions deterministically using graph theory and heap-based scheduling:

1. **Dependency Traversal ([`directedGraph.ts`](frontend/src/algorithms/directedGraph.ts)):** Executes Breadth-First Search (BFS) per open question to count distinct unresolved downstream decisions. A visited set prevents double-counting across cycles and diamond dependencies. Hypothetical branches ([`scenarioEngine.ts`](frontend/src/algorithms/scenarioEngine.ts)) are isolated from the active count.
2. **Weighted Scoring Heuristic ([`questionRanking.ts`](frontend/src/algorithms/questionRanking.ts)):** Computes a normalized weighted mean across available factors (missing factors drop out of both numerator and denominator):

   $$
   \text{Score} = \frac{40(\text{Dependency Impact}) + 30(\text{Blocking}) + 20(\text{Scope Impact}) + 10(\text{Urgency})}{\sum w_{\text{available}}}
   $$
3. **Priority Queue ([`priorityQueue.ts`](frontend/src/algorithms/priorityQueue.ts)):** Orders questions via a **Binary Max-Heap**. Ties are broken by highest dependency impact, followed by ascending question ID.
4. **Time Complexity:** For $V$ nodes, $E$ edges, and $Q$ active questions, each traversal runs in $O(V + E)$ time. Total prioritization executes in $O(Q(V + E) + Q \log Q)$ worst-case time.

<details> <summary><strong>Deep Dive: Scoring Breakdown (Restaurant Website Sample)</strong></summary>

<br />

Dependency impact scales proportionally with reachable open decisions. In [`frontend/src/fixtures/index.ts`](frontend/src/fixtures/index.ts), the maximum reachable count is `3` (impact = `100`). Because neither question carries an urgency value, the active weights sum to `90`.

| Open Question | Reachable Decisions | Weighted Calculation | Final Score |
| :--- | :---: | :--- | :---: |
| **Who confirms bookings?** | 2 of 3 | $(40 \times 100 \times \frac{2}{3} + 30 \times 100 + 20 \times 100) \div 90$ | **85 / 100** |
| **Who supplies the website text?** | 3 of 3 | $(40 \times 100 + 30 \times 40 + 20 \times 35) \div 90$ | **66 / 100** |

*Analytical Takeaway:* Although website copy reaches more downstream nodes, booking confirmation carries maximum blocking and scope weight—placing it at the top of the client agenda.

</details>

### Readiness Metric Definition

Implemented in [`readinessScore.ts`](frontend/src/algorithms/readinessScore.ts), **Readiness** measures the exact ratio of **confirmed** decisions to **distinct, applicable** decisions:

$$
\text{Readiness (\%)} = \left( \frac{\text{Confirmed Decisions}}{\text{Confirmed} + \text{Missing} + \text{Unclear Decisions}} \right) \times 100
$$

* Exclusions, unsupported AI suggestions, and inactive simulation branches are excluded from the denominator.
* If no applicable decisions exist, the UI explicitly displays **`Not enough information`**.
* *Note:* Checking off implementation tasks does not artificially inflate readiness, and a 100% score indicates resolution of *identified* decisions—not immunity to unstated client requirements.

---

## Local Development

### 1. Frontend Setup (Demo & Manual Mode)

**Prerequisites:** Node.js `22.19+` and `npm`.

```bash
git clone https://github.com/BurremNandiniGoud/BriefReady.git
cd BriefReady/frontend
npm ci
npm run dev
```

Open the local URL printed by Vite. Select a pre-built fixture or choose **Edit manually without AI**. *(Draft state is persisted in the active browser tab; export before refreshing.)*

### 2. Backend Setup (Optional Live AI Analysis)

**Prerequisites:** Python `3.10+` and a Google Gemini API key.

1. Follow [`backend/README.md`](backend/README.md) to install Python dependencies and configure `GEMINI_API_KEY` inside `backend/.env` *(never expose this key client-side)*.
2. Start the FastAPI server from the `backend/` directory:

   ```bash
   python -m uvicorn main:app --reload
   ```
3. Configure the frontend environment in `frontend/.env.local` and restart Vite:

   ```env
   VITE_API_BASE_URL=http://127.0.0.1:8000
   ```
4. Submit a non-confidential request, confirm external processing consent, and click **Analyse request**.

> **API Scope Note:** Live analysis currently powers initial extraction via `POST /analyse`, linking decisions to deliverables without the deep multi-factor weights authored in the demo fixtures. Follow-up replies are entered manually in the **Questions** view. See [`frontend/API.md`](frontend/API.md) for the planned `POST /reply` specification.

---

## Verification & Quality Assurance

### Scenario Regression Matrix

Verify workflow integrity by launching each fixture from its initial state and applying **Apply sample reply**:

| Project Fixture | Expected Deterministic Resolution | Readiness Transition |
| :--- | :--- | :---: |
| **Restaurant Website** | Launch date is set; photo delivery deadline remains fixed to original date. | `50%` → **`75%`** |
| **E-Commerce Application** | Cash on delivery confirmed; overseas shipping remains out of scope. | `50%` → **`67%`** |
| **Portfolio Website** | Projects consolidated to main page, resolving the page-count conflict. | `40%` → **`60%`** |

### Automated Test Suites

**Frontend** (run from `frontend/`):

```bash
npm run lint    # ESLint static analysis
npm test        # Unit tests for graph, heap & scoring engines (frontend/src/tests/)
npm run build   # TypeScript strict check & production bundle → frontend/dist/
```

*(For end-to-end Playwright testing and deployment guides, see [`frontend/README.md`](frontend/README.md) and [`frontend/e2e/`](frontend/e2e/).)*

**Backend** (run from `backend/`):

```bash
python -m unittest -v test_analysis
```

The suite in [`backend/test_analysis.py`](backend/test_analysis.py) uses mocked Gemini payloads to verify consent gating, unsupported quotation rejection, negation flagging, and malformed JSON resilience without requiring live API credentials.

---

## Project Artifacts & Team

**Team Sigma** · *CodePulse 48 Hackathon — Round 2*

* [Team Proposal (Round 1)](BriefReady_Round1_Team.pdf)
* [Frontend Architecture Slides (Round 2)](output/pdf/Karthik_Round2.pdf)
* [G. Karthik Goud — Contribution Report](frontend/KARTHIK_CONTRIBUTIONS.md)
* [Frontend Source & Production Build Archive](output/BriefReady_Round2_Frontend.zip)
