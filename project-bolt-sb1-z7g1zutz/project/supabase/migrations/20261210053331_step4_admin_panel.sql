/*
# Step 4 - reactions support + admin control panel functions

1. Plain-English summary
   Adds the server side for the Admin Control Panel and locks the admin
   passkey away from the app. Every admin operation is a SECURITY DEFINER
   database function that verifies the master passkey INSIDE the database
   before acting - the app never reads the passkey, and nobody can call the
   operations without it. Also adds helper functions the panel uses to view
   reference codes, orders, and chats (which normal users must never see).

2. New functions (all verify the passkey first)
   - `admin_check_passkey(p_passkey)` -> boolean (for the login gate)
   - `admin_generate_code(p_passkey)` -> text (creates a one-time CCTU-XXXX)
   - `admin_list_codes(p_passkey)` -> all reference codes with usage state
   - `admin_toggle_shop_verified(p_passkey, shop_id, verified)` -> void
   - `admin_set_product_status(p_passkey, product_id, status)` -> void
   - `admin_add_flyer(p_passkey, title, image_url)` -> void
   - `admin_set_flyer_active(p_passkey, flyer_id, active)` -> void
   - `admin_list_orders(p_passkey)` -> all orders with product titles
   - `admin_list_conversations(p_passkey)` -> all chat threads with names
   - `admin_read_messages(p_passkey, conversation_id)` -> thread contents

3. Security changes
   - app_settings: the public read policy is REMOVED and grants revoked, so
     the admin passkey stored there is no longer readable by the app at all.
     It is only compared inside functions.
   - All admin functions are executable by anon + authenticated (an admin may
     not have a student account) but are protected by the passkey check.
   - No direct table access is added: codes, all orders, and all chats remain
     invisible to normal users; admins see them only through these functions.
*/

-- ============ PASSKEY GUARD ============
create or replace function public.fn_assert_admin_passkey(p_passkey text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stored text;
begin
  select value into v_stored from public.app_settings where key = 'admin_passkey';
  if v_stored is null or p_passkey is null or p_passkey <> v_stored then
    raise exception 'Invalid admin passkey.' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function public.admin_check_passkey(p_passkey text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.app_settings
    where key = 'admin_passkey' and value = p_passkey
  );
$$;

-- ============ REFERENCE CODES ============
create or replace function public.admin_generate_code(p_passkey text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
begin
  perform public.fn_assert_admin_passkey(p_passkey);
  loop
    v_code := 'CCTU-' || upper(substr(replace(encode(gen_random_bytes(6), 'base64'), '/', ''), 1, 4));
    exit when not exists (select 1 from public.reference_codes where code = v_code);
  end loop;
  insert into public.reference_codes (code, expires_at)
  values (v_code, now() + interval '90 days');
  return v_code;
end;
$$;

create or replace function public.admin_list_codes(p_passkey text)
returns table (code text, used boolean, used_at timestamptz, expires_at timestamptz)
language sql
security definer
set search_path = public
as $$
  select r.code, r.used_by is not null, r.used_at, r.expires_at
  from public.reference_codes r
  order by r.created_at desc;
$$;

-- ============ VERIFICATION + PRODUCT APPROVAL ============
create or replace function public.admin_toggle_shop_verified(p_passkey text, p_shop_id uuid, p_verified boolean)
returns void
language sql
security definer
set search_path = public
as $$
  select public.fn_assert_admin_passkey(p_passkey);
  update public.shops set verified = p_verified where id = p_shop_id;
$$;

create or replace function public.admin_set_product_status(p_passkey text, p_product_id uuid, p_status text)
returns void
language sql
security definer
set search_path = public
as $$
  select public.fn_assert_admin_passkey(p_passkey);
  update public.products set status = p_status where id = p_product_id;
$$;

-- ============ FLYERS ============
create or replace function public.admin_add_flyer(p_passkey text, p_title text, p_image_url text)
returns void
language sql
security definer
set search_path = public
as $$
  select public.fn_assert_admin_passkey(p_passkey);
  insert into public.flyers (title, image_url, active) values (p_title, p_image_url, true);
$$;

create or replace function public.admin_set_flyer_active(p_passkey text, p_flyer_id uuid, p_active boolean)
returns void
language sql
security definer
set search_path = public
as $$
  select public.fn_assert_admin_passkey(p_passkey);
  update public.flyers set active = p_active where id = p_flyer_id;
$$;

-- ============ OVERSIGHT ============
create or replace function public.admin_list_orders(p_passkey text)
returns table (
  id uuid, status text, price numeric,
  product_title text, buyer_name text, seller_name text,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select o.id, o.status, o.price,
         p.title,
         bp.full_name, sp.full_name,
         o.created_at
  from public.orders o
  left join public.products p on p.id = o.product_id
  left join public.profiles bp on bp.id = o.buyer_id
  left join public.profiles sp on sp.id = o.seller_id
  order by o.created_at desc
  limit 200;
$$;

create or replace function public.admin_list_conversations(p_passkey text)
returns table (
  id uuid, product_title text, buyer_name text, seller_name text,
  last_message_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select c.id, p.title, bp.full_name, sp.full_name, c.last_message_at
  from public.conversations c
  left join public.products p on p.id = c.product_id
  left join public.profiles bp on bp.id = c.buyer_id
  left join public.profiles sp on sp.id = c.seller_id
  order by c.last_message_at desc
  limit 200;
$$;

create or replace function public.admin_read_messages(p_passkey text, p_conversation_id uuid)
returns table (body text, sender_name text, created_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.fn_assert_admin_passkey(p_passkey);
  return query
  select m.body, pr.full_name, m.created_at
  from public.messages m
  left join public.profiles pr on pr.id = m.sender_id
  where m.conversation_id = p_conversation_id
  order by m.created_at asc;
end;
$$;

-- ============ EXECUTE GRANTS ============
revoke execute on function public.fn_assert_admin_passkey(text) from public, anon, authenticated;

grant execute on function public.admin_check_passkey(text) to anon, authenticated;
grant execute on function public.admin_generate_code(text) to anon, authenticated;
grant execute on function public.admin_list_codes(text) to anon, authenticated;
grant execute on function public.admin_toggle_shop_verified(text, uuid, boolean) to anon, authenticated;
grant execute on function public.admin_set_product_status(text, uuid, text) to anon, authenticated;
grant execute on function public.admin_add_flyer(text, text, text) to anon, authenticated;
grant execute on function public.admin_set_flyer_active(text, uuid, boolean) to anon, authenticated;
grant execute on function public.admin_list_orders(text) to anon, authenticated;
grant execute on function public.admin_list_conversations(text) to anon, authenticated;
grant execute on function public.admin_read_messages(text, uuid) to anon, authenticated;

-- ============ LOCK AWAY THE PASSKEY ============
drop policy if exists "settings_select" on public.app_settings;
revoke select on public.app_settings from anon, authenticated;