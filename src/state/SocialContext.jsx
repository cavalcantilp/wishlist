import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { currentLanguage, translate, useLanguage } from '../i18n'
import { disablePush, enablePush, notifyLike, pushSupported, currentSubscription, updatePushLanguage } from '../lib/push'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'

/**
 * Réseau social : mon profil (pseudo), mes amis et demandes, les « J'aime ».
 * Les listes des amis sont lues par la fonction `wishlist_friend_list`, qui n'en renvoie
 * que ce que l'ami accepte de montrer.
 */

const SocialContext = createContext(null)
const INVITE_KEY = 'wishlist.invite'
const AVATARS = 'wishlist-avatars'
const POLL_MS = 60_000

export const USERNAME_PATTERN = /^[a-z0-9_.]{3,20}$/

/** Lien d'invitation : ouvre l'appli et propose d'ajouter ce pseudo. */
export const inviteLink = (username) => `${window.location.origin}${import.meta.env.BASE_URL}?ami=${encodeURIComponent(username)}`

/** Pseudo proposé d'après le nom ou l'e-mail : minuscules, sans accents ni espaces. */
export function suggestUsername(user) {
  const base = (user?.user_metadata?.full_name || user?.email?.split('@')[0] || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_.]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 20)
  return base.length >= 3 ? base : ''
}

