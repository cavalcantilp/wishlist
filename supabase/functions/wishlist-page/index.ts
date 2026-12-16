// Lecteur de pages pour Wishlist : récupère le code d'une page produit côté serveur
// (les navigateurs l'interdisent d'un site à l'autre) et le renvoie à l'app.
// Réservé aux utilisateurs connectés ; refuse les adresses internes.

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const MAX_BYTES = 5_000_000
const TIMEOUT_MS = 15_000

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

function isPublicUrl(raw: string): URL | null {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null
  const host = url.hostname.toLowerCase()
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost') ||
    !host.includes('.') ||
    /^\d+\.\d+\.\d+\.\d+$/.test(host) ||
    host.startsWith('[')
  ) {
    return null
  }
  return url
}

async function isSignedIn(req: Request): Promise<boolean> {
  const auth = req.headers.get('Authorization') ?? ''
  if (!auth.startsWith('Bearer ')) return false
  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, {
    headers: { Authorization: auth, apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '' },
  })
  return res.ok
}

async function readLimited(res: Response): Promise<string> {
  const reader = res.body?.getReader()
  if (!reader) return ''
  const chunks: Uint8Array[] = []
  let size = 0
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    size += value.length
  }
  await reader.cancel().catch(() => {})
  const all = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    all.set(chunk.subarray(0, Math.min(chunk.length, size - offset)), offset)
    offset += chunk.length
  }
  return new TextDecoder().decode(all)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Méthode non prise en charge' }, 405)
  if (!(await isSignedIn(req))) return json({ error: 'Connexion requise' }, 401)

  let target: URL | null = null
  try {
    const body = await req.json()
    target = isPublicUrl(String(body?.url ?? ''))
  } catch {
    // corps illisible
  }
  if (!target) return json({ error: 'Adresse invalide' }, 400)

  try {
    const res = await fetch(target, {
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
      },
    })
    const type = res.headers.get('content-type') ?? ''
    if (!/html|xml/i.test(type)) return json({ error: `Pas une page (${type || 'type inconnu'})`, status: res.status }, 502)
    const html = await readLimited(res)
    return json({ url: res.url, status: res.status, html })
  } catch (error) {
    return json({ error: `Page injoignable : ${error instanceof Error ? error.message : error}` }, 502)
  }
})
