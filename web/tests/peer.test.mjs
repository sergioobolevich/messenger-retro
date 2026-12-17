import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RetroPeer } from '../src/peer.ts'

const jid = (x) => x.repeat(32) + '@xp.local/xp'
const flush = async () => {
  for (let i = 0; i < 4; i++) await new Promise(resolve => setImmediate(resolve))
}
const file = (length = 100, type = 'image/png') =>
  new Blob([new Uint8Array(length).fill(127)], { type })
const invite = (fields = {}) => ({
  type: 'rtc', op: 'invite', id: crypto.randomUUID(),
  kind: 'drawing', size: 11, mime: 'image/png', context: '', ...fields,
})
const packet = (id, op, sdp) => ({ type: 'rtc', id, op, sdp })
const audioSdp = 'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n'
const videoSdp = audioSdp + 'm=video 9 UDP/TLS/RTP/SAVPF 125\r\n'
const fileSdp = 'v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n'

// Dobles de los objetos del navegador. Los datos solo cruzan por dc.send.
// El intercambio de eventos se mantiene separado para poder inspeccionarlo.
function setup(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const pcs = [], requests = [], streams = [], signal = []
  const replace = (target, key, value) => {
    const before = Object.getOwnPropertyDescriptor(target, key)
    Object.defineProperty(target, key, { configurable: true, value })
    t.after(() => {
      if (before) Object.defineProperty(target, key, before)
      else delete target[key]
    })
  }
  class Stream {
    tracks = []
    addTrack(track) { this.tracks.push(track) }
    getTracks() { return this.tracks }
  }
  function media(video = true) {
    const stream = new Stream()
    for (const kind of video ? ['video', 'audio'] : ['audio'])
      stream.addTrack({ kind, stopped: false, stop() { this.stopped = true } })
    streams.push(stream)
    return stream
  }
  const devices = {
    async getUserMedia(opts) {
      requests.push(opts)
      return media(!!opts.video)
    },
  }
  class Channel {
    bufferedAmount = 0
    packets = []
    close() { this.closed = true }
    send(data) {
      this.packets.push(data)
      this.bufferedAmount += data.byteLength || 0
    }
  }
  class PC {
    iceGatheringState = 'complete'
    tracks = []
    constructor(params) {
      this.params = params
      pcs.push(this)
    }
    close() { this.closed = true }
    createDataChannel(label, options) {
      assert.equal(options.negotiated, true)
      assert.equal(options.ordered, true)
      return this.dc = new Channel()
    }
    addTrack(track) { this.tracks.push(track) }
    async createOffer() {
      return { type: 'offer', sdp: this.dc ? fileSdp : this.tracks.length === 1 ? audioSdp : videoSdp }
    }
    async createAnswer() { return { type: 'answer', sdp: this.remoteDescription.sdp } }
    async setLocalDescription(desc) { this.localDescription = desc }
    async setRemoteDescription(desc) { this.remoteDescription = desc }
  }
  replace(globalThis, 'RTCPeerConnection', PC)
  replace(globalThis, 'MediaStream', Stream)
  replace(globalThis.navigator, 'mediaDevices', devices)
  function endpoint(id, other) {
    const log = { id, invites: [], complete: [], ended: [], streams: [], progress: [] }
    log.hooks = {
      signal: async (to, ev) => {
        signal.push(ev)
        assert.equal(to, other().id)
        other().peer.receive(id, JSON.parse(JSON.stringify(ev)))
        return true
      },
      invite: info => log.invites.push(info),
      stream: (info, stream, local) => log.streams.push({ info, stream, local }),
      progress: (_, n) => log.progress.push(n),
      complete: (info, blob) => { log.complete.push({ info, blob }) },
      end: (info, reason) => log.ended.push([info.id, reason]),
    }
    log.peer = new RetroPeer(log.hooks)
    return log
  }
  const a = endpoint(jid('a'), () => b), b = endpoint(jid('b'), () => a)
  t.after(() => {
    a.peer.clear()
    b.peer.clear()
  })
  return { a, b, signal, pcs, requests, streams, devices, media }
}

test('WebRTC · la invitación no incluye el nombre ni los bytes. Rechazar evita STUN y cámara', async t => {
  const { a, b, pcs, requests, signal } = setup(t)
  const picture = a.peer.send(b.id, 'image', file(), 'privado.png', 'grupo-123')
  assert.equal(picture.name, 'privado.png')
  assert.deepEqual(signal[0], invite({ id: picture.id, kind: 'image', size: 100, context: 'grupo-123' }))
  assert.equal(b.invites[0].name, 'Imagen.png')
  b.peer.decline(picture.id)
  const call = a.peer.call(b.id, true)
  assert.equal(b.invites[1].kind, 'video-call')
  a.peer.receive(jid('c'), packet(call.id, 'accept'))
  b.peer.receive(a.id, packet(call.id, 'offer', videoSdp))
  await flush()
  b.peer.decline(call.id)
  assert.equal(pcs.length + requests.length, 0)
  assert.equal(a.ended.length, 2)
  assert.match(a.ended[1][1], /rechazó/)
})

