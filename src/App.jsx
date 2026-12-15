import { useEffect, useState } from 'react'
import './index.css'

const STORAGE_KEY = 'wishlist.items.v1'

function loadItems() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? []
  } catch {
    return []
  }
}

// Récupère titre, image et prix d'une page via l'API publique Microlink (compatible CORS).
async function fetchMetadata(url) {
  const api = new URL('https://api.microlink.io/')
  api.searchParams.set('url', url)
  api.searchParams.set('data.price.selector', 'meta[property$="price:amount"]')
  api.searchParams.set('data.price.attr', 'content')
  api.searchParams.set('data.currency.selector', 'meta[property$="price:currency"]')
  api.searchParams.set('data.currency.attr', 'content')
  const res = await fetch(api, { signal: AbortSignal.timeout(15000) })
  const json = await res.json()
  if (json.status !== 'success') throw new Error(json.message || 'Échec de la récupération')
  const d = json.data
  return {
    title: d.title || url,
    image: d.image?.url || d.logo?.url || '',
    price: d.price ? String(d.price) : '',
    currency: d.currency || 'EUR',
    site: d.publisher || new URL(url).hostname,
  }
}

function formatPrice(price, currency) {
  const n = Number(String(price).replace(',', '.'))
  if (!price || Number.isNaN(n)) return 'Prix inconnu'
  try {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: currency || 'EUR' }).format(n)
  } catch {
    return `${n} ${currency}`
  }
}

function ItemCard({ item, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(item)
  const [photoIndex, setPhotoIndex] = useState(0)
  const photos = item.photos.filter(Boolean)

  const save = () => {
    onUpdate({ ...draft, photos: draft.photos.filter(Boolean) })
    setEditing(false)
  }

  return (
    <li className={`card ${item.bought ? 'bought' : ''}`}>
      <div className="photo">
        {photos.length ? (
          <img src={photos[photoIndex % photos.length]} alt={item.title} loading="lazy" />
        ) : (
          <div className="no-photo">Pas de photo</div>
        )}
        {photos.length > 1 && (
          <button className="next-photo" onClick={() => setPhotoIndex((i) => i + 1)} aria-label="Photo suivante">
            {(photoIndex % photos.length) + 1}/{photos.length} ›
          </button>
        )}
      </div>

      {editing ? (
        <div className="edit">
          <label>Titre<input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
          <div className="row">
            <label>Prix<input inputMode="decimal" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} /></label>
            <label>Devise<input value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value.toUpperCase() })} /></label>
          </div>
          <label>Catégorie<input value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} placeholder="Vêtements, Électronique…" /></label>
          <label>Photos (une URL par ligne)
            <textarea rows={3} value={draft.photos.join('\n')} onChange={(e) => setDraft({ ...draft, photos: e.target.value.split('\n') })} />
          </label>
          <div className="actions">
            <button onClick={save}>Enregistrer</button>
            <button className="ghost" onClick={() => { setDraft(item); setEditing(false) }}>Annuler</button>
          </div>
        </div>
      ) : (
        <div className="info">
          <a href={item.url} target="_blank" rel="noreferrer" className="title">{item.title}</a>
          <div className="meta">
            <span className="price">{formatPrice(item.price, item.currency)}</span>
            {item.category && <span className="tag">{item.category}</span>}
          </div>
          <div className="site">{item.site}</div>
          <div className="actions">
            <button className="ghost" onClick={() => onUpdate({ ...item, bought: !item.bought })}>
              {item.bought ? '↺ À acheter' : '✓ Acheté'}
            </button>
            <button className="ghost" onClick={() => { setDraft(item); setEditing(true) }}>Modifier</button>
            <button className="danger" onClick={() => confirm('Supprimer cet article ?') && onDelete(item.id)}>Supprimer</button>
          </div>
        </div>
      )}
    </li>
  )
}

export default function App() {
  const [items, setItems] = useState(loadItems)
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('Tous')

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items])

  const addItem = async (e) => {
    e.preventDefault()
    setError('')
    let clean
    try {
      clean = new URL(url.trim()).toString()
    } catch {
      setError('Lien invalide. Collez une adresse complète (https://…).')
      return
    }
    setLoading(true)
    let meta
    try {
      meta = await fetchMetadata(clean)
    } catch {
      meta = { title: clean, image: '', price: '', currency: 'EUR', site: new URL(clean).hostname }
      setError("Impossible de lire la page automatiquement : complétez l'article avec « Modifier ».")
    }
    setItems((prev) => [
      {
        id: crypto.randomUUID(),
        url: clean,
        title: meta.title,
        price: meta.price,
        currency: meta.currency,
        site: meta.site,
        photos: meta.image ? [meta.image] : [],
        category: '',
        bought: false,
        addedAt: Date.now(),
      },
      ...prev,
    ])
    setUrl('')
    setLoading(false)
  }

  const updateItem = (updated) => setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)))
  const deleteItem = (id) => setItems((prev) => prev.filter((i) => i.id !== id))

  const categories = ['Tous', ...new Set(items.map((i) => i.category).filter(Boolean))]
  const shown = filter === 'Tous' ? items : items.filter((i) => i.category === filter)
  const total = shown
    .filter((i) => !i.bought)
    .reduce((sum, i) => sum + (Number(String(i.price).replace(',', '.')) || 0), 0)

  return (
    <main>
      <header>
        <h1>Wishlist</h1>
        <p>Collez le lien d'un article pour l'ajouter à votre liste.</p>
      </header>

      <form onSubmit={addItem} className="add">
        <input
          type="url"
          placeholder="https://boutique.com/produit…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          required
        />
        <button disabled={loading}>{loading ? 'Ajout…' : 'Ajouter'}</button>
      </form>
      {error && <p className="error">{error}</p>}

      {items.length > 0 && (
        <div className="toolbar">
          <div className="filters">
            {categories.map((c) => (
              <button key={c} className={c === filter ? 'active' : 'ghost'} onClick={() => setFilter(c)}>{c}</button>
            ))}
          </div>
          <div className="total">Reste à acheter : <strong>{formatPrice(total || '0', 'EUR')}</strong></div>
        </div>
      )}

      {shown.length === 0 ? (
        <p className="empty">Aucun article pour l'instant.</p>
      ) : (
        <ul className="grid">
          {shown.map((item) => (
            <ItemCard key={item.id} item={item} onUpdate={updateItem} onDelete={deleteItem} />
          ))}
        </ul>
      )}
    </main>
  )
}
