"""One origin for the Vite build and FastAPI. Local development stays unchanged."""
from collections import deque
import os
from pathlib import Path
from time import monotonic

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from backend.main import app as api

if not os.environ.get("GEMINI_API_KEY", "").strip():
    raise RuntimeError("Set GEMINI_API_KEY in the service environment, then redeploy.")

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
# Shared by the single Uvicorn worker in the Dockerfile. This is a burst
# limit for a small demo, not a billing cap. No client messages are stored.
recent_calls: deque[float] = deque()


@app.middleware("http")
async def limit_demo_calls(request: Request, call_next):
    if request.method == "POST" and request.url.path.startswith("/api/"):
        if request.headers.get("sec-fetch-site") == "cross-site":
            return JSONResponse({"detail": "Use the BriefReady site."}, status_code=403)
        if request.headers.get("content-type", "").split(";")[0].strip().lower() != "application/json":
            return JSONResponse({"detail": "JSON required."}, status_code=415)
        now = monotonic()
        while recent_calls and recent_calls[0] <= now - 60:
            recent_calls.popleft()
        if len(recent_calls) >= 12:
            return JSONResponse(
                {"detail": "Please retry in a minute."},
                status_code=429, headers={"Retry-After": "60"},
            )
        recent_calls.append(now)
    return await call_next(request)


# /api/analyse goes to the existing /analyse handler, and / serves the React app.
app.mount("/api", api)
app.mount("/", StaticFiles(directory=Path(__file__).parent / "dist", html=True), name="ui")
