# System Architecture — Midnight Cravings AI Poster Studio

## Overview
The platform separates user-facing studio workflows, relational/document persistence, object storage, and computer vision processing into distinct services:

1. **Next.js Full-Stack Studio (`project/`)**
   - App Router UI built with TypeScript, Tailwind CSS, shadcn/ui, and Fabric.js v7.
   - Server API routes handle authentication, RBAC, validation (Zod), media signing, MongoDB persistence, and ZIP archive generation.
2. **MongoDB Data Layer (`project/lib/models.ts`)**
   - Collections: `profiles`, `usersessions`, `brandings`, `templates`, `templateversions`, `posters`, `posterversions`, `posterlayers`, `foodimages`, `aianalysisjobs`, `scheduledposts`, `exportjobs`, `trashitems`, `activities`, `backgroundjobs`.
3. **Object Storage Abstraction (`project/lib/storage.ts`)**
   - Supports S3-compatible buckets (`STORAGE_PROVIDER=s3` with AWS SigV4) and local disk storage outside `public/` (`storage/uploads/`), served via HMAC-signed `/api/media/[...path]` endpoints.
4. **Python FastAPI AI Service (`ai-service/`)**
   - Stateless HTTP microservice for image preprocessing, color palette clustering, OCR/text-region detection, saliency segmentation, background inpainting reconstruction, and grounded promotional copywriting.
5. **Background Worker (`project/scripts/worker.mjs`)**
   - Periodic runner executing 30-day Trash purges (skipping restored items) and transitioning due scheduled posters to `reminder_ready`.
