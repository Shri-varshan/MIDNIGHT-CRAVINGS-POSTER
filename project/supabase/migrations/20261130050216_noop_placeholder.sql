/*
# Add trash list policies

1. Modified policies
- Add SELECT policies on templates, posters and food_images scoped to
  soft-deleted rows so members can browse the Trash screen. The base SELECT
  policies (added in the previous migration) already expose live rows.
2. Notes
- The app decides which screen shows which rows by filtering on deleted_at.
- Permanent delete after 30 days uses the policy that already allows DELETE.
*/
