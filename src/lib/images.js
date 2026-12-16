/**
 * Liste de photos d'un article : sans doublons, et une seule taille par photo.
 * Les boutiques servent souvent la même image en plusieurs tailles
 * (« photo-100x100.jpg », « photo-1000x1250.jpg », « photo.jpg?w=200 ») : on garde la plus grande.
 */

const SIZE_SUFFIX = /-(\d{2,4})x(\d{2,4})(?=\.\w{3,4}$)/
// Seuls ces paramètres désignent l'image elle-même ; les autres règlent taille, recadrage ou qualité.
const IDENTITY_PARAMS = ['id', 'image', 'img', 'src', 'file', 'url', 'path', 'name', 'i', 'p']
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
  const identity = new URLSearchParams()
  for (const [name, value] of params) if (IDENTITY_PARAMS.includes(name.toLowerCase())) identity.append(name, value)
  const query = identity.toString()
  const key = `${url.host}${url.pathname.replace(SIZE_SUFFIX, '')}${query ? `?${query}` : ''}`
  const area = width || height ? (width || height) * (height || width) : Infinity
  return { key, area }
}

// Taille idéale ≈ 1200 × 1500 px : assez net, sans télécharger des photos de 5000 px.
// Taille inconnue (souvent l'original) : supposée proche de l'idéal.
const IDEAL_AREA = 1200 * 1500
const fit = (area) => Math.abs(Math.log((Number.isFinite(area) ? area : 1500 * 1500) / IDEAL_AREA))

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
    // La première source garde sa place dans la liste ; on retient la taille la plus adaptée à un téléphone.
    if (!current || fit(area) < fit(current.area)) best.set(key, { src, area })
  }
  return [...best.values()].map((v) => v.src).slice(0, 20)
}

/** Même photo, quelle que soit sa taille (sert à ne pas faire revenir une photo supprimée). */
export function photoKey(src) {
  const url = parse(String(src ?? '').trim())
  return url ? variant(url).key : String(src)
}

/** Retire de `photos` celles que l'utilisateur a supprimées (dans n'importe quelle taille). */
export function withoutRemoved(photos, removed = []) {
  if (!removed.length) return photos
  const keys = new Set(removed.map(photoKey))
  return photos.filter((src) => !keys.has(photoKey(src)))
}
