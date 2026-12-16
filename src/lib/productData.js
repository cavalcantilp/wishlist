/**
 * Lecture des données produit structurées (JSON-LD schema.org) d'une page :
 * beaucoup de boutiques n'indiquent le prix que là, pas dans les balises og:.
 */

const EURO_TLDS = ['fr', 'de', 'it', 'es', 'be', 'nl', 'pt', 'at', 'ie', 'fi', 'lu', 'gr', 'sk', 'si', 'ee', 'lv', 'lt', 'hr', 'cy', 'mt', 'eu']

function decodeEntities(text) {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

function parseBlock(raw) {
  if (raw && typeof raw === 'object') return raw
  if (typeof raw !== 'string' || !raw.trim()) return null
  const text = raw.trim().replace(/^<!\[CDATA\[|\]\]>$/g, '')
  for (const candidate of [text, decodeEntities(text)]) {
    try {
      return JSON.parse(candidate)
    } catch {
      // essai suivant
    }
  }
  return null
}

const typesOf = (node) => [].concat(node?.['@type'] ?? []).map(String)

/** Parcourt tout le graphe JSON-LD et renvoie le premier nœud Product (ou ProductGroup). */
function findProduct(node, seen = new Set()) {
  if (!node || typeof node !== 'object' || seen.has(node)) return null
  seen.add(node)
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findProduct(child, seen)
      if (found) return found
    }
    return null
  }
  if (typesOf(node).some((t) => /^(Product|ProductGroup|IndividualProduct)$/i.test(t))) return node
  for (const value of Object.values(node)) {
    const found = findProduct(value, seen)
    if (found) return found
  }
  return null
}

const text = (value) => {
  if (value == null) return ''
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim()
  if (Array.isArray(value)) return value.map(text).filter(Boolean).join(', ')
  return text(value.name ?? value['@value'] ?? '')
}

function firstOffer(product) {
  const offers = [].concat(product.offers ?? [])
  const variants = [].concat(product.hasVariant ?? []).flatMap((v) => [].concat(v.offers ?? []))
  return [...offers, ...variants].find((o) => o && typeof o === 'object') ?? null
}

function priceOf(offer) {
  if (!offer) return { price: '', currency: '' }
  const spec = [].concat(offer.priceSpecification ?? [])[0] ?? {}
  const price = offer.price ?? offer.lowPrice ?? spec.price ?? ''
  const currency = offer.priceCurrency ?? spec.priceCurrency ?? ''
  return { price: price === '' ? '' : String(price).replace(',', '.'), currency: String(currency).toUpperCase() }
}

function imagesOf(product) {
  return []
    .concat(product.image ?? [])
    .map((img) => (typeof img === 'string' ? img : img?.url ?? img?.contentUrl ?? ''))
    .filter((url) => /^https?:\/\//.test(url))
}

/** Noms des étapes du fil d'Ariane (BreadcrumbList), utiles pour deviner la catégorie. */
function breadcrumbOf(node, seen = new Set()) {
  if (!node || typeof node !== 'object' || seen.has(node)) return ''
  seen.add(node)
  if (!Array.isArray(node) && typesOf(node).includes('BreadcrumbList')) {
    return []
      .concat(node.itemListElement ?? [])
      .map((step) => text(step?.name ?? step?.item?.name ?? ''))
      .filter(Boolean)
      .join(' / ')
  }
  for (const value of Object.values(node)) {
    const found = breadcrumbOf(value, seen)
    if (found) return found
  }
  return ''
}

/**
 * @param raw contenu des balises <script type="application/ld+json"> (chaîne ou tableau de chaînes)
 * @param pageUrl adresse de la page, pour corriger une devise manifestement erronée
 */
export function readProductData(raw, pageUrl) {
  const blocks = [].concat(raw ?? []).map(parseBlock).filter(Boolean)
  const breadcrumb = breadcrumbOf(blocks)
  const product = findProduct(blocks)
  if (!product) return breadcrumb ? { category: breadcrumb } : {}
  let { price, currency } = priceOf(firstOffer(product))

  // Certaines boutiques européennes déclarent par erreur « USD » alors qu'elles affichent des euros.
  try {
    const tld = new URL(pageUrl).hostname.split('.').pop()
    if (currency === 'USD' && EURO_TLDS.includes(tld)) currency = 'EUR'
  } catch {
    // adresse illisible : devise conservée
  }

  return {
    title: text(product.name),
    brand: text(product.brand),
    price,
    currency,
    material: text(product.material),
    origin: text(product.countryOfOrigin ?? product.countryOfAssembly),
    photos: imagesOf(product),
    category: [text(product.category), breadcrumb].filter(Boolean).join(' / '),
  }
}
