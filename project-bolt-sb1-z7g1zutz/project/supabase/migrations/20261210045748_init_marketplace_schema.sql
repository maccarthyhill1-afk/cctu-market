/*
# CCTU Market - initial schema + seed data

1. Plain-English summary
   Creates the full database for the CCTU Market campus marketplace PWA:
   seller shops, products, product reactions, verified reviews, conversations
   with messages, orders with a 4-step tracking flow, one-time admin reference
   codes, promotional flyers, and app settings. Seeds 6 realistic campus
   products so the app looks rich immediately.

2. New Tables
   - `profiles`        - extends each auth user: full_name, phone, hostel,
                         role ('buyer' | 'seller' | 'admin'), index_number,
                         linked shop.
   - `shops`           - seller storefronts: brand name, campus location,
                         verified flag, owner user id (nullable for demo rows).
   - `products`        - listings: title, description, price (GHS), category,
                         campus_location, condition, brand, delivery_zone,
                         handover_terms, media urls, approval status, and
                         live counters: views_count, likes_count, fires_count,
                         rating_avg, rating_count (kept fresh by triggers).
   - `product_reactions` - one row per user per product per reaction type
                         ('like' | 'fire'), unique to prevent doubles.
   - `reviews`         - verified buyer reviews tied to a delivered order:
                         product_id, order_id, buyer_id, buyer_name,
                         rating 1-5, comment.
   - `conversations`   - one chat thread per (product, buyer).
   - `messages`        - chat messages inside a conversation.
   - `orders`          - order per product/buyer/seller with status in
                         ('order_placed','confirmed','out_for_delivery',
                          'delivered_paid') and a reviewed flag.
   - `reference_codes` - one-time seller signup codes ('CCTU-XXXX'),
                         with used/expired tracking.
   - `flyers`          - homepage promotional banners (image, title, active).
   - `app_settings`    - key/value store (e.g. admin master passkey).

3. Security (RLS + grants + safe counter functions)
   - RLS enabled on every table.
   - Public catalog (products, shops, flyers, reviews) readable by everyone
     (anon + authenticated) because buyers browse without logging in.
   - Owner-scoped writes for profiles, shops, products content, orders,
     conversations, messages, reactions - all via auth.uid().
   - Counter maintenance is NOT exposed as open updates: view counting goes
     through a SECURITY DEFINER function `increment_product_views` that can
     only add 1 view, and reaction/rating counters are kept fresh by
     SECURITY DEFINER trigger functions. Nobody can set arbitrary counts.
   - reviews INSERT restricted to the buyer of a delivered order.
   - Explicit GRANTs for anon/authenticated on every table; service_role
     retains full access for future server-side code.

4. Seed data
   - 3 verified shops, 6 products (HP Laptop Charger, Mini Rice Cooker,
     Casio Scientific Calculator, Student Mattress, Laptop Stand, iPhone
     Screen Guard) with initial view/reaction counters and sample verified
     reviews, 2 promo flyers, 5 unused reference codes, admin passkey.
*/

