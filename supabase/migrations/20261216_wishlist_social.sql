-- Wishlist social : profils (pseudo), amis, listes des amis, « J'aime ».
-- Toutes les tables sont préfixées wishlist_ (projet Supabase partagé avec FufsGym).

-- Profils -------------------------------------------------------------------
create table public.wishlist_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_.]{3,20}$'),
  display_name text not null default '' check (char_length(display_name) <= 60),
  avatar_url text check (avatar_url is null or (avatar_url ~ '^https://' and char_length(avatar_url) <= 500)),
  created_at timestamptz not null default now()
);
alter table public.wishlist_profiles enable row level security;

-- Amitiés : une ligne par paire ; « pending » tant que la personne invitée n'a pas accepté.
create table public.wishlist_friendships (
  requester uuid not null references auth.users (id) on delete cascade,
  addressee uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
create unique index wishlist_friendships_pair on public.wishlist_friendships (least(requester, addressee), greatest(requester, addressee));
create index wishlist_friendships_addressee on public.wishlist_friendships (addressee);
alter table public.wishlist_friendships enable row level security;

-- « J'aime » sur les articles des amis.
create table public.wishlist_likes (
  owner uuid not null references auth.users (id) on delete cascade,
  item_id text not null check (char_length(item_id) between 1 and 64),
  liker uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner, item_id, liker)
);
create index wishlist_likes_liker on public.wishlist_likes (liker);
alter table public.wishlist_likes enable row level security;

-- Fonctions -----------------------------------------------------------------
create function public.wishlist_are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.wishlist_friendships f
    where f.status = 'accepted'
      and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a))
  );
$$;

-- Recherche par début de pseudo (2 caractères minimum, 10 résultats).
create function public.wishlist_search_profiles(q text)
returns table (user_id uuid, username text, display_name text, avatar_url text)
language sql stable security definer set search_path = '' as $$
  select p.user_id, p.username, p.display_name, p.avatar_url
  from public.wishlist_profiles p
  where char_length(trim(q)) >= 2
    and p.username like replace(replace(lower(trim(q)), '%', ''), '_', '\_') || '%'
    and p.user_id <> auth.uid()
  order by p.username
  limit 10;
$$;

-- Demande d'ami par pseudo ; si l'autre m'avait déjà invité, la demande vaut acceptation.
create function public.wishlist_request_friend(p_username text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  target uuid;
  existing text;
begin
  if me is null then raise exception 'Connexion requise'; end if;
  if not exists (select 1 from public.wishlist_profiles where user_id = me) then
    raise exception 'Choisissez d''abord votre pseudo';
  end if;
  select user_id into target from public.wishlist_profiles where username = lower(trim(p_username));
  if target is null then raise exception 'Pseudo introuvable'; end if;
  if target = me then raise exception 'C''est votre propre pseudo'; end if;

  update public.wishlist_friendships set status = 'accepted'
  where requester = target and addressee = me and status = 'pending';
  if found then return 'accepted'; end if;

  select status into existing from public.wishlist_friendships
  where (requester = me and addressee = target) or (requester = target and addressee = me);
  if existing is not null then return existing; end if;

  insert into public.wishlist_friendships (requester, addressee) values (me, target);
  return 'pending';
end;
$$;

create function public.wishlist_accept_friend(p_requester uuid)
returns void language sql security definer set search_path = '' as $$
  update public.wishlist_friendships set status = 'accepted'
  where requester = p_requester and addressee = auth.uid() and status = 'pending';
$$;

-- Liste d'un ami, telle qu'il accepte de la montrer : sans les articles masqués,
-- sans les catégories masquées, et sans les notes sauf s'il les partage.
create function public.wishlist_friend_list(p_friend uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  d jsonb;
  s jsonb;
  shown jsonb;
begin
  if not public.wishlist_are_friends(auth.uid(), p_friend) then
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

revoke all on function public.wishlist_are_friends(uuid, uuid) from public, anon;
revoke all on function public.wishlist_search_profiles(text) from public, anon;
revoke all on function public.wishlist_request_friend(text) from public, anon;
revoke all on function public.wishlist_accept_friend(uuid) from public, anon;
revoke all on function public.wishlist_friend_list(uuid) from public, anon;
grant execute on function public.wishlist_are_friends(uuid, uuid) to authenticated;
grant execute on function public.wishlist_search_profiles(text) to authenticated;
grant execute on function public.wishlist_request_friend(text) to authenticated;
grant execute on function public.wishlist_accept_friend(uuid) to authenticated;
grant execute on function public.wishlist_friend_list(uuid) to authenticated;

-- Règles d'accès ------------------------------------------------------------
-- Profils : le sien, et ceux des personnes avec qui on a une amitié ou une demande en cours.
create policy "Profil : lecture du sien et des amis" on public.wishlist_profiles
  for select to authenticated using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.wishlist_friendships f
      where (f.requester = (select auth.uid()) and f.addressee = wishlist_profiles.user_id)
         or (f.addressee = (select auth.uid()) and f.requester = wishlist_profiles.user_id)
    )
  );
create policy "Profil : création du sien" on public.wishlist_profiles
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Profil : modification du sien" on public.wishlist_profiles
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Profil : suppression du sien" on public.wishlist_profiles
  for delete to authenticated using (user_id = (select auth.uid()));

-- Amitiés : lecture et suppression (refuser, annuler, retirer) par les deux personnes concernées.
-- Création et acceptation passent par les fonctions ci-dessus.
create policy "Amitié : lecture par les intéressés" on public.wishlist_friendships
  for select to authenticated using ((select auth.uid()) in (requester, addressee));
create policy "Amitié : suppression par les intéressés" on public.wishlist_friendships
  for delete to authenticated using ((select auth.uid()) in (requester, addressee));

-- J'aime : visibles par le propriétaire de la liste, l'auteur et les amis du propriétaire.
create policy "J'aime : lecture" on public.wishlist_likes
  for select to authenticated using (
    owner = (select auth.uid()) or liker = (select auth.uid()) or public.wishlist_are_friends((select auth.uid()), owner)
  );
create policy "J'aime : ajout entre amis" on public.wishlist_likes
  for insert to authenticated with check (liker = (select auth.uid()) and public.wishlist_are_friends((select auth.uid()), owner));
create policy "J'aime : retrait du sien" on public.wishlist_likes
  for delete to authenticated using (liker = (select auth.uid()));