// Le lien d'invitation est gardé le temps de se connecter (la connexion Google recharge la page).
function captureInvite() {
  const params = new URLSearchParams(window.location.search)
  const invite = params.get('ami')
  if (invite) {
    localStorage.setItem(INVITE_KEY, invite.toLowerCase())
    params.delete('ami')
    const query = params.toString()
    window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`)
  }
}
captureInvite()

// Messages renvoyés par les fonctions de la base (en français), affichés dans la langue choisie.
const SERVER_ERRORS = {
  'Connexion requise': 'errSignIn',
  "Choisissez d'abord votre pseudo": 'errUsernameFirst',
  'Pseudo introuvable': 'errUnknownUser',
  "C'est votre propre pseudo": 'errOwnUsername',
  'Cette liste est réservée aux amis': 'errFriendsOnly',
}
const errorText = (error) => {
  const message = error?.message?.replace(/^.*?:\s*/, '') || '?'
  return SERVER_ERRORS[message] ? translate(SERVER_ERRORS[message]) : message
}

const readList = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '[]')
  } catch {
    return []
  }
}

/** Les cadeaux que j'offre, avec l'article tel que l'ami le montre. `known` : la liste de l'ami a pu être lue. */
async function loadGiftList(me) {
  const { data: gifts } = await supabase.from('wishlist_gifts').select('owner, item_id, title, created_at').eq('giver', me)
  if (!gifts?.length) return []
  const owners = [...new Set(gifts.map((g) => g.owner))]
  const lists = Object.fromEntries(
    await Promise.all(
      owners.map(async (owner) => {
        const { data } = await supabase.rpc('wishlist_friend_list', { p_friend: owner })
        return [owner, data ? (data.items ?? []) : null]
      }),
    ),
  )
  return gifts
    .map((g) => ({
      owner: g.owner,
      itemId: g.item_id,
      title: g.title,
      at: g.created_at,
      known: lists[g.owner] !== null,
      item: lists[g.owner]?.find((i) => i.id === g.item_id) ?? null,
    }))
    .sort((a, b) => (a.at < b.at ? 1 : -1))
}

export function SocialProvider({ children }) {
  const { user } = useAuth()
  const me = user?.id ?? null
  const [profile, setProfile] = useState(undefined) // undefined : chargement ; null : pas encore de pseudo
  const [profileError, setProfileError] = useState('')
  const [links, setLinks] = useState([]) // amitiés et demandes, avec le profil de l'autre
  const [myLikes, setMyLikes] = useState({}) // { [itemId]: [profils] } sur mes articles
  const [likeEvents, setLikeEvents] = useState([]) // les mêmes « J'aime », du plus récent au plus ancien
  const [giftedMine, setGiftedMine] = useState(() => new Set()) // mes articles que « quelqu'un » offre (sans savoir qui)
  const [giftList, setGiftList] = useState([]) // les cadeaux que j'offre, avec l'état de l'article chez son propriétaire
  const seenKey = `wishlist.notifSeen.${me}`
  const giftSeenKey = `wishlist.giftAlertsSeen.${me}`
  const [giftSeen, setGiftSeen] = useState(() => readList(giftSeenKey))
  const [seenAt, setSeenAt] = useState(() => Number(localStorage.getItem(seenKey)) || 0)
  const [pushOn, setPushOn] = useState(false)
  const { lang } = useLanguage()
  const [invite, setInvite] = useState(() => localStorage.getItem(INVITE_KEY))
  const loadingRef = useRef(false)

  const loadProfile = useCallback(async () => {
    if (!me) return
    const { data, error } = await supabase.from('wishlist_profiles').select('*').eq('user_id', me).maybeSingle()
    if (error) {
      setProfileError(errorText(error))
      setProfile(null)
      return
    }
    setProfileError('')
    setProfile(data ?? null)
  }, [me])

  const refresh = useCallback(async () => {
    if (!me || loadingRef.current) return
    loadingRef.current = true
    try {
      const { data: rows } = await supabase.from('wishlist_friendships').select('*')
      const others = (rows ?? []).map((r) => (r.requester === me ? r.addressee : r.requester))
      const { data: likes } = await supabase.from('wishlist_likes').select('item_id, liker, created_at').eq('owner', me)
      const ids = [...new Set([...others, ...(likes ?? []).map((l) => l.liker)])]
      const { data: profiles } = ids.length
        ? await supabase.from('wishlist_profiles').select('user_id, username, display_name, avatar_url').in('user_id', ids)
        : { data: [] }
      const byId = Object.fromEntries((profiles ?? []).map((p) => [p.user_id, p]))
      setLinks(
        (rows ?? [])
          .map((r) => {
            const other = r.requester === me ? r.addressee : r.requester
            return { ...r, other, profile: byId[other], incoming: r.addressee === me }
          })
          .filter((l) => l.profile),
      )
      const grouped = {}
      for (const l of likes ?? []) (grouped[l.item_id] ??= []).push(byId[l.liker] ?? { user_id: l.liker, username: '?' })
      setMyLikes(grouped)
      const [{ data: gifted }, giftRows] = await Promise.all([supabase.rpc('wishlist_my_gifted_items'), loadGiftList(me)])
      setGiftedMine(new Set(gifted ?? []))
      setGiftList(giftRows)
      setLikeEvents(
        (likes ?? [])
          .map((l) => ({ itemId: l.item_id, at: new Date(l.created_at).getTime(), profile: byId[l.liker] ?? { user_id: l.liker, username: '?' } }))
          .sort((a, b) => b.at - a.at),
      )
    } finally {
      loadingRef.current = false
    }
  }, [me])

  useEffect(() => {
    if (!me) return
    const start = setTimeout(() => {
      void loadProfile()
      void refresh()
    }, 0)
    const onVisible = () => document.visibilityState === 'visible' && void refresh()
    document.addEventListener('visibilitychange', onVisible)
    // Nouveaux « J'aime » : vérifiés chaque minute tant que l'appli est à l'écran.
    const poll = setInterval(() => document.visibilityState === 'visible' && void refresh(), POLL_MS)
    return () => {
      clearTimeout(start)
      clearInterval(poll)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [me, loadProfile, refresh])

  useEffect(() => {
    const start = setTimeout(() => {
      setSeenAt(Number(localStorage.getItem(seenKey)) || 0)
      setGiftSeen(readList(giftSeenKey))
    }, 0)
    return () => clearTimeout(start)
  }, [seenKey, giftSeenKey])

  // Notifications push : état de cet appareil, et langue des messages tenue à jour.
  useEffect(() => {
    if (!me || !pushSupported()) return
    let alive = true
    void currentSubscription().then((sub) => {
      const on = Boolean(sub) && Notification.permission === 'granted'
      if (alive) setPushOn(on)
      if (on) void updatePushLanguage(lang)
    })
    return () => {
      alive = false
    }
  }, [me, lang])

  // Prévenir le donneur : l'article qu'il offre a été acheté, supprimé ou masqué par son propriétaire.
  const giftAlerts = useMemo(
    () =>
      giftList
        .filter((g) => g.known && (!g.item || g.item.bought))
        .map((g) => {
          const kind = g.item ? 'bought' : 'gone'
          return {
            key: `${g.owner}:${g.itemId}:${kind}`,
            kind,
            title: g.item?.title || g.title || '',
            profile: links.find((l) => l.other === g.owner)?.profile ?? { username: '?' },
          }
        }),
    [giftList, links],
  )

  const markSeen = useCallback(() => {
    const now = Date.now()
    localStorage.setItem(seenKey, String(now))
    setSeenAt(now)
    const keys = giftAlerts.map((a) => a.key)
    localStorage.setItem(giftSeenKey, JSON.stringify(keys))
    setGiftSeen(keys)
  }, [seenKey, giftSeenKey, giftAlerts])

  const setPush = useCallback(async (on) => {
    if (on) await enablePush(currentLanguage())
    else await disablePush()
    setPushOn(on)
  }, [])

  const saveProfile = useCallback(
    async ({ username, displayName }) => {
      const clean = username.trim().toLowerCase()
      if (!USERNAME_PATTERN.test(clean)) return translate('usernameRule')
      const row = { user_id: me, username: clean, display_name: displayName.trim().slice(0, 60) }
      // Photo Google à la création du profil ; ensuite on garde celle que l'utilisateur a choisie.
      if (!profile) row.avatar_url = user?.user_metadata?.avatar_url || user?.user_metadata?.picture || null
      const { data, error } = await supabase.from('wishlist_profiles').upsert(row).select().single()
      if (error) return error.code === '23505' ? translate('usernameTaken') : errorText(error)
      setProfile(data)
      return null
    },
    [me, user, profile],
  )

  const setAvatarUrl = useCallback(
    async (avatarUrl) => {
      const { data, error } = await supabase.from('wishlist_profiles').update({ avatar_url: avatarUrl }).eq('user_id', me).select().single()
      if (error) throw error
      setProfile(data)
    },
    [me],
  )

  /** Photo de profil (JPEG carré déjà recadré) : envoyée dans le dossier de l'utilisateur. */
  const uploadAvatar = useCallback(
    async (blob) => {
      const path = `${me}/avatar.jpg`
      const { error } = await supabase.storage.from(AVATARS).upload(path, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '3600' })
      if (error) throw error
      const { publicUrl } = supabase.storage.from(AVATARS).getPublicUrl(path).data
      // Le numéro de version force les téléphones des amis à recharger la nouvelle photo.
      await setAvatarUrl(`${publicUrl}?v=${Date.now()}`)
    },
    [me, setAvatarUrl],
  )

  const removeAvatar = useCallback(async () => {
    await supabase.storage.from(AVATARS).remove([`${me}/avatar.jpg`])
    await setAvatarUrl(null)
  }, [me, setAvatarUrl])

  const requestFriend = useCallback(
    async (username) => {
      const { data, error } = await supabase.rpc('wishlist_request_friend', { p_username: username })
      if (error) return { error: errorText(error) }
      await refresh()
      return { status: data }
    },
    [refresh],
  )

  const acceptFriend = useCallback(
    async (other) => {
      await supabase.rpc('wishlist_accept_friend', { p_requester: other })
      await refresh()
    },
    [refresh],
  )

  const removeLink = useCallback(
    async (other) => {
      await supabase
        .from('wishlist_friendships')
        .delete()
        .or(`and(requester.eq.${me},addressee.eq.${other}),and(requester.eq.${other},addressee.eq.${me})`)
      await refresh()
    },
    [me, refresh],
  )

  const search = useCallback(async (q) => {
    if (q.trim().length < 2) return []
    const { data } = await supabase.rpc('wishlist_search_profiles', { q: q.trim() })
    return data ?? []
  }, [])

  const friendList = useCallback(async (friendId) => {
    const [{ data, error }, { data: likes }, { data: gifts }] = await Promise.all([
      supabase.rpc('wishlist_friend_list', { p_friend: friendId }),
      supabase.from('wishlist_likes').select('item_id, liker').eq('owner', friendId),
      supabase.from('wishlist_gifts').select('item_id, giver').eq('owner', friendId),
    ])
    if (error) throw new Error(errorText(error))
    return { items: data?.items ?? [], likes: likes ?? [], gifts: gifts ?? [] }
  }, [])

  const toggleLike = useCallback(
    async (owner, itemId, liked) => {
      const { error } = liked
        ? await supabase.from('wishlist_likes').delete().match({ owner, item_id: itemId, liker: me })
        : await supabase.from('wishlist_likes').insert({ owner, item_id: itemId })
      if (!error && !liked) void notifyLike(owner, itemId)
      return !error
    },
    [me],
  )

  /** « Je l'offre » : réserver (ou libérer) l'article d'un ami. `taken` : un autre ami l'a réservé juste avant. */
  const toggleGift = useCallback(
    async (owner, itemId, mine, title = null) => {
      const { error } = mine
        ? await supabase.from('wishlist_gifts').delete().match({ owner, item_id: itemId, giver: me })
        : await supabase.from('wishlist_gifts').insert({ owner, item_id: itemId, title: title ? String(title).slice(0, 200) : null })
      return { ok: !error, taken: error?.code === '23505' }
    },
    [me],
  )

  /** Les cadeaux que j'offre, avec l'article tel que l'ami le montre (null s'il n'est plus visible). */
  const myGifts = useCallback(() => loadGiftList(me), [me])

  const clearInvite = useCallback(() => {
    localStorage.removeItem(INVITE_KEY)
    setInvite(null)
  }, [])

  const value = useMemo(() => {
    const friends = links.filter((l) => l.status === 'accepted')
    return {
      me,
      profile,
      profileError,
      saveProfile,
      friends,
      incoming: links.filter((l) => l.status === 'pending' && l.incoming),
      outgoing: links.filter((l) => l.status === 'pending' && !l.incoming),
      myLikes,
      likeEvents,
      giftedMine,
      giftAlerts,
      giftSeen,
      unread: likeEvents.filter((e) => e.at > seenAt).length + giftAlerts.filter((a) => !giftSeen.includes(a.key)).length,
      seenAt,
      markSeen,
      pushOn,
      setPush,
      uploadAvatar,
      removeAvatar,
      refresh,
      requestFriend,
      acceptFriend,
      removeLink,
      search,
      friendList,
      toggleLike,
      toggleGift,
      myGifts,
      invite,
      clearInvite,
    }
  }, [me, profile, profileError, saveProfile, links, myLikes, likeEvents, seenAt, giftedMine, giftAlerts, giftSeen, markSeen, pushOn, setPush, uploadAvatar, removeAvatar, refresh, requestFriend, acceptFriend, removeLink, search, friendList, toggleLike, toggleGift, myGifts, invite, clearInvite])

  return <SocialContext.Provider value={value}>{children}</SocialContext.Provider>
}

export function useSocial() {
  const ctx = useContext(SocialContext)
  if (!ctx) throw new Error('useSocial must be used within SocialProvider')
  return ctx
}