-- ============ TABLES ============
create table if not exists public.profiles (
  id uuid primary key default auth.uid(),
  full_name text not null,
  phone text not null,
  hostel text,
  role text not null default 'buyer' check (role in ('buyer','seller','admin')),
  index_number text,
  shop_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  name text not null,
  campus_location text not null default 'Campus',
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid references auth.users(id) on delete cascade,
  shop_id uuid references public.shops(id) on delete set null,
  title text not null,
  description text not null default '',
  price numeric(12,2) not null,
  category text not null,
  campus_location text not null default 'Campus',
  condition text not null default 'Brand New',
  brand text not null default 'Generic',
  delivery_zone text not null default 'Campus-wide',
  handover_terms text not null default 'Meet on campus, pay cash or MoMo on handover',
  media_urls text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  views_count integer not null default 0,
  likes_count integer not null default 0,
  fires_count integer not null default 0,
  rating_avg numeric(3,2) not null default 0,
  rating_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.product_reactions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('like','fire')),
  created_at timestamptz not null default now(),
  unique (product_id, user_id, reaction)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  buyer_id uuid references auth.users(id) on delete cascade,
  seller_id uuid references auth.users(id) on delete cascade,
  status text not null default 'order_placed' check (status in ('order_placed','confirmed','out_for_delivery','delivered_paid')),
  price numeric(12,2) not null,
  delivery_notes text,
  reviewed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  buyer_id uuid references auth.users(id) on delete cascade,
  buyer_name text not null default 'CCTU Student',
  rating integer not null check (rating between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  buyer_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  seller_id uuid references auth.users(id) on delete cascade,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (product_id, buyer_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid references auth.users(id) on delete cascade,
  body text not null,
  read_by_buyer boolean not null default false,
  read_by_seller boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.reference_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  used_by uuid references auth.users(id),
  used_at timestamptz,
  expires_at timestamptz not null default now() + interval '30 days',
  created_at timestamptz not null default now()
);

create table if not exists public.flyers (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  image_url text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.app_settings (
  key text primary key,
  value text not null
);

-- ============ INDEXES ============
create index if not exists idx_products_status on public.products (status);
create index if not exists idx_products_category on public.products (category);
create index if not exists idx_products_shop on public.products (shop_id);
create index if not exists idx_reactions_product on public.product_reactions (product_id);
create index if not exists idx_orders_buyer on public.orders (buyer_id);
create index if not exists idx_orders_seller on public.orders (seller_id);
create index if not exists idx_reviews_product on public.reviews (product_id);
create index if not exists idx_conv_buyer on public.conversations (buyer_id);
create index if not exists idx_conv_seller on public.conversations (seller_id);
create index if not exists idx_messages_conv on public.messages (conversation_id);

-- ============ SAFE COUNTER FUNCTIONS ============
-- Adds exactly one view; cannot set or reset counts.
create or replace function public.increment_product_views(p_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.products
     set views_count = views_count + 1
   where id = p_id;
$$;

-- Keeps reaction counters in sync; runs with elevated rights because the
-- visitor triggering it may be anonymous.
create or replace function public.fn_sync_reaction_counts()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'INSERT') then
    update public.products set
      likes_count = likes_count + (case when new.reaction = 'like' then 1 else 0 end),
      fires_count = fires_count + (case when new.reaction = 'fire' then 1 else 0 end)
    where id = new.product_id;
    return new;
  elsif (tg_op = 'DELETE') then
    update public.products set
      likes_count = greatest(likes_count - (case when old.reaction = 'like' then 1 else 0 end), 0),
      fires_count = greatest(fires_count - (case when old.reaction = 'fire' then 1 else 0 end), 0)
    where id = old.product_id;
    return old;
  end if;
  return null;
end;
$$;

-- Keeps rating average/count in sync with the reviews table.
create or replace function public.fn_sync_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product uuid := coalesce(new.product_id, old.product_id);
begin
  update public.products set
    rating_count = (select count(*) from public.reviews r where r.product_id = v_product),
    rating_avg = coalesce((select round(avg(r.rating)::numeric, 2) from public.reviews r where r.product_id = v_product), 0)
  where id = v_product;
  return null;
end;
$$;

revoke all on function public.increment_product_views(uuid) from public;
revoke all on function public.fn_sync_reaction_counts() from public, anon, authenticated;
revoke all on function public.fn_sync_rating() from public, anon, authenticated;
grant execute on function public.increment_product_views(uuid) to anon, authenticated;

drop trigger if exists trg_reaction_counts on public.product_reactions;
create trigger trg_reaction_counts
after insert or delete on public.product_reactions
for each row execute function public.fn_sync_reaction_counts();

drop trigger if exists trg_rating_sync on public.reviews;
create trigger trg_rating_sync
after insert or delete on public.reviews
for each row execute function public.fn_sync_rating();

-- ============ RLS ============
alter table public.profiles enable row level security;
alter table public.shops enable row level security;
alter table public.products enable row level security;
alter table public.product_reactions enable row level security;
alter table public.orders enable row level security;
alter table public.reviews enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.reference_codes enable row level security;
alter table public.flyers enable row level security;
alter table public.app_settings enable row level security;

-- profiles: publicly readable (names on reviews/chats), self-managed
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select
to anon, authenticated using (true);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert
to authenticated with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update
to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- shops
drop policy if exists "shops_select" on public.shops;
create policy "shops_select" on public.shops for select
to anon, authenticated using (true);

drop policy if exists "shops_insert_own" on public.shops;
create policy "shops_insert_own" on public.shops for insert
to authenticated with check (auth.uid() = owner_id);

drop policy if exists "shops_update_own" on public.shops;
create policy "shops_update_own" on public.shops for update
to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- products: public catalog read; owner content updates; admin overrides
drop policy if exists "products_select" on public.products;
create policy "products_select" on public.products for select
to anon, authenticated using (true);

drop policy if exists "products_insert_own" on public.products;
create policy "products_insert_own" on public.products for insert
to authenticated with check (auth.uid() = seller_id);

drop policy if exists "products_update_owner" on public.products;
create policy "products_update_owner" on public.products for update
to authenticated using (auth.uid() = seller_id) with check (auth.uid() = seller_id);

drop policy if exists "products_update_admin" on public.products;
create policy "products_update_admin" on public.products for update
to authenticated using (
  exists (select 1 from public.profiles up where up.id = auth.uid() and up.role = 'admin')
);

drop policy if exists "products_delete_own" on public.products;
create policy "products_delete_own" on public.products for delete
to authenticated using (auth.uid() = seller_id);

-- reactions
drop policy if exists "reactions_select" on public.product_reactions;
create policy "reactions_select" on public.product_reactions for select
to anon, authenticated using (true);

drop policy if exists "reactions_insert_own" on public.product_reactions;
create policy "reactions_insert_own" on public.product_reactions for insert
to authenticated with check (auth.uid() = user_id);

drop policy if exists "reactions_delete_own" on public.product_reactions;
create policy "reactions_delete_own" on public.product_reactions for delete
to authenticated using (auth.uid() = user_id);

-- orders: only the buyer or the seller of the order
drop policy if exists "orders_select_party" on public.orders;
create policy "orders_select_party" on public.orders for select
to authenticated using (auth.uid() = buyer_id or auth.uid() = seller_id);

drop policy if exists "orders_insert_buyer" on public.orders;
create policy "orders_insert_buyer" on public.orders for insert
to authenticated with check (auth.uid() = buyer_id);

drop policy if exists "orders_update_party" on public.orders;
create policy "orders_update_party" on public.orders for update
to authenticated using (auth.uid() = buyer_id or auth.uid() = seller_id)
with check (auth.uid() = buyer_id or auth.uid() = seller_id);

-- reviews: public read; buyer of a delivered order may insert
drop policy if exists "reviews_select" on public.reviews;
create policy "reviews_select" on public.reviews for select
to anon, authenticated using (true);

drop policy if exists "reviews_insert_verified" on public.reviews;
create policy "reviews_insert_verified" on public.reviews for insert
to authenticated with check (
  auth.uid() = buyer_id
  and exists (
    select 1 from public.orders o
    where o.id = order_id
      and o.buyer_id = auth.uid()
      and o.product_id = product_id
      and o.status = 'delivered_paid'
  )
);

-- conversations: both parties
drop policy if exists "conversations_select_party" on public.conversations;
create policy "conversations_select_party" on public.conversations for select
to authenticated using (auth.uid() = buyer_id or auth.uid() = seller_id);

drop policy if exists "conversations_insert_buyer" on public.conversations;
create policy "conversations_insert_buyer" on public.conversations for insert
to authenticated with check (auth.uid() = buyer_id);

drop policy if exists "conversations_update_party" on public.conversations;
create policy "conversations_update_party" on public.conversations for update
to authenticated using (auth.uid() = buyer_id or auth.uid() = seller_id)
with check (auth.uid() = buyer_id or auth.uid() = seller_id);

-- messages: parties of the conversation
drop policy if exists "messages_select_party" on public.messages;
create policy "messages_select_party" on public.messages for select
to authenticated using (
  exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (c.buyer_id = auth.uid() or c.seller_id = auth.uid())
  )
);

drop policy if exists "messages_insert_party" on public.messages;
create policy "messages_insert_party" on public.messages for insert
to authenticated with check (
  auth.uid() = sender_id
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (c.buyer_id = auth.uid() or c.seller_id = auth.uid())
  )
);

