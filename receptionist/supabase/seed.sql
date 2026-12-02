-- =====================================================================
-- Demo data: "Saleck's Grill" (Houston, TX)
-- Run AFTER the migration. Safe to re-run: it deletes the old demo first.
-- To log in as this restaurant's owner, create a user with the email
-- demo-owner@example.com (see README), or change owner_email below.
-- =====================================================================

delete from public.restaurants where slug = 'salecks-grill';

with r as (
  insert into public.restaurants
    (name, slug, phone, address, timezone, opening_hours, cuisine, languages,
     owner_email, notification_email, notification_phone, plan, status, trial_ends_at)
  values (
    'Saleck''s Grill', 'salecks-grill', '+1 713-555-0142',
    '2410 Westheimer Rd, Houston, TX 77098', 'America/Chicago',
    '{
      "monday":    [{"open":"11:00","close":"21:00"}],
      "tuesday":   [{"open":"11:00","close":"21:00"}],
      "wednesday": [{"open":"11:00","close":"21:00"}],
      "thursday":  [{"open":"11:00","close":"22:00"}],
      "friday":    [{"open":"11:00","close":"23:00"}],
      "saturday":  [{"open":"10:00","close":"23:00"}],
      "sunday":    [{"open":"10:00","close":"15:00"},{"open":"17:00","close":"21:00"}]
    }'::jsonb,
    'American grill', array['en','es'],
    'demo-owner@example.com', 'demo-owner@example.com', '+1 713-555-0142',
    'pro', 'active', null
  )
  returning id
),
menu as (
  insert into public.menu_items (restaurant_id, category, name, description, price, dietary_tags, sort_order)
  select r.id, m.category, m.name, m.description, m.price, m.tags, m.sort_order
  from r, (values
    ('Starters','Loaded Potato Skins','Cheddar, bacon, sour cream, chives',9.50,array[]::text[],1),
    ('Starters','Buffalo Wings (10)','Classic hot sauce, celery, ranch or blue cheese',14.00,array['gluten-free'],2),
    ('Starters','Fried Pickles','Dill pickle chips, chipotle mayo',7.50,array['vegetarian'],3),
    ('Starters','Queso & Chips','Texas white queso, house tortilla chips',8.00,array['vegetarian','gluten-free'],4),
    ('Starters','Brisket Nachos','Smoked brisket, queso, jalapeños, pico de gallo',13.50,array['gluten-free'],5),
    ('Burgers','Classic Burger','1/2 lb beef, lettuce, tomato, onion, pickles, brioche bun',13.50,array[]::text[],1),
    ('Burgers','Bacon Cheeseburger','1/2 lb beef, cheddar, applewood bacon',15.50,array[]::text[],2),
    ('Burgers','Texas BBQ Burger','Onion rings, BBQ sauce, pepper jack',16.00,array[]::text[],3),
    ('Burgers','Mushroom Swiss Burger','Sautéed mushrooms, Swiss cheese, garlic aioli',15.00,array[]::text[],4),
    ('Burgers','Black Bean Burger','House veggie patty, avocado, chipotle mayo',13.00,array['vegetarian'],5),
    ('From the Grill','Ribeye Steak 12oz','With two sides',32.00,array['gluten-free'],1),
    ('From the Grill','Sirloin Steak 8oz','With two sides',24.00,array['gluten-free'],2),
    ('From the Grill','Grilled Chicken Plate','Herb-marinated chicken breast, two sides',17.50,array['gluten-free'],3),
    ('From the Grill','Baby Back Ribs (half rack)','Slow-smoked, BBQ glaze, two sides',22.00,array['gluten-free'],4),
    ('From the Grill','Smoked Brisket Plate','1/2 lb brisket, pickles, onions, two sides',21.00,array['gluten-free'],5),
    ('From the Grill','Grilled Salmon','Lemon butter, two sides',23.00,array['gluten-free'],6),
    ('Salads & Sandwiches','Grilled Chicken Caesar','Romaine, parmesan, croutons, Caesar dressing',14.00,array[]::text[],1),
    ('Salads & Sandwiches','Cobb Salad','Chicken, bacon, egg, avocado, blue cheese',15.00,array['gluten-free'],2),
    ('Salads & Sandwiches','Pulled Pork Sandwich','Coleslaw, pickles, BBQ sauce',13.00,array[]::text[],3),
    ('Sides','French Fries','',4.50,array['vegan'],1),
    ('Sides','Mac & Cheese','',5.50,array['vegetarian'],2),
    ('Sides','Coleslaw','',4.00,array['vegetarian','gluten-free'],3),
    ('Sides','Grilled Corn on the Cob','Chili-lime butter',4.50,array['vegetarian','gluten-free'],4),
    ('Desserts','Pecan Pie','Vanilla ice cream',7.50,array['vegetarian'],1),
    ('Desserts','Chocolate Brownie Sundae','',8.00,array['vegetarian'],2),
    ('Drinks','Sweet Tea','Free refills',3.00,array['vegan','gluten-free'],1),
    ('Drinks','Fresh Lemonade','',3.50,array['vegan','gluten-free'],2),
    ('Drinks','Soft Drinks','Coke, Diet Coke, Sprite, Dr Pepper',2.75,array['vegan','gluten-free'],3)
  ) as m(category, name, description, price, tags, sort_order)
  returning 1
),
faq as (
  insert into public.faqs (restaurant_id, question, answer, sort_order)
  select r.id, f.q, f.a, f.sort_order
  from r, (values
    ('Do you have parking?','Yes, we have a free parking lot behind the restaurant, plus street parking on Westheimer.',1),
    ('Do you deliver?','We don''t deliver ourselves, but you can order delivery through Uber Eats and DoorDash. Pickup orders can be placed by phone or chat.',2),
    ('Do you take reservations?','Yes. We take reservations for parties of 1 to 12. For more than 12 people, please ask about private events.',3),
    ('Do you host private events?','Yes, our back room seats up to 40 guests. A manager will call you back to discuss menus and pricing.',4),
    ('Do you have gluten-free or vegetarian options?','Yes. Many grill items are gluten-free, and we have a black bean burger and several vegetarian sides. Please tell us about any allergy and we will let the kitchen know.',5),
    ('Do you handle food allergies?','We take allergies seriously, but our kitchen handles nuts, dairy, wheat and shellfish, so we cannot guarantee an allergen-free meal.',6),
    ('Is there a kids menu?','Yes: kids burger, chicken tenders or mac & cheese with fries and a drink for $7.99 (12 and under).',7),
    ('Do you have Wi-Fi and TVs?','Yes, free Wi-Fi, and we show Texans, Rockets and Astros games on our TVs.',8)
  ) as f(q, a, sort_order)
  returning 1
),
c1 as (
  insert into public.conversations (restaurant_id, channel, customer_name, customer_phone, transcript, summary, intent, created_at)
  select r.id, 'phone', 'John Miller', '+1 713-555-0199',
    '[{"role":"assistant","text":"Thanks for calling Saleck''s Grill, this is the virtual assistant, how can I help you?"},
      {"role":"customer","text":"Hi, I''d like a table for 4 on Friday at 7pm."},
      {"role":"assistant","text":"Sure! Can I get your name and phone number?"},
      {"role":"customer","text":"John Miller, 713 555 0199."},
      {"role":"assistant","text":"Done: table for 4 this Friday at 7pm under John Miller. See you then!"}]'::jsonb,
    'New reservation: John Miller, 4 people, Friday 7pm.', 'reservation', now() - interval '2 hours'
  from r returning id, restaurant_id
),
res as (
  insert into public.reservations (restaurant_id, conversation_id, customer_name, customer_phone, party_size, date_time, notes)
  select c1.restaurant_id, c1.id, 'John Miller', '+1 713-555-0199', 4,
         (date_trunc('day', now() at time zone 'America/Chicago') + interval '3 days 19 hours') at time zone 'America/Chicago',
         'Birthday — would like a booth'
  from c1 returning 1
),
c2 as (
  insert into public.conversations (restaurant_id, channel, customer_name, customer_phone, transcript, summary, intent, created_at)
  select r.id, 'web_chat', 'María López', '+1 832-555-0123',
    '[{"role":"customer","text":"Hola, quiero pedir para recoger: 2 Classic Burger y unas papas."},
      {"role":"assistant","text":"¡Claro! 2 Classic Burger ($13.50 c/u) y 1 French Fries ($4.50). Total $31.50. ¿Nombre y teléfono?"},
      {"role":"customer","text":"María López, 832 555 0123. Paso a las 6:30."},
      {"role":"assistant","text":"Listo, María. Tu pedido estará listo a las 6:30 pm."}]'::jsonb,
    'Pickup order: María López, 2 Classic Burger + fries, 6:30pm, $31.50.', 'order', now() - interval '40 minutes'
  from r returning id, restaurant_id
),
ord as (
  insert into public.orders (restaurant_id, conversation_id, customer_name, customer_phone, items, total, pickup_time)
  select c2.restaurant_id, c2.id, 'María López', '+1 832-555-0123',
    '[{"name":"Classic Burger","quantity":2,"unit_price":13.5},{"name":"French Fries","quantity":1,"unit_price":4.5}]'::jsonb,
    31.50,
    (date_trunc('day', now() at time zone 'America/Chicago') + interval '18 hours 30 minutes') at time zone 'America/Chicago'
  from c2 returning 1
)
insert into public.conversations (restaurant_id, channel, customer_name, customer_phone, transcript, summary, intent, needs_attention, created_at)
select r.id, 'instagram', 'Kevin T.', null,
  '[{"role":"customer","text":"Do you do private parties for about 30 people?"},
    {"role":"assistant","text":"Yes! Our back room seats up to 40. Can I get your name and phone so a manager can call you about menus and pricing?"},
    {"role":"customer","text":"Kevin, 281 555 0177"}]'::jsonb,
  'Private event inquiry (~30 people). Manager should call Kevin at 281-555-0177.', 'question', true, now() - interval '1 day'
from r;
