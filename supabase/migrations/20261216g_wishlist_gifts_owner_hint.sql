-- « Je l'offre » : les amis voient qui l'offre ; le propriétaire sait seulement que « quelqu'un » l'offre (pas qui).
-- Il ne lit jamais les lignes : une fonction lui donne uniquement la liste des articles concernés.
drop function public.wishlist_gifted_items(uuid);
drop policy "Cadeaux : lecture de ses propres cadeaux" on public.wishlist_gifts;
create policy "Cadeaux : lecture par les amis, jamais par le propriétaire" on public.wishlist_gifts
  for select to authenticated using (
    owner <> (select auth.uid()) and (giver = (select auth.uid()) or public.wishlist_is_friend(owner))
  );

create function public.wishlist_my_gifted_items()
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(g.item_id), '{}') from public.wishlist_gifts g where g.owner = auth.uid();
$$;
revoke all on function public.wishlist_my_gifted_items() from public, anon;
grant execute on function public.wishlist_my_gifted_items() to authenticated;

-- Titre de l'article au moment de la réservation : le donneur peut être prévenu même si l'article disparaît.
alter table public.wishlist_gifts add column title text check (title is null or char_length(title) <= 200);