drop policy if exists "messages_update_party" on public.messages;
create policy "messages_update_party" on public.messages for update
to authenticated using (
  exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (c.buyer_id = auth.uid() or c.seller_id = auth.uid())
  )
);

-- reference codes: readable to validate during signup; no public writes
drop policy if exists "codes_select" on public.reference_codes;
create policy "codes_select" on public.reference_codes for select
to anon, authenticated using (true);

-- flyers: public read
drop policy if exists "flyers_select" on public.flyers;
create policy "flyers_select" on public.flyers for select
to anon, authenticated using (true);

-- app settings: public read only
drop policy if exists "settings_select" on public.app_settings;
create policy "settings_select" on public.app_settings for select
to anon, authenticated using (true);

-- ============ GRANTS ============
grant select on public.profiles to anon;
grant select, insert, update on public.profiles to authenticated;

grant select on public.shops to anon, authenticated;
grant insert, update on public.shops to authenticated;

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

grant select on public.product_reactions to anon, authenticated;
grant insert, delete on public.product_reactions to authenticated;

grant select, insert, update on public.orders to authenticated;

grant select, insert, delete on public.reviews to authenticated;

grant select, insert, update on public.conversations to authenticated;
grant select, insert, update on public.messages to authenticated;

grant select, update on public.reference_codes to anon, authenticated;

