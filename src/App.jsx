import { useEffect, useRef, useState } from 'react'
import { Brand } from './components/Brand'
import { CropEditor } from './components/CropEditor'
import { CroppedImage } from './components/ProductImage'
import { readMaterial, readOrigin } from './lib/pageText'
import { readProductData } from './lib/productData'
import { useAuth } from './state/AuthContext'
import { EMPTY_ITEM, useData } from './state/DataContext'
import { DEFAULT_CATEGORIES, guessCategory, subcategoriesOf } from './lib/categories'
import { imageList, isImageUrl } from './lib/images'
import { productImages } from './lib/pageImages'
import { supabase } from './lib/supabase'
import { useSync } from './state/SyncContext'
import { useSocial } from './state/SocialContext'
import { Avatar } from './components/social/Avatar'
import { FriendsScreen } from './components/social/FriendsScreen'
import { FriendWishlist } from './components/social/FriendWishlist'
import { ProfileForm } from './components/social/ProfileSetup'
import {
  EyeIcon,
  EyeOffIcon,
  ThumbIcon,
  likersText,
  ChevronIcon,
  CropIcon,
  GripIcon,
  HeartShape,
  Icon,
  ImageIcon,
  LinkIcon,
  Photos,
  PlusIcon,
  SORTS,
  Spec,
  UserIcon,
  formatPrice,
  toNumber,
} from './components/shared'

const NEW_CATEGORY = '__new__'

