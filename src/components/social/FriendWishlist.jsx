import { useCallback, useEffect, useState } from 'react'
import { currentLocale, useLanguage } from '../../i18n'
import { useSocial } from '../../state/SocialContext'
import { CroppedImage } from '../ProductImage'
import { PullToRefresh } from '../PullToRefresh'
import { ChevronIcon, GiftIcon, HeartShape, ImageIcon, LinkIcon, Photos, SORTS, Spec, ThumbIcon, formatPrice, likersText } from '../shared'
import { hasMaterial, isClothing } from '../../lib/categories'
import { VintedIcon, VintedSearch } from '../VintedSearch'
import { Avatar, displayName } from './Avatar'

const FRIEND_SORTS = { ...SORTS, manual: { ...SORTS.manual, label: 'sortFriend' } }

function FriendItem({ item, open, onToggle, likers, liked, onLike, gift, friendName, onGift }) {
  const { t, tc } = useLanguage()
  const thumb = [item.cover, ...(item.photos ?? [])].find((src) => src && item.photos?.includes(src))
  const [vinted, setVinted] = useState(false)
  return (
    <li data-id={item.id} className={`overflow-hidden rounded-2xl border border-line/60 bg-surface ${item.bought && !open ? 'opacity-55' : ''}`}>
      <div className="flex items-center pr-1">
        <button onClick={onToggle} aria-expanded={open} className="flex min-h-[76px] min-w-0 flex-1 items-center gap-3.5 py-3 pl-3.5 text-left active:bg-photo/50">
          <div className="relative flex size-13 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-photo text-muted">
            {thumb ? <CroppedImage key={thumb} src={thumb} crop={item.crops?.[thumb]} width={200} alt="" /> : <ImageIcon className="size-6" />}
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            {item.brand && <span className="truncate text-[11px] font-medium uppercase tracking-wider text-muted">{item.brand}</span>}
            <span className={`truncate text-[15px] font-semibold text-ink ${item.bought ? 'line-through' : ''}`}>{item.title || item.site}</span>
            <span className="flex items-center gap-2 text-sm font-medium text-muted">
              {formatPrice(item.price, item.currency)}
              {item.hearts > 0 && (
                <span className="flex items-center gap-0.5 text-gold" title={t('friendHearts', item.hearts)}>
                  <HeartShape filled className="size-3.5" />
                  {item.hearts > 1 && <span className="text-xs">{item.hearts}</span>}
                </span>
              )}
              {gift?.label && (
                <span className={`flex items-center gap-1 text-xs ${gift.mine ? 'text-gold' : 'text-muted'}`} title={gift.label}>
                  <GiftIcon className="size-4" />
                  <span className="truncate">{gift.mine ? t('giftByYou') : ''}</span>
                </span>
              )}
            </span>
          </div>
        </button>
        <button
          onClick={onLike}
          aria-pressed={liked}
          aria-label={liked ? t('unlike') : t('like')}
          className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-xl px-1 active:scale-95"
        >
          <ThumbIcon filled={liked} className={`size-6 ${liked ? 'text-gold' : 'text-muted'}`} />
          {likers.length > 0 && <span className={`text-xs font-semibold ${liked ? 'text-gold' : 'text-muted'}`}>{likers.length}</span>}
        </button>
        <button onClick={onToggle} aria-label={open ? t('collapse') : t('expand')} className="flex size-11 shrink-0 items-center justify-center">
          <ChevronIcon className={`size-5 text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {open && (
        <div className="flex flex-col gap-3.5 px-3.5 pb-4">
          <Photos photos={item.photos ?? []} cover={item.cover} crops={item.crops} title={item.title} />
          {item.note && <p className="m-0 font-serif text-sm italic leading-relaxed text-ink/90">« {item.note} »</p>}
          <dl className="m-0 flex flex-col gap-1.5 border-y border-line py-2.5">
            <Spec label={t('brand')} value={item.brand} />
            <Spec label={t('category')} value={[item.category, item.subcategory].filter(Boolean).map(tc).join(' › ')} />
            {hasMaterial(item.category) && <Spec label={t('material')} value={item.material} />}
            {hasMaterial(item.category) && <Spec label={t('origin')} value={item.origin} />}
            <Spec label={t('site')} value={item.site} />
            {item.bought && <Spec label={t('status')} value={t('alreadyBought')} />}
          </dl>
          {likers.length > 0 && (
            <p className="m-0 flex items-center gap-1.5 text-sm text-muted">
              <ThumbIcon filled className="size-4 text-gold" />
              {t('likedBy', likersText(likers))}
            </p>
          )}
          {/* Je l'offre : visible des amis seulement, jamais du propriétaire de la liste. */}
          {!item.bought && (
          <div className="flex flex-col gap-1.5">
            {gift?.label && !gift.mine ? (
              <p className="m-0 flex h-11 items-center justify-center gap-2 rounded-xl border border-line text-sm text-muted">
                <GiftIcon className="size-5" />
                {gift.label}
              </p>
            ) : (
              <button
                onClick={onGift}
                aria-pressed={Boolean(gift?.mine)}
                className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-semibold ${gift?.mine ? 'border-gold bg-gold text-night' : 'border-gold text-gold'}`}
              >
                <GiftIcon className="size-5" />
                {gift?.mine ? `${t('giftByYou')} · ${t('cancelGift')}` : t('giveIt')}
              </button>
            )}
            {gift?.error ? (
              <p className="m-0 text-center text-xs text-red-300">{gift.error}</p>
            ) : (
              <p className="m-0 text-center text-xs text-muted">{t('giftSecret', friendName)}</p>
            )}
          </div>
          )}
          {isClothing(item.category) && thumb && (
            <button
              onClick={() => setVinted(true)}
              className="flex h-11 items-center justify-center gap-2 rounded-xl border border-line text-sm font-medium text-ink"
            >
              <VintedIcon className="size-5 text-gold" />
              {t('vintedSearch')}
            </button>
          )}
          {vinted && <VintedSearch photo={thumb} title={item.title} onClose={() => setVinted(false)} />}
          {item.url && (
            <a href={item.url} target="_blank" rel="noreferrer" className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-line text-sm font-medium text-ink">
              <LinkIcon className="size-4" />
              {t('seeItem')}
            </a>
          )}
        </div>
      )}
    </li>
  )
}

