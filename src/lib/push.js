import { supabase } from './supabase'

/**
 * Notifications push : l'appareil s'abonne auprès de son navigateur avec la clé publique de
 * la fonction « wishlist-notify », puis l'abonnement est enregistré dans `wishlist_push_subscriptions`.
 */

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** iPhone / iPad : les notifications n'existent que pour l'appli ajoutée à l'écran d'accueil. */
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true

function keyBytes(base64url) {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(base64url.length / 4) * 4, '=')
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
}

export async function currentSubscription() {
  if (!pushSupported()) return null
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager.getSubscription()) ?? null
}

async function save(subscription, lang) {
  const { keys } = subscription.toJSON()
  const { error } = await supabase
    .from('wishlist_push_subscriptions')
    .upsert({ endpoint: subscription.endpoint, p256dh: keys.p256dh, auth: keys.auth, lang }, { onConflict: 'endpoint' })
  return !error
}

/** Demande l'autorisation puis abonne cet appareil. Erreur « denied » si l'utilisateur refuse. */
export async function enablePush(lang) {
  // Demandée en premier, tant que le toucher de l'utilisateur est « récent » (exigé par Safari).
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw Object.assign(new Error('denied'), { code: 'denied' })
  const { data, error } = await supabase.functions.invoke('wishlist-notify', { body: { action: 'key' } })
  if (error || !data?.publicKey) throw error ?? new Error('no key')
  const registration = await navigator.serviceWorker.ready
  const options = { userVisibleOnly: true, applicationServerKey: keyBytes(data.publicKey) }
  let subscription = await registration.pushManager.getSubscription()
  if (!subscription) subscription = await registration.pushManager.subscribe(options)
  if (await save(subscription, lang)) return true
  // Abonnement d'un autre compte sur cet appareil, ou clé changée : on repart d'un abonnement neuf.
  await subscription.unsubscribe()
  subscription = await registration.pushManager.subscribe(options)
  if (!(await save(subscription, lang))) throw new Error('save failed')
  return true
}

export async function disablePush() {
  const subscription = await currentSubscription()
  if (!subscription) return
  await supabase.from('wishlist_push_subscriptions').delete().eq('endpoint', subscription.endpoint)
  await subscription.unsubscribe()
}

/** Langue des notifications de cet appareil, quand on change la langue de l'appli. */
export async function updatePushLanguage(lang) {
  const subscription = await currentSubscription()
  if (subscription && Notification.permission === 'granted') await save(subscription, lang)
}

/** Prévient le propriétaire de l'article (la fonction vérifie que le « J'aime » existe). */
export function notifyLike(owner, itemId) {
  return supabase.functions.invoke('wishlist-notify', { body: { action: 'like', owner, item_id: itemId } }).catch(() => {})
}

/** Après l'enregistrement de ma liste : prévient les amis qui offrent un article devenu acheté, supprimé ou masqué. */
export function notifyGiftChanges() {
  return supabase.functions.invoke('wishlist-notify', { body: { action: 'gifts' } }).catch(() => {})
}
