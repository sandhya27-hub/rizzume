# Rizzume

A mobile-first resume reviewer, fixer, and interview practice web app for job seekers aged 18+.

- **No sign-up, no database in v1:** Uploads are parsed strictly in memory (`unpdf` for PDF, `mammoth` for DOCX), personal details (emails, phone numbers, street addresses, personal links) are stripped before any model call, and nothing is saved after the request finishes.
- **Structured feedback:** Scores resumes out of 100 in server code (using weighted criteria), suggests up to 5 concrete line fixes, and never invents numbers or employers.
- **Two-step interview practice:** Generates 8 role- and resume-based questions, then blind-reviews multiple-choice items in a second pass before sending them with an encrypted AES-256-GCM answer key.
- **Two voices:** Toggle between Gen Z and Plain copy anytime. Rewards, XP, streaks, and voice preference live only in browser `localStorage` with a one-click reset.

---

## Local Development

**Requirements:** Node.js 22+ and npm.

```bash
npm install
cp .env.example .env
# Set GEMINI_API_KEY in .env
npm run dev
```

The dev server starts at `http://localhost:3000`.

### Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Run Express + Vite middleware dev server (`tsx server.ts`) |
| `npm test` | Run unit and mocked-Gemini server/client tests (`node:test`) |
| `npm run lint` | Type-check the whole project (`tsc --noEmit`) |
| `npm run build` | Build the client (`dist/`) and bundle the production server (`server.js`) |
| `npm start` | Start the compiled production server (`node server.js`) |
| `npm run clean` | Remove `dist/` and `server.js` |

---

## Deploying to Google Cloud Run

Rizzume includes a multi-stage `Dockerfile` (Node 22 slim, non-root `node` user) and listens on the port provided by the host via `process.env.PORT` (`0.0.0.0`, default `3000` locally, `8080` inside the container). A lightweight health endpoint is available at `GET /api/health`.

### Option 1: Deploy from source with `gcloud`

1. **Create secrets in Secret Manager** (recommended over plain env vars):

   ```bash
   printf '%s' 'YOUR_GEMINI_API_KEY' | gcloud secrets create GEMINI_API_KEY --data-file=-
   openssl rand -hex 32 | tr -d '\n' | gcloud secrets create INTERVIEW_TOKEN_SECRET --data-file=-
   ```

   Grant your Cloud Run service account **Secret Manager Secret Accessor** (`roles/secretmanager.secretAccessor`) on those secrets.

2. **Deploy to Cloud Run:**

   ```bash
   gcloud run deploy rizzume \
     --source . \
     --region asia-southeast1 \
     --allow-unauthenticated \
     --min-instances 0 \
     --max-instances 3 \
     --memory 512Mi \
     --cpu 1 \
     --timeout 90 \
     --set-secrets="GEMINI_API_KEY=GEMINI_API_KEY:latest,INTERVIEW_TOKEN_SECRET=INTERVIEW_TOKEN_SECRET:latest" \
     --set-env-vars="GEMINI_MODEL=gemini-3.5-flash-lite,DAILY_USAGE_CAP=250,RATE_LIMIT_MAX_PER_WINDOW=10,RATE_LIMIT_WINDOW_MINUTES=15"
   ```

3. **Set `APP_URL`** after the first deploy so OpenGraph / Twitter preview cards and canonical links use your real HTTPS origin:

   ```bash
   SERVICE_URL=$(gcloud run services describe rizzume --region asia-southeast1 --format='value(status.url)')
   gcloud run services update rizzume --region asia-southeast1 --update-env-vars="APP_URL=${SERVICE_URL}"
   ```

### Option 2: Verify the container locally

```bash
docker build -t rizzume .
docker run --rm -p 8080:8080 \
  -e GEMINI_API_KEY="YOUR_KEY" \
  -e INTERVIEW_TOKEN_SECRET="$(openssl rand -hex 32)" \
  rizzume
```

Open `http://localhost:8080` and check `http://localhost:8080/api/health`.

---

## Secrets & Settings Checklist

Every secret and environment variable read by the app:

