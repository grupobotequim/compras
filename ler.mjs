// ler.mjs — baixa os dados do Compras em planilhas pra uma pasta neste computador. Só leitura: daqui nada é mudado.
// Precisa do Node 18 ou mais novo. Uso:  node ler.mjs <chave> [pasta]
// A chave também pode ficar no arquivo chave-compras.txt, na mesma pasta deste programa, ou em COMPRAS_CHAVE.
import { createDecipheriv } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const AQUI = dirname(fileURLToPath(import.meta.url)), BASE = process.env.COMPRAS_ENDERECO || 'https://grupobotequim.github.io/compras/', a = process.argv.slice(2), ARQ = join(AQUI, 'chave-compras.txt')
const daLinha = a[0] && /^[A-Za-z0-9_-]{43}$/.test(a[0]) ? a.shift() : '', chave = (daLinha || process.env.COMPRAS_CHAVE || (existsSync(ARQ) ? readFileSync(ARQ, 'utf8') : '')).trim(), pasta = a[0] || join(AQUI, 'compras-dados')
class Aviso extends Error {}
const sai = (t) => { throw new Aviso(t) }
process.on('uncaughtException', (e) => { console.error(e instanceof Aviso ? e.message : 'Não deu: ' + e.message); process.exitCode = 1 })
if (!/^[A-Za-z0-9_-]{43}$/.test(chave)) sai('Falta a chave. Use: node ler.mjs <chave>')
const abre = (k, b, n) => { const d = createDecipheriv('aes-256-gcm', k, b.subarray(0, 12)); d.setAAD(Buffer.from(n)); d.setAuthTag(b.subarray(-16)); return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]) }
const pega = async (u) => { for (let i = 0; ; i++) { let r = null; try { r = await fetch(BASE + u, { cache: 'no-store', headers: { connection: 'close' } }); if (r.ok) return Buffer.from(await r.arrayBuffer()) } catch {} if (i > 3) sai('Não consegui baixar agora' + (r ? ' (' + r.status + ')' : ': sem internet') + '.'); await new Promise((k) => setTimeout(k, 400 * 2 ** i)) } }
const v = JSON.parse(await pega('v.json?' + Date.now())); let kc = null
for (const x of v.u) { try { kc = abre(Buffer.from(chave, 'base64url'), Buffer.from(x, 'base64'), 'chave'); break } catch {} }
if (!kc) sai('Essa chave não vale mais. Peça outra.')
const lista = JSON.parse(gunzipSync(abre(kc, await pega('b/' + v.m), 'lista'))); mkdirSync(pasta, { recursive: true }); let n = 0
for (const [p, [bloco, gz]] of Object.entries(lista.a)) { if (!/^claude\/[\w-]+\.(csv|md)$/i.test(p)) continue; const b = abre(kc, await pega('b/' + bloco), p); writeFileSync(join(pasta, p.slice(7)), gz ? gunzipSync(b) : b); n++ }
console.log(`${n} arquivos em ${pasta}, dados de ${new Date(lista.em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}. Comece pelo LEIA-ME.md.`)
