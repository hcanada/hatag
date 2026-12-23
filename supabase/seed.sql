-- Local development data only. Loaded by `npx supabase db reset`, never by `db push`.
-- These users have no password: sign up in the local app to get an account you can use.

insert into auth.users (id, email, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000001', 'maria@example.test', '{"firstname":"maria","lastname":"santos"}'),
  ('10000000-0000-0000-0000-000000000002', 'jose@example.test', '{"firstname":"jose","lastname":"reyes"}'),
  ('10000000-0000-0000-0000-000000000003', 'liza@example.test', '{"firstname":"liza","lastname":"cruz"}');

with new_items as (
  insert into public.items (user_id, title, description, category, images, city, barangay, status, claimed_by) values
    ('10000000-0000-0000-0000-000000000001', 'Wooden chair', 'Sturdy, with a few scratches.', 'furniture', '{/pfp.jpeg}', 'Quezon City', 'Commonwealth', 'available', null),
    ('10000000-0000-0000-0000-000000000001', 'Grade 4 textbooks', 'Math and science, lightly used.', 'books', '{/pfp.jpeg}', 'Quezon City', 'Commonwealth', 'reserved', '10000000-0000-0000-0000-000000000002'),
    ('10000000-0000-0000-0000-000000000001', 'Desk fan', 'Works well on all three speeds.', 'electronics', '{/pfp.jpeg}', 'Quezon City', 'Commonwealth', 'claimed', '10000000-0000-0000-0000-000000000003')
  returning id, title
)
insert into public.claims (item_id, user_id, status)
select new_items.id, c.user_id::uuid, c.status
from new_items
join (values
  ('Wooden chair', '10000000-0000-0000-0000-000000000002', 'pending'),
  ('Wooden chair', '10000000-0000-0000-0000-000000000003', 'cancelled'),
  ('Grade 4 textbooks', '10000000-0000-0000-0000-000000000002', 'approved'),
  ('Grade 4 textbooks', '10000000-0000-0000-0000-000000000003', 'rejected'),
  ('Desk fan', '10000000-0000-0000-0000-000000000003', 'completed')
) as c (title, user_id, status) using (title);

update public.items
set province = 'Metro Manila', province_code = '1300000000', city_code = '1381300000', barangay_code = '1381300022'
where user_id = '10000000-0000-0000-0000-000000000001';