test('WebRTC · los fondos se negocian como imágenes y requieren aceptación individual', async t => {
  const { a, b, pcs, signal, requests } = setup(t)
  for (const mime of ['audio/wav', 'image/svg+xml', 'application/octet-stream', 'image/webp']) {
    b.peer.receive(a.id, invite({kind:'wallpaper', mime}))
    assert.throws(() => a.peer.send(b.id, 'wallpaper', file(12,mime), 'privado.png'))
  }
  assert.equal(b.invites.length, 0)
  const declined = a.peer.send(b.id, 'wallpaper', file(), 'privado.png')
  assert.equal(b.invites[0].name, 'Fondo.png')
  b.peer.decline(declined.id)
  assert.equal(pcs.length, 0)
  const info = a.peer.send(b.id, 'wallpaper', file(43, 'image/jpeg'), 'foto privada.jpg', 'grupo-1')
  assert.deepEqual(signal.at(-1), invite({
    id: info.id, kind: 'wallpaper', mime: 'image/jpeg', size: 43, context: 'grupo-1',
  }))
  assert.equal(b.invites[1].name, 'Fondo.jpg')
  assert.equal(pcs.length, 0)
  b.peer.accept(info.id)
  await flush()
  assert.equal(pcs.length, 2)
  const [dst, src] = pcs.map(pc => pc.dc)
  dst.onopen()
  src.onopen()
  await flush()
  dst.onmessage({ data: src.packets[0] })
  await flush()
  assert.equal(b.complete.length, 1)
  assert.equal(b.complete[0].info.kind, 'wallpaper')
  assert.equal(b.complete[0].info.context, 'grupo-1')
  assert.equal(b.complete[0].blob.type, 'image/jpeg')
  assert.deepEqual(dst.packets, ['ok'])
  assert.equal(requests.length, 0)
})

test('WebRTC · fragmentos ordenados, contrapresión y confirmación posterior a la validación', async t => {
  const { a, b, pcs, signal } = setup(t)
  const payload = file(324 * 1024 + 37)
  const info = a.peer.send(b.id, 'drawing', payload, 'nombre.png')
  b.peer.accept(info.id)
  b.peer.accept(info.id)
  await flush()
  assert.equal(pcs.length, 2)
  const [dst, src] = pcs.map(pc => pc.dc)
  const verified = Promise.withResolvers()
  let received
  b.hooks.complete = (_, blob) => {
    received = blob
    return verified.promise
  }
  dst.onopen()
  src.onopen()
  await flush()
  assert.equal(src.bufferedAmount, 256 * 1024)
  assert.equal(src.packets.length, 16)
  for (const p of src.packets.splice(0)) {
    assert.ok(p instanceof ArrayBuffer)
    dst.onmessage({ data: p })
  }
  src.bufferedAmount = 0
  src.onbufferedamountlow()
  await flush()
  assert.ok(src.packets.length > 1)
  for (const data of src.packets) dst.onmessage({ data })
  assert.deepEqual(await received.arrayBuffer(), await payload.arrayBuffer())
  assert.equal(received.type, payload.type)
  assert.equal(dst.packets.length, 0)
  assert.equal(a.complete.length, 0)
  verified.resolve(true)
  await flush()
  assert.deepEqual(dst.packets, ['ok'])
  src.onmessage({ data: dst.packets[0] })
  await flush()
  dst.onclose()
  assert.equal(a.complete.length, 1)
  for (const p of [a, b]) {
    assert.deepEqual(p.ended, [[info.id, '']])
    assert.equal(p.progress.at(-1), payload.size)
  }
  assert.ok(pcs.every(p => p.closed && p.dc.closed))
  assert.deepEqual(signal.map(p => p.op), ['invite', 'accept', 'offer', 'answer'])
  assert.ok(JSON.stringify(signal).length < 1024)
})

test('WebRTC · las validaciones de tipo, metadatos, origen, SDP y longitud preceden a la entrega', async t => {
  const { a, b, pcs, requests } = setup(t)
  for (const body of [
    { size: 0 }, { size: 8 * 1024 * 1024 + 1 }, { size: 1.9 }, { mime: 'image/jpeg' },
    { mime: 'application/octet-stream' }, { kind: 'audio' }, { kind: 'audio-call' },
    { context: '"><script>' }, { context: 'x'.repeat(97) }, { id: 'unsafe' },
  ]) b.peer.receive(a.id, invite(body))
  assert.equal(b.invites.length, 0)
  assert.throws(() => a.peer.send(b.id, 'audio', file(10, 'audio/mp3'), 'hola.mp3'))
  assert.throws(() => a.peer.send(b.id, 'image', file(10, 'text/html'), 'foto.png'))
  const first = a.peer.send(b.id, 'drawing', file(), 'uno.png')
  b.peer.accept(first.id)
  b.peer.receive(jid('f'), packet(first.id, 'offer', fileSdp))
  assert.equal(pcs[0].remoteDescription, undefined)
  b.peer.receive(a.id, packet(first.id, 'offer', videoSdp))
  await flush()
  assert.equal(pcs[0].remoteDescription, undefined)
  assert.equal(pcs[0].closed, true)
  assert.equal(requests.length, 0)
  assert.equal(b.complete.length, 0)
  const next = a.peer.send(b.id, 'audio', file(10, 'audio/wav'), 'voz.wav')
  b.peer.accept(next.id)
  await flush()
  const dst = pcs.at(-2).dc
  dst.onopen()
  dst.onmessage({ data: new ArrayBuffer(12) })
  assert.equal(b.complete.length, 0)
  assert.match(b.ended.at(-1)[1], /validación/)
})

