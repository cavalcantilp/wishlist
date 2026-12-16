-- Clés VAPID des notifications push : créées par la fonction wishlist-notify au premier besoin,
-- lisibles uniquement côté serveur (aucune règle d'accès : seul le rôle de service y touche).
create table public.wishlist_push_keys (
  id smallint primary key default 1 check (id = 1),
  public_key text not null,
  keys jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.wishlist_push_keys enable row level security;
revoke all on public.wishlist_push_keys from anon, authenticated;

-- Langue des notifications envoyées à cet appareil.
alter table public.wishlist_push_subscriptions
  add column lang text not null default 'fr' check (lang in ('fr', 'en', 'br', 'es', 'it'));
