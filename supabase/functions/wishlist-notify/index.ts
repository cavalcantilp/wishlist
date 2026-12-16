// Notifications push de Wishlist.
//  - { action: 'key' } : renvoie la clé publique VAPID (créée au premier appel, gardée en base).
//  - { action: 'like', owner, item_id } : appelée par l'ami qui vient de mettre « J'aime » ;
//    vérifie que ce « J'aime » existe bien et qu'il est récent, puis prévient le propriétaire
//    de l'article sur ses appareils abonnés.
//  - { action: 'gifts' } : appelée par le propriétaire après l'enregistrement de sa liste ; pour chaque
//    article qu'un ami a réservé (« Je l'offre ») et qui est désormais acheté, supprimé ou masqué,
//    prévient le donneur une seule fois (colonne `alerted`).
import * as webpush from 'jsr:@negrel/webpush@0.5.0'
import { createClient } from 'jsr:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const APP_URL = 'https://cavalcantilp.github.io/wishlist/'
const RECENT_MS = 2 * 60 * 1000

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

const LIKED: Record<string, (name: string, title: string) => string> = {
  fr: (n, t) => `${n} a aimé « ${t} »`,
  en: (n, t) => `${n} liked “${t}”`,
  br: (n, t) => `${n} curtiu “${t}”`,
  es: (n, t) => `A ${n} le gustó «${t}»`,
  it: (n, t) => `A ${n} piace «${t}»`,
}
const GIFT_BOUGHT: Record<string, (name: string, title: string) => string> = {
  fr: (n, t) => `${n} a acheté « ${t} » : inutile de l'offrir.`,
  en: (n, t) => `${n} bought “${t}”: no need to give it.`,
  br: (n, t) => `${n} comprou “${t}”: não precisa dar de presente.`,
  es: (n, t) => `${n} compró «${t}»: no hace falta regalarlo.`,
  it: (n, t) => `${n} ha acquistato «${t}»: inutile regalarlo.`,
}
const GIFT_GONE: Record<string, (name: string, title: string) => string> = {
  fr: (n, t) => `« ${t} » n'est plus dans la liste de ${n}.`,
  en: (n, t) => `“${t}” is no longer on ${n}'s list.`,
  br: (n, t) => `“${t}” não está mais na lista de ${n}.`,
  es: (n, t) => `«${t}» ya no está en la lista de ${n}.`,
  it: (n, t) => `«${t}» non è più nella lista di ${n}.`,
}
const SOMETHING: Record<string, string> = { fr: 'un article', en: 'an item', br: 'um item', es: 'un artículo', it: 'un articolo' }

async function callerId(req: Request): Promise<string | null> {
  const auth = req.headers.get('Authorization') ?? ''
  if (!auth.startsWith('Bearer ')) return null
  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, {
    headers: { Authorization: auth, apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '' },
  })
  if (!res.ok) return null
  const user = await res.json()
  return typeof user?.id === 'string' ? user.id : null
}

let cached: { publicKey: string; keys: CryptoKeyPair } | null = null

/** Clés VAPID : lues en base, ou créées une fois pour toutes. */
async function vapid() {
  if (cached) return cached
  const { data } = await admin.from('wishlist_push_keys').select('public_key, keys').eq('id', 1).maybeSingle()
  if (!data) {
    const pair = await webpush.generateVapidKeys({ extractable: true })
    const row = {
      id: 1,
      public_key: await webpush.exportApplicationServerKey(pair),
      keys: await webpush.exportVapidKeys(pair),
    }
    // Si deux appels créent les clés en même temps, la première écrite gagne.
    await admin.from('wishlist_push_keys').upsert(row, { onConflict: 'id', ignoreDuplicates: true })
    return vapid()
  }
  cached = { publicKey: data.public_key, keys: await webpush.importVapidKeys(data.keys) }
  return cached
}

async function notifyLike(liker: string, owner: string, itemId: string) {
  const { data: like } = await admin
    .from('wishlist_likes')
    .select('created_at')
    .match({ owner, item_id: itemId, liker })
    .maybeSingle()
  if (!like || Date.now() - new Date(like.created_at).getTime() > RECENT_MS) return 0

  const [{ data: subs }, { data: profile }, { data: list }] = await Promise.all([
    admin.from('wishlist_push_subscriptions').select('endpoint, p256dh, auth, lang').eq('user_id', owner),
    admin.from('wishlist_profiles').select('username, display_name').eq('user_id', liker).maybeSingle(),
    admin.from('wishlist_data').select('data').eq('user_id', owner).maybeSingle(),
  ])
  if (!subs?.length) return 0

  const item = (list?.data?.items ?? []).find((i: { id?: string }) => i?.id === itemId)
  const name = profile?.display_name || (profile?.username ? `@${profile.username}` : 'Wishlist')
  const title = String(item?.title ?? '').slice(0, 80)

  return sendPush(subs, (lang) => LIKED[lang](name, title || SOMETHING[lang]), `${APP_URL}?article=${encodeURIComponent(itemId)}`, `like-${itemId}-${liker}`, `l${itemId}`)
}

