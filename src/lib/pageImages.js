/**
 * Toutes les photos d'un article à partir du code complet de sa page, quelle que soit la façon
 * dont le site les présente : balises <img>, srcset, images chargées à la demande (data-*),
 * liens vers les photos en grand, données JSON des scripts (sites React, Vue, Nuxt, Shopify…).
 * On garde ensuite celles qui concernent l'article, pas le logo ni les autres produits.
 */
import { imageList, photoKey } from './images.js'

const IMAGE_URL = /(?:https?:)?\/\/[^\s"'<>()\\,]+?\.(?:jpe?g|png|webp|avif)(?:\?[^\s"'<>()\\]*)?(?=[\s"'<>()\\,]|$)/gi
const ATTRIBUTE = /\s(?:src|srcset|data-[\w-]+|href|content|poster)\s*=\s*["']([^"']+)["']/gi
const NOISE = /(logo|icon|favicon|sprite|placeholder|loader|spinner|payment|paiement|badge|flag|drapeau|avatar|pixel|tracking|blank|transparent|banner|bandeau|newsletter|footer|header|social|facebook|instagram|pinterest|trustpilot|qr-?code|-thumb-?\d{0,3}x?\d{0,3}\.)/i
const GENERIC_WORDS = new Set([
  'produit', 'produits', 'product', 'products', 'item', 'items', 'shop', 'boutique', 'store', 'homme', 'femme', 'men', 'women',
  'mens', 'womens', 'unisexe', 'collection', 'collections', 'html', 'www', 'fr', 'en', 'the', 'les', 'des', 'pour', 'with',
  'image', 'images', 'photo', 'photos', 'media', 'files', 'uploads', 'cdn', 'static', 'assets', 'default', 'large', 'medium',
])

function decode(html) {
  return html
    .replace(/\\u002[fF]/g, '/')
    .replace(/\\\//g, '/')
    .replace(/&amp;/g, '&')
    .replace(/&#x2[fF];|&#47;/g, '/')
    .replace(/&quot;/g, '"')
}

function absolute(src, base) {
  try {
    const url = new URL(src.trim(), base)
    return /^https?:$/.test(url.protocol) ? url.toString() : ''
  } catch {
    return ''
  }
}

const tokens = (text) =>
  String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !GENERIC_WORDS.has(w) && !/^\d+$/.test(w))

const folderOf = (src) => {
  try {
    const { host, pathname } = new URL(src)
    return host + pathname.slice(0, pathname.lastIndexOf('/') + 1)
  } catch {
    return ''
  }
}

const pathOf = (src) => {
  try {
    return decodeURIComponent(new URL(src).pathname)
  } catch {
    return src
  }
}

/** Toutes les adresses d'images du code de la page, dans l'ordre d'apparition. */
export function allPageImages(html, pageUrl) {
  const text = decode(String(html ?? ''))
  const found = []
  for (const [, value] of text.matchAll(ATTRIBUTE)) {
    // srcset : « a.jpg 1x, b.jpg 2x » ; les attributs simples n'ont qu'une adresse.
    for (const part of value.split(/,\s+/)) {
      const src = absolute(part.trim().split(/\s+/)[0], pageUrl)
      if (src && /\.(jpe?g|png|webp|avif)(\?|#|$)/i.test(src)) found.push(src)
    }
  }
  for (const [match] of text.matchAll(IMAGE_URL)) found.push(absolute(match, pageUrl))
  return dedupeKeepOrder(found.filter(Boolean))
}

function dedupeKeepOrder(list) {
  const seen = new Set()
  return list.filter((src) => !seen.has(src) && seen.add(src))
}

/**
 * @param html code complet de la page
 * @param pageUrl adresse de la page (pour les liens relatifs et les mots de l'article)
 * @param main photos sûres de l'article (données produit, og:image), qui servent de repère
 * @param title titre de l'article
 * @param gallery galerie repérée dans la page affichée (voir gallery.js), placée juste après les photos sûres
 * @param excluded clés des images qui ne sont que dans des menus, pieds de page, fenêtres cachées…
 */
export function productImages(html, pageUrl, { main = [], title = '', gallery = [], excluded = new Set() } = {}) {
  const anchors = imageList(main)
  const anchorFolders = new Set(anchors.map(folderOf))
  // Mots de l'article : ceux de l'adresse ; ceux du titre seulement si l'adresse n'en a pas (« /p/12345 »).
  const slugWords = [...new Set(tokens(pathOf(pageUrl).split('/').filter(Boolean).pop()))]
  const words = slugWords.length >= 2 ? slugWords : [...new Set([...slugWords, ...tokens(title)])]
  const needed = Math.min(words.length, Math.max(2, Math.ceil(words.length / 2)))
  // Un dossier ne compte que s'il est propre à l'article (« /le-pantalon-moleskine-v1/ »),
  // pas un dossier fourre-tout comme « /uploads/2026/10/ ».
  const specificFolders = new Set([...anchorFolders].filter((folder) => tokens(folder).some((w) => words.includes(w))))

  const related = []
  const others = []
  for (const src of allPageImages(html, pageUrl)) {
    if (NOISE.test(pathOf(src)) || excluded.has(photoKey(src))) continue
    const pathWords = new Set(tokens(pathOf(src)))
    const shared = words.filter((w) => pathWords.has(w)).length
    if (specificFolders.has(folderOf(src)) || (needed > 0 && shared >= needed)) related.push(src)
    else others.push(src)
  }

  const photos = imageList(anchors, gallery.filter((src) => !NOISE.test(pathOf(src))), related)
  // Rien de reconnaissable : on propose quand même les images de la page, au choix de l'utilisateur.
  return photos.length >= 2 ? photos : imageList(photos, others).slice(0, 12)
}
