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
  bought: false,
  hearts: 0,
  note: '',
}

const ITEMS_KEY = 'items.v1'

function normalize(items) {
  return Array.isArray(items) ? items.filter((i) => i && i.id).map((item) => ({ ...EMPTY_ITEM, ...item })) : []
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

  /** Remplace les données locales par celles du cloud ; renvoie `false` si elles sont illisibles. */
  const importData = useCallback((data) => {
    if (!data || !Array.isArray(data.items)) return false
    setItems(normalize(data.items))
    return true
  }, [])

  const snapshot = useMemo(() => ({ version: 1, items }), [items])

  const value = useMemo(
    () => ({ items, snapshot, addItem, updateItem, deleteItem, importData }),
    [items, snapshot, addItem, updateItem, deleteItem, importData],
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used within DataProvider')
  return ctx
}
