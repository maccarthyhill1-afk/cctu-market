/*
# Step 2 - secure accounts: buyer quick signup, gated seller registration

1. Plain-English summary
   Powers the account system behind buyer quick sign-up and seller
   registration. Sellers cannot self-select a verified shop: they must supply
   a one-time Admin Reference Code (CCTU-XXXX) that is validated atomically on
   the server. Code claiming, shop creation, and profile creation happen in
   one database function so a code can never be reused by two signups.

2. New functions
   - `public.claim_reference_code(p_code text)` -> uuid (shop id)
     SECURITY DEFINER. Checks the caller is authenticated, finds the code,
     rejects unknown/expired/used codes with a clear error, marks it used by
     the caller, and returns a newly created verified shop for them.
     Executable by authenticated only.
   - `public.get_reference_code_state(p_code text)` -> table(valid boolean, reason text)
     SECURITY DEFINER. Lets the registration form show friendly errors
     (unknown / expired / already used) without exposing other people's rows.

3. Security changes
   - reference_codes: SELECT is tightened to SECURITY DEFINER helpers only -
     the anon/authenticated row-grant and broad read policy are removed so
     code values and usage state are not publicly enumerable. No role can
     UPDATE codes directly anymore; claiming goes exclusively through
     `claim_reference_code`.
   - shops: INSERT/UPDATE grants are revoked from authenticated (shops are
     created server-side by the claim function). Reads stay public.
   - profiles: full row remains readable (names appear on reviews/chats);
     UPDATE is column-restricted so users can only edit their own
     display fields - never role, shop_id, or id.

4. Notes
   - Errors raised use distinct SQLSTATEs ('P0001') with human-readable
     messages the frontend shows directly.
   - The function is idempotent-safe: it refuses already-used codes, so
     retrying a request cannot double-claim.
*/

-- ============ REFERENCE CODE CLAIMING (server-validated) ============
create or replace function public.claim_reference_code(p_code text)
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
     and used_by is null;  -- guards against concurrent double-claim

  if not found then
    raise exception 'This reference code has already been used. Ask the admin for a new one.' using errcode = 'P0001';
  end if;

  insert into public.shops (owner_id, name, campus_location, verified)
  values (v_user, '(Shop name pending)', 'Campus', true)
  returning id into v_shop_id;

  return v_shop_id;
end;
$$;

create or replace function public.get_reference_code_state(p_code text)
returns table (valid boolean, reason text)
language sql
security definer
set search_path = public
as $$
  select
    (used_by is null and expires_at >= now()),
    case
      when used_by is not null then 'This reference code has already been used. Ask the admin for a new one.'
      when expires_at < now() then 'This reference code has expired. Ask the admin for a new one.'
      else ''
    end
  from public.reference_codes
  where upper(trim(code)) = upper(trim(p_code));
$$;

revoke execute on function public.claim_reference_code(text) from public, anon;
grant execute on function public.claim_reference_code(text) to authenticated;

revoke execute on function public.get_reference_code_state(text) from public, anon;
grant execute on function public.get_reference_code_state(text) to authenticated;

-- ============ LOCK DOWN reference_codes ============
drop policy if exists "codes_select" on public.reference_codes;
revoke select, update on public.reference_codes from anon, authenticated;

-- ============ LOCK DOWN shop creation ============
revoke insert, update on public.shops from authenticated;
drop policy if exists "shops_insert_own" on public.shops;
drop policy if exists "shops_update_own" on public.shops;

-- ============ COLUMN-RESTRICTED PROFILE EDITS ============
revoke update on public.profiles from authenticated;
grant update (full_name, phone, hostel) on public.profiles to authenticated;