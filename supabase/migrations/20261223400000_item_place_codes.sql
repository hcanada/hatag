-- Items get their province, and the official codes (PSGC) of their place.
-- `city` and `barangay` keep the names. Older Items have no codes until their
-- Owner edits them.
--
-- Apply this to prod BEFORE deploying the app version that saves the codes.
-- The previous version keeps working with it.

alter table public.items
  add column province text,
  add column province_code text,
  add column city_code text,
  add column barangay_code text;

grant insert (province, province_code, city_code, barangay_code)
  on table public.items to authenticated;
grant update (province, province_code, city_code, barangay_code)
  on table public.items to authenticated;
