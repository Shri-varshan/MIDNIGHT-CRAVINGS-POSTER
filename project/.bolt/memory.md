# Project memory

## Product intent & audience

- Studio application for creating posters, templates, and file uploads within a shared team workspace.
- Supports role-based access; confirmed role: "Client Manager."
- Authentication is phone-number + password based (not email).
- Guest mode added for frictionless access without signup — temporary guest session created on demand.

## Brand personality & voice

- Production-grade, feature-rich tool; not a demo or prototype.
- Accessible to both registered team members and quick-access guests.

## Visual design & UX direction

- Sign-in screen layout: phone input, password input, then "Continue as guest" button below.
- App shell uses a sidebar menu containing a sign-out option.
- UI built with Tailwind CSS + shadcn/ui; icons from lucide-react.
- Next.js App Router; components using hooks must include `"use client"`.

## Decisions, constraints & rationale

- Guest login assigns "Client Manager" role so guests have workspace create/edit permissions.
- Guest-created content (posters, templates, uploads) persists in the shared workspace, same as regular users.
- Guest session is temporary but functionally equivalent during active use.
- Phone + password sign-in and account creation remain intact alongside guest option.
- Large file edits risk corrupting structure — prefer incremental, targeted edits and verify build after.

## Open questions & assumptions

- Guest session expiry/cleanup behavior is unspecified — assumed session-only.
- Whether guest data is attributed to a persistent guest user or cleaned up later is unconfirmed.
- Other roles beyond "Client Manager" may exist but are not yet evidenced.
- No explicit auth backend detail; current implementation appears client-side/session-based.