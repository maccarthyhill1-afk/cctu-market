/*
# Step 3 - enable live (realtime) updates for chat and orders

1. Plain-English summary
   Adds the messages, conversations, and orders tables to Supabase's realtime
   broadcast publication so the app can subscribe to new chat messages and
   order-status changes and refresh the screen instantly without polling.

2. Modified tables
   - `public.messages`, `public.conversations`, `public.orders`: added to the
     `supabase_realtime` publication (idempotent checks).

3. Security changes
   - None. Realtime delivery still respects each table's row level security
     policies, so users only receive events for chats/orders they are a party
     to.
*/

do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversations'
  ) then
    alter publication supabase_realtime add table public.conversations;
  end if;
end $$;

do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
end $$;