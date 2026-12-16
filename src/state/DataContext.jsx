import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { load, save } from '../lib/storage'

export const EMPTY_ITEM = {
  url: '',
  title: '',
  brand: '',
  price: '',
  currency: 'EUR',
  category: '',
  subcategory: '',
  material: '',
  origin: '',
  site: '',
  photos: [],
  cover: '',
  // Recadrage de chaque photo : { [adresse]: { zoom, cx, cy, ratio } }
  crops: {},
  removedPhotos: [], // photos supprimées : elles ne reviennent pas quand on relit la page
  bought: false,
  hearts: 0,
  note: '',
  // Masqué à mes amis (le reste de la liste leur est visible).
  hidden: false,
}

const ITEMS_KEY = 'items.v1'
const SETTINGS_KEY = 'settings.v1'

/** Ce que les amis voient : tout, sauf les notes (à moins de les partager) et les catégories masquées. */
export const DEFAULT_SETTINGS = { shareNotes: false, hiddenCategories: [] }

function normalizeSettings(settings) {
  const s = settings && typeof settings === 'object' ? settings : {}
  return {
    shareNotes: s.shareNotes === true,
    hiddenCategories: Array.isArray(s.hiddenCategories) ? s.hiddenCategories.filter((c) => typeof c === 'string') : [],
  }
}

function normalize(items) {
  if (!Array.isArray(items)) return []
  return items
    .filter((i) => i && i.id)
    .map(({ crop, ...item }) => {
      const result = { ...EMPTY_ITEM, ...item, crops: { ...(item.crops ?? {}) } }
      // Ancien format : un seul recadrage, celui de la miniature.
      if (crop?.src && !result.crops[crop.src]) result.crops[crop.src] = crop
      return result
    })
}

const DataContext = createContext(null)

/** Données de la liste, enregistrées sur l'appareil ; le `snapshot` est ce qui est synchronisé dans le cloud. */
export function DataProvider({ children }) {
  const [items, setItems] = useState(() => normalize(load(ITEMS_KEY, [])))
  const [settings, setSettings] = useState(() => normalizeSettings(load(SETTINGS_KEY, DEFAULT_SETTINGS)))

  useEffect(() => {
    save(ITEMS_KEY, items)
  }, [items])
  useEffect(() => {
    save(SETTINGS_KEY, settings)
  }, [settings])

  const updateSettings = useCallback((patch) => setSettings((prev) => normalizeSettings({ ...prev, ...patch })), [])

  const addItem = useCallback((item) => setItems((prev) => [item, ...prev]), [])
  const updateItem = useCallback((updated) => setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i))), [])
  const deleteItem = useCallback((id) => setItems((prev) => prev.filter((i) => i.id !== id)), [])
  /** Déplace un article juste avant (ou après) un autre : l'ordre du tableau est « Mon ordre ». */
  const moveItem = useCallback(
    (id, targetId, after = false) =>
      setItems((prev) => {
        const moving = prev.find((i) => i.id === id)
        if (!moving || id === targetId) return prev
        const rest = prev.filter((i) => i.id !== id)
        const at = rest.findIndex((i) => i.id === targetId)
        if (at < 0) return prev
        rest.splice(after ? at + 1 : at, 0, moving)
        return rest
      }),
    [],
  )

  /** Remplace les données locales par celles du cloud ; renvoie `false` si elles sont illisibles. */
  const importData = useCallback((data) => {
    if (!data || !Array.isArray(data.items)) return false
    setItems(normalize(data.items))
    if (data.settings) setSettings(normalizeSettings(data.settings))
    return true
  }, [])

  const snapshot = useMemo(() => ({ version: 1, items, settings }), [items, settings])

  const value = useMemo(
    () => ({ items, settings, updateSettings, snapshot, addItem, updateItem, deleteItem, moveItem, importData }),
    [items, settings, updateSettings, snapshot, addItem, updateItem, deleteItem, moveItem, importData],
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used within DataProvider')
  return ctx
}
