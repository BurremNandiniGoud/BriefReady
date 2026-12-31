from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI
import re
from uuid import uuid4
from fastapi import HTTPException
from pydantic import BaseModel, StrictBool
app = FastAPI(title="BriefReady API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174"
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

@app.get("/health")
def health_check():
    return {
        "status": "success",
        "message": "BriefReady backend is running"
    }
class AnalyseRequest(BaseModel):
    request: str
    consent: StrictBool

@app.post("/analyse")
def analyse(data: AnalyseRequest):

    if not data.consent:
        raise HTTPException(403, "Consent is required.")

    if not data.request.strip():
        raise HTTPException(422, "Enter a client request.")

    nodes = []

    match = re.search(
        r"\bASAP\b",
        data.request,
        re.IGNORECASE
    )

    if match:
        nodes = [
            {
                "id": "timing",
                "type": "decision",
                "title": "Clarify the deadline",
                "status": "unclear",
                "sources": [{
                    "messageId": "request",
                    "label": "Original request",
                    "quote": match.group()
                }]
            },
            {
                "id": "ask-timing",
                "type": "question",
                "decisionId": "timing",
                "title": "What exact date do you mean by ASAP?"
            }
        ]

    return {
        "id": str(uuid4()),
        "title": "Draft brief",
        "nodes": nodes,
        "edges": []
    }