import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { prepareRetroMedia, retroMediaAccept } from '../src/media-safe.ts'

const asset = (name) => readFile(new URL('../public/assets/' + name, import.meta.url))
const [png, jpg, webp, wav, mp3] = await Promise.all([
  asset('desktop/windows.png'), asset('desktop/bliss.jpg'), asset('apps/cs16.webp'),
  asset('original/online.wav'), asset('music/asombro.mp3'),
])
const file = (data, name, type = '') => new File([data], name, { type })
const denied = (input, received = false) => assert.rejects(
  prepareRetroMedia(input, received),
  (err) => !(err instanceof ReferenceError) && !(err instanceof RangeError) &&
    !err.message.includes('navegador') && /[áéíóúñ]|archivo|imagen|audio|WAV|M4A|WebM|transferencia/i.test(err.message),
)

// Node no cuenta con los decodificadores del navegador. Solo se sustituyen las
// APIs nativas en los casos válidos, para comprobar qué bytes se devuelven.
function install(t, key, value) {
  const old = Object.getOwnPropertyDescriptor(globalThis, key)
  Object.defineProperty(globalThis, key, { configurable: true, value })
  t.after(() => {
    if (old) Object.defineProperty(globalThis, key, old)
    else delete globalThis[key]
  })
}
function pcmMock(t, length = 4) {
  install(t, 'OfflineAudioContext', class {
    constructor(channels, _frames, sampleRate) {
      assert.equal(channels, 1)
      assert.equal(sampleRate, 32000)
    }
    async decodeAudioData() {
      return {
        length, sampleRate: 32000, numberOfChannels: 2,
        getChannelData: (c) => c ? [-1, 1, .5, 1] : [-1, 1, .5, -1],
      }
    }
  })
}
test('Medios · extensiones peligrosas, rutas, MIME falso y tamaños no permitidos', async () => {
  assert.doesNotMatch(retroMediaAccept, /exe|js|svg|html|zip|pdf|\*/)
  for (const name of [
    'a.exe', 'a.cmd', 'a.hta', 'a.svg', 'a.zip', 'a.pdf', 'a.ps1', 'a.html',
    'a.JPG.exe', 'b.eXe.png', 'c.bat.png', 'd.lnk.png', 'd.svg.png', 'c.js.png',
    'e\u202Egnp.png', 'f.png:otro.png', 'camino/f.png', '..\\foto.png', '.png',
    'a%00.png','f.png\u0000.png', 'g.ＥＸＥ.png', 'h.png ', 'a.constructor',
  ]) await denied(file(png, name, 'image/png'))
  await denied(file(png, 'foto.png', 'text/html'))
  await denied(file(png, 'foto.png', 'image/jpeg'))
  await denied(file(png, 'foto.png', 'application/octet-stream'))
  await denied(file([], 'foto.png'))
  await denied(file(new Uint8Array(8 * 1024 * 1024 + 1), 'a.jpg'))
})

test('Medios · se rechazan binarios disfrazados, formatos truncados y datos añadidos', async () => {
  for (const ext of retroMediaAccept.split(',')) {
    await denied(file('MZ\x90\x00\x03\x00PE\x00\x00', 'archivo' + ext))
    await denied(file('<svg onload="alert(0)"></svg>', 'archivo' + ext))
    await denied(file('PK\x03\x04', 'archivo' + ext))
  }
  for (const [data, name] of [[png, 'i.png'], [jpg, 'i.jpg'], [webp, 'i.webp'], [wav, 'a.wav'], [mp3, 'a.mp3']]) {
    await denied(file(data.subarray(0, 24), name))
    await denied(file(data.subarray(0, data.length - 2), name))
    await denied(file(Buffer.concat([data, Buffer.from('MZPK')]), name))
  }
  await denied(file(jpg, 'nombre.png', 'image/png'))
  await denied(file(wav, 'nube.jpg', 'image/jpeg'))
  await denied(file(mp3, 'voz.wav', 'audio/wav'))
  const corrupt = Buffer.from(png)
  corrupt[64] ^= 1
  await denied(file(corrupt, 'Imagen.png', 'image/png'), true)
  await denied(file('ID3\x03\0\0\0\0\0\0payload', 'a.mp3'))
})

