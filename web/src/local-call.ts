// Dos ventanas del mismo navegador sin ruta ICE. El transporte autentica y
// cifra los paquetes. Esta capa solo procesa las pistas que el usuario aceptó.
export async function localCall(
  local: MediaStream,
  send: (bytes: ArrayBuffer) => Promise<void>,
  remote: (stream: MediaStream) => void,
  error: () => void,
): Promise<{ receive: (bytes: ArrayBuffer) => void, close: () => void }> {
  const hz = 16000, block = 512, width = 320, height = 240
  const mic = local.getAudioTracks()[0], camera = local.getVideoTracks()[0]
  if (!mic || mic.readyState !== 'live') throw Error('Falta el micrófono de la llamada.')
  const ac = new AudioContext({ sampleRate: hz })
  const stream = new MediaStream()
  const player = document.createElement('video')
  const canvas = () => {
    const el = document.createElement('canvas')
    el.width = width
    el.height = height
    return el
  }
  const tx = canvas(), rx = canvas()
  let timer = 0, closed = false, sending = false, decoding = false
  let shown = false, audioDue = 0, lastImage = -100, pending = 0
  let src: MediaStreamAudioSourceNode | undefined
  let sink: MediaStreamAudioDestinationNode | undefined
  let capture: ScriptProcessorNode | undefined

  function resume() {
    if (closed) return
    if (ac.state === 'suspended') void ac.resume().catch(() => {})
    if (camera && player.paused) void player.play().catch(() => {})
  }
  function close() {
    if (closed) return
    closed = true
    clearInterval(timer)
    document.removeEventListener('pointerdown', resume)
    document.removeEventListener('keydown', resume)
    player.pause()
    player.srcObject = null
    if (capture) {
      capture.onaudioprocess = null
      capture.disconnect()
    }
    src?.disconnect()
    sink?.disconnect()
    for (const track of stream.getTracks()) track.stop()
    void ac.close().catch(() => {})
    tx.width = rx.width = 0
  }
  function fail() {
    if (closed) return
    close()
    error()
  }
  function show() {
    if (shown || closed) return
    shown = true
    remote(stream)
  }

  // Aceptar únicamente JPEG del tamaño negociado. Comprobar las dimensiones
  // antes de invocar al decodificador. Limitar los segmentos y el trabajo en vuelo.
  function validJPEG(data: Uint8Array) {
    const n = data.length
    if (n < 24 || n > 65534 || data[0] !== 255 || data[1] !== 216 ||
        data[n - 2] !== 255 || data[n - 1] !== 217) return false
    let frame = false, markers = 0
    for (let p = 2; p + 4 < n && ++markers <= 64;) {
      if (data[p] !== 255) return false
      const code = data[p + 1], len = (data[p + 2] << 8) | data[p + 3]
      if (len < 2 || p + len + 2 >= n) return false
      if (code === 192) {
        if (frame || len !== 17 || data[p + 4] !== 8 ||
            ((data[p + 5] << 8) | data[p + 6]) !== height ||
            ((data[p + 7] << 8) | data[p + 8]) !== width || data[p + 9] !== 3) return false
        frame = true
      } else if (code === 218) return frame
      else if (![196, 219, 221, 224, 225, 226, 238].includes(code)) return false
      p += 2 + len
    }
    return false
  }

  // Un solo fotograma pendiente para que una pestaña en segundo plano no
  // acumule imágenes ni emita vídeo atrasado al volver a estar visible.
  function tick() {
    if (closed || sending || player.readyState < 2 || !camera) return
    const ctx = tx.getContext('2d', {alpha:false})!
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, width, height)
    if (camera.enabled && !camera.muted) {
      const factor = Math.min(width / player.videoWidth, height / player.videoHeight)
      const w = factor * player.videoWidth, h = factor * player.videoHeight
      ctx.drawImage(player, (width - w) / 2, (height - h) / 2, w, h)
    }
    sending = true
    tx.toBlob(async file => {
      try {
        if (closed || !file || file.size > 65534) return
        const packet = new Uint8Array(2 + file.size)
        packet[0] = 2
        packet.set(new Uint8Array(await file.arrayBuffer()), 2)
        if (!closed) await send(packet.buffer)
      } catch { fail() }
      finally { sending = false }
    }, 'image/jpeg', .64)
  }

  function receive(bytes: ArrayBuffer) {
    if (closed || bytes.byteLength < 2 || bytes.byteLength > 65536) return
    const packet = new Uint8Array(bytes)
    if (packet[1] !== 0) return
    if (packet[0] === 1) {
      if (bytes.byteLength !== 2 + block * 2 || !sink) return
      if (!camera) show()
      if (closed || ac.state !== 'running' || audioDue > ac.currentTime + .26) return
      const chunk = ac.createBuffer(1, block, hz)
      const samples = chunk.getChannelData(0), pcm = new Int16Array(bytes, 2)
      for (let i = 0; i < block; i++) samples[i] = pcm[i] / 32768
      const out = ac.createBufferSource()
      out.buffer = chunk
      out.connect(sink)
      out.onended = () => out.disconnect()
      if (audioDue < ac.currentTime) audioDue = ac.currentTime + .06
      out.start(audioDue)
      audioDue += block / hz
    } else if (packet[0] === 2 && camera && !decoding) {
      const now = performance.now(), data = packet.subarray(2)
      if (now - lastImage < 45 || !validJPEG(data)) return
      lastImage = now
      decoding = true
      void createImageBitmap(new Blob([data], {type:'image/jpeg'})).then(image => {
        try {
          if (closed || image.width !== width || image.height !== height) return
          rx.getContext('2d', {alpha:false})!.drawImage(image, 0, 0)
          show()
        } finally { image.close() }
      }).catch(fail).finally(() => { decoding = false })
    }
  }

  try {
    sink = ac.createMediaStreamDestination()
    stream.addTrack(sink.stream.getAudioTracks()[0])
    if (camera) {
      stream.addTrack(rx.captureStream(12).getVideoTracks()[0])
      player.muted = true
      player.playsInline = true
      player.srcObject = new MediaStream([camera])
      timer = window.setInterval(tick, 84)
    }
    src = ac.createMediaStreamSource(new MediaStream([mic]))
    // La salida del procesador permanece en silencio para evitar realimentación.
    capture = ac.createScriptProcessor(block, 1, 1)
    capture.onaudioprocess = ev => {
      if (closed || pending >= 3) return
      const packet = new Uint8Array(2 + block * 2)
      packet[0] = 1
      if (mic.enabled && !mic.muted) {
        const samples = ev.inputBuffer.getChannelData(0), pcm = new Int16Array(packet.buffer, 2)
        for (let i = 0; i < block; i++) pcm[i] = Math.max(-1, Math.min(1, samples[i])) * 32767
      }
      pending++
      void send(packet.buffer).catch(fail).finally(() => { pending-- })
    }
    src.connect(capture)
    capture.connect(ac.destination)
    document.addEventListener('pointerdown', resume)
    document.addEventListener('keydown', resume)
    resume()
    return { receive, close }
  } catch (e) {
    close()
    throw e
  }
}
