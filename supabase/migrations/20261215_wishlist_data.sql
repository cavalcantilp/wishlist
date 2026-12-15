-- Wishlist : une ligne par utilisateur, contenant toute sa liste (même principe que user_data de FufsGym).
create table if not exists public.wishlist_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.wishlist_data enable row level security;

-- Chaque utilisateur ne voit et ne modifie que sa propre ligne.
create policy "wishlist_data_select_own" on public.wishlist_data
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "wishlist_data_insert_own" on public.wishlist_data
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "wishlist_data_update_own" on public.wishlist_data
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "wishlist_data_delete_own" on public.wishlist_data
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.wishlist_data to authenticated;
