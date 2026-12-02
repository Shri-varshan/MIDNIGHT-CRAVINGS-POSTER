# Midnight Cravings — AI Poster Creation Studio

Production-ready promotional poster creation platform for Midnight Cravings restaurant staff, combining structured editable templates, a full Fabric.js studio editor, a shared food photo library, and a separate Python FastAPI AI poster analysis & background reconstruction service.

## Architecture

- **`project/`**: Next.js 13 (App Router, TypeScript, Tailwind CSS, shadcn/ui, Fabric.js v7, Mongoose, Zod, `jose` JWT cookies).
- **`ai-service/`**: Python FastAPI computer vision & copywriting microservice (`/health`, `/v1/analyze`, `/v1/inpaint`, `/v1/copy/suggest`).
- **`docker-compose.yml`**: Multi-service deployment topology (MongoDB, Redis, `ai-service`, `web`, and `worker`).

## Local Development Setup

### 1. Configure Environment
Copy `project/.env.example` to `project/.env.local` and set:
- `MONGODB_URI` (local MongoDB or MongoDB Atlas connection string)
- `SESSION_SECRET` (random 32+ character secret for JWT sessions & signed media URLs)
- `AI_SERVICE_URL=http://127.0.0.1:8001`
- Optional: `OPENAI_API_KEY` or `GEMINI_API_KEY` for Vision OCR + AI Promotional Copywriting
- Optional: `STORAGE_PROVIDER=s3` + `S3_*` credentials for S3-compatible object storage (defaults to local disk `project/storage/uploads` served through signed `/api/media/[...path]` URLs)

### 2. Start MongoDB & Seed Initial Data
```bash
cd project
npm install
npm run seed
```
This creates:
- Default Admin account (`SEED_ADMIN_PHONE` / `SEED_ADMIN_PASSWORD`)
- Default Midnight Cravings branding
- Starter structured templates

### 3. Start the Python FastAPI AI Service
```bash
cd ai-service
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```
Optional production CV extras (`paddleocr`, `opencv-python-headless`, `simple-lama-inpainting`) can be enabled in `ai-service/requirements.txt`.

### 4. Start the Next.js Studio & Background Worker
```bash
cd project
npm run dev
# In another terminal for 30-day trash cleanup & schedule reminders:
npm run worker
```

## Automated Tests
```bash
# Next.js TypeScript check & Node unit/integration tests
cd project
npm run typecheck
npm test

# Python AI pipeline tests
cd ../ai-service
python -m pytest -v
```

## Implemented Features vs Provider-Dependent Integrations

### Fully Implemented
- **Authentication & RBAC**: Phone + password login, bcrypt hashing, HTTP-only JWT cookies + `UserSession` revocation, Admin & Client Manager roles enforced server-side, Admin account management (`/users`), password change (`/settings`), and guest access.
- **Template Library (`/templates`)**: 10 restaurant categories with structured multi-layer templates, favorites, search, duplication, flat-image upload + editable overlay regions, and studio template editing.
- **Food Image Library (`/library`)**: Magic-byte validated uploads, categorization, search, poster usage reference counting, asset replacement across posters, and active-usage deletion protection.
- **Fabric.js Visual Studio (`/posters/[id]/edit` & `/templates/[id]/edit`)**: Interactive canvas with zoom, pan, snap-to-grid, center alignment guides, undo/redo, layers (visibility, lock, z-order), grouping/ungrouping, image masks (circle/rounded), typography & shadows, custom pixel dimensions, localStorage + periodic autosave, and 1x/2x/3x PNG/JPG export.
- **Poster Management & Bulk Export (`/posters`)**: Draft & Final statuses (both editable), version history, duplication, multi-select bulk ZIP export (`/api/posters/bulk-export`).
- **Trash & 30-Day Retention (`/trash`)**: Soft-delete with deletion timestamp, 30-day scheduled purge date, restore, permanent delete confirmation, and background cleanup that skips restored items.
- **AI External Poster Pipeline (`/import` & `/import/[jobId]`)**: Immutable original upload storage, FastAPI preprocessing, color palette extraction, saliency segmentation, ROI harmonic/Telea inpainting reconstruction, manual mask re-inpainting, automatic Midnight Cravings branding replacement, and selective promotional element replacement.

### Provider-Dependent Integrations (Gracefully Gated)
- **Dedicated OCR & Vision LLM**: Uses `PaddleOCR` or `OPENAI_API_KEY`/`GEMINI_API_KEY` when configured; otherwise falls back to structural text-box detection with low-confidence warnings for manual text entry/review (never fabricates recognized text).
- **AI Copywriter (`/api/ai/suggest`)**: Requires `OPENAI_API_KEY` or `GEMINI_API_KEY`; returns HTTP `503` with configuration guidance when unset.
- **OTP SMS Password Recovery (`/api/auth/recover`)**: Uses Twilio when `SMS_PROVIDER=twilio` and credentials are configured; returns HTTP `503` otherwise.
- **Third-Party Social Publishing**: Scheduling tracks target date/time, timezone, history, and reminder readiness (`reminder_ready`) without falsely claiming Instagram/Facebook publication.