const ListIcon = (p) => <Icon {...p} d={<><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></>} />
const FriendsIcon = (p) => (
  <Icon {...p} d={<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.8.7 3 2.4 3.5 5.2" /></>} />
)

const MAX_HEARTS = 3
const FAVORITES = '__favorites__'

// Lit titre, marque, prix, photos, provenance et matière d'une page via l'API publique Microlink
// (compatible CORS) : balises og:/product:, données produit structurées (JSON-LD) et texte descriptif.
const DESCRIPTION_SELECTOR = [
  '[itemprop="description"]',
  '.woocommerce-product-details__short-description',
  '.product-details',
  '.product-description',
  '.product__description',
  '.product-info',
  '[class*="product-info"]',
  '.description',
  '#description',
].join(', ')

const GALLERY_SELECTOR = [
  '.woocommerce-product-gallery img',
  '[class*="product-gallery"] img',
  '[class*="product__media"] img',
  '[class*="product-image"] img',
  '[class*="gallery"] img',
  '[class*="carousel"] img',
  '.swiper-slide img',
].join(', ')

// Liens vers les photos en grand (visionneuses type « swipebox », « fancybox », galerie WooCommerce).
const ZOOM_LINK_SELECTOR = [
  '[class*="gallery"] a[href]',
  'a.swipebox',
  'a[data-fancybox]',
  'a[data-lightbox]',
  'a[data-zoom-image]',
].join(', ')

/** mode : « full » = code complet de la page ; « extended » = sélecteurs ciblés ; « basic » = balises seules. */
async function callMicrolink(url, mode) {
  const api = new URL('https://api.microlink.io/')
  api.searchParams.set('url', url)
  const rule = (key, prop, selector, attr) => {
    api.searchParams.set(`data.${key}.${prop}`, selector)
    api.searchParams.set(`data.${key}.attr`, attr)
  }
  rule('price', 'selector', 'meta[property$="price:amount"]', 'content')
  rule('currency', 'selector', 'meta[property$="price:currency"]', 'content')
  rule('brand', 'selector', 'meta[property$="brand"]', 'content')
  if (mode === 'full') rule('html', 'selector', 'html', 'html')
  if (mode === 'extended') {
    rule('ldjson', 'selectorAll', 'script[type="application/ld+json"]', 'html')
    rule('ogimages', 'selectorAll', 'meta[property="og:image"]', 'content')
    rule('gallery', 'selectorAll', GALLERY_SELECTOR, 'src')
    rule('zoom', 'selectorAll', ZOOM_LINK_SELECTOR, 'href')
    rule('large', 'selectorAll', '[data-large_image]', 'data-large_image')
    rule('details', 'selector', DESCRIPTION_SELECTOR, 'text')
  }
  const res = await fetch(api, { signal: AbortSignal.timeout(25000) })
  const json = await res.json()
  if (json.status !== 'success') throw new Error(json.message || 'Échec de la récupération')
  if (mode === 'full' && !json.data?.html) throw new Error('Code de la page absent')
  return json.data
}

const asList = (value) => [].concat(value ?? []).flat()


/** Ce qu'on tire du code complet de la page : données produit, og:image, texte de description. */
function readPage(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const all = (selector, read) => [...doc.querySelectorAll(selector)].map(read).filter(Boolean)
  const ldjson = all('script[type="application/ld+json"]', (el) => el.textContent)
  // Sans mise en page, textContent colle les lignes (« EuropeTaille ») : on remet un retour à la ligne après chaque bloc.
  for (const el of doc.querySelectorAll('br, p, li, div, dt, dd, tr, h1, h2, h3, h4, h5, h6')) el.append('\n')
  const clean = (text) => text.replace(/[^\S\n]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim()
  const meta = (...names) =>
    names.map((n) => doc.querySelector(`meta[property="${n}"], meta[name="${n}"], meta[itemprop="${n}"]`)?.getAttribute('content')).find(Boolean) || ''
  return {
    title: meta('og:title', 'twitter:title') || doc.title.trim(),
    description: meta('og:description', 'description', 'twitter:description'),
    publisher: meta('og:site_name', 'application-name'),
    price: meta('product:price:amount', 'og:price:amount', 'price'),
    currency: meta('product:price:currency', 'og:price:currency', 'priceCurrency'),
    brand: meta('product:brand', 'og:brand', 'brand'),
    ldjson,
    ogimages: all('meta[property="og:image"], meta[name="twitter:image"]', (el) => el.getAttribute('content')),
    details: all(DESCRIPTION_SELECTOR, (el) => clean(el.textContent)).slice(0, 3),
  }
}

/** Code de la page lu par notre propre fonction Supabase (« wishlist-page »). */
async function fetchOwnPage(url) {
  const { data, error } = await supabase.functions.invoke('wishlist-page', { body: { url } })
  if (error || !data?.html) throw error ?? new Error(data?.error || 'Page vide')
  return data.html
}

/** Lecture par Microlink, du plus complet au plus simple : si un niveau est refusé ou trop lent, on passe au suivant. */
async function fetchMicrolink(url) {
  for (const mode of ['full', 'extended', 'basic']) {
    try {
      return await callMicrolink(url, mode)
    } catch (error) {
      if (mode === 'basic') throw error
    }
  }
}

async function fetchMetadata(url) {
  // 1. Notre lecteur (rapide, fiable) ; 2. Microlink en complément si la page n'a pas tout livré
  //    (site qui nous bloque, ou page construite par JavaScript que seul un vrai navigateur affiche).
  let own = null
  try {
    const html = await fetchOwnPage(url)
    own = summarize({ html, ...readPage(html) }, url)
  } catch {
    // on passe à Microlink
  }
  if (own && own.title && own.price && own.photos.length >= 2) return own
  try {
    const other = summarize(await fetchMicrolink(url), url)
    return own ? combine(own, other) : other
  } catch (error) {
    if (own) return own
    throw error
  }
}

/** Réunit deux lectures : la première garde la priorité, la seconde comble les trous et ajoute ses photos. */
function combine(first, second) {
  const result = { ...first }
  for (const [key, value] of Object.entries(second)) if (!result[key] && value) result[key] = value
  if (!first.price && second.price) result.currency = second.currency
  result.photos = imageList(first.photos, second.photos)
  result.clues = { ...second.clues, ...Object.fromEntries(Object.entries(first.clues).filter(([, v]) => v)) }
  return result
}

function summarize(d, url) {
  if (d.html && !d.ldjson) {
    // Code complet renvoyé par Microlink : ce qu'il n'a pas trouvé lui-même est lu dans la page.
    for (const [key, value] of Object.entries(readPage(d.html))) if (d[key] == null || d[key] === '') d[key] = value
  }
  const product = readProductData(d.ldjson, url)
  const texts = [asList(d.details).join(' '), d.description ?? ''].filter(Boolean)
  const fromText = (read) => texts.map(read).find(Boolean) || ''
  return {
    title: d.title || product.title || '',
    // À défaut de marque déclarée, le nom du site (souvent la marque pour une boutique en propre).
    brand: product.brand || d.brand || d.publisher || '',
    price: product.price || (d.price ? String(d.price) : ''),
    currency: (product.price && product.currency) || d.currency || 'EUR',
    material: product.material || fromText(readMaterial),
    origin: product.origin || fromText(readOrigin),
    site: new URL(url).hostname.replace(/^www\./, ''),
    photos: d.html
      ? productImages(d.html, url, { main: [...asList(product.photos), ...asList(d.ogimages), d.image?.url], title: d.title || product.title })
      : imageList(product.photos, d.ogimages, asList(d.zoom).filter(isImageUrl), d.large, d.gallery, d.image),
    // Textes qui servent à deviner catégorie et sous-catégorie (non enregistrés avec l'article).
    clues: { title: d.title || product.title || '', url, breadcrumb: product.category || '', description: texts.join(' ') },
  }
}

/** Complète un article avec une nouvelle lecture de sa page, sans écraser ce qui est déjà rempli. */
function mergeFetched(item, fetched) {
  const merged = { ...item, photos: imageList(item.photos, fetched.photos) }
  for (const key of ['title', 'brand', 'material', 'origin']) {
    if (!merged[key] && fetched[key]) merged[key] = fetched[key]
  }
  if (!merged.price && fetched.price) {
    merged.price = fetched.price
    merged.currency = fetched.currency
  }
  return merged
}

/* ---------- Icônes ---------- */

// Coup de cœur de 0 à 3 : un seul cœur doré, le niveau en chiffre à côté.
// Un toucher augmente le niveau, puis revient à zéro après 3.
function Hearts({ count, onChange }) {
  const label = count ? `Coup de cœur : ${count} sur ${MAX_HEARTS}` : 'Ajouter aux favoris'
  return (
    <button
      onClick={() => onChange((count + 1) % (MAX_HEARTS + 1))}
      aria-label={label}
      title={label}
      className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-0.5 rounded-xl px-1 active:scale-95"
    >
      <HeartShape filled={count > 0} className={`size-6 ${count > 0 ? 'text-gold' : 'text-muted'}`} />
      {count > 1 && <span className="w-2 text-xs font-semibold text-gold">{count}</span>}
    </button>
  )
}

/* ---------- Composants ---------- */

function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted">
      {label}
      {children}
    </label>
  )
}

