import { useEffect, useState } from 'react'
import { inviteLink, useSocial } from '../../state/SocialContext'
import { Icon } from '../shared'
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

export function FriendsScreen({ onOpenFriend }) {
  const { profile, friends, incoming, outgoing, requestFriend, acceptFriend, removeLink, search, invite, clearInvite, refresh } = useSocial()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [message, setMessage] = useState('')

  useEffect(() => {
    void refresh()
  }, [refresh])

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
    setMessage(error ?? (status === 'accepted' ? `Vous êtes maintenant amis avec @${username}.` : `Demande envoyée à @${username}.`))
  }

  const share = async () => {
    const url = inviteLink(profile.username)
    const text = `Ajoute-moi sur Wishlist : @${profile.username}`
    try {
      if (navigator.share) await navigator.share({ title: 'Wishlist', text, url })
      else {
        await navigator.clipboard.writeText(url)
        setMessage('Lien d’invitation copié.')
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
            Inviter
          </button>
        </div>
      )}

      {invitePending && (
        <div className="flex flex-col gap-2 rounded-2xl border border-gold/60 bg-surface p-3.5">
          <p className="m-0 text-sm text-ink">
            Vous avez ouvert le lien d'invitation de <strong>@{invite}</strong>.
          </p>
          <div className="flex gap-2">
            <button
              onClick={async () => {
                await add(invite)
                clearInvite()
              }}
              className={`${small} flex-1 bg-gold text-night`}
            >
              Ajouter @{invite}
            </button>
            <button onClick={clearInvite} className={`${small} border border-line text-ink`}>
              Ignorer
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <label className="relative">
          <span className="sr-only">Rechercher un pseudo</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setMessage('')
            }}
            placeholder="Rechercher un pseudo…"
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
                    <span className="text-sm text-muted">Ami</span>
                  ) : rel === 'sent' ? (
                    <span className="text-sm text-muted">Demande envoyée</span>
                  ) : (
                    <button onClick={() => void add(p.username)} className={`${small} bg-gold text-night`}>
                      {rel === 'received' ? 'Accepter' : 'Ajouter'}
                    </button>
                  )}
                </Person>
              )
            })}
          </ul>
        )}
        {query.trim().length >= 2 && shownResults.length === 0 && <p className="m-0 text-sm text-muted">Aucun pseudo ne commence ainsi.</p>}
      </div>

      {incoming.length > 0 && (
        <Section title="Demandes reçues">
          {incoming.map((l) => (
            <Person key={l.other} profile={l.profile}>
              <button onClick={() => void acceptFriend(l.other)} className={`${small} bg-gold text-night`}>
                Accepter
              </button>
              <button onClick={() => void removeLink(l.other)} aria-label={`Refuser @${l.profile.username}`} className={`${small} border border-line text-muted`}>
                ✕
              </button>
            </Person>
          ))}
        </Section>
      )}

      <Section title={`Mes amis${friends.length ? ` (${friends.length})` : ''}`}>
        {friends.length === 0 ? (
          <li className="font-serif text-sm italic text-muted">« Invitez vos proches pour découvrir leurs envies. »</li>
        ) : (
          friends.map((l) => (
            <Person key={l.other} profile={l.profile} onClick={() => onOpenFriend(l)}>
              <span className="text-xl text-muted" aria-hidden="true">›</span>
            </Person>
          ))
        )}
      </Section>

      {outgoing.length > 0 && (
        <Section title="Demandes envoyées">
          {outgoing.map((l) => (
            <Person key={l.other} profile={l.profile}>
              <button onClick={() => void removeLink(l.other)} className={`${small} border border-line text-muted`}>
                Annuler
              </button>
            </Person>
          ))}
        </Section>
      )}
    </div>
  )
}