| Name | Type | Required | Default | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | **Secret** | **Yes** | *(none)* | Server-side API key for `@google/genai`. Never exposed to the browser. |
| `INTERVIEW_TOKEN_SECRET` | **Secret** | Recommended in prod | Random key per boot | Encrypts interview answer keys (AES-256-GCM) and salts daily IP hashes. If unset, active interview quizzes expire on every server restart or when routed to another instance. |
| `UPSTASH_REDIS_REST_TOKEN` | **Secret** | Only if scaling | *(none)* | Bearer token for Upstash Redis REST API (used only together with `UPSTASH_REDIS_REST_URL`). |
| `UPSTASH_REDIS_REST_URL` | Setting | Only if scaling | *(none)* | HTTPS URL for a shared Upstash Redis database so rate limits and the daily cap hold across multiple Cloud Run instances and scale-to-zero restarts. |
| `APP_URL` | Setting | Recommended | *(none)* | Your public Cloud Run URL (e.g. `https://rizzume-xxxx.run.app`). Used to emit absolute `og:image`, `twitter:image`, `og:url`, and canonical URLs. |
| `GEMINI_MODEL` | Setting | No | `gemini-3.5-flash-lite` | Override the Gemini model name (validated against `/^gemini-[a-z0-9.-]+$/i`). |
| `GEMINI_TIMEOUT_MS` | Setting | No | `25000` | Per-call timeout in ms for Gemini requests (clamped between `1000` and `120000`). |
| `RATE_LIMIT_MAX_PER_WINDOW` | Setting | No | `10` | Max AI requests per IP per window (`/api/analyze`, `/api/interview/start`, `/api/interview/answer`). |
| `RATE_LIMIT_LIGHT_MAX_PER_WINDOW` | Setting | No | `30` | Max lightweight requests per IP per window (`/api/resume/parse`, `/api/interview/report`). |
| `RATE_LIMIT_WINDOW_MINUTES` | Setting | No | `15` | Rolling window length in minutes (`1`–`1440`). |
| `DAILY_USAGE_CAP` | Setting | No | `250` | Global daily cap on Gemini-backed requests across all visitors (resets at midnight UTC). |
| `RATE_LIMIT_STORE_PATH` | Setting | No | `.data/rate-limits.json` | Local JSON path for hashed IP counters when Redis is not configured. |
| `PORT` | Host setting | Auto-set by Cloud Run | `3000` (`8080` in Docker) | Port the Express server listens on (`0.0.0.0`). Set automatically by Cloud Run. |
| `NODE_ENV` | Setting | Auto-set in Docker | Auto-detected | Set to `production` in `Dockerfile`. The server also serves `dist/` automatically if `dist/index.html` exists and `NODE_ENV` is not `development`. |

### Additional Cloud Run & GCP settings to configure

- **Health check / startup probe:** HTTP `GET /api/health` on the container port.
- **Trust proxy:** Express already sets `app.set('trust proxy', 1)` for Cloud Run's load balancer so per-IP rate limiting reads the caller IP.
- **Request timeout:** Set to at least `90s` (`--timeout 90`) because interview generation performs a generator call, a blind reviewer call, and optional regeneration.
- **Memory:** `512Mi` is recommended for in-memory PDF/DOCX parsing (4 MB upload limit) and Node 22.
- **Scaling:** Keep `--min-instances 0` to stay free when idle. Set a low `--max-instances` (e.g. `2`–`5`) as a hard ceiling on compute spend.
- **Important note on local rate-limit storage:** On Cloud Run, container filesystems are ephemeral and per-instance. Without `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`, rate-limit counters reset whenever Cloud Run scales to zero or spins up a new instance.

---

## What Could Cost Money

1. **Gemini API (`GEMINI_API_KEY`) — main variable cost:**
   - Every resume review (`/api/analyze`), interview start (`/api/interview/start`: 2–4 calls for generation, blind review, and retry), and typed interview answer (`/api/interview/answer`) consumes input/output tokens.
   - Multiple-choice grading, file parsing, rewards, and share cards run in code with zero model calls.
   - **Built-in cost guards:** `DAILY_USAGE_CAP` (default `250`/day), per-IP rate limit (default `10` per `15 min`), `store: false`, and strict text length caps. Also set a monthly billing budget/alert and API quota cap inside Google Cloud / Google AI Studio.
2. **Cloud Run compute & egress:**
   - CPU, memory (`512Mi`), request count, and outbound network traffic above the monthly free tier. Keeping `--min-instances 0` means `$0` when idle; setting `--min-instances >= 1` bills continuously 24/7.
3. **Cloud Build:**
   - Build minutes when deploying with `gcloud run deploy --source .` above the monthly free tier.
4. **Artifact Registry:**
   - Storage for built container images. Periodically delete old image tags or add a cleanup policy to avoid accumulating storage fees.
5. **Secret Manager:**
   - Active secret versions and secret access operations (typically fractions of a dollar above the free tier for 2–3 secrets).
6. **Upstash Redis *(optional)*:**
   - Only applies if you add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` for multi-instance rate limiting; Upstash offers a free tier with command caps before paid plans kick in.
7. **Cloud Logging & Monitoring:**
   - Log ingestion above the monthly free tier. Rizzume logs only minimal startup/shutdown lines and non-PII `question_reported` metadata (never resume text or answers).
8. **Custom domain & DNS *(optional)*:**
   - Free default `*.run.app` URL is included. Buying a custom domain or using Cloud DNS / external load balancer costs extra.

**Tip:** Create a **Google Cloud Billing Budget & Alert** (for example at $5, $15, and $30/month) before opening public traffic, and cap `DAILY_USAGE_CAP` to a number matching your budget.

---

## Privacy & Security Summary

- Resume text, uploaded files, and interview answers are never written to disk, a database, or logs.
- Emails, phone numbers, street addresses, and personal links are stripped before any Gemini call.
- `GEMINI_API_KEY`, `INTERVIEW_TOKEN_SECRET`, and `UPSTASH_REDIS_REST_TOKEN` stay strictly server-side and are excluded from the browser bundle.
- Only hashed daily IP keys and integer rate-limit counters are persisted for abuse protection.
- Practice feedback only — Rizzume is not a hiring decision tool or real ATS.
