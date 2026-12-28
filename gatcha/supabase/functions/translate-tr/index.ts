// LibreTranslate uyumlu uç nokta ve anahtar sadece Edge Function ortamında tutulur.
const headers = { 'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-game-version, x-game-hash' }
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers })
  const reply = (body: unknown, status = 200) => Response.json(body, { status, headers })
  if (req.method !== 'POST' || !req.headers.get('authorization')) return reply({}, 403)
  try {
    const access = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/rpc_can_translate', {
      method: 'POST', headers: { authorization: req.headers.get('authorization')!, apikey: Deno.env.get('SUPABASE_ANON_KEY')!,
        'x-game-version': req.headers.get('x-game-version') ?? '', 'x-game-hash': req.headers.get('x-game-hash') ?? '',
        'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(4000)
    })
    if (!access.ok || (await access.json()) !== true) return reply({}, 403)
    const endpoint = Deno.env.get('TRANSLATE_URL')
    if (!endpoint) return reply({ error: 'TRANSLATE_URL tanımlanmadı.' })
    const { texts } = await req.json()
    if (!Array.isArray(texts) || texts.length > 250 || texts.some(s => typeof s !== 'string') ||
      texts.join('').length > 12000) return reply({}, 400)
    const result = await fetch(endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: texts, source: 'tr', target: 'en', format: 'text', api_key: Deno.env.get('TRANSLATE_API_KEY') }),
      signal: AbortSignal.timeout(10000)
    })
    if (!result.ok) return reply({ error: 'Çeviri sağlayıcısı hata verdi (' + result.status + ').' })
    return reply({ texts: (await result.json()).translatedText })
  } catch {
    return reply({ error: 'Çeviri isteği tamamlanamadı. Bağlantıyı kontrol edip yeniden deneyin.' })
  }
})
