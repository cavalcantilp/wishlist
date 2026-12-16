/**
 * Lecture du prix dans le code d'une page, quand elle ne le déclare ni en données structurées ni en balises meta.
 * Amazon, par exemple, ne met son prix que dans la mise en page : <span class="a-price"><span class="a-offscreen">29,99 €</span>…
 */

const SYMBOLS = [
  ['R$', 'BRL'], ['US$', 'USD'], ['CA$', 'CAD'], ['AU$', 'AUD'], ['€', 'EUR'], ['£', 'GBP'], ['¥', 'JPY'], ['$', 'USD'],
  ['EUR', 'EUR'], ['USD', 'USD'], ['GBP', 'GBP'], ['BRL', 'BRL'],
]

/** « 1 299,00 € » → { price: '1299.00', currency: 'EUR' } ; null si aucun montant. */
export function parsePrice(text) {
  const raw = String(text ?? '').replace(/[\u00a0\u202f]/g, ' ')
  const number = raw.match(/\d[\d .,]*\d|\d/)?.[0]
  if (!number) return null
  const compact = number.replace(/ /g, '')
  const lastDot = compact.lastIndexOf('.')
  const lastComma = compact.lastIndexOf(',')
  const last = Math.max(lastDot, lastComma)
  let digits
  if (last === -1) digits = compact
  else {
    const after = compact.length - last - 1
    const both = lastDot !== -1 && lastComma !== -1
    const repeated = compact.split(compact[last]).length > 2
    // « 1,299 » ou « 1.299 » : séparateur de milliers ; « 29,99 » ou « 1.299,00 » : décimales.
    const decimal = both ? true : !repeated && after !== 3
    digits = decimal ? `${compact.slice(0, last).replace(/[.,]/g, '')}.${compact.slice(last + 1)}` : compact.replace(/[.,]/g, '')
  }
  const value = Number(digits)
  if (!Number.isFinite(value) || value <= 0) return null
  const currency = SYMBOLS.find(([symbol]) => raw.includes(symbol))?.[1] ?? ''
  return { price: digits, currency }
}

const text = (html) => html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&euro;/g, '€').trim()

/** Prix lu dans le code HTML d'une page : { price, currency } ou null. */
export function readHtmlPrice(html) {
  if (!html) return null
  // 1. Amazon : <span class="a-price …"><span class="a-offscreen">29,99 €</span>. Le prix barré porte « a-text-price ».
  const amazon = [...html.matchAll(/<span[^>]*class="([^"]*)"[^>]*>\s*<span[^>]*class="a-offscreen"[^>]*>([^<]*)</g)]
    .filter(([, classes]) => /\ba-price\b/.test(classes) && !/a-text-price/.test(classes))
    .map(([, classes, shown]) => ({ toPay: /priceToPay/.test(classes), shown }))
  const wanted = amazon.find((p) => p.toPay) ?? amazon[0]
  const candidates = [
    wanted?.shown,
    // Anciennes pages Amazon.
    ...['priceblock_dealprice', 'priceblock_ourprice', 'price_inside_buybox', 'newBuyBoxPrice'].map(
      (id) => html.match(new RegExp(`id="${id}"[^>]*>([\\s\\S]{0,200}?)</`))?.[1],
    ),
    // Microdonnées : <meta itemprop="price" content="29.99"> (ordre des attributs libre).
    html.match(/<[^>]*itemprop="price"[^>]*content="([^"]+)"/)?.[1],
    html.match(/<[^>]*content="([^"]+)"[^>]*itemprop="price"/)?.[1],
  ]
  for (const candidate of candidates) {
    const found = candidate ? parsePrice(text(candidate)) : null
    if (found) {
      const declared = html.match(/itemprop="priceCurrency"[^>]*content="([A-Za-z]{3})"/)?.[1]
      return { price: found.price, currency: found.currency || (declared ? declared.toUpperCase() : '') }
    }
  }
  return null
}
