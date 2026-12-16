-- « Je l'offre » : un ami réserve un article pour l'offrir. Un seul ami par article.
-- Les amis du propriétaire voient qui l'offre (pour éviter les doublons) ; le propriétaire, jamais (surprise).
create table public.wishlist_gifts (
  owner uuid not null references auth.users (id) on delete cascade,
  item_id text not null check (char_length(item_id) between 1 and 64),
  giver uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner, item_id)
);
create index wishlist_gifts_giver on public.wishlist_gifts (giver);
alter table public.wishlist_gifts enable row level security;

create policy "Cadeaux : lecture par les amis, jamais par le propriétaire" on public.wishlist_gifts
  for select to authenticated using (
    owner <> (select auth.uid()) and (giver = (select auth.uid()) or public.wishlist_is_friend(owner))
  );
create policy "Cadeaux : réservation entre amis" on public.wishlist_gifts
  for insert to authenticated with check (giver = (select auth.uid()) and public.wishlist_is_friend(owner));
create policy "Cadeaux : annulation du sien" on public.wishlist_gifts
  for delete to authenticated using (giver = (select auth.uid()));
