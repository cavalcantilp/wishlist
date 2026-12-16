import { useEffect, useRef, useState } from 'react'
import { DEFAULT_CROP, MAX_ZOOM, clampCrop, cropStyle, minZoom, pan } from '../lib/crop'
import { useLanguage } from '../i18n'
import { ProductImage } from './ProductImage'

/**
 * Recadrage de la miniature : glisser pour déplacer, pincer (ou molette, ou − / +) pour zoomer.
 * Le cadre carré montre exactement ce qui apparaîtra dans la liste.
 */
export function CropEditor({ src, crop, onSave, onCancel, round = false }) {
  const { t } = useLanguage()
  const start = crop?.ratio ? crop : null
  const [ratio, setRatio] = useState(start?.ratio ?? 0)
  const [view, setView] = useState(start ? clampCrop(start, start.ratio) : DEFAULT_CROP)
  const frameRef = useRef(null)
  const pointers = useRef(new Map())

  // Pas de défilement de la page derrière la fenêtre de recadrage.
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  const zoomTo = (zoom) => ratio && setView((v) => clampCrop({ ...v, zoom }, ratio))

  const onPointerDown = (e) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // pointeur déjà relâché : on suit quand même ses mouvements
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }
  const onPointerMove = (e) => {
    const map = pointers.current
    const before = map.get(e.pointerId)
    if (!before || !ratio) return
    const frame = frameRef.current.clientWidth
    if (map.size === 1) {
      map.set(e.pointerId, { x: e.clientX, y: e.clientY })
      setView((v) => pan(v, e.clientX - before.x, e.clientY - before.y, frame, ratio))
      return
    }
    // Deux doigts : l'écart entre eux règle le zoom, leur milieu déplace la photo.
    const other = [...map].find(([id]) => id !== e.pointerId)[1]
    const now = { x: e.clientX, y: e.clientY }
    const ratioZoom = Math.hypot(now.x - other.x, now.y - other.y) / (Math.hypot(before.x - other.x, before.y - other.y) || 1)
    map.set(e.pointerId, now)
    setView((v) => {
      const zoomed = clampCrop({ ...v, zoom: v.zoom * ratioZoom }, ratio)
      return pan(zoomed, (now.x - before.x) / 2, (now.y - before.y) / 2, frame, ratio)
    })
  }
  const onPointerEnd = (e) => pointers.current.delete(e.pointerId)

  const step = (factor) => zoomTo(view.zoom * factor)
  const min = ratio ? minZoom(ratio) : 1

  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-5 bg-night/95 px-6 py-[max(1.5rem,env(safe-area-inset-top))]" role="dialog" aria-label={t('cropTitle')}>
      <div className="flex flex-col items-center gap-1 text-center">
        <h2 className="m-0 font-display text-xl font-bold text-ink">{t('cropTitle')}</h2>
        <p className="m-0 text-sm text-muted">{t('cropHint')}</p>
      </div>

      <div
        ref={frameRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onWheel={(e) => step(Math.exp(-e.deltaY * 0.002))}
        className={`relative aspect-square w-[min(80vw,340px)] cursor-grab touch-none overflow-hidden ${round ? 'rounded-full' : 'rounded-[22%]'} border-2 border-gold bg-photo active:cursor-grabbing`}
        data-testid="crop-frame"
      >
        <ProductImage
          src={src}
          alt=""
          className="pointer-events-none select-none"
          style={ratio ? cropStyle(view, ratio) : { opacity: 0 }}
          onLoad={(e) => {
            const { naturalWidth: w, naturalHeight: h } = e.currentTarget
            if (w && h && !ratio) {
              setRatio(w / h)
              setView((v) => clampCrop(v, w / h))
            }
          }}
        />
      </div>

      <div className="flex w-[min(80vw,340px)] items-center gap-3">
        <button onClick={() => step(1 / 1.25)} aria-label={t('zoomOut')} className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line text-2xl leading-none text-ink">
          −
        </button>
        <input
          type="range"
          aria-label="Zoom"
          min={Math.log(min)}
          max={Math.log(MAX_ZOOM)}
          step="0.01"
          value={Math.log(view.zoom)}
          onChange={(e) => zoomTo(Math.exp(Number(e.target.value)))}
          className="h-11 min-w-0 flex-1 accent-gold"
        />
        <button onClick={() => step(1.25)} aria-label={t('zoomIn')} className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line text-2xl leading-none text-ink">
          +
        </button>
      </div>

      <button onClick={() => ratio && setView(clampCrop(DEFAULT_CROP, ratio))} className="h-9 px-3 text-sm text-muted underline-offset-4 active:underline">
        {t('reset')}
      </button>

      <div className="flex w-[min(80vw,340px)] gap-2">
        <button onClick={onCancel} className="h-12 flex-1 rounded-xl border border-line text-ink">
          {t('cancel')}
        </button>
        <button
          disabled={!ratio}
          onClick={() => onSave({ src, ratio, ...view })}
          className="h-12 flex-1 rounded-xl bg-gold font-semibold text-night disabled:opacity-60"
        >
          {t('save')}
        </button>
      </div>
    </div>
  )
}
