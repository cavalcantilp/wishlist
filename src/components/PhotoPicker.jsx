import { useState } from 'react'
import { useLanguage } from '../i18n'
import { CroppedImage } from './ProductImage'

export const MAX_PHOTOS = 5

/**
 * Choix des photos d'un article lu depuis un lien : les pages en contiennent beaucoup de hors sujet,
 * on en garde 5 au plus, dans l'ordre où on les touche (la première devient la photo principale).
 */
export function PhotoPicker({ candidates, max = MAX_PHOTOS, onConfirm, onCancel }) {
  const { t } = useLanguage()
  const [chosen, setChosen] = useState([])
  const [broken, setBroken] = useState([])
  const shown = candidates.filter((src) => !broken.includes(src))
  const full = chosen.length >= max

  const toggle = (src) => setChosen((list) => (list.includes(src) ? list.filter((s) => s !== src) : list.length >= max ? list : [...list, src]))

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-night/80">
      <div
        role="dialog"
        aria-label={t('pickPhotosTitle', max)}
        className="flex max-h-[92dvh] w-full max-w-xl flex-col gap-3 rounded-t-3xl border-t border-line bg-surface px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        <div>
          <h2 className="m-0 font-display text-xl font-bold text-ink">{t('pickPhotosTitle', max)}</h2>
          <p className="m-0 mt-1 text-sm text-muted">{t('pickPhotosHint')}</p>
        </div>
        <ul className="m-0 grid min-h-0 flex-1 list-none grid-cols-3 gap-2 overflow-y-auto p-1">
          {shown.map((src) => {
            const rank = chosen.indexOf(src) + 1
            const locked = full && !rank
            return (
              <li key={src}>
                <button
                  type="button"
                  onClick={() => toggle(src)}
                  disabled={locked}
                  aria-pressed={rank > 0}
                  aria-label={rank ? `${t('pickPhotosChosen')} ${rank}` : t('pickPhotosChoose')}
                  className={`relative block aspect-square w-full overflow-hidden rounded-xl bg-photo ${rank ? 'ring-2 ring-gold' : ''} ${locked ? 'opacity-35' : ''}`}
                >
                  <CroppedImage src={src} width={300} alt="" onBroken={() => setBroken((list) => [...list, src])} className="pointer-events-none" />
                  {rank > 0 && (
                    <span className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-gold text-xs font-bold text-night">{rank}</span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
        <p className="m-0 text-center text-sm text-muted" aria-live="polite">
          {t('pickPhotosCount', { n: chosen.length, max })}
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="h-12 flex-1 rounded-xl border border-line text-ink">
            {t('cancel')}
          </button>
          <button
            type="button"
            onClick={() => onConfirm(chosen)}
            disabled={chosen.length === 0}
            className="h-12 flex-[2] rounded-xl bg-gold font-semibold text-night disabled:opacity-40"
          >
            {t('pickPhotosConfirm', chosen.length)}
          </button>
        </div>
      </div>
    </div>
  )
}
