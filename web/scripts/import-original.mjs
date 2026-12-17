import { readFile, writeFile, mkdir, rename, rm } from 'node:fs/promises'
import { createHash, randomUUID } from 'node:crypto'

const sources = JSON.parse(await readFile(new URL('../asset-sources.json', import.meta.url), 'utf8'))
const base = new URL('../public/assets/original/', import.meta.url)
const checkOnly = process.argv.includes('--check')
const entries = Object.entries(sources)
let valid = 0
let restored = 0

function matches(name, src, data) {
  if (!data?.length) return false
  const isPng = name.endsWith('.png')
  const signature = isPng
    ? data.length >= 24 &&
      data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) &&
      data.readUInt32BE(16) === src.width &&
      data.readUInt32BE(20) === src.height
    : data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WAVE'
  if (!signature) return false
  const sha = createHash('sha1')
    .update('blob ' + data.length + '\0')
    .update(data)
    .digest('hex')
  return sha === src.gitSha && createHash('sha256').update(data).digest('hex') === src.sha256
}

async function verify(name, src) {
  if (!/^[a-z0-9-]+\.(png|wav)$/.test(name)) throw Error('Nombre inválido')
  const dest = new URL(name, base)
  let local
  try {
    local = await readFile(dest)
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
  }
  if (matches(name, src, local)) return
  if (checkOnly) throw Error(local ? 'Archivo dañado' : 'Falta el archivo')
  if (!/^https:\/\/raw\.githubusercontent\.com\/[\w.-]+\/[\w.-]+\/[0-9a-f]{40}\/[\w./-]+$/.test(src.url)) {
    throw Error('La URL no corresponde a una revisión fija de GitHub')
  }
  const response = await fetch(src.url, { signal: AbortSignal.timeout(20000), redirect: 'error' })
  if (!response.ok) throw Error('HTTP ' + response.status)
  const data = Buffer.from(await response.arrayBuffer())
  if (!matches(name, src, data)) throw Error('Formato, dimensiones o hash inválidos')
  const temp = new URL(name + '.' + randomUUID() + '.tmp', base)
  try {
    await writeFile(temp, data, { flag: 'wx' })
    await rename(temp, dest)
    restored++
  } finally {
    await rm(temp, { force: true })
  }
}

if (!checkOnly) await mkdir(base, { recursive: true })
for (let i = 0; i < entries.length; i += 4) {
  await Promise.all(
    entries.slice(i, i + 4).map(async ([name, src]) => {
      try {
        await verify(name, src)
        valid++
      } catch (e) {
        process.exitCode = 1
        console.error(name, e.message)
      }
    }),
  )
}
console.log(valid + '/' + entries.length + ' recursos verificados. Archivos restaurados ' + restored + '.')
