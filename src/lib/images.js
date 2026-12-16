/**
 * Liste de photos d'un article : sans doublons, et une seule taille par photo.
 * Les boutiques servent souvent la même image en plusieurs tailles
 * (« photo-100x100.jpg », « photo-1000x1250.jpg », « photo.jpg?w=200 ») : on garde la plus grande.
 */

const SIZE_SUFFIX = /-(\d{2,4})x(\d{2,4})(?=\.\w{3,4}$)/
const SIZE_PARAMS = ['w', 'h', 'width', 'height', 'wid', 'hei', 'size', 'sw', 'sh', 'resize', 'fit', 'crop', 'quality', 'q', 'format', 'fm', 'auto', 'dpr', 'v']
const IMAGE_EXT = /\.(jpe?g|png|webp|avif|gif)(\?|#|$)/i

function parse(src) {
  try {
    const url = new URL(src)
    if (!/^https?:$/.test(url.protocol) || /\.svg$/i.test(url.pathname)) return null
    return url
  } catch {
    return null
  }
}

/** Clé commune à toutes les tailles d'une même photo, et surface affichée (Infinity = original). */
function variant(url) {
  const match = url.pathname.match(SIZE_SUFFIX)
  const params = new URLSearchParams(url.search)
  const width = Number(match?.[1] ?? params.get('w') ?? params.get('width') ?? params.get('wid') ?? 0)
  const height = Number(match?.[2] ?? params.get('h') ?? params.get('height') ?? params.get('hei') ?? 0)
  for (const name of SIZE_PARAMS) params.delete(name)
  const query = params.toString()
  const key = `${url.host}${url.pathname.replace(SIZE_SUFFIX, '')}${query ? `?${query}` : ''}`
  const area = width || height ? (width || height) * (height || width) : Infinity
  return { key, area }
}

export const isImageUrl = (src) => IMAGE_EXT.test(String(src))

/** @param sources listes ou valeurs isolées : chaînes, ou objets { url } (Microlink) */
export function imageList(...sources) {
  const best = new Map()
  for (const value of sources.flatMap((s) => [].concat(s ?? []).flat())) {
    const src = typeof value === 'string' ? value.trim() : value?.url ?? ''
    const url = parse(src)
    if (!url) continue
    const { key, area } = variant(url)
    const current = best.get(key)
    // La première source garde sa place dans la liste ; une version plus grande remplace la plus petite.
    if (!current) best.set(key, { src, area })
    else if (area > current.area) best.set(key, { src, area })
  }
  return [...best.values()].map((v) => v.src).slice(0, 15)
}
