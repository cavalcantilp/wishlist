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
  bought: false,
  hearts: 0,
  note: '',
}

const ITEMS_KEY = 'items.v1'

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

  useEffect(() => {
    save(ITEMS_KEY, items)
  }, [items])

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
    return true
  }, [])

  const snapshot = useMemo(() => ({ version: 1, items }), [items])

  const value = useMemo(
    () => ({ items, snapshot, addItem, updateItem, deleteItem, moveItem, importData }),
    [items, snapshot, addItem, updateItem, deleteItem, moveItem, importData],
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used within DataProvider')
  return ctx
}
