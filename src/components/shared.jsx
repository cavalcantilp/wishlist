// Éléments partagés entre « Ma liste » et les listes des amis.
import { useRef, useState } from 'react'
import { currentLocale, translate as t, useLanguage } from '../i18n'
import { CroppedImage } from './ProductImage'

/* ---------- Prix et tris ---------- */

export function toNumber(price) {
  const n = Number(String(price).replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

export function formatPrice(price, currency = 'EUR') {
  if (price === '' || price == null) return t('priceUnknown')
  try {
    return new Intl.NumberFormat(currentLocale(), { style: 'currency', currency: currency || 'EUR' }).format(toNumber(price))
  } catch {
    return `${toNumber(price)} ${currency}`
  }
}

// Les articles sans prix restent toujours en fin de liste.
export function comparePrice(a, b, direction) {
  const pa = a.price === '' ? null : toNumber(a.price)
  const pb = b.price === '' ? null : toNumber(b.price)
  if (pa === null && pb === null) return 0
  if (pa === null) return 1
  if (pb === null) return -1
  return (pa - pb) * direction
}

// `label` : clé du texte traduit.
export const SORTS = {
  manual: { label: 'sortManual', compare: () => 0 },
  recent: { label: 'sortRecent', compare: (a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0) },
  priceAsc: { label: 'sortPriceAsc', compare: (a, b) => comparePrice(a, b, 1) },
  priceDesc: { label: 'sortPriceDesc', compare: (a, b) => comparePrice(a, b, -1) },
  hearts: { label: 'sortHearts', compare: (a, b) => (b.hearts ?? 0) - (a.hearts ?? 0) || (b.addedAt ?? 0) - (a.addedAt ?? 0) },
}


/* ---------- Icônes ---------- */

// Iconographie au trait fin uniforme (1,5 px), selon la charte.
export const Icon = ({ d, className = 'size-5', strokeWidth = 1.5 }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    {d}
  </svg>
)
export const PlusIcon = (p) => <Icon {...p} d={<path d="M12 5v14M5 12h14" />} />
export const ChevronIcon = (p) => <Icon {...p} d={<path d="m6 9 6 6 6-6" />} />
export const LinkIcon = (p) => (
  <Icon {...p} d={<><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1" /><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" /></>} />
)
export const HeartShape = ({ filled, className }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
    <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 7 4.5c2.1 0 3.6 1.2 5 3 1.4-1.8 2.9-3 5-3 3.6 0 5.6 3.5 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" />
  </svg>
)

export const GripIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    {[6, 12, 18].map((y) => [9, 15].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" />))}
  </svg>
)
export const TrashIcon = (p) => (
  <Icon {...p} d={<><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7" /></>} />
)
export const CropIcon = (p) => <Icon {...p} d={<path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14" />} />
export const UserIcon = (p) => <Icon {...p} d={<><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>} />

export const ImageIcon = (p) => (
  <Icon {...p} d={<><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></>} />
)

export const StarIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    <path d="M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12C6.2 11.4 11.4 6.2 12 0z" />
  </svg>
)

/** Appui long (≈ ½ s sans bouger) : `fired` indique qu'il a eu lieu, pour ignorer le toucher qui suit. */
function useLongPress(onLong, ms = 450) {
  const timer = useRef(null)
  const origin = useRef(null)
  const fired = useRef(false)
  const clear = () => {
    clearTimeout(timer.current)
    timer.current = null
  }
  const bind = (arg) => ({
    onPointerDown: (e) => {
      fired.current = false
      origin.current = { x: e.clientX, y: e.clientY }
      clear()
      timer.current = setTimeout(() => {
        fired.current = true
        navigator.vibrate?.(15)
        onLong(arg)
      }, ms)
    },
    onPointerMove: (e) => {
      if (origin.current && Math.hypot(e.clientX - origin.current.x, e.clientY - origin.current.y) > 10) clear()
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onPointerLeave: clear,
    // Pas de menu « Enregistrer l'image » du téléphone pendant l'appui long.
    onContextMenu: (e) => e.preventDefault(),
  })
  return { bind, fired }
}

const CheckIcon = (p) => <Icon {...p} strokeWidth={2.5} d={<path d="m5 12.5 4.5 4.5L19 7.5" />} />
const noCallout = 'select-none [-webkit-touch-callout:none]'

/** Grande photo + vignettes ; toucher une vignette la choisit comme photo affichée dans la liste. */
// Sans `onChooseCover` (liste d'un ami), toucher une vignette change seulement la grande photo.
// Avec `onDelete(photos)` : appui long sur une photo → mode sélection pour en supprimer plusieurs d'un coup.
export function Photos({ photos: all, cover, crops = {}, title, onChooseCover, onCrop, onDelete }) {
  useLanguage()
  const [viewed, setViewed] = useState(null)
  const [selected, setSelected] = useState(null) // null : mode normal ; sinon les photos cochées
  // Les images qui ne se chargent pas (lien mort, site qui les bloque) sont retirées du choix.
  const [broken, setBroken] = useState([])
  const photos = all.filter((src) => !broken.includes(src))
  const markBroken = (src) => setBroken((list) => (list.includes(src) ? list : [...list, src]))
  const press = useLongPress((src) => setSelected((list) => list ?? [src]))
  const longPress = (src) => (onDelete ? press.bind(src) : {})
  if (!photos.length) {
    return (
      <div className="flex h-28 flex-col items-center justify-center gap-1 rounded-xl bg-photo text-muted">
        <ImageIcon className="size-10" />
        {broken.length > 0 && <span className="text-xs">{t('photosBlocked')}</span>}
      </div>
    )
  }

  if (selected) {
    const chosen = selected.filter((src) => photos.includes(src))
    const toggle = (src) => setSelected(chosen.includes(src) ? chosen.filter((x) => x !== src) : [...chosen, src])
    const allChosen = chosen.length === photos.length
    return (
      <div className="flex flex-col gap-2.5" data-testid="photo-selection">
        <div className="flex items-center justify-between gap-2">
          <button onClick={() => setSelected(null)} className="h-9 px-1 text-sm text-muted">
            {t('cancel')}
          </button>
          <span className="text-sm font-semibold text-ink">{t('photosSelected', chosen.length)}</span>
          <button onClick={() => setSelected(allChosen ? [] : photos)} className="h-9 px-1 text-sm text-gold">
            {allChosen ? t('selectNone') : t('selectAll')}
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {photos.map((src, i) => {
            const on = chosen.includes(src)
            return (
              <button
                key={src}
                onClick={() => toggle(src)}
                role="checkbox"
                aria-checked={on}
                aria-label={t('photoN', { n: i + 1, current: false })}
                className={`relative aspect-square overflow-hidden rounded-lg border-2 bg-photo ${noCallout} ${on ? 'border-gold' : 'border-transparent'}`}
              >
                <CroppedImage src={src} crop={crops[src]} width={300} alt="" onBroken={() => markBroken(src)} className={`pointer-events-none transition-opacity ${on ? 'opacity-70' : ''}`} />
                <span
                  className={`absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full border-2 ${on ? 'border-gold bg-gold text-night' : 'border-ink/80 bg-night/40'}`}
                >
                  {on && <CheckIcon className="size-4" />}
                </span>
              </button>
            )
          })}
        </div>
        <button
          disabled={!chosen.length}
          onClick={() => {
            if (onDelete(chosen) !== false) setSelected(null)
          }}
          className="flex h-11 items-center justify-center gap-2 rounded-xl border border-red-300/60 text-sm font-semibold text-red-300 disabled:opacity-40"
        >
          <TrashIcon className="size-4" />
          {t('deleteSelected', chosen.length)}
        </button>
      </div>
    )
  }

  const shown = onChooseCover ? cover : viewed ?? cover
  const current = photos.includes(shown) ? shown : photos[0]
  const choose = onChooseCover ?? setViewed
  return (
    <div className="flex flex-col gap-2">
      <div className={`relative aspect-square w-full overflow-hidden rounded-xl bg-photo ${noCallout}`} {...longPress(current)}>
        <CroppedImage key={current} src={current} crop={crops[current]} fit="contain" alt={title} onBroken={() => markBroken(current)} />
        {onDelete && (
          <button
            onClick={() => onDelete([current])}
            aria-label={t('deletePhoto')}
            className="absolute bottom-2 left-2 flex h-9 items-center gap-1.5 rounded-full bg-night/75 px-3 text-sm text-ink backdrop-blur"
          >
            <TrashIcon className="size-4" />
            {t('delete')}
          </button>
        )}
        {onCrop && (
        <button
          onClick={() => onCrop(current)}
          aria-label={t('cropThis')}
          className="absolute right-2 bottom-2 flex h-9 items-center gap-1.5 rounded-full bg-night/75 px-3 text-sm text-ink backdrop-blur"
        >
          <CropIcon className="size-4" />
          {t('crop')}
        </button>
        )}
      </div>
      {photos.length > 1 && (
        <>
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {photos.map((src, i) => (
              <button
                key={src}
                {...longPress(src)}
                onClick={() => {
                  if (press.fired.current) return
                  choose(src)
                }}
                aria-label={t('photoN', { n: i + 1, current: src === current })}
                aria-pressed={src === current}
                className={`relative size-16 shrink-0 overflow-hidden rounded-lg border-2 bg-photo ${noCallout} ${src === current ? 'border-gold' : 'border-transparent'}`}
              >
                <CroppedImage src={src} crop={crops[src]} width={200} alt="" onBroken={() => markBroken(src)} className="pointer-events-none" />
                {src === current && (
                  <span className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-night/80">
                    <StarIcon className="size-3 text-gold" />
                  </span>
                )}
              </button>
            ))}
          </div>
          {onChooseCover && <p className="m-0 text-xs text-muted">{t('chooseCoverHint')}{onDelete ? ` ${t('selectHint')}` : ''}</p>}
        </>
      )}
      {broken.length > 0 && (
        <p className="m-0 text-xs text-muted">{t('photosBroken', broken.length)}</p>
      )}
      {photos.length === 1 && onChooseCover && (
        <p className="m-0 text-xs text-muted">{t('onlyOnePhoto')}</p>
      )}
    </div>
  )
}

export function Spec({ label, value }) {
  if (!value) return null
  return (
    <div className="flex gap-3 text-sm leading-snug">
      <dt className="w-24 shrink-0 text-muted">{label}</dt>
      <dd className="m-0 min-w-0 break-words text-ink">{value}</dd>
    </div>
  )
}


// « J'aime » des amis (distinct du coup de cœur, qui reste celui du propriétaire de la liste).
export const ThumbIcon = ({ filled, className }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
    <path d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3Zm0 0 4-7.5a2.3 2.3 0 0 1 2.9 2.9L13 9h5.6a2 2 0 0 1 2 2.4l-1.6 8A2 2 0 0 1 17 21H7" />
  </svg>
)
export const EyeOffIcon = (p) => (
  <Icon {...p} d={<><path d="M3 3l18 18" /><path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c5 0 9 4.5 10 7-.4 1-1.2 2.3-2.4 3.5M6.6 6.6C4.4 8 2.8 10.2 2 12c1 2.5 5 7 10 7 1.8 0 3.4-.6 4.8-1.4" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>} />
)
export const EyeIcon = (p) => <Icon {...p} d={<><path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12Z" /><circle cx="12" cy="12" r="3" /></>} />

/** Noms de ceux qui ont aimé : « Léa, Marc et 2 autres » (dans la langue choisie). */
export function likersText(profiles) {
  const names = profiles.map((p) => p.display_name || `@${p.username}`)
  const and = ` ${t('and')} `
  if (names.length <= 2) return names.join(and)
  return `${names.slice(0, 2).join(', ')}${and}${t('others', names.length - 2)}`
}

/** « Je l'offre » : paquet cadeau. */
export const GiftIcon = (p) => (
  <Icon {...p} d={<><rect x="3.5" y="8" width="17" height="4" rx="1" /><path d="M5 12v7.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V12M12 8v12.5" /><path d="M12 8c-1.5-3.5-5.5-4-5.5-1.5S10 8 12 8Zm0 0c1.5-3.5 5.5-4 5.5-1.5S14 8 12 8Z" /></>} />
)
