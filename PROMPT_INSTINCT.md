Crée une application web mobile appelée **Wishlist**, en React (Vite) + Tailwind CSS, pensée d'abord pour le téléphone.

## Objectif
L'utilisateur colle le lien (URL) d'un article qu'il souhaite acheter (vêtement, appareil électronique, objet…). L'app enregistre l'article avec son titre, son prix et ses photos, et l'affiche dans une liste qu'on peut filtrer, trier et annoter.

## Fonctionnalités
1. **Ajout par lien**
   - Un champ « Coller un lien… » et une liste déroulante **Catégorie obligatoire** (Vêtements, Chaussures, Accessoires, Électronique, Maison, Beauté, Loisirs, + « Nouvelle catégorie… » qui ouvre un champ texte).
   - Bouton d'ajout « + » doré.
   - À l'ajout, récupère automatiquement titre, marque, prix, devise et image de la page (par exemple via l'API Microlink, compatible CORS, en lisant les balises `og:`/`product:price:amount`, `price:currency`, `brand`). Si la page est illisible, crée l'article quand même et propose de le compléter à la main.
2. **Liste compacte dépliable**
   - Chaque article est une ligne : miniature, marque (petites capitales), titre sur une ligne, prix.
   - Un toucher déplie la ligne et montre : photos (une grande + vignettes cliquables), note personnelle, puis Marque, Catégorie, Matière (vêtements), Provenance, Site.
   - Boutons : « ✓ Acheté » (l'article devient grisé et barré), « Modifier » (formulaire de tous les champs, dont photos et note), « Voir » (ouvre le lien), « Supprimer » (avec confirmation).
3. **Coup de cœur** : un cœur sur chaque ligne. Chaque toucher augmente le niveau de 1 à 3 puis revient à 0. Affichage : un seul cœur doré plein, avec le chiffre 2 ou 3 à côté (pas de cœurs qui se chevauchent).
4. **Filtres** en pastilles qui défilent horizontalement : Tous, ♥ Favoris (si au moins un coup de cœur), puis chaque catégorie utilisée.
5. **Tri** : Plus récents, Prix croissant, Prix décroissant, Coups de cœur. Les articles sans prix restent en fin de liste.
6. **Total « Reste à acheter »** en haut (somme des articles non achetés) et nombre d'articles affichés.
7. **Sauvegarde** des articles et du tri dans le navigateur (localStorage).

## Charte graphique (à respecter strictement)
- **Ambiance** : sereine, ordonnée, précieuse ; ciel nocturne et velours sombre, éclats dorés discrets. Pas de surcharge visuelle.
- **Couleurs**
  - Bleu Nuit Profond `#141129` : fond principal
  - Velours Nocturne `#1F1B3D` : cartes et surfaces surélevées
  - Or Étincelle `#F4B223` : **uniquement** bouton d'ajout, coups de cœur, éléments actifs (filtre sélectionné), confirmation « Acheté »
  - Ivoire Clair `#F8F7FC` : texte principal
  - Brume Astrale `#9893B5` : métadonnées, prix, catégories, textes secondaires
- **Typographies** : titres en Plus Jakarta Sans Bold (20 à 24 pt) ; interface en Inter Regular/Medium (11 à 14 pt) ; notes personnelles en Lora italique entre guillemets « ».
- **Icônes** : au trait fin uniforme de 1,5 px, ou silhouettes pleines douces. Pas d'émoji.
- **Logo** : lampe de génie dorée d'où s'échappe une volute étoilée, à gauche du mot « Wishlist » en blanc, avec une petite étincelle dorée au-dessus du « i ». (J'ajouterai le fichier du logo.) Utilise aussi la lampe comme favicon et icône d'écran d'accueil.
- **Mise en page** : marges généreuses, listes structurées plutôt que grilles denses, coins arrondis, cibles tactiles d'au moins 44 px, respect des zones sûres de l'iPhone (`env(safe-area-inset-*)`), champs en 16 px pour éviter le zoom automatique sur iOS.

## Ton des textes
En français, comme un curateur élégant et bienveillant. État vide : « Aucune envie pour l'instant » et, en italique, « Collez le lien d'un article pour lui trouver sa place. »
