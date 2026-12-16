-- « Je l'offre » anonyme : les autres amis voient seulement que « quelqu'un » l'offre, sans savoir qui.
-- La ligne (donc l'identité du donneur) n'est lisible que par le donneur lui-même.
drop policy "Cadeaux : lecture par les amis, jamais par le propriétaire" on public.wishlist_gifts;
create policy "Cadeaux : lecture de ses propres cadeaux" on public.wishlist_gifts
  for select to authenticated using (giver = (select auth.uid()));

-- Articles déjà offerts par quelqu'un d'autre, sans révéler qui. Jamais pour le propriétaire.
create function public.wishlist_gifted_items(p_owner uuid)
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(g.item_id), '{}')
  from public.wishlist_gifts g
  where g.owner = p_owner
    and p_owner <> auth.uid()
    and g.giver <> auth.uid()
    and public.wishlist_is_friend(p_owner);
$$;
revoke all on function public.wishlist_gifted_items(uuid) from public, anon;
grant execute on function public.wishlist_gifted_items(uuid) to authenticated;
