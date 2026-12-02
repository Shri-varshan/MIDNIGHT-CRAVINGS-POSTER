# API Reference — Midnight Cravings AI Poster Studio

## Authentication & Users
- `POST /api/auth/login` — Authenticate with phone & password; sets HTTP-only `mc_session` cookie.
- `POST /api/auth/register` — Register user (first non-guest account becomes `admin`, later accounts become `client_manager`).
- `POST /api/auth/guest` — Create temporary guest `client_manager` session.
- `POST /api/auth/logout` — Revoke session & clear cookie.
- `GET /api/auth/me` — Return active authenticated profile.
- `POST /api/auth/password` — Change password for current user.
- `POST /api/auth/recover` — Request or verify 6-digit SMS OTP (`503` if SMS provider unconfigured).
- `GET / POST /api/users`, `PATCH /api/users/[id]` — Admin-only team account management.

## Posters, Templates & Media
- `GET / POST /api/posters` — List/filter/sort posters or create new poster with initial version.
- `GET / PATCH / DELETE /api/posters/[id]` — Read poster + version history, save edits/status, or soft-delete to 30-day Trash.
- `POST /api/posters/[id]/duplicate` — Duplicate poster.
- `POST / DELETE /api/posters/[id]/schedule` — Schedule or cancel publishing reminder with timezone.
- `POST /api/posters/bulk-export` — Bundle rendered posters into a PKZIP download (`application/zip`).
- `GET / POST /api/templates`, `GET / PATCH / DELETE /api/templates/[id]` — Shared template library, favorites, versioning, duplication, and soft-delete.
- `GET / POST /api/food-images`, `PATCH / DELETE /api/food-images/[id]` — Shared food library with active poster usage conflict protection (`409`).
- `POST /api/upload` — Magic-byte validated image upload returning signed `/api/media/...` URL.
- `GET /api/media/[...path]` — Signed or authenticated media delivery.

## Trash, Scheduling, Branding & Activity
- `GET /api/trash`, `POST /api/trash/restore`, `POST / DELETE /api/trash/purge` — 30-day Trash management & cleanup.
- `GET /api/schedules`, `PATCH /api/schedules/[id]` — Scheduled poster tracking & updates.
- `GET / PUT /api/branding` — Midnight Cravings branding (PUT requires Admin).
- `GET / POST /api/activity` — Filterable audit log.
- `GET /api/dashboard` — Live MongoDB metrics & recent items.

## AI Pipeline
- `GET / POST /api/ai/analyze` — Health check (`GET`) and reference poster upload + async job creation (`POST`).
- `GET / POST /api/ai/jobs/[id]` — Poll job status, retry, re-inpaint masks (`re_inpaint`), and build editable poster (`build_poster`).
- `POST /api/ai/suggest` — Grounded promotional copywriter suggestions.
