import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '../i18n'
import { isIos } from '../lib/push'

// Site Vinted selon la langue de l'appli ; le lien ouvre l'appli Vinted si elle est installée.
const VINTED = { fr: 'https://www.vinted.fr/', en: 'https://www.vinted.co.uk/', br: 'https://www.vinted.pt/', es: 'https://www.vinted.es/', it: 'https://www.vinted.it/' }

/** La photo en JPEG, via le relais d'images (qui autorise la lecture depuis une autre page), sinon directement. */
async function photoBlob(src) {
  const urls = [`https://wsrv.nl/?url=${encodeURIComponent(src)}&w=1600&output=jpg`, src]
  for (const url of urls) {
    try {
      const res = await fetch(url, { mode: 'cors' })
      if (res.ok) {
        const blob = await res.blob()
        if (blob.type.startsWith('image/')) return blob
      }
    } catch {
      // essai suivant
    }
  }
  return null
}

export const VintedIcon = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.2-4.2" />
    <path d="M8.5 9.5 10 13l1.5-3.5" />
  </svg>
)

/**
 * « Chercher sur Vinted » : Vinted ne permet pas à une autre appli de lancer sa recherche par photo.
 * On enregistre donc la photo sur le téléphone, puis on ouvre Vinted, où l'on choisit cette photo.
 */
export function VintedSearch({ photo, title, onClose }) {
  const { t, lang } = useLanguage()
  const [state, setState] = useState('idle') // idle | saving | saved | error

  const save = async () => {
    setState('saving')
    const blob = await photoBlob(photo)
    if (!blob) {
      setState('error')
      return
    }
    const name = `${(title || 'vinted').replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40) || 'vinted'}.jpg`
    const file = new File([blob], name, { type: blob.type || 'image/jpeg' })
    // iPhone : menu de partage, « Enregistrer l'image » range la photo dans Photos.
    if (isIos() && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        setState('saved')
      } catch (e) {
        setState(e?.name === 'AbortError' ? 'idle' : 'error')
      }
      return
    }
    // Android et ordinateur : téléchargement ; la photo apparaît ensuite dans le choix de photos de Vinted.
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
    setState('saved')
  }

  // Rendu à la racine de la page : un article en cours de déplacement (transform) décalerait la fenêtre.
  return createPortal(
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-night/80" onClick={onClose}>
      <div
        role="dialog"
        aria-label={t('vintedSearch')}
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-xl flex-col gap-4 rounded-t-3xl border-t border-line bg-surface px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        <h2 className="m-0 font-display text-xl font-bold text-ink">{t('vintedSearch')}</h2>
        <ol className="m-0 flex list-none flex-col gap-4 p-0">
          <li className="flex flex-col gap-2">
            <p className="m-0 text-sm text-ink"><span className="font-semibold text-gold">1.</span> {t('vintedStep1')}</p>
            <button
              type="button"
              onClick={() => void save()}
              disabled={state === 'saving'}
              className={`h-12 rounded-xl text-sm font-semibold disabled:opacity-60 ${state === 'saved' ? 'border border-gold text-gold' : 'bg-gold text-night'}`}
            >
              {state === 'saving' ? t('vintedSaving') : state === 'saved' ? t('vintedSaved') : t('vintedSave')}
            </button>
            {state === 'error' && (
              <p className="m-0 text-xs text-red-300">
                {t('vintedPhotoError')}{' '}
                <a href={photo} target="_blank" rel="noreferrer" className="text-gold underline">{t('vintedOpenPhoto')}</a>
              </p>
            )}
          </li>
          <li className="flex flex-col gap-2">
            <p className="m-0 text-sm text-ink"><span className="font-semibold text-gold">2.</span> {t('vintedStep2')}</p>
            <a
              href={VINTED[lang] ?? VINTED.fr}
              target="_blank"
              rel="noreferrer"
              className={`flex h-12 items-center justify-center rounded-xl text-sm font-semibold ${state === 'saved' ? 'bg-gold text-night' : 'border border-line text-ink'}`}
            >
              {t('vintedOpen')}
            </a>
          </li>
        </ol>
        <button type="button" onClick={onClose} className="h-11 rounded-xl border border-line text-sm text-muted">
          {t('close')}
        </button>
      </div>
    </div>,
    document.body,
  )
}
