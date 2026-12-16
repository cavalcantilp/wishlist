import { useCallback, useEffect, useState } from 'react'
import { useLanguage } from '../../i18n'
import { inviteLink, useSocial } from '../../state/SocialContext'
import { CroppedImage } from '../ProductImage'
import { GiftIcon, Icon, formatPrice, toNumber } from '../shared'
import { Avatar, displayName } from './Avatar'

const ShareIcon = (p) => <Icon {...p} d={<><path d="M12 15V3" /><path d="m7 8 5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></>} />
const SearchIcon = (p) => <Icon {...p} d={<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>} />

function Person({ profile, children, onClick }) {
  const body = (
    <>
      <Avatar profile={profile} />
      <span className="flex min-w-0 flex-1 flex-col text-left">
        <span className="truncate text-[15px] font-semibold text-ink">{displayName(profile)}</span>
        <span className="truncate text-sm text-muted">@{profile.username}</span>
      </span>
    </>
  )
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-line/60 bg-surface p-3">
      {onClick ? (
        <button onClick={onClick} className="flex min-w-0 flex-1 items-center gap-3">
          {body}
        </button>
      ) : (
        body
      )}
      {children}
    </li>
  )
}

const small = 'h-9 shrink-0 rounded-lg px-3 text-sm font-medium'

function Section({ title, children }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="m-0 text-xs font-semibold uppercase tracking-wider text-muted">{title}</h2>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">{children}</ul>
    </section>
  )
}

/** Un cadeau que j'offre : l'article, pour qui, son prix ; toucher ouvre la liste de l'ami sur cet article. */
function GiftRow({ gift, friend, onOpen, onCancel }) {
  const { t } = useLanguage()
  const { item } = gift
  const name = friend ? displayName(friend.profile) || `@${friend.profile.username}` : t('aFriend')
  const thumb = item && [item.cover, ...(item.photos ?? [])].find((src) => src && item.photos?.includes(src))
  const title = item?.title || item?.site || t('anItem')
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-line/60 bg-surface p-3">
      <button onClick={onOpen} disabled={!item || !friend} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-photo text-gold">
          {thumb ? <CroppedImage src={thumb} crop={item.crops?.[thumb]} width={200} alt="" /> : <GiftIcon className="size-6" />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] font-semibold text-ink">{title}</span>
          <span className="truncate text-sm text-muted">
            {t('giftFor', name)}
            {item && ` · ${formatPrice(item.price, item.currency)}`}
          </span>
          {item?.bought && <span className="text-xs text-gold">{t('giftBoughtByOwner', name)}</span>}
          {!item && <span className="text-xs text-muted">{t('giftUnavailable')}</span>}
        </span>
      </button>
      <button
        onClick={() => confirm(`${t('cancelGift')} — ${title}`) && onCancel()}
        aria-label={`${t('cancelGift')} — ${title}`}
        className="h-9 shrink-0 rounded-lg border border-line px-3 text-sm text-muted"
      >
        ✕
      </button>
    </li>
  )
}