/** Liste d'un ami, en lecture seule, avec les « J'aime ». */
export function FriendWishlist({ link, onBack }) {
  const { me, profile, friends, friendList, toggleLike, toggleGift, removeLink, refresh } = useSocial()
  const { t, tc } = useLanguage()
  const friend = link.profile
  const [state, setState] = useState({ loading: true, error: '', items: [], likes: [], gifts: [] })
  const [giftError, setGiftError] = useState(null) // { itemId, text }
  // Ouvert depuis « Les cadeaux que j'offre » : l'article concerné est déplié.
  const [openId, setOpenId] = useState(link.openItemId ?? null)
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState('manual')

  const load = useCallback(async () => {
    try {
      const { items, likes, gifts } = await friendList(link.other)
      setState({ loading: false, error: '', items, likes, gifts })
      if (link.openItemId) {
        setTimeout(() => document.querySelector(`li[data-id="${CSS.escape(link.openItemId)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50)
      }
    } catch (error) {
      setState((s) => ({ ...s, loading: false, error: error.message }))
    }
  }, [friendList, link.other, link.openItemId])

  useEffect(() => {
    const start = setTimeout(() => void load(), 0)
    return () => clearTimeout(start)
  }, [load])

  const likersOf = (itemId) =>
    state.likes
      .filter((l) => l.item_id === itemId)
      .map((l) =>
        l.liker === me
          ? { ...profile, display_name: t('you') }
          : (friends.find((f) => f.other === l.liker)?.profile ?? { username: '?', display_name: t('aFriend') }),
      )

  const like = async (itemId) => {
    const liked = state.likes.some((l) => l.item_id === itemId && l.liker === me)
    // Affichage immédiat, puis annulé si le serveur refuse.
    const before = state.likes
    setState((s) => ({
      ...s,
      likes: liked ? s.likes.filter((l) => !(l.item_id === itemId && l.liker === me)) : [...s.likes, { item_id: itemId, liker: me }],
    }))
    if (!(await toggleLike(link.other, itemId, liked))) setState((s) => ({ ...s, likes: before }))
  }

  const giftOf = (itemId) => {
    const g = state.gifts.find((x) => x.item_id === itemId)
    const error = giftError?.itemId === itemId ? giftError.text : ''
    if (!g) return error ? { error } : null
    if (g.giver === me) return { mine: true, label: t('giftByYou'), error }
    const giver = friends.find((f) => f.other === g.giver)?.profile
    return { mine: false, label: giver ? t('giftBy', displayName(giver) || `@${giver.username}`) : t('giftByFriend'), error }
  }

  const gift = async (itemId) => {
    const mine = state.gifts.some((g) => g.item_id === itemId && g.giver === me)
    const before = state.gifts
    setGiftError(null)
    setState((s) => ({ ...s, gifts: mine ? s.gifts.filter((g) => g.item_id !== itemId) : [...s.gifts, { item_id: itemId, giver: me }] }))
    const { ok, taken } = await toggleGift(link.other, itemId, mine, state.items.find((i) => i.id === itemId)?.title)
    if (ok) return
    // Refusé (un autre ami vient de le réserver, ou réseau) : on revient à l'état du serveur.
    setState((s) => ({ ...s, gifts: before }))
    if (taken) setGiftError({ itemId, text: t('giftTaken') })
    void load()
  }

  const categories = [...new Set(state.items.map((i) => i.category).filter(Boolean))].sort((a, b) => tc(a).localeCompare(tc(b), currentLocale()))
  const active = categories.includes(filter) ? filter : ''
  const shown = state.items.filter((i) => !active || i.category === active).slice().sort(FRIEND_SORTS[sort].compare)

  return (
    <div className="flex flex-col gap-4">
      {/* Tirer vers le bas : sa liste est relue, on reste dessus. */}
      <PullToRefresh onRefresh={() => Promise.all([load(), refresh()])} />
      <div className="flex items-center gap-3">
        <button onClick={onBack} aria-label={t('backToFriends')} className="-ml-2 flex size-11 items-center justify-center text-muted">
          <ChevronIcon className="size-6 rotate-90" />
        </button>
        <Avatar profile={friend} size="size-12" />
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="m-0 truncate font-display text-lg font-bold text-ink">{displayName(friend)}</h2>
          <span className="truncate text-sm text-muted">
            @{friend.username}
            {!state.loading && ` · ${t('wishesCount', state.items.length)}`}
          </span>
        </div>
      </div>

      {categories.length > 0 && (
        <div className="flex flex-col gap-2.5">
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {['', ...categories].map((c) => (
              <button
                key={c || 'all'}
                onClick={() => setFilter(c)}
                aria-pressed={c === active}
                className={`flex h-9 shrink-0 items-center rounded-full border px-3.5 text-sm ${c === active ? 'border-gold bg-gold font-semibold text-night' : 'border-line bg-surface text-ink'}`}
              >
                {c ? tc(c) : t('all')}
              </button>
            ))}
          </div>
          <label className="flex items-center justify-end gap-2 text-sm text-muted">
            {t('sortBy')}
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="h-9 rounded-lg border border-line bg-surface px-2 text-sm text-ink focus:border-gold focus:outline-none">
              {Object.entries(FRIEND_SORTS).map(([key, { label }]) => (
                <option key={key} value={key}>
                  {t(label)}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {state.loading ? (
        <p className="m-0 mt-10 text-center font-serif text-sm italic text-muted">{t('loadingWishes')}</p>
      ) : state.error ? (
        <p className="m-0 mt-10 text-center text-sm text-muted">{state.error}</p>
      ) : shown.length === 0 ? (
        <p className="m-0 mt-10 text-center font-serif text-sm italic text-muted">{t('friendListEmpty')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {shown.map((item) => (
            <FriendItem
              key={item.id}
              item={item}
              open={openId === item.id}
              onToggle={() => setOpenId(openId === item.id ? null : item.id)}
              likers={likersOf(item.id)}
              liked={state.likes.some((l) => l.item_id === item.id && l.liker === me)}
              onLike={() => void like(item.id)}
              gift={giftOf(item.id)}
              friendName={displayName(friend)}
              onGift={() => void gift(item.id)}
            />
          ))}
        </ul>
      )}

      <button
        onClick={async () => {
          if (!confirm(t('confirmRemoveFriend', friend.username))) return
          await removeLink(link.other)
          onBack()
        }}
        className="mt-4 h-10 self-center px-4 text-sm text-muted underline-offset-4 active:underline"
      >
        {t('removeFriend')}
      </button>
    </div>
  )
}
