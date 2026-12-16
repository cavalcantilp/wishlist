import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { notifyGiftChanges } from '../lib/push'
import { supabase } from '../lib/supabase'
import { load, save } from '../lib/storage'
import { useAuth } from './AuthContext'
import { useData } from './DataContext'

/**
 * Synchronisation entre appareils, sur le même principe que FufsGym :
 * toute la liste est enregistrée dans une ligne par utilisateur (table `wishlist_data`).
 * - à la connexion et au retour au premier plan : récupère la version du cloud ;
 * - après chaque modification (1,5 s) et en partant en arrière-plan : envoie la version locale ;
 * - si l'appareil et le cloud ont tous deux changé : l'utilisateur choisit la version à garder.
 */

const TABLE = 'wishlist_data'
const META_KEY = 'syncMeta'
const PUSH_DEBOUNCE_MS = 1500

function hashOf(value) {
  const text = JSON.stringify(value)
  let h = 5381
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0
  return `${text.length}:${h}`
}

/** Une liste vide n'est jamais envoyée : évite d'écraser le cloud depuis un appareil neuf. */
const isEmpty = (snapshot) => snapshot.items.length === 0

const SyncContext = createContext(null)

export function SyncProvider({ children }) {
  const { snapshot, importData } = useData()
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [ready, setReady] = useState(false)
  const [status, setStatus] = useState('idle') // idle | syncing | synced | error
  const [conflictRow, setConflictRow] = useState(null)

  const snapshotRef = useRef(snapshot)
  const awaitingApplyRef = useRef(null)
  const timerRef = useRef(null)
  const readyRef = useRef(false)
  const conflictRef = useRef(null)
  useEffect(() => {
    snapshotRef.current = snapshot
    readyRef.current = ready
    conflictRef.current = conflictRow
  })

  const loadMeta = useCallback(() => {
    const meta = load(META_KEY, null)
    return meta && meta.userId === userId ? meta : null
  }, [userId])

  const push = useCallback(async () => {
    if (!userId) return true
    const snap = snapshotRef.current
    if (isEmpty(snap)) return true
    const hash = hashOf(snap)
    if (loadMeta()?.hash === hash) return true
    setStatus('syncing')
    const { data, error } = await supabase
      .from(TABLE)
      .upsert({ user_id: userId, data: snap, updated_at: new Date().toISOString() })
      .select('updated_at')
      .single()
    if (error || !data) {
      setStatus('error')
      return false
    }
    save(META_KEY, { userId, hash, remoteUpdatedAt: data.updated_at })
    setStatus('synced')
    void notifyGiftChanges()
    return true
  }, [userId, loadMeta])

  const applyRemote = useCallback(
    (row) => {
      awaitingApplyRef.current = row.updated_at
      if (!importData(row.data)) {
        awaitingApplyRef.current = null
        setStatus('error')
        return
      }
      setStatus('synced')
    },
    [importData],
  )

  const reconcile = useCallback(async () => {
    if (!userId) return
    setStatus('syncing')
    const { data: row, error } = await supabase.from(TABLE).select('data, updated_at').eq('user_id', userId).maybeSingle()
    if (error) {
      setStatus('error')
      return
    }
    const snap = snapshotRef.current
    const meta = loadMeta()
    const clean = meta !== null && meta.hash === hashOf(snap)
    if (!row) {
      setStatus((await push()) ? 'synced' : 'error')
      return
    }
    if (meta && meta.remoteUpdatedAt === row.updated_at) {
      setStatus(clean || (await push()) ? 'synced' : 'error')
      return
    }
    if (isEmpty(snap) || clean) applyRemote(row)
    else {
      setConflictRow(row)
      setStatus('idle')
    }
  }, [userId, loadMeta, push, applyRemote])

  const api = useRef({ push, reconcile })
  useEffect(() => {
    api.current = { push, reconcile }
  })

  // Réconciliation initiale à chaque (re)connexion.
  useEffect(() => {
    setConflictRow(null)
    if (!userId) {
      setReady(true)
      return
    }
    setReady(false)
    let cancelled = false
    void api.current.reconcile().finally(() => {
      if (!cancelled) setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [userId])

  // Après application des données du cloud : mémorise l'empreinte, sans renvoyer.
  // Sinon : envoi différé après chaque modification locale.
  useEffect(() => {
    if (!userId) return
    if (awaitingApplyRef.current) {
      save(META_KEY, { userId, hash: hashOf(snapshot), remoteUpdatedAt: awaitingApplyRef.current })
      awaitingApplyRef.current = null
      return
    }
    if (!readyRef.current || conflictRef.current) return
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => void api.current.push(), PUSH_DEBOUNCE_MS)
    return () => clearTimeout(timerRef.current)
  }, [snapshot, userId])

  // Retour au premier plan : récupère les changements faits ailleurs ; départ en arrière-plan : envoie tout de suite.
  useEffect(() => {
    if (!userId) return
    const onVisibility = () => {
      if (!readyRef.current || conflictRef.current) return
      if (document.visibilityState === 'hidden') {
        clearTimeout(timerRef.current)
        void api.current.push()
      } else {
        void api.current.reconcile()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [userId])

  const resolveConflict = useCallback(
    async (keep) => {
      const row = conflictRef.current
      if (!row || !userId) return
      setConflictRow(null)
      if (keep === 'cloud') {
        applyRemote(row)
      } else {
        save(META_KEY, { userId, hash: '', remoteUpdatedAt: row.updated_at })
        await push()
      }
    },
    [userId, applyRemote, push],
  )

  const value = useMemo(
    () => ({ ready, status, conflict: conflictRow !== null, resolveConflict, syncNow: reconcile }),
    [ready, status, conflictRow, resolveConflict, reconcile],
  )

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>
}

export function useSync() {
  const ctx = useContext(SyncContext)
  if (!ctx) throw new Error('useSync must be used within SyncProvider')
  return ctx
}
