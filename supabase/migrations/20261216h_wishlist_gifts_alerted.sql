-- Dernier état signalé au donneur par notification push (« bought » ou « gone ») : évite d'avertir deux fois.
-- Écrit uniquement par la fonction wishlist-notify (clé de service).
alter table public.wishlist_gifts add column alerted text check (alerted in ('bought', 'gone'));