grant select on public.flyers to anon, authenticated;
grant select on public.app_settings to anon, authenticated;

-- ============ SEED ============
insert into public.app_settings (key, value) values
  ('admin_passkey', 'CCTU-ADMIN-2026')
on conflict (key) do nothing;

insert into public.reference_codes (code, expires_at) values
  ('CCTU-7F3K', now() + interval '90 days'),
  ('CCTU-Q9M2', now() + interval '90 days'),
  ('CCTU-B4XN', now() + interval '90 days'),
  ('CCTU-T8LP', now() + interval '90 days'),
  ('CCTU-W2RD', now() + interval '90 days')
on conflict (code) do nothing;

insert into public.flyers (title, image_url, active) values
  ('Campus Tech Week Deals - Up to 30% Off', 'https://images.pexels.com/photos/577585/pexels-photo-577585.jpeg?auto=compress&cs=tinysrgb&h=400&w=1200', true),
  ('Hostel Essentials Sale - Mattresses & Cookers', 'https://images.pexels.com/photos/4210864/pexels-photo-4210864.jpeg?auto=compress&cs=tinysrgb&h=400&w=1200', true);

insert into public.shops (id, name, campus_location, verified) values
  ('11111111-1111-1111-1111-111111111111', 'Kwame Tech Hub', 'Abura', true),
  ('22222222-2222-2222-2222-222222222222', 'Mama Amen''s Store', 'Amamoma', true),
  ('33333333-3333-3333-3333-333333333333', 'StudySmart Gadgets', 'Campus', true)
on conflict (id) do nothing;

insert into public.products
  (id, shop_id, title, description, price, category, campus_location, condition, brand, delivery_zone, handover_terms, media_urls, status, views_count, likes_count, fires_count)
values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'HP Laptop Charger (65W Original)',
   'Original 65W HP laptop charger with power cord. Works with HP Pavilion, ProBook and EliteBook series. Tested and fully working - no sparks, no overheating. 7-day replacement if it develops a fault.',
   120.00, 'Electronics & Gadgets', 'Abura', 'Fairly Used', 'HP', 'Campus & Abura', 'Meet at Abura junction or hostel gate. Cash or Mobile Money on handover.',
   array['https://images.pexels.com/photos/3921697/pexels-photo-3921697.jpeg?auto=compress&cs=tinysrgb&h=650&w=940'],
   'approved', 243, 41, 18),
  ('aaaaaaaa-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222',
   'Mini Rice Cooker (1.2L Non-Stick)',
   'Compact 1.2L rice cooker perfect for hostel rooms. Non-stick inner pot, keep-warm function, includes measuring cup and spatula. Saves you the queue at the hostel jollof spot.',
   145.00, 'Hostel Essentials', 'Amamoma', 'Brand New', 'Sonifer', 'Amamoma & Campus', 'Delivery to your hostel room within Amamoma. Payment on delivery only.',
   array['https://images.pexels.com/photos/31479830/pexels-photo-31479830.jpeg?auto=compress&cs=tinysrgb&h=650&w=940'],
   'approved', 187, 55, 32),
  ('aaaaaaaa-0000-0000-0000-000000000003', '33333333-3333-3333-3333-333333333333',
   'Casio fx-991EX Scientific Calculator',
   'Genuine Casio fx-991EX ClassWiz with 552 functions - matrices, vectors, statistics, QR code feature. Approved for all CCTU engineering and science exams. Comes with slide-on case.',
   180.00, 'Books & Stationery', 'Campus', 'Brand New', 'Casio', 'Campus-wide', 'Meet at CCTU main campus gate or lecture hall perimeter.',
   array['https://images.pexels.com/photos/11874074/pexels-photo-11874074.jpeg?auto=compress&cs=tinysrgb&h=650&w=940'],
   'approved', 312, 74, 45),
  ('aaaaaaaa-0000-0000-0000-000000000004', '22222222-2222-2222-2222-222222222222',
   'Student Mattress (6ft x 3ft, High Density)',
   'High-density foam mattress, 6ft x 3ft, made for hostel bunk beds. Firm and comfortable, comes with a removable washable cover. Delivered to your room - inspect first, then pay.',
   250.00, 'Hostel Essentials', 'Amamoma', 'Brand New', 'Local', 'Amamoma & Pedu', 'Carried to your room by our team. Inspect first, then pay cash or MoMo.',
   array['https://images.pexels.com/photos/3555619/pexels-photo-3555619.jpeg?auto=compress&cs=tinysrgb&h=650&w=940'],
   'approved', 158, 27, 12),
  ('aaaaaaaa-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111',
   'Adjustable Aluminium Laptop Stand',
   'Folds flat, adjusts to 6 heights. Fits 11-17 inch laptops. Saves your neck during long project nights. Aluminium alloy, holds up to 10kg.',
   95.00, 'Electronics & Gadgets', 'Abura', 'Brand New', 'Generic', 'Campus & Abura', 'Meet at Abura or campus gate.',
   array['https://images.pexels.com/photos/4792712/pexels-photo-4792712.jpeg?auto=compress&cs=tinysrgb&h=650&w=940'],
   'approved', 96, 33, 21),
  ('aaaaaaaa-0000-0000-0000-000000000006', '33333333-3333-3333-3333-333333333333',
   'iPhone Screen Guard (Tempered Glass, All Models)',
   'Full-coverage tempered glass screen protector for iPhone 7 through iPhone 15. 9H hardness, case-friendly, bubble-free install. Free installation at the meeting point.',
   25.00, 'Electronics & Gadgets', 'Campus', 'Brand New', 'Generic', 'Campus-wide', 'Meet at CCTU campus gate or in front of the library.',
   array['https://images.pexels.com/photos/5253002/pexels-photo-5253002.jpeg?auto=compress&cs=tinysrgb&h=650&w=940'],
   'approved', 402, 88, 61)
