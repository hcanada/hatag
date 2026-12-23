-- Users can edit their name and bio, and nothing else in their profile.
--
-- Until now a direct write could change every column of the user's own row,
-- such as `verified` and `username`. The app never wrote to profiles, so the
-- previous version keeps working. Sign-up fills them through handle_new_user,
-- which these privileges do not affect.

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to anon, authenticated;
grant update (first_name, last_name, bio) on table public.profiles to authenticated;

drop policy "Users can insert their own profile" on public.profiles;

-- The app allows less (lib/profile/profile-fields.ts). These only stop a direct
-- write from filling other people's pages. NOT VALID: existing rows are not
-- checked until they next change.
alter table public.profiles
  add constraint profiles_name_length check (
    char_length(first_name) between 1 and 100 and char_length(last_name) between 1 and 100
  ) not valid,
  add constraint profiles_bio_length check (char_length(bio) <= 300) not valid;
