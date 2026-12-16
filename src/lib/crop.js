/**
 * Recadrage de la miniature d'un article (cadre carré).
 * `zoom` = 1 : la photo remplit juste le cadre ; < 1 : on dézoome jusqu'à voir la photo entière ;
 * `cx`, `cy` : point de la photo (0 à 1) placé au centre du cadre. `ratio` = largeur / hauteur de la photo.
 */
export const MAX_ZOOM = 4
export const DEFAULT_CROP = { zoom: 1, cx: 0.5, cy: 0.5 }

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

/** Zoom minimal : la photo entière tient dans le cadre. */
export const minZoom = (ratio) => Math.min(ratio, 1 / ratio)

/** Taille de la photo affichée, en largeurs de cadre. */
function size(zoom, ratio) {
  return { w: zoom * Math.max(1, ratio), h: zoom * Math.max(1, 1 / ratio) }
}

/** Garde le zoom dans ses limites et empêche de laisser un vide quand la photo est plus grande que le cadre. */
export function clampCrop({ zoom, cx, cy }, ratio) {
  const z = clamp(Number(zoom) || 1, minZoom(ratio), MAX_ZOOM)
  const { w, h } = size(z, ratio)
  return {
    zoom: z,
    cx: w > 1 ? clamp(cx, 0.5 / w, 1 - 0.5 / w) : 0.5,
    cy: h > 1 ? clamp(cy, 0.5 / h, 1 - 0.5 / h) : 0.5,
  }
}

/** Déplacement d'un doigt de (dx, dy) pixels dans un cadre de `frame` pixels. */
export function pan(crop, dx, dy, frame, ratio) {
  const { w, h } = size(crop.zoom, ratio)
  return clampCrop({ ...crop, cx: crop.cx - dx / (frame * w), cy: crop.cy - dy / (frame * h) }, ratio)
}

/** Place de la photo dans le cadre, en fractions de la taille du cadre. */
export function cropRect(crop, ratio) {
  const { zoom, cx, cy } = clampCrop(crop, ratio)
  const { w, h } = size(zoom, ratio)
  return { left: 0.5 - cx * w, top: 0.5 - cy * h, width: w, height: h }
}

/** Style CSS (en %) de l'image dans un cadre `position: relative; overflow: hidden`. */
export function cropStyle(crop, ratio) {
  const { left, top, width, height } = cropRect(crop, ratio)
  const pct = (n) => `${+(n * 100).toFixed(3)}%`
  return { position: 'absolute', width: pct(width), height: pct(height), left: pct(left), top: pct(top), maxWidth: 'none' }
}
