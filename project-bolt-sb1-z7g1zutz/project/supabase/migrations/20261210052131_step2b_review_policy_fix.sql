/*
# Step 2b - tighten review policy + shop claim takes seller's shop name

1. Plain-English summary
   - Fixes the verified-review policy so a review must belong to the SAME
     product as the delivered order it references (a self-comparison bug made
     the product check always true).
   - The seller-claim function now receives the seller's chosen Shop/Brand
     Name and campus location, so their verified shop is created with the
     right name in one atomic step (no "(Shop name pending)" placeholder).
   - Removes leftover table grants on reference_codes that RLS already
     blocks, keeping the table reachable only through the two functions.

2. Modified functions
   - `claim_reference_code(p_code text, p_shop_name text, p_campus_location text)`
     replaces the single-argument version.
   - `reviews_insert_verified` policy recreated with the corrected predicate.

3. Security changes
   - No new access granted; access is narrowed (reference_codes grants
     revoked; review policy predicate corrected).
*/

-- corrected claim function (drops the old signature first)
drop function if exists public.claim_reference_code(text);

create or replace function public.claim_reference_code(
  p_code text,
  p_shop_name text,
  p_campus_location text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_code public.reference_codes;
  v_shop_id uuid;
begin
  if v_user is null then
    raise exception 'Sign in first before registering as a seller.' using errcode = 'P0001';
  end if;

  if p_shop_name is null or length(trim(p_shop_name)) < 3 then
    raise exception 'Enter a shop or brand name (at least 3 characters).' using errcode = 'P0001';
  end if;

  select * into v_code
  from public.reference_codes
  where upper(trim(code)) = upper(trim(p_code));

  if v_code.id is null then
    raise exception 'This reference code does not exist. Check it and try again.' using errcode = 'P0001';
  end if;

  if v_code.used_by is not null then
    raise exception 'This reference code has already been used. Ask the admin for a new one.' using errcode = 'P0001';
  end if;

  if v_code.expires_at < now() then
    raise exception 'This reference code has expired. Ask the admin for a new one.' using errcode = 'P0001';
  end if;

  update public.reference_codes
     set used_by = v_user, used_at = now()
   where id = v_code.id
     and used_by is null;

  if not found then
    raise exception 'This reference code has already been used. Ask the admin for a new one.' using errcode = 'P0001';
  end if;

  insert into public.shops (owner_id, name, campus_location, verified)
  values (v_user, trim(p_shop_name), coalesce(nullif(trim(p_campus_location), ''), 'Campus'), true)
  returning id into v_shop_id;

  return v_shop_id;
end;
$$;

revoke execute on function public.claim_reference_code(text, text, text) from public, anon;
grant execute on function public.claim_reference_code(text, text, text) to authenticated;

-- corrected review policy: order must be for the SAME product
drop policy if exists "reviews_insert_verified" on public.reviews;
create policy "reviews_insert_verified" on public.reviews for insert
to authenticated with check (
  auth.uid() = buyer_id
  and exists (
    select 1 from public.orders o
    where o.id = order_id
      and o.buyer_id = auth.uid()
      and o.product_id = reviews.product_id
      and o.status = 'delivered_paid'
  )
);

-- tidy: reference_codes stays function-only
revoke insert, delete on public.reference_codes from anon, authenticated;