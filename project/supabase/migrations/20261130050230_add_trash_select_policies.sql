/*
# Trash visibility policies

1. Modified security
- Adds SELECT policies on templates, posters and food_images that expose only
  soft-deleted rows (deleted_at IS NOT NULL), so both roles can browse the
  Trash screen. Live rows are covered by the existing base SELECT policies.
- Adds DELETE policies reuse the existing ones (authenticated can delete).
2. Notes
- The app filters which rows to show on each screen using deleted_at.
*/