test('Medios · se controlan las dimensiones antes de decodificar y la recepción es más estricta', async () => {
  for (const [width, height] of [[0,0], [9000,2], [8192,8192], [6000,5000], [0xffffffff,0xffffffff]]) {
    const invalid = Buffer.from(png)
    invalid.writeUInt32BE(width, 16)
    invalid.writeUInt32BE(height, 20)
    await assert.rejects(prepareRetroMedia(file(invalid, 'foto.png')), /dimensiones/)
  }
  const invalid = Buffer.from(png)
  invalid.writeUInt32BE(2600, 16)
  await assert.rejects(prepareRetroMedia(file(invalid,'Imagen.png','image/png'), true), /dimensiones/)
  await denied(file(png,'foto.png'), true)
  await denied(file(jpg,'foto.jpeg','image/jpeg'), true)
  await denied(file(png,'foto.old.png','image/png'), true)
  await denied(file(webp,'i.webp','image/webp'), true)
  await denied(file(mp3,'a.mp3','audio/mpeg'), true)
  await denied(file(wav,'a.wav','audio/wav'), true) // WAV estéreo, 48 kHz y metadatos
})

test('Medios · el emisor y el receptor producen imágenes nuevas y liberan los bitmaps', async (t) => {
  let expectedPixels = [png.readUInt32BE(16), png.readUInt32BE(20)]
  let closed = 0, lastCanvas
  install(t, 'createImageBitmap', async () => ({
    width: expectedPixels[0], height: expectedPixels[1],
    close: () => closed++,
  }))
  install(t, 'document', {
    createElement: (tag) => {
      assert.equal(tag, 'canvas')
      lastCanvas = {
        getContext: () => ({ drawImage() {} }),
        toBlob: (resolve, type) => resolve(new Blob(['solo píxeles'], { type })),
      }
      return lastCanvas
    },
  })
  for (const [filename, type, expected, received] of [
    ['fotito.2006.PNG','image/png', 'fotito_2006.png',false],
    ['NUL.png','image/png','Messenger.png', false],
    ['Dibujo.png','image/png','Dibujo.png',true],
    ['Imagen.png','image/png','Imagen.png',true],
  ]) {
    const media = await prepareRetroMedia(file(png, filename, type), received)
    assert.equal(media.name, expected)
    assert.equal(media.kind, 'image')
    assert.equal(media.blob.type, type)
    assert.equal(await media.blob.text(), 'solo píxeles')
    assert.equal(lastCanvas.width + lastCanvas.height, 0)
  }
  expectedPixels = [1200,674]
  assert.equal((await prepareRetroMedia(file(webp,'a.webp','image/webp'))).blob.type, 'image/png')
  expectedPixels = [1920,1080]
  const jpeg = await prepareRetroMedia(file(jpg, 'Fondo.jpeg', 'image/jpeg'))
  assert.equal(jpeg.name, 'Fondo.jpg')
  assert.equal(jpeg.blob.type, 'image/jpeg')
  expectedPixels = [1,1]
  await assert.rejects(prepareRetroMedia(file(png,'Dibujo.png','image/png'),true), /contenido/)
  assert.equal(closed, 7)
})

test('Medios · WAV y MP3 se reducen a PCM mono sin etiquetas y se validan en recepción', async (t) => {
  pcmMock(t)
  for (const input of [file(wav, 'Nota.wav','audio/x-wav'), file(mp3, 'Nota.mp3','audio/mpeg')]) {
    const media = await prepareRetroMedia(input)
    assert.equal(media.name, 'Nota.wav')
    assert.equal(media.kind, 'audio')
    assert.equal(media.blob.type, 'audio/wav')
    const buffer = Buffer.from(await media.blob.arrayBuffer())
    assert.equal(buffer.length, 44 + 8)
    assert.equal(buffer.readUInt16LE(22), 1)
    assert.equal(buffer.readUInt32LE(24), 32000)
    assert.equal(buffer.readUInt16LE(34), 16)
    assert.deepEqual([44,46,48,50].map(n => buffer.readInt16LE(n)), [-32768,32767,16384,0])
    const saved = await prepareRetroMedia(file(media.blob, 'Audio.wav', 'audio/wav'), true)
    assert.deepEqual(Buffer.from(await saved.blob.arrayBuffer()), buffer)
    assert.notEqual(saved.blob, media.blob)
  }
})

test('Medios · rechaza voz con vídeo y limita la duración tras decodificar', async (t) => {
  pcmMock(t, 32000 * 120 + 1)
  await assert.rejects(prepareRetroMedia(file(mp3, 'a.mp3')), /2 minutos/)
  // Contenedor WebM mínimo con tipo de pista 1 (video), luego 2 (audio).
  const header = Buffer.from('1a45dfa3874282847765626d18538067ff1654ae6b8dae8b8381018686415f4f5055531f43b675ffa38581000080f8','hex')
  await assert.rejects(prepareRetroMedia(file(header,'voz.webm','audio/webm;codecs=opus')), /voz Opus/)
  header[26] = 2
  await assert.rejects(prepareRetroMedia(file(header,'voz.webm','audio/webm;codecs=opus')), /2 minutos/)
})