test('WebRTC · un archivo inválido nunca se confirma al emisor', async t => {
  const { a, b, pcs } = setup(t)
  b.hooks.complete = async () => false
  const info = a.peer.send(b.id, 'audio', file(4, 'audio/wav'), 'voz.wav')
  b.peer.accept(info.id)
  await flush()
  const [dst, src] = pcs.map(pc => pc.dc)
  dst.onopen()
  src.onopen()
  await flush()
  dst.onmessage({ data: src.packets[0] })
  await flush()
  assert.equal(dst.packets.length, 0)
  assert.equal(a.complete.length, 0)
  assert.match(b.ended[0][1], /validación/)
  assert.ok(pcs.every(p => p.closed))
})

test('WebRTC · videollamada bilateral, exclusión de otras llamadas y liberación al colgar', async t => {
  const { a, b, pcs, requests, streams, media } = setup(t)
  const call = a.peer.call(b.id, true)
  assert.equal(requests.length, 0)
  b.peer.accept(call.id)
  await flush()
  assert.equal(requests.length, 2)
  assert.equal(pcs.length, 2)
  assert.ok(pcs.every(p => p.tracks.length === 2 && !p.dc))
  assert.throws(() => a.peer.call(b.id, false), /otra llamada/)
  for (const pc of pcs) {
    pc.connectionState = 'connected'
    pc.onconnectionstatechange()
    media().getTracks().forEach(track => pc.ontrack({ track }))
  }
  t.mock.timers.tick(100_000)
  assert.equal(a.ended.length + b.ended.length, 0)
  assert.ok(a.streams.some(s => !s.local && s.stream.getTracks().length === 2))
  assert.equal(b.streams[0].local, true)
  a.peer.abort(call.id)
  assert.ok(pcs.every(p => p.closed))
  assert.ok(streams.every(s => s.getTracks().every(track => track.stopped)))
  assert.equal(a.ended.length + b.ended.length, 2)
})

test('WebRTC · cancelar durante el permiso de micrófono detiene incluso una pista tardía', async t => {
  const { a, b, devices, media, pcs } = setup(t)
  const delayed = Promise.withResolvers()
  devices.getUserMedia = () => delayed.promise
  const call = a.peer.call(b.id, false)
  b.peer.accept(call.id)
  a.peer.clear()
  const unwanted = media(false)
  delayed.resolve(unwanted)
  await flush()
  assert.equal(unwanted.getTracks()[0].stopped, true)
  assert.equal(pcs.length, 0)
  assert.equal(b.streams.length, 0)
})

test('WebRTC · revocación, pérdida del contacto, permisos denegados y vencimiento', async t => {
  const { a, b, devices, streams, pcs } = setup(t)
  b.peer.accept(a.peer.call(b.id, false).id)
  await flush()
  assert.ok(pcs.every(pc => pc.tracks.length === 1 && pc.tracks[0].kind === 'audio'))
  b.peer.drop(a.id)
  a.peer.drop(b.id)
  assert.ok(streams.every(s => s.getTracks().every(track => track.stopped)))
  devices.getUserMedia = async () => { throw new DOMException('', 'NotAllowedError') }
  b.peer.accept(a.peer.call(b.id, false).id)
  await flush()
  assert.match(b.ended.at(-1)[1], /Permití el acceso/)
  a.peer.call(b.id, true)
  t.mock.timers.tick(95_000)
  assert.equal(a.ended.length, 3)
  assert.equal(b.ended.length, 3)
  assert.match(a.ended[2][1], /Venció/)
})

test('WebRTC · una invitación repetida no reemplaza el adjunto guardado en la sesión', t => {
  const { a, b } = setup(t)
  const known = invite()
  b.peer.receive(a.id, known)
  b.peer.receive(a.id, known)
  b.peer.decline(known.id)
  b.peer.receive(a.id, known)
  b.peer.receive(jid('c'), known)
  assert.equal(b.invites.length, 1)
})

test('WebRTC · al perder la señalización se termina el intento sin usar otro canal de datos', async t => {
  const { a, b, requests, pcs } = setup(t)
  a.hooks.signal = async () => false
  a.peer.send(b.id, 'image', file(), 'a.png')
  a.peer.call(b.id, true)
  await flush()
  assert.equal(a.ended.length, 2)
  assert.equal(pcs.length + requests.length, 0)
  assert.equal(b.invites.length, 0)
})
