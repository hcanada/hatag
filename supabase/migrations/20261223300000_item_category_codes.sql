-- Item categories become short codes from the fixed list in
-- lib/items/item-fields.ts. Free text moves to the closest code, or to 'other'.
--
-- DO NOT apply this to prod until the app version that saves codes is deployed:
-- the previous version would show the codes and keep saving free text.

update public.items
set category = case
    when tidy.category ~ '\mapplianc' then 'appliances'
    when tidy.category ~ '\mfurnitur' then 'furniture'
    when tidy.category ~ '\m(garden|plant|pets?\M)' then 'garden-pets'
    when tidy.category ~ '\m(baby|babies|kids?\M|child)' then 'baby-kids'
    when tidy.category ~ '\m(kitchen|cook|drinkware|home|house)' then 'kitchen-home'
    when tidy.category ~ '\m(electronic|gadget|phone|computer|laptop)' then 'electronics'
    when tidy.category ~ '\m(cloth|shoe|apparel|fashion)' then 'clothing'
    when tidy.category ~ '\m(book|school)' then 'books'
    when tidy.category ~ '\m(toy|game)' then 'toys-games'
    when tidy.category ~ '\m(sport|hobb|music)' then 'sports-hobbies'
    when tidy.category ~ '\m(tool|hardware|building)' then 'tools'
    else 'other'
  end
from (select id, lower(trim(coalesce(category, ''))) as category from public.items) as tidy
where tidy.id = items.id
  and coalesce(items.category, '') <> all (array[
    'furniture', 'appliances', 'kitchen-home', 'electronics', 'clothing', 'baby-kids',
    'books', 'toys-games', 'sports-hobbies', 'tools', 'garden-pets', 'other'
  ]);
