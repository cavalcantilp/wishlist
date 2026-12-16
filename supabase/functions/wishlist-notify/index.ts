// Notifications push de Wishlist.
//  - { action: 'key' } : renvoie la clé publique VAPID (créée au premier appel, gardée en base).
//  - { action: 'like', owner, item_id } : appelée par l'ami qui vient de mettre « J'aime » ;
//    vérifie que ce « J'aime » existe bien et qu'il est récent, puis prévient le propriétaire
//    de l'article sur ses appareils abonnés.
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

  const { keys } = await vapid()
  const server = await webpush.ApplicationServer.new({ contactInformation: APP_URL, vapidKeys: keys })
  let sent = 0
  await Promise.all(
    subs.map(async (s) => {
      const lang = LIKED[s.lang] ? s.lang : 'fr'
      const payload = {
        title: 'Wishlist',
        body: LIKED[lang](name, title || SOMETHING[lang]),
        url: `${APP_URL}?article=${encodeURIComponent(itemId)}`,
        tag: `like-${itemId}-${liker}`,
      }
      try {
        await server
          .subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } })
          .pushTextMessage(JSON.stringify(payload), { ttl: 7 * 24 * 3600, topic: `l${itemId}`.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) })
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
    return json({ error: 'Action inconnue' }, 400)
  } catch (e) {
    console.error(e)
    return json({ error: 'Erreur interne' }, 500)
  }
})
