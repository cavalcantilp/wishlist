# Wishlist

Application web mobile (PWA) pour enregistrer des articles à acheter à partir de leur lien : titre, prix, photos, marque, matière, provenance, catégorie, coups de cœur et notes.

## Fonctionnement

- **Connexion** : Google ou e-mail / mot de passe, via Supabase (même projet que FufsGym).
- **Synchronisation** : toute la liste d'un utilisateur est enregistrée dans une ligne de la table `wishlist_data` (RLS : chacun ne voit que sa ligne). Synchronisation à la connexion, au retour au premier plan, 1,5 s après chaque modification et en passant en arrière-plan. En cas de modifications des deux côtés, l'utilisateur choisit la version à garder.
- **Hors ligne** : les données sont aussi gardées sur l'appareil (localStorage) et l'app est installable (manifest + service worker via `vite-plugin-pwa`).

## Mise en place Supabase (une seule fois)

1. Exécuter `supabase/migrations/20261215_wishlist_data.sql` dans le SQL Editor du projet.
2. Authentication → URL Configuration → Redirect URLs : ajouter `https://cavalcantilp.github.io/wishlist/` (et `http://localhost:5173/wishlist/` pour le développement).

## Développement

```bash
npm install
npm run dev
npm run build
```

Chaque push sur `main` déploie automatiquement sur GitHub Pages.

## Réseau social

- Chaque utilisateur choisit un **pseudo** (table `wishlist_profiles`) ; on ajoute un ami par recherche de pseudo ou par lien d'invitation (`…/wishlist/?ami=pseudo`), l'ami accepte (`wishlist_friendships`).
- Les amis voient la liste par la fonction `wishlist_friend_list`, qui retire les articles masqués, les catégories masquées et les notes (sauf si on choisit de les montrer). La table `wishlist_data` reste lisible uniquement par son propriétaire.
- « J'aime » sur les articles des amis : table `wishlist_likes`.
- Migrations : `supabase/migrations/20261216_wishlist_social.sql` et `20261216b_wishlist_is_friend.sql` (déjà appliquées).

## Notifications, photo de profil, langues

- **« J'aime » reçus** : cloche en haut de l'écran (compteur des nouveaux, liste « Léa a aimé … »).
- **Notifications push** (à activer dans « Mon compte ») : la fonction Supabase `wishlist-notify` prévient le propriétaire
  de l'article sur ses appareils abonnés. Sur iPhone, l'appli doit d'abord être ajoutée à l'écran d'accueil.
  Les clés VAPID sont créées par la fonction et gardées dans `wishlist_push_keys` (lisible côté serveur seulement).
- **Photo de profil** : choisie dans « Mon compte », recadrée en rond, envoyée dans le stockage `wishlist-avatars`.
- **Langues** : PT BR, EN, FR, ES, IT (textes dans `src/i18n/`). Les catégories proposées restent enregistrées en français
  et sont seulement affichées traduites.

## Masquer et « Je l'offre »

- **Masquer à mes amis** : l'œil de chaque article dans « Ma liste » ; pour une catégorie entière, l'œil sous ses filtres.
- **Je l'offre** : dans la liste d'un ami, on réserve un article pour l'offrir (table `wishlist_gifts`, un seul ami par article).
  Les autres amis voient qui l'offre. Le propriétaire de la liste voit seulement que « quelqu'un » l'offre (icône cadeau, jamais le nom :
  il ne peut pas lire `wishlist_gifts`, la fonction `wishlist_my_gifted_items` ne renvoie que les articles concernés) et il est averti
  avant de marquer l'article acheté ou de le supprimer.
- **Le donneur est prévenu** : si le propriétaire achète, supprime ou masque l'article, une alerte apparaît dans la cloche du donneur
  (vérifiée chaque minute et à l'ouverture de l'appli), et une notification poussée l'avertit tout de suite : après chaque enregistrement
  de la liste, l'appli appelle la fonction `wishlist-notify` (action `gifts`), qui compare l'état des articles réservés et n'avertit
  le donneur qu'une fois par changement (colonne `alerted`).

## Photos choisies à l'ajout, prix des pages Amazon

- Quand un article est ajouté par un lien (tous les sites), une fenêtre propose les photos trouvées : on en choisit **5 au plus**, dans l'ordre
  (la première devient la photo principale), au moins une. Les photos écartées sont mémorisées (`removedPhotos`) et ne reviennent pas.
  « Relire la page » propose de la même façon les photos nouvelles, dans la limite des 5.
- Le prix est aussi lu dans la mise en page (`src/lib/price.js`) : Amazon ne le met ni dans ses données structurées ni dans ses balises meta
  (`.a-price .a-offscreen`, prix barré ignoré). Si Amazon bloque la lecture (page « robot »), le prix reste à saisir à la main.
- Les photos proposées viennent surtout de la galerie de la page (`src/lib/gallery.js`) : le plus petit bloc de la page affichée qui réunit
  3 à 15 images différentes. Les images de menus, de pied de page, de fenêtres cachées et celles qui sont des liens vers d'autres pages
  (produits suggérés, bannières) sont écartées. Essayé sur une vraie page de boutique Shopify (loom.fr) : la galerie de 5 photos est reconnue.

## Chercher sur Vinted (Vêtements)

Vinted n'a pas d'API publique et ne permet pas à une autre appli de lancer sa recherche par photo. Le bouton « Chercher sur Vinted »
(articles de la catégorie Vêtements, dans ma liste et dans celle d'un ami) enregistre donc la photo principale sur le téléphone
(menu de partage sur iPhone, téléchargement ailleurs, image servie en JPEG par wsrv.nl), puis ouvre Vinted : on y touche l'icône
appareil photo de la recherche et on choisit cette photo.
