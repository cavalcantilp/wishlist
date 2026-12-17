/**
 * Catégories et sous-catégories, avec les mots-clés (français et anglais) qui servent
 * à deviner la sous-catégorie d'un article à partir de son titre, de son adresse et de sa description.
 */
export const CATEGORY_TREE = {
  Vêtements: {
    'T-shirt': ['t-shirt', 'tshirt', 'tee-shirt', 'tee shirt', 'débardeur', 'tank top'],
    Chemise: ['chemise', 'surchemise', 'shirt', 'oxford'],
    Polo: ['polo'],
    Pull: ['pull', 'pull-over', 'pullover', 'cardigan', 'gilet', 'sweater', 'jumper', 'tricot', 'maille', 'knit'],
    Sweat: ['sweat', 'sweatshirt', 'hoodie', 'capuche'],
    Veste: ['veste', 'blazer', 'blouson', 'jacket', 'overshirt', 'bomber', 'perfecto'],
    Manteau: ['manteau', 'parka', 'trench', 'caban', 'doudoune', 'imperméable', 'coat', 'duffle'],
    Pantalon: ['pantalon', 'chino', 'trouser', 'trousers', 'pants', 'jogging', 'jogger', 'cargo'],
    Jean: ['jean', 'jeans', 'denim'],
    Short: ['short', 'bermuda', 'shorts'],
    Costume: ['costume', 'suit', 'smoking', 'tuxedo'],
    Robe: ['robe', 'dress'],
    Jupe: ['jupe', 'skirt'],
    'Sous-vêtements': ['caleçon', 'boxer', 'slip', 'soutien-gorge', 'lingerie', 'pyjama', 'underwear', 'briefs'],
    Chaussettes: ['chaussette', 'chaussettes', 'socks', 'collant'],
    'Maillot de bain': ['maillot de bain', 'swim', 'swimwear', 'bikini'],
  },
  Chaussures: {
    Baskets: ['basket', 'baskets', 'sneaker', 'sneakers', 'running', 'trainers'],
    Bottes: ['botte', 'bottes', 'bottine', 'bottines', 'boots', 'chelsea'],
    Mocassins: ['mocassin', 'mocassins', 'loafer', 'loafers'],
    'Derbies & richelieus': ['derby', 'derbies', 'richelieu', 'richelieus', 'oxford shoe', 'brogue'],
    Sandales: ['sandale', 'sandales', 'tong', 'tongs', 'claquette', 'espadrille', 'sandal'],
    Escarpins: ['escarpin', 'escarpins', 'pumps', 'talons'],
  },
  Accessoires: {
    Sac: ['sac', 'cabas', 'tote', 'besace', 'sacoche', 'pochette', 'bag', 'backpack', 'valise'],
    Ceinture: ['ceinture', 'belt', 'bretelles'],
    Montre: ['montre', 'watch'],
    Bijoux: ['bijou', 'bijoux', 'bague', 'collier', 'bracelet', 'boucles d', 'jewelry', 'ring', 'necklace'],
    Lunettes: ['lunettes', 'solaires', 'sunglasses', 'glasses'],
    Chapeau: ['chapeau', 'casquette', 'bonnet', 'béret', 'hat', 'cap', 'beanie'],
    'Écharpe & foulard': ['écharpe', 'foulard', 'étole', 'scarf'],
    Portefeuille: ['portefeuille', 'porte-cartes', 'porte-monnaie', 'wallet', 'cardholder'],
    Cravate: ['cravate', 'nœud papillon', 'noeud papillon', 'tie', 'bow tie', 'pochette de costume'],
    Gants: ['gant', 'gants', 'gloves'],
  },
  Électronique: {
    Smartphone: ['smartphone', 'iphone', 'téléphone', 'galaxy', 'pixel', 'phone'],
    Ordinateur: ['ordinateur', 'laptop', 'macbook', 'notebook', 'pc portable', 'computer'],
    Tablette: ['tablette', 'ipad', 'tablet', 'liseuse', 'kindle'],
    'Casque & écouteurs': ['casque', 'écouteurs', 'headphones', 'earbuds', 'airpods', 'headset'],
    Enceinte: ['enceinte', 'speaker', 'barre de son', 'soundbar'],
    'Montre connectée': ['montre connectée', 'smartwatch', 'apple watch', 'bracelet connecté'],
    'TV & vidéo': ['télévision', 'téléviseur', 'tv', 'projecteur', 'vidéoprojecteur'],
    'Appareil photo': ['appareil photo', 'caméra', 'camera', 'objectif', 'gopro', 'drone'],
    'Jeux vidéo': ['console', 'playstation', 'xbox', 'nintendo', 'switch', 'manette', 'jeu vidéo'],
  },
  Maison: {
    Mobilier: ['canapé', 'fauteuil', 'chaise', 'table', 'lit', 'commode', 'étagère', 'bureau', 'sofa', 'furniture'],
    Décoration: ['décoration', 'vase', 'cadre', 'miroir', 'bougie', 'tapis', 'coussin', 'affiche', 'poster'],
    Cuisine: ['cuisine', 'casserole', 'poêle', 'couteau', 'vaisselle', 'tasse', 'mug', 'cafetière', 'théière'],
    'Linge de maison': ['linge', 'drap', 'housse de couette', 'serviette', 'plaid', 'nappe', 'couette'],
    Luminaire: ['lampe', 'luminaire', 'suspension', 'applique', 'lamp', 'lighting'],
    Électroménager: ['aspirateur', 'robot', 'machine à café', 'mixeur', 'blender', 'four', 'lave'],
  },
  Beauté: {
    Parfum: ['parfum', 'eau de toilette', 'eau de parfum', 'fragrance', 'perfume'],
    'Soin visage': ['crème visage', 'sérum', 'serum', 'nettoyant', 'masque', 'skincare', 'soin visage'],
    'Soin corps': ['crème corps', 'lait corps', 'gel douche', 'savon', 'body', 'soin corps'],
    Maquillage: ['maquillage', 'rouge à lèvres', 'mascara', 'fond de teint', 'makeup', 'palette'],
    Cheveux: ['shampoing', 'shampooing', 'après-shampoing', 'cheveux', 'hair', 'sèche-cheveux'],
    Rasage: ['rasoir', 'rasage', 'barbe', 'tondeuse', 'razor', 'shaving'],
  },
  Loisirs: {
    Livres: ['livre', 'roman', 'bd', 'manga', 'book', 'poche'],
    Jeux: ['jeu de société', 'puzzle', 'jouet', 'lego', 'board game', 'toy'],
    Sport: ['sport', 'vélo', 'yoga', 'fitness', 'raquette', 'ballon', 'randonnée', 'ski', 'bike'],
    Musique: ['guitare', 'piano', 'vinyle', 'instrument', 'platine', 'vinyl'],
    Voyage: ['voyage', 'bagage', 'travel', 'luggage'],
  },
}

