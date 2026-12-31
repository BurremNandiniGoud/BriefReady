# Build from the BriefReady repository root, with frontend/ and backend/ next to this file.
FROM node:24-bookworm-slim AS ui
WORKDIR /ui
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/index.html frontend/tsconfig.json frontend/vite.config.ts ./
COPY frontend/public/ ./public/
COPY frontend/src/ ./src/
# Relative base so the browser always uses the host serving the page.
RUN VITE_API_BASE_URL=/api npm run build

FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY backend/requirements.txt ./backend/requirements.txt
RUN python -m pip install --no-cache-dir -r backend/requirements.txt
COPY backend/main.py backend/analysis.py ./backend/
COPY serve_briefready.py ./
COPY --from=ui /ui/dist/ ./dist/
USER 10001:10001
CMD ["sh", "-c", "exec python -m uvicorn serve_briefready:app --host 0.0.0.0 --port ${PORT:-10000} --no-access-log"]