export function FriendsScreen({ onOpenFriend }) {
  const { profile, friends, incoming, outgoing, requestFriend, acceptFriend, removeLink, search, invite, clearInvite, refresh, myGifts, toggleGift } = useSocial()
  const [gifts, setGifts] = useState([])
  const loadGifts = useCallback(async () => setGifts(await myGifts()), [myGifts])
  const { t } = useLanguage()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [message, setMessage] = useState('')

  useEffect(() => {
    void refresh()
    const start = setTimeout(() => void loadGifts(), 0)
    return () => clearTimeout(start)
  }, [refresh, loadGifts])
  const giftsTotal = gifts.reduce((sum, g) => sum + (g.item && !g.item.bought ? toNumber(g.item.price) : 0), 0)

  useEffect(() => {
    if (query.trim().length < 2) return
    let alive = true
    const timer = setTimeout(() => void search(query).then((r) => alive && setResults(r)), 250)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [query, search])

  const relation = (userId) =>
    friends.some((f) => f.other === userId) ? 'friend' : outgoing.some((f) => f.other === userId) ? 'sent' : incoming.some((f) => f.other === userId) ? 'received' : null

  const add = async (username) => {
    const { error, status } = await requestFriend(username)
    setMessage(error ?? (status === 'accepted' ? t('nowFriends', username) : t('requestSentTo', username)))
  }

  const share = async () => {
    const url = inviteLink(profile.username)
    const text = t('shareText', profile.username)
    try {
      if (navigator.share) await navigator.share({ title: 'Wishlist', text, url })
      else {
        await navigator.clipboard.writeText(url)
        setMessage(t('inviteCopied'))
      }
    } catch {
      // partage annulé
    }
  }

  const invitePending = invite && invite !== profile?.username && !friends.some((f) => f.profile.username === invite)
  const shownResults = query.trim().length >= 2 ? results : []

  return (
    <div className="flex flex-col gap-6">
      {profile && (
        <div className="flex items-center gap-3 rounded-2xl border border-line/60 bg-surface p-3.5">
          <Avatar profile={profile} size="size-12" />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate font-display text-lg font-bold text-ink">{displayName(profile)}</span>
            <span className="truncate text-sm text-muted">@{profile.username}</span>
          </div>
          <button onClick={() => void share()} className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-gold px-3.5 text-sm font-semibold text-night">
            <ShareIcon className="size-4" />
            {t('invite')}
          </button>
        </div>
      )}

      {invitePending && (
        <div className="flex flex-col gap-2 rounded-2xl border border-gold/60 bg-surface p-3.5">
          <p className="m-0 text-sm text-ink">
            {t('inviteOpened')} <strong>@{invite}</strong>.
          </p>
          <div className="flex gap-2">
            <button
              onClick={async () => {
                await add(invite)
                clearInvite()
              }}
              className={`${small} flex-1 bg-gold text-night`}
            >
              {t('addUser', invite)}
            </button>
            <button onClick={clearInvite} className={`${small} border border-line text-ink`}>
              {t('ignore')}
            </button>
          </div>
        </div>
      )}

      {gifts.length > 0 && (
        <section className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="m-0 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
              <GiftIcon className="size-4 text-gold" />
              {t('myGifts')} ({gifts.length})
            </h2>
            {giftsTotal > 0 && (
              <span className="text-sm text-muted">
                {t('total')} <span className="font-display font-bold text-ink">{formatPrice(giftsTotal, gifts.find((g) => g.item)?.item.currency || 'EUR')}</span>
              </span>
            )}
          </div>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {gifts.map((g) => {
              const friend = friends.find((f) => f.other === g.owner)
              return (
                <GiftRow
                  key={`${g.owner}-${g.itemId}`}
                  gift={g}
                  friend={friend}
                  onOpen={() => onOpenFriend(friend, g.itemId)}
                  onCancel={async () => {
                    setGifts((list) => list.filter((x) => x !== g))
                    await toggleGift(g.owner, g.itemId, true)
                    void loadGifts()
                  }}
                />
              )
            })}
          </ul>
        </section>
      )}

      <div className="flex flex-col gap-2">
        <label className="relative">
          <span className="sr-only">{t('searchUsername')}</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setMessage('')
            }}
            placeholder={t('searchUsername')}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="h-12 w-full rounded-xl border border-line bg-surface pr-3.5 pl-11 text-base text-ink placeholder:text-muted focus:border-gold focus:outline-none"
          />
        </label>
        {message && <p className="m-0 text-sm text-muted">{message}</p>}
        {shownResults.length > 0 && (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {shownResults.map((p) => {
              const rel = relation(p.user_id)
              return (
                <Person key={p.user_id} profile={p}>
                  {rel === 'friend' ? (
                    <span className="text-sm text-muted">{t('friend')}</span>
                  ) : rel === 'sent' ? (
                    <span className="text-sm text-muted">{t('requestSent')}</span>
                  ) : (
                    <button onClick={() => void add(p.username)} className={`${small} bg-gold text-night`}>
                      {rel === 'received' ? t('accept') : t('add')}
                    </button>
                  )}
                </Person>
              )
            })}
          </ul>
        )}
        {query.trim().length >= 2 && shownResults.length === 0 && <p className="m-0 text-sm text-muted">{t('noUsernameMatch')}</p>}
      </div>

      {incoming.length > 0 && (
        <Section title={t('requestsReceived')}>
          {incoming.map((l) => (
            <Person key={l.other} profile={l.profile}>
              <button onClick={() => void acceptFriend(l.other)} className={`${small} bg-gold text-night`}>
                {t('accept')}
              </button>
              <button onClick={() => void removeLink(l.other)} aria-label={t('decline', l.profile.username)} className={`${small} border border-line text-muted`}>
                ✕
              </button>
            </Person>
          ))}
        </Section>
      )}

      <Section title={`${t('myFriends')}${friends.length ? ` (${friends.length})` : ''}`}>
        {friends.length === 0 ? (
          <li className="font-serif text-sm italic text-muted">{t('inviteQuote')}</li>
        ) : (
          friends.map((l) => (
            <Person key={l.other} profile={l.profile} onClick={() => onOpenFriend(l)}>
              <span className="text-xl text-muted" aria-hidden="true">›</span>
            </Person>
          ))
        )}
      </Section>

      {outgoing.length > 0 && (
        <Section title={t('requestsSent')}>
          {outgoing.map((l) => (
            <Person key={l.other} profile={l.profile}>
              <button onClick={() => void removeLink(l.other)} className={`${small} border border-line text-muted`}>
                {t('cancel')}
              </button>
            </Person>
          ))}
        </Section>
      )}
    </div>
  )
}
