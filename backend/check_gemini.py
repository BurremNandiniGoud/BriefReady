"""Place beside BriefReady's analysis.py. Run python check_gemini.py.
One fictional test uses the same request builder as the app. It never writes
files, prints credentials or displays the raw response. No new packages needed.
"""
import asyncio
import logging
import os
from pathlib import Path
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
PROMPT = "Build a one-page restaurant website. Please launch ASAP."


def show(code, action):
    print("RESULT:", code)
    print("Next:", action)


def classify(response):
    """Return fixed labels only. Provider messages might contain private data."""
    code = response.status_code
    try:
        err = response.json().get("error", {})
        message = str(err.get("message", "")).lower()
        reasons = {d.get("reason", "") for d in err.get("details", []) if isinstance(d, dict)}
        status = err.get("status", "")
    except (ValueError, TypeError, AttributeError):
        message, reasons, status = "", set(), ""

    def within(*phrases):
        return any(p in message for p in phrases)

    if within("reported as leaked", "key has been leaked", "key was leaked"):
        return "KEY_FLAGGED", "Replace the exposed key in AI Studio, revoke the old one and restart the backend."
    if within("unrestricted", "unsecured api key"):
        return "KEY_RESTRICTION", "Check the key's status and Gemini API restriction in Google AI Studio."
    if "API_KEY_INVALID" in reasons or within("api key not valid", "invalid api key", "key expired", "api key is invalid"):
        return "INVALID_KEY", "Check the active key in AI Studio and update GEMINI_API_KEY in backend/.env. Restart Uvicorn."
    if "SERVICE_DISABLED" in reasons or within("api has not been used", "api is disabled"):
        return "API_DISABLED", "Check whether the Generative Language API is enabled for this key's Google Cloud project."
    if reasons.intersection({"API_KEY_SERVICE_BLOCKED", "API_KEY_IP_ADDRESS_BLOCKED",
                             "API_KEY_HTTP_REFERRER_BLOCKED", "API_KEY_ANDROID_APP_BLOCKED",
                             "API_KEY_IOS_APP_BLOCKED"}) or within("referer", "referrer", "requests from this ip"):
        return "KEY_RESTRICTION", "Check the project's API and application restrictions for a Python server key."
    if within("region", "location is not supported", "country", "unsupported location"):
        return "REGION", "Check Gemini availability and tier eligibility for this project and location."
    if within("verification", "suspended", "verify your", "project has been blocked"):
        return "PROJECT_REVIEW", "Open Google AI Studio and check project status and verification notices."
    if within("billing", "payment", "prepay", "free tier") or code == 402:
        return "PROJECT_TIER", "Review the project's plan and access in AI Studio. No billing settings were changed."
    if code == 404 or (code == 400 and within("model is not found", "model is not supported", "unknown model")):
        return "MODEL_OR_ENDPOINT", "Check which models this project can use for generateContent and the value of GEMINI_MODEL."
    if code == 400 and within("schema", "too many states", "generation_config", "generationconfig", "unknown name", "json payload"):
        return "REQUEST_FORMAT", "The API rejected the request format. Keep your key and report the RESULT line."
    if code == 400 and status == "FAILED_PRECONDITION":
        return "PROJECT_PRECONDITION", "Check project eligibility and notices in Google AI Studio."
    if code == 401:
        return "AUTHENTICATION", "For a brand new key wait one minute, then check the key's status in AI Studio."
    if code == 403:
        return "PERMISSION_DENIED", "Check project access, restrictions and key status in Google AI Studio."
    if code == 429:
        return "QUOTA_OR_RATE_LIMIT", "Check usage limits in AI Studio before retrying."
    if code == 400:
        return "INVALID_REQUEST", "Report the RESULT line. Do not expose the key or change the frontend."
    return "UPSTREAM_ERROR", "Check Gemini service status and report the RESULT line."


async def run():
    if not (HERE / "analysis.py").is_file():
        return show("WRONG_FOLDER", "Put check_gemini.py in BriefReady/backend beside analysis.py.")
    try:
        import httpx
        from dotenv import dotenv_values
        from fastapi import HTTPException
        import analysis
    except ImportError:
        return show("MISSING_PACKAGES", "Use the backend's Python environment and run python -m pip install -r requirements.txt.")
    if Path(analysis.__file__).resolve() != HERE / "analysis.py" or not hasattr(analysis, "extract_findings"):
        return show("WRONG_BACKEND", "Use the BriefReady backend folder containing the Gemini integration.")
    envfile = HERE / ".env"
    values = dotenv_values(envfile) if envfile.is_file() else {}
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not key:
        return show("MISSING_KEY", "Check backend/.env has GEMINI_API_KEY set and is not named .env.txt.")
    if "GEMINI_API_KEY" in values and (values["GEMINI_API_KEY"] or "").strip() != key:
        return show("KEY_CONFLICT", "The terminal's GEMINI_API_KEY differs from backend/.env. Check which one is active before testing.")
    model = os.environ.get("GEMINI_MODEL", "gemini-3.1-flash-lite").strip()
    if "GEMINI_MODEL" in values and (values["GEMINI_MODEL"] or "").strip() != model:
        return show("MODEL_CONFLICT", "The terminal's GEMINI_MODEL differs from backend/.env.")
    if not key.isascii() or any(c.isspace() for c in key) or key.lower() in {
        "your_actual_gemini_api_key", "your_key_here", "your_actual_api_key", "your_actual_api_key_here"
    } or key.startswith("GEMINI_API_KEY="):
        return show("KEY_FORMAT", "Check for a placeholder, duplicate variable name or extra spaces in backend/.env.")

    original = httpx.AsyncClient.post
    responses = []

    async def observe(client, url, *args, **kwargs):
        expected = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        if str(url) != expected or responses:
            raise RuntimeError("Unexpected target or second request")
        reply = await original(client, url, *args, **kwargs)
        responses.append(reply)
        return reply

    # Observe the response before the app converts multiple errors to a single 502.
    # The temporary change ends immediately on leaving this block.
    with patch.object(httpx.AsyncClient, "post", observe):
        try:
            findings = await analysis.extract_findings(PROMPT)
        except HTTPException as error:
            if responses:
                reply = responses[0]
                if reply.is_success:
                    return show("HTTP_200_INVALID_OUTPUT", "Google answered but the output did not pass validation.")
                reason, step = classify(reply)
                return show(f"HTTP_{reply.status_code}_{reason}", step)
            if error.status_code == 503:
                return show("CONFIGURATION", "Check GEMINI_MODEL and GEMINI_API_KEY in backend/.env.")
            if error.status_code == 504:
                return show("TIMEOUT", "Check connectivity and Gemini service status.")
            return show("CONNECTION", "Check the backend's network connection.")
    if not findings:
        return show("HTTP_200_EMPTY", "Google accepted the request but extracted no findings.")
    show("HTTP_200_OK", "The test passed. Restart Uvicorn in this same environment and retry the website.")


if __name__ == "__main__":
    logging.disable(logging.CRITICAL)
    try:
        asyncio.run(run())
    except Exception:
        show("LOCAL_ERROR", "Check your backend Python environment. Share only the RESULT line.")
