# BriefReady backend

## Run the first analysis locally

Use Python 3.10 or newer. Start in the backend folder with the project virtual environment active.

```powershell
python -m pip install -r requirements.txt
python -m unittest -v test_analysis
git check-ignore -v .env
```

The tests simulate Gemini responses. They do not need a key. The last command should identify the .env rule in the repository's .gitignore. If the file is already tracked or the rule is absent, resolve that before adding secrets.

For live analysis, create a key in [Google AI Studio](https://aistudio.google.com/apikey). Follow [the service terms](https://ai.google.dev/gemini-api/terms) and use fictional text for testing. Only run this local demo for eligible adult users. Avoid sending personal, sensitive or confidential information.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Fill in GEMINI_API_KEY in .env and save it. Keep .env.example blank. Keep all keys out of frontend files, screenshots, commits and chat. Restart the server after changing .env. Existing process environment variables take precedence.

```powershell
python -m uvicorn main:app --reload
```

Leave the backend running. The [health check](http://127.0.0.1:8000/health) tests FastAPI only. In [Swagger UI](http://127.0.0.1:8000/docs) open POST /analyse, choose Try it out and execute the following body. This sends the sample to Gemini and uses API quota.

```json
{
  "request": "We need a one-page restaurant website with online table booking. I'll send the photos by 10 January. Please launch ASAP.",
  "consent": true
}
```

In another terminal, run npm run dev from the frontend folder with VITE_API_BASE_URL=http://127.0.0.1:8000 in frontend/.env.local. Paste only the message into the client request box. The sample cards load static examples. The local server permits the localhost and 127.0.0.1 origins on ports 5173 and 5174.

## Trace a request

1. React posts the message and consent to /analyse. Uvicorn delivers the HTTP request to FastAPI. In main.py, Pydantic validates the fields before the endpoint checks consent and rejects whitespace-only text.
2. In analysis.py, extract_findings sends the message with an extraction prompt and a JSON schema to Gemini over HTTPS. The key stays on the server. Extraction.model_validate_json checks the structure of the answer.
3. build_brief compares quotations with the message. It creates decision nodes, linked questions and checklist entries for supported outputs. The frontend uses these to show the brief, highlight evidence, calculate readiness and rank questions.
4. Review the result. A matching quote proves the words are present. The classification, context and completeness still need a human check. Repeated quotes use the first match. The backend keeps no database of requests.

For the sample, confirm that 10 January refers to photos and that launch remains unclear. Look for a question about how reservations are confirmed. Try changing the launch sentence to "Please launch on 24 January 2027." The launch question should disappear. Other wording and scores may vary.

## Troubleshooting

Open Swagger UI to see the backend's detail field when the frontend shows a general failure.

| HTTP result | What to check |
| --- | --- |
| 403 | Consent must be true. |
| 422 | Send a nonblank request up to 12,000 characters and a Boolean consent field. |
| 502 | Check model access, API key, connectivity and the returned data format. |
| 503 | Check the local configuration, provider quota or service availability. |
| 504 | Gemini exceeded the time limit. Try a shorter message or use manual editing. |

## Scope

This step adds live initial analysis only. Follow-up replies at /reply and richer dependency mapping are separate work. The app only sends decision-to-deliverable edges here. Keep this demo local while adding access controls, rate limits and deployment settings.