const inputClass =
  'h-11 w-full min-w-0 rounded-xl border border-line bg-night px-3 text-base text-ink placeholder:text-muted/70 focus:border-gold focus:outline-none'

function EditForm({ item, onSave, onCancel }) {
  const [draft, setDraft] = useState({ ...item, photosText: item.photos.join('\n') })
  const set = (key) => (e) => setDraft({ ...draft, [key]: e.target.value })

  const save = (e) => {
    e.preventDefault()
    const { photosText, ...rest } = draft
    onSave({ ...rest, photos: photosText.split('\n').map((s) => s.trim()).filter(Boolean) })
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <Field label="Titre"><input className={inputClass} value={draft.title} onChange={set('title')} /></Field>
      <Field label="Lien de l'article"><input type="url" inputMode="url" className={inputClass} value={draft.url} onChange={set('url')} /></Field>
      <Field label="Marque"><input className={inputClass} value={draft.brand} onChange={set('brand')} /></Field>
      <div className="grid grid-cols-[2fr_1fr] gap-2">
        <Field label="Prix"><input className={inputClass} inputMode="decimal" value={draft.price} onChange={set('price')} /></Field>
        <Field label="Devise"><input className={inputClass} value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value.toUpperCase() })} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Catégorie">
          <input className={inputClass} list="categories" value={draft.category} onChange={set('category')} placeholder="Vêtements…" />
        </Field>
        <Field label="Sous-catégorie">
          <input className={inputClass} list="edit-subcategories" value={draft.subcategory ?? ''} onChange={set('subcategory')} placeholder="Pantalon…" />
          <datalist id="edit-subcategories">
            {subcategoriesOf(draft.category).map((s) => <option key={s} value={s} />)}
          </datalist>
        </Field>
      </div>
      <Field label="Matière (vêtements)"><input className={inputClass} value={draft.material} onChange={set('material')} placeholder="100 % coton…" /></Field>
      <Field label="Provenance"><input className={inputClass} value={draft.origin} onChange={set('origin')} placeholder="Portugal, Italie…" /></Field>
      <Field label="Note personnelle">
        <textarea rows={2} className={`${inputClass} h-auto py-2`} value={draft.note} onChange={set('note')} placeholder="Taille, couleur, occasion…" />
      </Field>
      <Field label="Photos (une adresse d'image par ligne)">
        <textarea rows={3} className={`${inputClass} h-auto py-2`} value={draft.photosText} onChange={set('photosText')} />
      </Field>
      <div className="flex gap-2">
        <button type="submit" className="h-11 flex-1 rounded-xl bg-gold font-semibold text-night">Enregistrer</button>
        <button type="button" onClick={onCancel} className="h-11 flex-1 rounded-xl border border-line text-ink">Annuler</button>
      </div>
    </form>
  )
}

