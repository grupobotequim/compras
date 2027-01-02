// abre os arquivos trancados. A chave fica só neste aparelho, guardada pelo navegador, e não sai daqui.
'use strict'
const B = new URL('./', self.location).pathname, MAX = 45e3
let E = null, VISTO = 0, INDO = null
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
const banco = () => new Promise((ok, no) => { const r = indexedDB.open('compras', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
const chave = async () => { const d = await banco(); try { return await new Promise((ok, no) => { const q = d.transaction('k').objectStore('k').get('kek'); q.onsuccess = () => ok(q.result || null); q.onerror = () => no(q.error) }) } finally { d.close() } }
const u8 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), tx = (s) => new TextEncoder().encode(s)
const abre = async (k, b, n) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: tx(n) }, k, b.subarray(12)))
const infla = async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
async function bloco(n) { const u = B + 'b/' + n, c = await caches.open('b'); let r = await c.match(u); if (!r) { for (let i = 0; ; i++) { try { r = await fetch(u); if (r.ok) break; throw new Error('rede ' + r.status) } catch (e) { if (i > 3) throw e; await new Promise((k) => setTimeout(k, 300 * 2 ** i + Math.random() * 250)) } } c.put(u, r.clone()).catch(() => {}) } return new Uint8Array(await r.arrayBuffer()) }
async function estado(ja) {
  if (E && !ja && Date.now() - VISTO < MAX) return E
  return (INDO = INDO || (async () => {
    const c = await caches.open('v'); let v = null
    try { const r = await fetch(B + 'v.json?' + Date.now(), { cache: 'no-store' }); if (r.ok) { c.put(B + 'v.json', r.clone()).catch(() => {}); v = await r.json() } } catch (e) {}
    if (!v) { if (E) return E; const r = await c.match(B + 'v.json'); if (!r) throw new Error('sem internet'); v = await r.json() }
    VISTO = Date.now(); if (E && E.v === v.v) return E
    const k = await chave(); if (!k) { E = null; throw new Error('entrar') }
    let kc = null; for (const x of v.u) { try { kc = await crypto.subtle.importKey('raw', await abre(k, u8(x), 'chave'), 'AES-GCM', false, ['decrypt']); break } catch (e) {} }
    if (!kc) { E = null; throw new Error('entrar') }
    const m = JSON.parse(new TextDecoder().decode(await infla(await abre(kc, await bloco(v.m), 'lista')))); E = { v: v.v, kc, ...m }
    caches.open('b').then(async (z) => { const vale = new Set([v.m, ...Object.values(m.a).map((x) => x[0])]); for (const q of await z.keys()) if (!vale.has(q.url.split('/').pop())) z.delete(q) }).catch(() => {})
    return E
  })().finally(() => { INDO = null }))
}
const TIPO = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png', woff: 'font/woff', csv: 'text/csv; charset=utf-8', md: 'text/markdown; charset=utf-8' }
const resp = (b, st, t) => new Response(b, { status: st, headers: { 'content-type': t || TIPO.json, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } })
async function arquivo(p) { const e = await estado(), a = e.a[p]; if (!a) return resp('{"erro":"não tem"}', 404); let b = await abre(e.kc, await bloco(a[0]), p); if (a[1]) b = await infla(b); return resp(b, 200, TIPO[p.split('.').pop()]) }
async function rota(u, q) {
  if (q.method !== 'GET') return resp('{"erro":"Aqui é só pra ver."}', 409)
  const e = await estado(); if (u.pathname === '/api/painel/token') return resp('{"token":"fora"}', 200)
  if (u.pathname === '/api/colibri/ranking-itens') { const s = u.searchParams, l = s.get('loja'), i = s.get('dt_ini'), v = e.venda; return i === v.dia ? arquivo('api/venda-' + l + '.json') : i === v.hoje ? arquivo('api/hoje-' + l + '.json') : resp('[]', 200) }
  return arquivo(u.pathname.slice(1) + '.json')
}
self.addEventListener('fetch', (ev) => {
  const u = new URL(ev.request.url); if (u.origin !== self.location.origin) return
  const nav = ev.request.mode === 'navigate', cai = (e) => (nav ? Response.redirect(B + (e.message === 'entrar' ? '?sair' : '?rede'), 302) : resp(JSON.stringify({ erro: e.message }), e.message === 'entrar' ? 401 : 503))
  if (u.pathname.startsWith('/api/')) return ev.respondWith(rota(u, ev.request).catch(cai))
  if (!u.pathname.startsWith(B)) return
  let p = decodeURIComponent(u.pathname.slice(B.length)); if (p === 'tela' || p === 'tela/') p = 'tela/index.html'
  if (/^(tela|compras-fotos|compras-teste|claude)\//.test(p)) ev.respondWith(arquivo(p).catch(cai))
})
self.addEventListener('message', (e) => { if (e.data === 'novo') { E = null; VISTO = 0 } if (e.data === 'versao') estado(1).then((x) => e.source.postMessage({ v: x.v, em: x.em })).catch(() => {}) })
