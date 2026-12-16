import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'

/**
 * Réseau social : mon profil (pseudo), mes amis et demandes, les « J'aime ».
 * Les listes des amis sont lues par la fonction `wishlist_friend_list`, qui n'en renvoie
 * que ce que l'ami accepte de montrer.
 */

const SocialContext = createContext(null)
const INVITE_KEY = 'wishlist.invite'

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

const errorText = (error) => error?.message?.replace(/^.*?:\s*/, '') || 'Erreur inattendue'

export function SocialProvider({ children }) {
  const { user } = useAuth()
  const me = user?.id ?? null
  const [profile, setProfile] = useState(undefined) // undefined : chargement ; null : pas encore de pseudo
  const [profileError, setProfileError] = useState('')
  const [links, setLinks] = useState([]) // amitiés et demandes, avec le profil de l'autre
  const [myLikes, setMyLikes] = useState({}) // { [itemId]: [profils] } sur mes articles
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
      const { data: likes } = await supabase.from('wishlist_likes').select('item_id, liker').eq('owner', me)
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
    return () => {
      clearTimeout(start)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [me, loadProfile, refresh])

  const saveProfile = useCallback(
    async ({ username, displayName }) => {
      const clean = username.trim().toLowerCase()
      if (!USERNAME_PATTERN.test(clean)) return '3 à 20 caractères : lettres minuscules, chiffres, point ou tiret bas.'
      const row = {
        user_id: me,
        username: clean,
        display_name: displayName.trim().slice(0, 60),
        avatar_url: user?.user_metadata?.avatar_url || user?.user_metadata?.picture || null,
      }
      const { data, error } = await supabase.from('wishlist_profiles').upsert(row).select().single()
      if (error) return error.code === '23505' ? 'Ce pseudo est déjà pris.' : errorText(error)
      setProfile(data)
      return null
    },
    [me, user],
  )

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
    const [{ data, error }, { data: likes }] = await Promise.all([
      supabase.rpc('wishlist_friend_list', { p_friend: friendId }),
      supabase.from('wishlist_likes').select('item_id, liker').eq('owner', friendId),
    ])
    if (error) throw new Error(errorText(error))
    return { items: data?.items ?? [], likes: likes ?? [] }
  }, [])

  const toggleLike = useCallback(
    async (owner, itemId, liked) => {
      const { error } = liked
        ? await supabase.from('wishlist_likes').delete().match({ owner, item_id: itemId, liker: me })
        : await supabase.from('wishlist_likes').insert({ owner, item_id: itemId })
      return !error
    },
    [me],
  )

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
      refresh,
      requestFriend,
      acceptFriend,
      removeLink,
      search,
      friendList,
      toggleLike,
      invite,
      clearInvite,
    }
  }, [me, profile, profileError, saveProfile, links, myLikes, refresh, requestFriend, acceptFriend, removeLink, search, friendList, toggleLike, invite, clearInvite])

  return <SocialContext.Provider value={value}>{children}</SocialContext.Provider>
}

export function useSocial() {
  const ctx = useContext(SocialContext)
  if (!ctx) throw new Error('useSocial must be used within SocialProvider')
  return ctx
}
