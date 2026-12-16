/**
 * Repère, dans la page affichée (DOM), la galerie de l'article et les images qui n'en sont pas
 * (menus de navigation, pied de page, fenêtres cachées, produits suggérés…).
 * Une galerie = le plus petit bloc de la page qui contient au moins 3 images différentes ;
 * on retient le bloc qui en a le plus, le premier de la page en cas d'égalité.
 */
import { imageList, photoKey } from './images.js'

const EXCLUDED_TAGS = 'nav, header, footer, aside, dialog, [hidden], [aria-hidden="true"], [role="navigation"], [role="dialog"], [role="menu"]'
const EXCLUDED_NAMES = /(^|[-_\s])(menu|nav|navigation|drawer|modal|popup|popin|cart|panier|footer|site-header|newsletter|breadcrumb|recommend|related|upsell|cross-?sell|review|avis|testimonial|instagram)([-_\s]|$)/i
const MIN_GALLERY = 3
// Un bloc qui réunit plus d'images qu'une galerie n'en a, c'est la page entière ou une grande section.
const MAX_GALLERY = 15

const sources = (img, base) => {
  const raw = ['src', 'data-src', 'data-lazy-src', 'data-original', 'data-zoom-image']
    .map((name) => img.getAttribute(name))
    .concat(['srcset', 'data-srcset'].flatMap((name) => (img.getAttribute(name) ?? '').split(/,\s+/).map((part) => part.trim().split(/\s+/)[0])))
  const picture = img.closest('picture')
  if (picture) for (const s of picture.querySelectorAll('source')) raw.push(...(s.getAttribute('srcset') ?? '').split(/,\s+/).map((part) => part.trim().split(/\s+/)[0]))
  return raw
    .filter(Boolean)
    .map((value) => {
      try {
        return new URL(value, base).toString()
      } catch {
        return ''
      }
    })
    .filter((src) => /\.(jpe?g|png|webp|avif)(\?|#|$)/i.test(src))
}

/** Vrai si l'élément est dans un menu, un pied de page, une fenêtre cachée… */
function inExcludedArea(el) {
  if (el.closest(EXCLUDED_TAGS)) return true
  // Image qui sert de lien vers une autre page (menu, produit suggéré, bannière) : ce n'est pas une photo de l'article.
  const link = el.closest('a[href]')?.getAttribute('href') ?? ''
  if (link && !link.startsWith('#') && !/^javascript:/i.test(link) && !/\.(jpe?g|png|webp|avif)(\?|#|$)/i.test(link)) return true
  for (let node = el, depth = 0; node && depth < 12; node = node.parentElement, depth++) {
    // <main> et <body> portent parfois des classes de mise en page (« page-header-… ») qui ne disent rien de l'image.
    if (node.tagName === 'MAIN' || node.tagName === 'BODY') break
    if (EXCLUDED_NAMES.test(`${node.tagName} ${node.id} ${node.getAttribute?.('class') ?? ''}`)) return true
  }
  return false
}

/**
 * @returns { gallery: adresses de la galerie (dans l'ordre), excluded: clés des images qui ne sont que dans des zones exclues }
 */
export function pageGallery(doc, pageUrl) {
  const kept = []
  const keptKeys = new Set()
  const excludedKeys = new Set()
  for (const img of doc.querySelectorAll('img')) {
    const list = imageList(sources(img, pageUrl))
    if (!list.length) continue
    if (inExcludedArea(img)) {
      for (const src of list) excludedKeys.add(photoKey(src))
    } else {
      kept.push({ img, list })
      for (const src of list) keptKeys.add(photoKey(src))
    }
  }
  for (const key of keptKeys) excludedKeys.delete(key)

  // Pour chaque image : le plus petit bloc qui en contient au moins MIN_GALLERY différentes.
  const byImg = new Map(kept.map((k) => [k.img, k.list]))
  const blocks = new Map()
  for (const { img } of kept) {
    for (let node = img.parentElement; node && node !== doc.body; node = node.parentElement) {
      const keys = new Set()
      for (const inner of node.querySelectorAll('img')) {
        const list = byImg.get(inner)
        if (list) keys.add(photoKey(list[0]))
      }
      if (keys.size >= MIN_GALLERY) {
        if (!blocks.has(node)) blocks.set(node, keys)
        break
      }
    }
  }
  let best = null
  for (const [node, keys] of blocks) {
    if (keys.size <= MAX_GALLERY && (!best || keys.size > best.keys.size)) best = { node, keys }
  }
  if (!best) return { gallery: [], excluded: excludedKeys }
  const gallery = imageList(
    [...best.node.querySelectorAll('img')]
      .map((inner) => byImg.get(inner)?.[0])
      .filter(Boolean),
  )
  return { gallery, excluded: excludedKeys }
}
