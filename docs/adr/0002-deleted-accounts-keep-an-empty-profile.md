# Deleted accounts keep an empty profile while a Chat needs it

When someone deletes their account, the other person in each of their Chats keeps that Chat until its Messages are 6 months old. Otherwise a scammer could delete their account to wipe the evidence before anyone reports it. Chats and Messages need a profile to point to, so the trigger `handle_deleted_user` empties the profile (name "Deleted user", random username, `deleted_at` set) instead of deleting it. The daily `clean_up` deletes it with the last Chat. Without a Chat, the profile goes at once.

For this, `profiles.id` no longer has a foreign key to `auth.users`. The trigger runs for every deleted account, including one deleted in the Supabase dashboard, so a profile with personal data cannot be left behind.

We considered letting both sides of the Chat disappear, which keeps the least data, and making the user columns of `chats` nullable, which breaks the one-Chat-per-pair rule.