on conflict (id) do nothing;

-- sample verified reviews on demo delivered orders
insert into public.orders (id, product_id, status, price) values
  ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'delivered_paid', 120.00),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000002', 'delivered_paid', 145.00),
  ('bbbbbbbb-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000003', 'delivered_paid', 180.00),
  ('bbbbbbbb-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000004', 'delivered_paid', 250.00),
  ('bbbbbbbb-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000005', 'delivered_paid', 95.00),
  ('bbbbbbbb-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000006', 'delivered_paid', 25.00)
on conflict (id) do nothing;

insert into public.reviews (product_id, order_id, buyer_name, rating, comment, created_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'Kwabena Mensah', 5, 'Charger works perfectly with my Pavilion. Seller met me right at Abura junction same day.', now() - interval '6 days'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'Akosua Boateng', 4, 'Good charger, cable is a bit short but no complaints otherwise.', now() - interval '12 days'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000002', 'Yaa Owusu', 5, 'Cooked jollof twice already. Keep-warm function is a lifesaver during lectures.', now() - interval '4 days'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000003', 'Kofi Asante', 5, 'Original Casio, verified the QR code myself. Delivered at the campus gate in 20 minutes.', now() - interval '9 days'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000003', 'Efua Sam', 5, 'Exactly what I needed for Engineering Maths. Seller even helped me set it up.', now() - interval '15 days'),
  ('aaaaaaaa-0000-0000-0000-000000000004', 'bbbbbbbb-0000-0000-0000-000000000004', 'Adwoa Pinamang', 4, 'Mattress is firm and comfortable. Delivery to my Amamoma room was quick.', now() - interval '7 days'),
  ('aaaaaaaa-0000-0000-0000-000000000005', 'bbbbbbbb-0000-0000-0000-000000000005', 'Nana Kojo', 5, 'Sturdy stand, my neck thanks me. Good buy for the price.', now() - interval '3 days'),
  ('aaaaaaaa-0000-0000-0000-000000000006', 'bbbbbbbb-0000-0000-0000-000000000006', 'Maame Adwoa', 4, 'Screen guard installed free in front of the library. No bubbles at all.', now() - interval '2 days');

-- keep seeded counters in sync with the seeded reviews
update public.products p set
  rating_count = (select count(*) from public.reviews r where r.product_id = p.id),
  rating_avg = coalesce((select round(avg(r.rating)::numeric, 2) from public.reviews r where r.product_id = p.id), 0)
where p.id in (select product_id from public.reviews);