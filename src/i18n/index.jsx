import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { categoryName } from './categoryNames'
import { STRINGS } from './strings'

/** Langues proposées, affichées par leur code seulement. */
export const LANGUAGES = [
  { code: 'br', label: 'PT BR', locale: 'pt-BR' },
  { code: 'en', label: 'EN', locale: 'en-GB' },
  { code: 'fr', label: 'FR', locale: 'fr-FR' },
  { code: 'es', label: 'ES', locale: 'es-ES' },
  { code: 'it', label: 'IT', locale: 'it-IT' },
]
const KEY = 'wishlist.lang'

/** Langue enregistrée, sinon celle du téléphone si elle est proposée, sinon le français. */
function initialLanguage() {
  const saved = localStorage.getItem(KEY)
  if (LANGUAGES.some((l) => l.code === saved)) return saved
  for (const tag of navigator.languages ?? [navigator.language]) {
    const base = String(tag).toLowerCase().split('-')[0]
    const code = base === 'pt' ? 'br' : base
    if (LANGUAGES.some((l) => l.code === code)) return code
  }
  return 'fr'
}

// Langue courante, lisible aussi hors des composants (prix, tris, noms de catégories).
let current = initialLanguage()
document.documentElement.lang = LANGUAGES.find((l) => l.code === current).locale

export const currentLanguage = () => current
export const currentLocale = () => LANGUAGES.find((l) => l.code === current).locale

/** Texte traduit ; `vars` est passé aux textes qui dépendent d'un nombre ou d'un nom. */
export function translate(key, vars) {
  const value = STRINGS[current]?.[key] ?? STRINGS.fr[key]
  if (typeof value === 'function') return value(vars)
  return value ?? key
}

/** Nom affiché d'une catégorie (les catégories proposées sont traduites, les autres restent telles quelles). */
export const translateCategory = (name) => categoryName(name, current)

const LanguageContext = createContext(null)

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(current)
  const setLang = useCallback((code) => {
    if (!LANGUAGES.some((l) => l.code === code)) return
    current = code
    localStorage.setItem(KEY, code)
    document.documentElement.lang = LANGUAGES.find((l) => l.code === code).locale
    setLangState(code)
  }, [])
  // Une nouvelle fonction à chaque langue : les composants qui l'utilisent se redessinent.
  const value = useMemo(() => {
    void lang
    return { lang, setLang, t: (key, vars) => translate(key, vars), tc: (name) => translateCategory(name) }
  }, [lang, setLang])
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider')
  return ctx
}

/** Choix de la langue : PT BR · EN · FR · ES · IT. */
export function LanguagePicker({ className = '' }) {
  const { lang, setLang, t } = useLanguage()
  return (
    <div role="radiogroup" aria-label={t('language')} className={`flex flex-wrap gap-2 ${className}`}>
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          type="button"
          role="radio"
          aria-checked={l.code === lang}
          lang={l.locale}
          onClick={() => setLang(l.code)}
          className={`h-9 rounded-full border px-3.5 text-sm font-semibold ${l.code === lang ? 'border-gold bg-gold text-night' : 'border-line text-muted'}`}
        >
          {l.label}
        </button>
      ))}
    </div>
  )
}