function ItemRow({ item, open, onToggle, onUpdate, onDelete, drag, likers = [], hiddenFromFriends = false, categoryHidden = false }) {
  const [editing, setEditing] = useState(false)
  const [cropping, setCropping] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshMessage, setRefreshMessage] = useState('')
  // Vignette : la photo choisie, sinon la première qui se charge.
  const [brokenThumbs, setBrokenThumbs] = useState([])
  const thumb = [item.cover, ...item.photos].find((src) => src && item.photos.includes(src) && !brokenThumbs.includes(src))

  const refresh = async () => {
    setRefreshing(true)
    setRefreshMessage('')
    try {
      const merged = mergeFetched(item, await fetchMetadata(item.url))
      const added = merged.photos.filter((src) => !item.photos.includes(src)).length
      onUpdate(merged)
      setRefreshMessage(added > 0 ? `${added} photo${added > 1 ? 's' : ''} ajoutée${added > 1 ? 's' : ''}.` : 'Page relue : rien de nouveau.')
    } catch {
      setRefreshMessage('Page illisible pour le moment.')
    }
    setRefreshing(false)
  }

  return (
    <li
      data-id={item.id}
      style={drag?.style}
      className={`relative overflow-hidden rounded-2xl border bg-surface ${drag?.dragging ? 'z-10 border-gold shadow-2xl shadow-night' : 'border-line/60'} ${item.bought && !open && !drag?.dragging ? 'opacity-55' : ''}`}
    >
      <div className="flex items-center pr-1">
      {drag && (
        <span
          {...drag.handle}
          role="button"
          aria-label="Déplacer l'article (glisser)"
          className="flex h-[76px] w-8 shrink-0 cursor-grab touch-none items-center justify-center self-start text-muted active:text-gold"
        >
          <GripIcon className="size-5" />
        </span>
      )}
      <button
        onClick={onToggle}
        aria-expanded={open}
        className={`flex min-h-[76px] min-w-0 flex-1 items-center gap-3.5 py-3 text-left active:bg-photo/50 ${drag ? 'pl-0' : 'pl-3.5'}`}
      >
        <div className="relative flex size-13 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-photo text-muted">
          {thumb ? (
            <CroppedImage key={thumb} src={thumb} crop={item.crops?.[thumb]} width={200} alt="" onBroken={() => setBrokenThumbs((list) => [...list, thumb])} />
          ) : (
            <ImageIcon className="size-6" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          {item.brand && <span className="truncate text-[11px] font-medium uppercase tracking-wider text-muted">{item.brand}</span>}
          <span className={`truncate text-[15px] font-semibold text-ink ${item.bought ? 'line-through' : ''}`}>{item.title || item.site}</span>
          <span className="flex items-center gap-2 text-sm font-medium text-muted">
            {formatPrice(item.price, item.currency)}
            {likers.length > 0 && (
              <span className="flex items-center gap-0.5 text-gold" title={`Aimé par ${likersText(likers)}`}>
                <ThumbIcon filled className="size-3.5" />
                <span className="text-xs">{likers.length}</span>
              </span>
            )}
            {hiddenFromFriends && <EyeOffIcon className="size-4" />}
          </span>
        </div>
      </button>
      <Hearts count={item.hearts ?? 0} onChange={(hearts) => onUpdate({ ...item, hearts })} />
      <button onClick={onToggle} aria-label={open ? 'Replier' : 'Déplier'} className="flex size-11 shrink-0 items-center justify-center">
        <ChevronIcon className={`size-5 text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      </div>

      {open && (
        <div className="flex flex-col gap-3.5 px-3.5 pb-4">
          {editing ? (
            <EditForm
              item={item}
              onSave={(updated) => { onUpdate(updated); setEditing(false) }}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <>
              <Photos
                photos={item.photos}
                cover={item.cover}
                crops={item.crops}
                title={item.title}
                onChooseCover={(cover) => onUpdate({ ...item, cover })}
                onCrop={(src) => setCropping(src)}
              />
              {cropping && (
                <CropEditor
                  src={cropping}
                  crop={item.crops?.[cropping]}
                  onCancel={() => setCropping(null)}
                  onSave={({ src, ...crop }) => {
                    onUpdate({ ...item, crops: { ...item.crops, [src]: crop } })
                    setCropping(null)
                  }}
                />
              )}
              {item.note && <p className="m-0 font-serif text-sm italic leading-relaxed text-ink/90">« {item.note} »</p>}
              <dl className="m-0 flex flex-col gap-1.5 border-y border-line py-2.5">
                <Spec label="Marque" value={item.brand} />
                <Spec label="Catégorie" value={[item.category, item.subcategory].filter(Boolean).join(' › ')} />
                <Spec label="Matière" value={item.material} />
                <Spec label="Provenance" value={item.origin} />
                <Spec label="Site" value={item.site} />
              </dl>
              {likers.length > 0 && (
                <p className="m-0 flex items-center gap-1.5 text-sm text-muted">
                  <ThumbIcon filled className="size-4 text-gold" />
                  Aimé par {likersText(likers)}
                </p>
              )}
              <button
                onClick={() => onUpdate({ ...item, hidden: !item.hidden })}
                disabled={categoryHidden}
                className="flex h-10 items-center gap-2 self-start rounded-xl px-1 text-sm text-muted disabled:opacity-70"
              >
                {hiddenFromFriends ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4 text-gold" />}
                {categoryHidden
                  ? 'Masqué à mes amis (catégorie masquée)'
                  : item.hidden
                    ? 'Masqué à mes amis — toucher pour le montrer'
                    : 'Visible par mes amis — toucher pour le masquer'}
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => onUpdate({ ...item, bought: !item.bought })}
                  className={`h-11 flex-1 rounded-xl border text-sm font-medium ${item.bought ? 'border-gold bg-gold text-night' : 'border-line text-ink'}`}
                >
                  {item.bought ? '↺ À acheter' : '✓ Acheté'}
                </button>
                <button onClick={() => setEditing(true)} className="h-11 flex-1 rounded-xl border border-line text-sm font-medium text-ink">
                  Modifier
                </button>
                {item.url && (
                  <a href={item.url} target="_blank" rel="noreferrer" className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line text-sm font-medium text-ink">
                    <LinkIcon className="size-4" />
                    Lien
                  </a>
                )}
              </div>
              {item.url && (
                <div className="flex flex-col items-center gap-1">
                  <button
                    onClick={() => void refresh()}
                    disabled={refreshing}
                    className="h-11 w-full rounded-xl border border-line text-sm text-ink disabled:opacity-60"
                  >
                    {refreshing ? 'Lecture de la page…' : 'Relire la page (photos, marque, provenance)'}
                  </button>
                  {refreshMessage && <p className="m-0 text-xs text-muted">{refreshMessage}</p>}
                </div>
              )}
              <button
                onClick={() => confirm('Supprimer cet article ?') && onDelete(item.id)}
                className="h-10 self-center px-4 text-sm text-muted underline-offset-4 active:underline"
              >
                Supprimer
              </button>
            </>
          )}
        </div>
      )}
    </li>
  )
}

const SYNC_LABELS = {
  idle: 'En attente',
  syncing: 'Synchronisation…',
  synced: 'À jour sur tous vos appareils',
  error: 'Échec de la synchronisation',
}

function AccountPanel({ onClose, categories }) {
  const { user, signOut } = useAuth()
  const { status, syncNow } = useSync()
  const { settings, updateSettings } = useData()
  const { profile } = useSocial()
  const [editingProfile, setEditingProfile] = useState(false)
  const toggleCategory = (c) =>
    updateSettings({
      hiddenCategories: settings.hiddenCategories.includes(c) ? settings.hiddenCategories.filter((x) => x !== c) : [...settings.hiddenCategories, c],
    })
  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-night/70" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Mon compte"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-xl flex-col gap-4 overflow-y-auto rounded-t-3xl border-t border-line bg-surface px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-center gap-3">
          {profile && <Avatar profile={profile} size="size-12" />}
          <div className="flex min-w-0 flex-1 flex-col">
            <h2 className="m-0 font-display text-xl font-bold text-ink">Mon compte</h2>
            <p className="m-0 truncate text-sm text-muted">
              {profile ? `@${profile.username} · ` : ''}
              {user?.email}
            </p>
          </div>
        </div>
        {profile &&
          (editingProfile ? (
            <ProfileForm submitLabel="Enregistrer" onDone={() => setEditingProfile(false)} />
          ) : (
            <button onClick={() => setEditingProfile(true)} className="h-10 self-start rounded-xl border border-line px-3.5 text-sm text-ink">
              Changer de pseudo ou de nom
            </button>
          ))}

        <section className="flex flex-col gap-3 border-y border-line py-4">
          <h3 className="m-0 text-xs font-semibold uppercase tracking-wider text-muted">Ce que voient mes amis</h3>
          <p className="m-0 text-sm text-muted">Toute votre liste, sauf vos notes et ce que vous masquez ici ou article par article.</p>
          <label className="flex items-center justify-between gap-3 text-sm text-ink">
            Montrer mes notes personnelles
            <input
              type="checkbox"
              checked={settings.shareNotes}
              onChange={(e) => updateSettings({ shareNotes: e.target.checked })}
              className="size-5 accent-gold"
            />
          </label>
          {categories.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-sm text-ink">Catégories visibles (touchez pour masquer)</span>
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => {
                  const hidden = settings.hiddenCategories.includes(c)
                  return (
                    <button
                      key={c}
                      onClick={() => toggleCategory(c)}
                      aria-pressed={!hidden}
                      className={`flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm ${hidden ? 'border-line text-muted line-through' : 'border-gold text-gold'}`}
                    >
                      {hidden ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
                      {c}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </section>
        <div className="flex items-center gap-2 text-sm">
          <span className={`size-2 rounded-full ${status === 'error' ? 'bg-red-400' : status === 'synced' ? 'bg-gold' : 'bg-muted'}`} />
          <span className="text-ink">{SYNC_LABELS[status]}</span>
        </div>
        <button onClick={() => void syncNow()} className="h-12 rounded-xl border border-line text-ink">
          Synchroniser maintenant
        </button>
        <button
          onClick={() => {
            onClose()
            void signOut()
          }}
          className="h-12 rounded-xl border border-line text-muted"
        >
          Se déconnecter
        </button>
      </div>
    </div>
  )
}

export default function App() {
  const { items, settings, addItem: saveItem, updateItem, deleteItem, moveItem } = useData()
  const { status } = useSync()
  const { myLikes, incoming, invite } = useSocial()
  // Onglets : ma liste / mes amis (un lien d'invitation ouvre directement les amis).
  const [tab, setTab] = useState(() => (invite ? 'friends' : 'list'))
  const [viewingFriend, setViewingFriend] = useState(null)
  const [accountOpen, setAccountOpen] = useState(false)
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [filter, setFilter] = useState('Tous')
  const [openId, setOpenId] = useState(null)
  const [category, setCategory] = useState('')
  const [newCategory, setNewCategory] = useState('')
  const [subcategory, setSubcategory] = useState('')
  const [newSubcategory, setNewSubcategory] = useState('')
  // Ce que l'utilisateur a choisi lui-même n'est jamais écrasé par une suggestion.
  // (refs : les lectures de page se terminent plus tard, elles doivent voir l'état du moment).
  const touched = useRef({ category: false, subcategory: false })
  const categoryRef = useRef(category)
  categoryRef.current = category
  const [subFilter, setSubFilter] = useState('')
  const metaCache = useRef(new Map())

  const cleanUrl = (() => {
    try {
      const parsed = new URL(url.trim())
      return /^https?:$/.test(parsed.protocol) && parsed.hostname.includes('.') ? parsed.toString() : ''
    } catch {
      return ''
    }
  })()

  /** Lecture de la page, partagée entre la pré-lecture au collage et l'ajout. */
  const metadataFor = (link) => {
    if (!metaCache.current.has(link)) {
      const pending = fetchMetadata(link).catch((error) => {
        metaCache.current.delete(link)
        throw error
      })
      metaCache.current.set(link, pending)
    }
    return metaCache.current.get(link)
  }

  const guessFor = (clues) => guessCategory(clues, touched.current.category ? categoryRef.current : '')
  const applyGuess = (guess) => {
    if (!guess.category) return
    if (!touched.current.category) {
      setCategory(guess.category)
      setNewCategory('')
    }
    if (!touched.current.subcategory && guess.category === (touched.current.category ? categoryRef.current : guess.category)) {
      setSubcategory(guess.subcategory)
      setNewSubcategory('')
    }
  }

  // Dès qu'un lien est collé : suggestion immédiate d'après l'adresse, puis affinée d'après la page.
  useEffect(() => {
    if (!cleanUrl) return
    applyGuess(guessFor({ url: cleanUrl }))
    let alive = true
    const timer = setTimeout(() => {
      metadataFor(cleanUrl)
        .then((meta) => alive && applyGuess(guessFor(meta.clues)))
        .catch(() => {})
    }, 400)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [cleanUrl])

  const chooseCategory = (value) => {
    setCategory(value)
    touched.current = { category: true, subcategory: false }
    setSubcategory('')
    setNewSubcategory('')
    // Sous-catégorie suggérée dans la catégorie choisie, si la page a déjà été lue.
    if (cleanUrl && subcategoriesOf(value).length) {
      const suggest = (clues) => {
        if (touched.current.subcategory || categoryRef.current !== value) return
        setSubcategory((current) => current || guessCategory(clues, value).subcategory)
      }
      suggest({ url: cleanUrl })
      metadataFor(cleanUrl).then((meta) => suggest(meta.clues)).catch(() => {})
    }
  }
  const [sort, setSort] = useState(() => {
    const saved = localStorage.getItem('wishlist.sort.v2')
    return SORTS[saved] ? saved : 'manual'
  })
  const [dragging, setDragging] = useState(null)
  const listRef = useRef(null)

  useEffect(() => {
    localStorage.setItem('wishlist.sort.v2', sort)
  }, [sort])

  const addItem = async (e) => {
    e.preventDefault()
    setMessage('')
    let clean
    try {
      clean = new URL(url.trim()).toString()
    } catch {
      setMessage('Lien invalide : collez une adresse complète (https://…).')
      return
    }
    const chosenCategory = (category === NEW_CATEGORY ? newCategory : category).trim()
    if (!chosenCategory) {
      setMessage('Choisissez une catégorie.')
      return
    }
    const chosenSubcategory = (subcategory === NEW_CATEGORY ? newSubcategory : subcategory).trim()
    setLoading(true)
    let meta
    try {
      meta = await metadataFor(clean)
    } catch {
      meta = { site: new URL(clean).hostname.replace(/^www\./, '') }
      setMessage('Page illisible automatiquement : complétez l’article avec « Modifier ».')
    }
    const { clues: _clues, ...fields } = meta
    const item = {
      ...EMPTY_ITEM,
      ...fields,
      category: chosenCategory,
      subcategory: chosenSubcategory,
      id: crypto.randomUUID(),
      url: clean,
      addedAt: Date.now(),
    }
    saveItem(item)
    setOpenId(item.id)
    setUrl('')
    setNewCategory('')
    setSubcategory('')
    setNewSubcategory('')
    touched.current = { category: false, subcategory: false }
    if (category === NEW_CATEGORY) setCategory(chosenCategory)
    setLoading(false)
  }

  const categories = [...new Set(items.map((i) => i.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'))
  const allCategories = [...new Set([...DEFAULT_CATEGORIES, ...categories])]
  const hasFavorites = items.some((i) => i.hearts > 0)
  const activeFilter = categories.includes(filter) || (filter === FAVORITES && hasFavorites) ? filter : 'Tous'
  const subcategoryOptions = (cat) =>
    [...new Set([...subcategoriesOf(cat), ...items.filter((i) => i.category === cat).map((i) => i.subcategory).filter(Boolean)])]
  const subFilters =
    activeFilter === 'Tous' || activeFilter === FAVORITES
      ? []
      : [...new Set(items.filter((i) => i.category === activeFilter).map((i) => i.subcategory).filter(Boolean))].sort((a, b) =>
          a.localeCompare(b, 'fr'),
        )
  const activeSub = subFilters.includes(subFilter) ? subFilter : ''
  const matches = (i) =>
    activeFilter === 'Tous' ||
    (activeFilter === FAVORITES ? i.hearts > 0 : i.category === activeFilter && (!activeSub || i.subcategory === activeSub))
  const addSubcategories = category && category !== NEW_CATEGORY ? subcategoryOptions(category) : []
  const shown = items.filter(matches).slice().sort(SORTS[sort].compare)
  const total = items.filter((i) => !i.bought).reduce((sum, i) => sum + toNumber(i.price), 0)

  /* ---- Glisser-déposer (« Mon ordre ») : on attrape la poignée à gauche d'un article. ---- */
  const GAP = 12
  const startDrag = (id) => (e) => {
    if (e.button > 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const rows = [...listRef.current.querySelectorAll(':scope > li')].map((li) => {
      const r = li.getBoundingClientRect()
      return { id: li.dataset.id, top: r.top + window.scrollY, height: r.height }
    })
    const from = rows.findIndex((r) => r.id === id)
    setDragging({ id, rows, from, to: from, startY: e.clientY + window.scrollY, dy: 0 })
  }
  const moveDrag = (e) => {
    if (!dragging) return
    // Défilement automatique près des bords de l'écran.
    if (e.clientY < 90) window.scrollBy(0, -14)
    else if (e.clientY > window.innerHeight - 90) window.scrollBy(0, 14)
    const dy = e.clientY + window.scrollY - dragging.startY
    const self = dragging.rows[dragging.from]
    const center = self.top + self.height / 2 + dy
    const others = dragging.rows.filter((r) => r.id !== dragging.id)
    const to = others.filter((r) => r.top + r.height / 2 < center).length
    setDragging({ ...dragging, dy, to })
  }
  const endDrag = () => {
    if (!dragging) return
    const { id, rows, from, to } = dragging
    setDragging(null)
    if (to === from) return
    const others = rows.filter((r) => r.id !== id)
    if (to < others.length) moveItem(id, others[to].id, false)
    else moveItem(id, others[others.length - 1].id, true)
  }
  const dragFor = (item, index) => {
    if (sort !== 'manual' || shown.length < 2) return undefined
    const handle = { onPointerDown: startDrag(item.id), onPointerMove: moveDrag, onPointerUp: endDrag, onPointerCancel: endDrag }
    if (!dragging) return { handle }
    const { from, to, dy, rows } = dragging
    if (item.id === dragging.id) return { handle, dragging: true, style: { transform: `translateY(${dy}px)` } }
    const shift = rows[from].height + GAP
    const offset = from < to && index > from && index <= to ? -shift : to <= index && index < from ? shift : 0
    return { handle, style: { transform: `translateY(${offset}px)`, transition: 'transform 150ms ease' } }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col bg-night font-sans text-ink">
      <header className="flex flex-col gap-4 border-b border-line px-5 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
<h1 className="m-0"><Brand /></h1>
          <div className="flex items-center gap-1">
          <div className="text-right text-xs text-muted">
            Reste à acheter
            <div className="font-display text-base font-bold text-ink">{formatPrice(total, 'EUR')}</div>
          </div>
          <button
            onClick={() => setAccountOpen(true)}
            aria-label="Mon compte"
            className="relative -mr-2 flex size-11 items-center justify-center text-muted"
          >
            <UserIcon className="size-6" />
            {status === 'error' && <span className="absolute top-2.5 right-2.5 size-2 rounded-full bg-red-400" />}
          </button>
          </div>
        </div>

        {tab === 'list' && (<>
        <form onSubmit={addItem} className="flex flex-col gap-2">
          <label className="sr-only" htmlFor="url">Lien de l'article</label>
          <input
            id="url"
            type="url"
            inputMode="url"
            placeholder="Coller un lien…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
            className="h-12 min-w-0 rounded-xl border border-line bg-surface px-3.5 text-base text-ink placeholder:text-muted focus:border-gold focus:outline-none"
          />
          <div className="flex gap-2">
            <label className="sr-only" htmlFor="category">Catégorie</label>
            <select
              id="category"
              value={category}
              onChange={(e) => chooseCategory(e.target.value)}
              required
              className={`h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-base focus:border-gold focus:outline-none ${category ? 'text-ink' : 'text-muted'}`}
            >
              <option value="" disabled>Catégorie…</option>
              {allCategories.map((c) => <option key={c} value={c}>{c}</option>)}
              <option value={NEW_CATEGORY}>+ Nouvelle catégorie…</option>
            </select>
            {category === NEW_CATEGORY && (
              <input
                aria-label="Nom de la nouvelle catégorie"
                placeholder="Nom"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                required
                autoFocus
                className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-base text-ink placeholder:text-muted focus:border-gold focus:outline-none"
              />
            )}
            {addSubcategories.length > 0 && (
              <>
                <label className="sr-only" htmlFor="subcategory">Sous-catégorie</label>
                <select
                  id="subcategory"
                  value={subcategory}
                  onChange={(e) => {
                    setSubcategory(e.target.value)
                    touched.current.subcategory = true
                  }}
                  className={`h-12 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-base focus:border-gold focus:outline-none ${subcategory ? 'text-ink' : 'text-muted'}`}
                >
                  <option value="">Type…</option>
                  {addSubcategories.map((c) => <option key={c} value={c}>{c}</option>)}
                  <option value={NEW_CATEGORY}>+ Autre…</option>
                </select>
              </>
            )}
            <button
              disabled={loading}
              aria-label="Ajouter l'article"
              className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-gold text-night disabled:opacity-60"
            >
              {loading ? <span className="size-5 animate-spin rounded-full border-2 border-night border-t-transparent" /> : <PlusIcon className="size-6" />}
            </button>
          </div>
          {subcategory === NEW_CATEGORY && addSubcategories.length > 0 && (
            <input
              aria-label="Nom de la sous-catégorie"
              placeholder="Nom de la sous-catégorie"
              value={newSubcategory}
              onChange={(e) => setNewSubcategory(e.target.value)}
              autoFocus
              className="h-12 min-w-0 rounded-xl border border-line bg-surface px-3 text-base text-ink placeholder:text-muted focus:border-gold focus:outline-none"
            />
          )}
        </form>
        {message && <p className="m-0 text-sm text-muted">{message}</p>}

        {items.length > 0 && (
          <div className="flex flex-col gap-2.5">
            <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
              {['Tous', ...(hasFavorites ? [FAVORITES] : []), ...categories].map((c) => (
                <button
                  key={c}
                  onClick={() => {
                    setFilter(c)
                    setSubFilter('')
                  }}
                  aria-pressed={c === activeFilter}
                  className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm ${c === activeFilter ? 'border-gold bg-gold font-semibold text-night' : 'border-line bg-surface text-ink'}`}
                >
                  {c === FAVORITES ? (
                    <>
                      <HeartShape filled className={`size-4 ${c === activeFilter ? 'text-night' : 'text-gold'}`} />
                      Favoris
                    </>
                  ) : (
                    c
                  )}
                </button>
              ))}
            </div>
            {subFilters.length > 0 && (
              <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
                {['', ...subFilters].map((c) => (
                  <button
                    key={c || 'all'}
                    onClick={() => setSubFilter(c)}
                    aria-pressed={c === activeSub}
                    className={`flex h-8 shrink-0 items-center rounded-full border px-3 text-[13px] ${c === activeSub ? 'border-gold text-gold' : 'border-line text-muted'}`}
                  >
                    {c || 'Toutes'}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center justify-between gap-2 text-sm text-muted">
              <span>{shown.length} article{shown.length > 1 ? 's' : ''}</span>
              <label className="flex items-center gap-2">
                Trier
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="h-9 rounded-lg border border-line bg-surface px-2 text-sm text-ink focus:border-gold focus:outline-none"
                >
                  {Object.entries(SORTS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>
            </div>
          </div>
        )}
        </>)}
      </header>

      <datalist id="categories">
        {allCategories.map((c) => <option key={c} value={c} />)}
      </datalist>

      <main className="flex-1 px-4 pt-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
        {tab === 'friends' ? (
          viewingFriend ? (
            <FriendWishlist key={viewingFriend.other} link={viewingFriend} onBack={() => setViewingFriend(null)} />
          ) : (
            <FriendsScreen onOpenFriend={(link) => { setViewingFriend(link); window.scrollTo(0, 0) }} />
          )
        ) : shown.length === 0 ? (
          <div className="mt-16 flex flex-col items-center gap-2 text-center">
            <p className="m-0 font-display text-xl font-bold text-ink">Aucune envie pour l'instant</p>
            <p className="m-0 font-serif text-sm italic text-muted">« Collez le lien d'un article pour lui trouver sa place. »</p>
          </div>
        ) : (
          <ul ref={listRef} className="m-0 flex list-none flex-col gap-3 p-0">
            {shown.map((item, index) => (
              <ItemRow
                key={item.id}
                item={item}
                open={openId === item.id}
                onToggle={() => setOpenId(openId === item.id ? null : item.id)}
                onUpdate={updateItem}
                onDelete={deleteItem}
                drag={dragFor(item, index)}
                likers={myLikes[item.id] ?? []}
                hiddenFromFriends={item.hidden || settings.hiddenCategories.includes(item.category)}
                categoryHidden={settings.hiddenCategories.includes(item.category)}
              />
            ))}
          </ul>
        )}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-xl border-t border-line bg-night/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        {[
          ['list', 'Ma liste', ListIcon, 0],
          ['friends', 'Amis', FriendsIcon, incoming.length],
        ].map(([key, label, TabIcon, badge]) => (
          <button
            key={key}
            onClick={() => {
              if (key === 'friends' && tab === 'friends') setViewingFriend(null)
              setTab(key)
              window.scrollTo(0, 0)
            }}
            aria-current={tab === key ? 'page' : undefined}
            className={`relative flex h-16 flex-1 flex-col items-center justify-center gap-0.5 text-xs ${tab === key ? 'text-gold' : 'text-muted'}`}
          >
            <TabIcon className="size-6" />
            {label}
            {badge > 0 && (
              <span className="absolute top-2 left-1/2 ml-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[11px] font-bold text-night">
                {badge}
              </span>
            )}
          </button>
        ))}
      </nav>
      {accountOpen && <AccountPanel categories={allCategories} onClose={() => setAccountOpen(false)} />}
    </div>
  )
}
