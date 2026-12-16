-- « Sommes-nous amis ? » ne répond que pour la personne connectée (avant : n'importe quelle paire).
create function public.wishlist_is_friend(other uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.wishlist_friendships f
    where f.status = 'accepted'
      and ((f.requester = auth.uid() and f.addressee = other) or (f.requester = other and f.addressee = auth.uid()))
  );
$$;
revoke all on function public.wishlist_is_friend(uuid) from public, anon;
grant execute on function public.wishlist_is_friend(uuid) to authenticated;

drop policy "J'aime : lecture" on public.wishlist_likes;
drop policy "J'aime : ajout entre amis" on public.wishlist_likes;
create policy "J'aime : lecture" on public.wishlist_likes
  for select to authenticated using (
    owner = (select auth.uid()) or liker = (select auth.uid()) or public.wishlist_is_friend(owner)
  );
create policy "J'aime : ajout entre amis" on public.wishlist_likes
  for insert to authenticated with check (liker = (select auth.uid()) and public.wishlist_is_friend(owner));

create or replace function public.wishlist_friend_list(p_friend uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  d jsonb;
  s jsonb;
  shown jsonb;
begin
  if not public.wishlist_is_friend(p_friend) then
    raise exception 'Cette liste est réservée aux amis';
  end if;
  select data into d from public.wishlist_data where user_id = p_friend;
  s := coalesce(d -> 'settings', '{}'::jsonb);
  select coalesce(jsonb_agg(
           case when coalesce((s ->> 'shareNotes')::boolean, false) then i else i - 'note' end
           order by ord), '[]'::jsonb)
    into shown
  from jsonb_array_elements(coalesce(d -> 'items', '[]'::jsonb)) with ordinality as t (i, ord)
  where not coalesce((i ->> 'hidden')::boolean, false)
    and not (coalesce(s -> 'hiddenCategories', '[]'::jsonb) ? coalesce(i ->> 'category', ''));
  return jsonb_build_object('items', shown);
end;
$$;

drop function public.wishlist_are_friends(uuid, uuid);
