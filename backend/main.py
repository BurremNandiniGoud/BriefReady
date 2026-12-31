"""BriefReady's HTTP endpoints. Run from backend with python -m uvicorn main:app --reload."""
from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, StrictBool

if __package__:
    from .analysis import build_brief, extract_findings
else:
    from analysis import build_brief, extract_findings


app = FastAPI(title="BriefReady API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/health")
def health_check():
    return {"status": "success", "message": "BriefReady backend is running"}


class AnalyseRequest(BaseModel):
    request: str = Field(min_length=1, max_length=12000)
    consent: StrictBool


@app.post("/analyse")
async def analyse(data: AnalyseRequest, response: Response):
    # Check permission before making any external call.
    if not data.consent:
        raise HTTPException(403, "Consent is required.")
    if not data.request.strip():
        raise HTTPException(422, "Enter a client request.")

    response.headers["Cache-Control"] = "no-store"
    findings = await extract_findings(data.request)
    return build_brief(data.request, findings)
