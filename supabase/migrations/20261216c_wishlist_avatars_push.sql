-- Photos de profil : dossier public, chacun n'écrit que dans son dossier « <user_id>/ ».
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wishlist-avatars', 'wishlist-avatars', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Avatar Wishlist : lecture de son dossier" on storage.objects
  for select to authenticated
  using (bucket_id = 'wishlist-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Avatar Wishlist : ajout dans son dossier" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'wishlist-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Avatar Wishlist : remplacement dans son dossier" on storage.objects
  for update to authenticated
  using (bucket_id = 'wishlist-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'wishlist-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Avatar Wishlist : suppression dans son dossier" on storage.objects
  for delete to authenticated
  using (bucket_id = 'wishlist-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Notifications push : un abonnement par appareil.
create table public.wishlist_push_subscriptions (
  endpoint text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index wishlist_push_subscriptions_user on public.wishlist_push_subscriptions (user_id);
alter table public.wishlist_push_subscriptions enable row level security;
create policy "Push : les siens" on public.wishlist_push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