type Sub = { endpoint: string; p256dh: string; auth: string; lang: string }

/** Envoie le message (dans la langue de chaque appareil) et oublie les appareils désabonnés. */
async function sendPush(subs: Sub[], body: (lang: string) => string, url: string, tag: string, topic: string) {
  const { keys } = await vapid()
  const server = await webpush.ApplicationServer.new({ contactInformation: APP_URL, vapidKeys: keys })
  let sent = 0
  await Promise.all(
    subs.map(async (s) => {
      const lang = LIKED[s.lang] ? s.lang : 'fr'
      const payload = { title: 'Wishlist', body: body(lang), url, tag }
      try {
        await server
          .subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } })
          .pushTextMessage(JSON.stringify(payload), { ttl: 7 * 24 * 3600, topic: topic.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) })
        sent++
      } catch (e) {
        const status = e instanceof webpush.PushMessageError ? e.response.status : 0
        // Appareil désabonné ou abonnement invalide : on l'oublie.
        if (status === 404 || status === 410) await admin.from('wishlist_push_subscriptions').delete().eq('endpoint', s.endpoint)
        else console.error('push', status, String(e))
      }
    }),
  )
  return sent
}

/** Les articles que j'ai en cadeau chez les autres amis ont-ils changé d'état ? Prévient les donneurs. */
async function notifyGifts(owner: string) {
  const { data: gifts } = await admin.from('wishlist_gifts').select('item_id, giver, title, alerted').eq('owner', owner)
  if (!gifts?.length) return 0
  const [{ data: list }, { data: profile }] = await Promise.all([
    admin.from('wishlist_data').select('data').eq('user_id', owner).maybeSingle(),
    admin.from('wishlist_profiles').select('username, display_name').eq('user_id', owner).maybeSingle(),
  ])
  const items = list?.data?.items
  if (!Array.isArray(items)) return 0 // liste illisible : on ne conclut rien
  const hiddenCategories: string[] = list?.data?.settings?.hiddenCategories ?? []
  const name = profile?.display_name || (profile?.username ? `@${profile.username}` : 'Wishlist')

  let sent = 0
  for (const g of gifts) {
    const item = items.find((i: { id?: string }) => i?.id === g.item_id)
    const kind = !item || item.hidden || hiddenCategories.includes(item.category) ? 'gone' : item.bought ? 'bought' : null
    if (kind === (g.alerted ?? null)) continue
    // On note l'état d'abord : en cas d'appels simultanés, un seul des deux prévient le donneur.
    const update = admin.from('wishlist_gifts').update({ alerted: kind }).match({ owner, item_id: g.item_id })
    const { data: claimed } = await (g.alerted ? update.eq('alerted', g.alerted) : update.is('alerted', null)).select('item_id')
    if (!kind || !claimed?.length) continue
    const { data: subs } = await admin.from('wishlist_push_subscriptions').select('endpoint, p256dh, auth, lang').eq('user_id', g.giver)
    if (!subs?.length) continue
    const title = String(item?.title || g.title || '').slice(0, 80)
    const messages = kind === 'bought' ? GIFT_BOUGHT : GIFT_GONE
    sent += await sendPush(subs, (lang) => messages[lang](name, title || SOMETHING[lang]), APP_URL, `gift-${owner}-${g.item_id}`, `g${g.item_id}`)
  }
  return sent
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Méthode non permise' }, 405)
  const me = await callerId(req)
  if (!me) return json({ error: 'Connexion requise' }, 401)

  let body: { action?: string; owner?: string; item_id?: string }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Requête invalide' }, 400)
  }

  try {
    if (body.action === 'key') return json({ publicKey: (await vapid()).publicKey })
    if (body.action === 'like' && typeof body.owner === 'string' && typeof body.item_id === 'string') {
      return json({ sent: await notifyLike(me, body.owner, body.item_id.slice(0, 100)) })
    }
    if (body.action === 'gifts') return json({ sent: await notifyGifts(me) })
    return json({ error: 'Action inconnue' }, 400)
  } catch (e) {
    console.error(e)
    return json({ error: 'Erreur interne' }, 500)
  }
})
