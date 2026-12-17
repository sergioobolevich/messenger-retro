import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const root = new URL('../', import.meta.url)
const read = (file) => readFile(new URL(file, root))
const asset = (key) => read('public/assets/' + key)
const sha256 = (data) => createHash('sha256').update(data).digest('hex')
const skins = JSON.parse(await read('skins-sources.json'))
const music = async () => JSON.parse(await read('music-sources.json'))
const modem = 'dialup/modem.wav'
const icon = 'desktop/windows.png'

test('Winamp · seis skins clásicos con créditos, archivo WSZ y SHA-256 verificados', async () => {
  const files = await readdir(new URL('public/assets/skins/', root))
  assert.equal(files.length, 6)
  assert.deepEqual(files.sort(), Object.keys(skins).sort())
  assert.equal(new Set(Object.values(skins).map((s) => s.sha256)).size, 6)
  await Promise.all(
    files.map(async (file) => {
      const skin = skins[file]
      assert.match(file, /^[a-z0-9-]+\.wsz$/)
      assert.match(skin.name, /\S/, file)
      assert.match(skin.author, /\S/, file)
      assert.equal(new URL(skin.source).protocol, 'https:', file)
      assert.equal(new URL(skin.url).protocol, 'https:', file)
      const bytes = await asset('skins/' + file)
      assert.equal(bytes.readUInt32BE(0), 0x504b0304, file)
      assert.equal(sha256(bytes), skin.sha256, file)
    }),
  )
})

test('Winamp · ocho fragmentos argentinos con créditos, licencia y SHA-256 verificados', async () => {
  const tracks = await music()
  assert.equal(tracks.length, 8)
  assert.equal(new Set(tracks.map((t) => t.file)).size, tracks.length)
  assert.equal(new Set(tracks.map((t) => t.sha256)).size, tracks.length)
  await Promise.all(
    tracks.map(async (track) => {
      const { file } = track
      assert.match(file, /^[a-z0-9-]+\.mp3$/)
      for (const field of ['artist', 'title', 'album', 'credit', 'changes']) {
        assert.match(track[field], /\S/, file + ' · ' + field)
      }
      assert.equal(track.duration, 36, file)
      assert.ok(track.offset >= 0, file)
      assert.match(track.license, /^CC BY(?:-SA)? /, file)
      assert.equal(new URL(track.licenseUrl).hostname, 'creativecommons.org', file)
      assert.equal(new URL(track.source).protocol, 'https:', file)
      assert.equal(new URL(track.mediaUrl).protocol, 'https:', file)
      assert.match(track.sha1Source, /^[0-9a-f]{40}$/, file)
      const bytes = await asset('music/' + file)
      assert.equal(bytes.toString('ascii', 0, 3), 'ID3', file)
      assert.equal(sha256(bytes), track.sha256, file)
    }),
  )
})

test('Acceso telefónico · el módem suena 30 s en PCM mono de 16 bits a 22 050 Hz', async () => {
  const wav = await asset(modem)
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
  assert.equal(wav.readUInt32LE(4), wav.length - 8)
  assert.equal(wav.toString('ascii', 8, 16), 'WAVEfmt ')
  assert.equal(wav.readUInt32LE(16), 16)
  assert.equal(wav.readUInt16LE(20), 1, 'PCM')
  assert.equal(wav.readUInt16LE(22), 1, 'Mono')
  assert.equal(wav.readUInt32LE(24), 22050)
  assert.equal(wav.readUInt32LE(28), 44100)
  assert.equal(wav.readUInt16LE(32), 2)
  assert.equal(wav.readUInt16LE(34), 16)
  assert.equal(wav.toString('ascii', 36, 40), 'data')
  assert.equal(wav.readUInt32LE(40), wav.length - 44)
  const bytesPerSecond = wav.readUInt32LE(28)
  assert.equal((wav.length - 44) / bytesPerSecond, 30)
  // Detectar si se extiende la pista corta añadiendo silencio en vez de la negociación.
  for (let second = 0; second < 30; second += 5) {
    let peak = 0
    const start = 44 + second * bytesPerSecond
    for (let i = start; i < start + 5 * bytesPerSecond; i += 2)
      peak = Math.max(peak, Math.abs(wav.readInt16LE(i)))
    assert.ok(peak > 500, 'Falta audio de módem a partir de ' + second + ' s')
  }
})

const favicon = (html) =>
  html.match(/<link\b(?=[^>]*\brel="icon")[^>]*\bhref="([^"]+)"/i)?.[1]

test('El escritorio usa el PNG de Windows como favicon', async () => {
  const [html, png] = await Promise.all([read('index.html'), asset(icon)])
  assert.equal(favicon(html.toString()), './assets/' + icon)
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a')
})

test('Dist y el HTML portable incluyen intactos los skins, la música, el módem y el favicon', async () => {
  const [portable, index, tracks] = await Promise.all([
    read('Escritorio-Retro-v0.16.html'),
    read('dist/index.html'),
    music(),
  ])
  const html = portable.toString()
  assert.equal(favicon(index.toString()), './assets/' + icon)
  const assets = [
    ...Object.keys(skins).map((file) => ['skins/' + file, 'application/zip']),
    ...tracks.map(({ file }) => ['music/' + file, 'audio/mpeg']),
    [modem, 'audio/wav'],
    [icon, 'image/png'],
  ]
  await Promise.all(
    assets.map(async ([key, mime]) => {
      const [original, copy] = await Promise.all([asset(key), read('dist/assets/' + key)])
      assert.ok(copy.equals(original), 'Dist · ' + key)
      const uri = 'data:' + mime + ';base64,' + original.toString('base64')
      if (key === icon) assert.equal(favicon(html), uri)
      else assert.ok(html.includes('"' + key + '":"' + uri + '"'), 'Portable · ' + key)
    }),
  )
})