export const DEFAULT_CATEGORIES = Object.keys(CATEGORY_TREE)

export const subcategoriesOf = (category) => Object.keys(CATEGORY_TREE[category] ?? {})

function normalize(text) {
  return ` ${String(text ?? '')
    .toLowerCase()
    .replace(/[_/|,.;:!?()[\]"'’«»+-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) => (word.length > 3 ? word.replace(/s$/, '') : word))
    .join(' ')} `
}

/**
 * Devine catégorie et sous-catégorie. Le titre compte plus que l'adresse, l'adresse plus que la description.
 * @param sources { title, url, description, breadcrumb } (chaînes)
 * @param category catégorie déjà choisie par l'utilisateur, à respecter
 */
export function guessCategory({ title = '', url = '', description = '', breadcrumb = '' } = {}, category = '') {
  let path
  try {
    path = decodeURIComponent(new URL(url).pathname)
  } catch {
    path = url
  }
  const weighted = [
    [normalize(title), 3],
    [normalize(breadcrumb), 3],
    [normalize(path), 2],
    [normalize(description), 1],
  ]
  let best = null
  for (const [cat, subs] of Object.entries(CATEGORY_TREE)) {
    if (category && cat !== category) continue
    for (const [sub, keywords] of Object.entries(subs)) {
      let score = 0
      for (const keyword of keywords) {
        const needle = normalize(keyword)
        for (const [text, weight] of weighted) if (text.includes(needle)) score += weight * (needle.length > 6 ? 1.2 : 1)
      }
      if (score > 0 && (!best || score > best.score)) best = { category: cat, subcategory: sub, score }
    }
  }
  return best ? { category: best.category, subcategory: best.subcategory } : { category, subcategory: '' }
}

/** Vêtements : seule catégorie où matière, provenance et « Chercher sur Vinted » ont du sens. */
export const isClothing = (category) => category === 'Vêtements'
export const hasMaterial = isClothing
