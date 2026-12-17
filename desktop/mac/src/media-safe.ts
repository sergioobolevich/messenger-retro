// Nunca mostramos, guardamos ni entregamos los bytes originales. El receptor
// admite únicamente los tres formatos producidos aquí y vuelve a codificarlos.
export const retroMediaAccept = '.jpg,.jpeg,.png,.webp,.wav,.mp3,.ogg,.oga,.opus,.webm,.m4a'

type RetroPreparedMedia = { blob: Blob; name: string; kind: 'image' | 'audio' }

export const prepareRetroMedia = (() => {
  const maxBytes = 8 * 1024 * 1024
  const maxSeconds = 120
  const rate = 32000
  const formats: Record<string, string[]> = {
    jpg: ['image/jpeg', 'image/pjpeg'],
    jpeg: ['image/jpeg', 'image/pjpeg'],
    png: ['image/png'],
    webp: ['image/webp'],
    mp3: ['audio/mpeg', 'audio/mp3'],
    wav: ['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave'],
    ogg: ['audio/ogg', 'audio/opus', 'application/ogg'],
    oga: ['audio/ogg', 'audio/opus', 'application/ogg'],
    opus: ['audio/ogg', 'audio/opus', 'application/ogg'],
    webm: ['audio/webm', 'video/webm'], // Algunos SO asignan video/webm incluso a archivos de voz.
    m4a: ['audio/mp4', 'audio/x-m4a', 'audio/m4a'],
  }

  function requireValid(ok: unknown, msg = 'El archivo está dañado o su contenido no corresponde al tipo indicado.'): asserts ok {
    if (!ok) throw new Error(msg)
  }
  function checkDuration(seconds: number) {
    requireValid(seconds > 0 && seconds <= maxSeconds, 'El audio debe durar como máximo 2 minutos.')
  }
  function checkSize(size: number) {
    requireValid(size > 0 && size <= maxBytes, 'Elegí un archivo de hasta 8 MB que no esté vacío.')
  }
  function info(file: File, received: boolean) {
    checkSize(file.size)
    const name = file.name.normalize('NFKC')
    const i = name.lastIndexOf('.')
    const ext = name.slice(i + 1).toLowerCase()
    const stem = name.slice(0, i)
    requireValid(
      i > 0 && name.length <= 255 && !/^[.\s]|[\p{C}<>:"/\\|?*%]|[.\s]$/u.test(stem) &&
        !/\.(?:exe|msi|com|bat|cmd|pif|dll|scr|ps1|js|vbs|jar|lnk|hta|html?|svg|php|apk|dmg|zip|rar|7z|pdf|docm|xlsm)\b/i.test(stem) &&
        Object.hasOwn(formats, ext),
      'Por seguridad solo se admiten imágenes JPG, PNG y WebP o audios MP3, WAV, OGG, WebM y M4A.',
    )
    const mime = file.type.split(';')[0].trim().toLowerCase()
    if (received) {
      requireValid(
        ['jpg', 'png', 'wav'].includes(ext) && file.type === formats[ext][0] && !stem.includes('.'),
        'Formato de transferencia no permitido.',
      )
    } else if (mime) {
      requireValid(formats[ext].includes(mime), 'La extensión y el tipo de archivo no coinciden.')
    }
    // No conservar extensiones dobles, rutas, caracteres de control ni nombres reservados de Windows.
    const safeName = [...stem.replace(/[^\p{L}\p{N}_ -]+/gu, '_')].slice(0, 58).join('').trim()
    const reserved = /^(?:aux|nul|prn|con|com[0-9]|lpt[0-9])$/i.test(safeName)
    return { ext, name: safeName && !reserved ? safeName : 'Messenger', mime: formats[ext][0] }
  }

  function dimensions(w: number, h: number, received: boolean) {
    requireValid(
      w > 0 && h > 0 && Math.max(w, h) <= (received ? 2560 : 8192) && w * h <= 24_000_000,
      'La imagen es demasiado grande o tiene dimensiones inválidas. El límite es 24 megapíxeles y 8192 píxeles por lado.',
    )
    return w * h
  }

  const pngCrc = Uint32Array.from({ length: 256 }, (_, value) => {
    for (let i = 0; i < 8; i++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    return value
  })

  // Se validan los límites y la estructura del contenedor ANTES de invocar
  // los decodificadores. Los errores de lectura fuera de rango se rechazan.
  function inspect(data: ArrayBuffer, ext: string, received: boolean, portraitSide=0) {
    const b = new Uint8Array(data)
    const v = new DataView(data)
    const end = b.length
    const u16 = (p: number) => v.getUint16(p, true)
    const u32 = (p: number) => v.getUint32(p, true)
    const be = (p: number) => v.getUint32(p)
    const at = (p: number, text: string) => {
      for (let i = 0; i < text.length; i++) if (b[p + i] !== text.charCodeAt(i)) return false
      return true
    }
    let pieces = 0
    let pixels = 0
    if (ext === 'png') {
      requireValid(at(0, '\x89PNG\r\n\x1a\n') && be(8) === 13 && at(12, 'IHDR'))
      pixels = dimensions(be(16), be(20), received)
      let image = false
      for (let p = 8; p + 12 <= end;) {
        const n = be(p)
        requireValid(++pieces < 8192 && n <= end - p - 12 && (p === 8 || !at(p + 4, 'IHDR')))
        const key = String.fromCharCode(...b.subarray(p + 4, p + 8))
        requireValid(!['acTL', 'fcTL', 'fdAT'].includes(key))
        if (received) requireValid(!['tEXt', 'iTXt', 'zTXt', 'eXIf'].includes(key))
        let crc = 0xffffffff
        for (let i = p + 4; i < p + 8 + n; i++) crc = (crc >>> 8) ^ pngCrc[(crc ^ b[i]) & 255]
        requireValid((~crc >>> 0) === be(p + 8 + n))
        if (at(p + 4, 'IDAT') && n) image = true
        if (at(p + 4, 'IEND')) {
          requireValid(image && n === 0 && p + 12 === end)
          return pixels
        }
        p += n + 12
      }
      throw new Error('La imagen PNG está incompleta.')
    }
    if (ext === 'jpg' || ext === 'jpeg') {
      requireValid(at(0, '\xff\xd8\xff'))
      let scan = false
      let haveScan = false
      for (let p = 2; p < end;) {
        if (scan) p = b.indexOf(255, p)
        requireValid(b[p] === 255)
        while (b[p] === 255) p++
        const code = b[p++]
        if (scan && (!code || (code >= 0xd0 && code <= 0xd7))) continue
        if (code === 0xd9) {
          requireValid(p === end && haveScan && pixels)
          return pixels
        }
        const length = v.getUint16(p)
        requireValid(++pieces < 4096 && length >= 2 && p + length <= end && code !== 0xd8 && code !== 0xdc)
        if (code >= 0xc0 && code <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(code)) {
          requireValid(!pixels && code <= 0xc2 && length >= 11 && b[p + 2] === 8)
          if(portraitSide)requireValid(v.getUint16(p+5)===portraitSide&&v.getUint16(p+3)===portraitSide)
          pixels = dimensions(v.getUint16(p + 5), v.getUint16(p + 3), received)
        }
        scan = code === 0xda
        if (scan) {
          requireValid(pixels)
          haveScan = true
        }
        p += length
      }
      throw new Error('La imagen JPG está incompleta.')
    }
    if (ext === 'webp' || ext === 'wav') {
      const wave = ext === 'wav'
      requireValid(at(0, 'RIFF') && u32(4) === end - 8 && at(8, wave ? 'WAVE' : 'WEBP'))
      let speed = 0, payload = 0, canvas = 0, alignment = 0
      for (let p = 12; p < end;) {
        const n = u32(p + 4), start = p + 8
        requireValid(++pieces < 1024 && start + n + (n & 1) <= end)
        if (wave) {
          if (at(p, 'fmt ')) {
            requireValid(!speed && n >= 16)
            const channels = u16(start + 2), hz = u32(start + 4), bits = u16(start + 14)
            requireValid(
              u16(start) === 1 && [1, 2].includes(channels) && hz >= 8000 && hz <= 96000 &&
              [8, 16, 24, 32].includes(bits) && u16(start + 12) === channels * bits / 8,
              'El WAV debe ser PCM mono o estéreo.',
            )
            alignment = u16(start + 12)
            speed = u32(start + 8)
            requireValid(speed === hz * channels * bits / 8)
            if (received) requireValid(p === 12 && n === 16 && channels === 1 && hz === rate && bits === 16)
          } else if (at(p, 'data')) {
            requireValid(speed && !payload && n > 0 && n % alignment === 0)
            if (received) requireValid(start === 44 && n === end - 44)
            payload = n
          }
        } else if (at(p, 'VP8X')) {
          requireValid(p === 12 && n === 10 && !(b[start] & 2))
          canvas = dimensions(1 + (u32(start + 4) & 0xffffff), 1 + (u32(start + 7) & 0xffffff), false)
        } else if (at(p, 'VP8L')) {
          requireValid(!pixels && n >= 5 && b[start] === 0x2f)
          const bits = u32(start + 1)
          pixels = dimensions((bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1, false)
        } else if (at(p, 'VP8 ')) {
          requireValid(!pixels && n >= 10 && at(start + 3, '\x9d\x01\x2a'))
          pixels = dimensions(u16(start + 6) & 0x3fff, u16(start + 8) & 0x3fff, false)
        } else requireValid(!at(p, 'ANIM') && !at(p, 'ANMF'))
        p = start + n + (n & 1)
      }
      if (wave) checkDuration(payload / speed)
      else requireValid(pixels && (!canvas || canvas === pixels))
      return pixels
    }
    if (ext === 'mp3') {
      let p = 0, duration = 0
      if (at(0, 'ID3')) {
        requireValid(b[3] >= 2 && b[3] <= 4 && b.subarray(6, 10).every(x => x < 128))
        p = 10 + b.subarray(6, 10).reduce((a, x) => a * 128 + x, 0) + (b[3] === 4 && b[5] & 16 ? 10 : 0)
      }
      const high = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
      const low = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]
      while (p < end) {
        if (p + 128 === end && at(p, 'TAG')) { p += 128; break }
        const version = (b[p + 1] >> 3) & 3
        const bitrate = (version === 3 ? high : low)[b[p + 2] >> 4]
        const hz = [44100, 48000, 32000][(b[p + 2] >> 2) & 3] / [4, 0, 2, 1][version]
        requireValid(b[p] === 255 && (b[p + 1] & 0xe6) === 0xe2 && version !== 1 && bitrate && hz)
        duration += (version === 3 ? 1152 : 576) / hz
        p += Math.floor((version === 3 ? 144000 : 72000) * bitrate / hz) + ((b[p + 2] >> 1) & 1)
        pieces++
      }
      requireValid(p === end && pieces > 1)
      checkDuration(duration - Math.min(.25, duration / 2)) // margen para las tramas de relleno
      return 0
    }
    if (ext === 'm4a') {
      // En los MP4 fragmentados de MediaRecorder, mdhd puede indicar duración cero.
      requireValid(at(4, 'ftyp'))
      let tracks = 0, audio = false, aac = false, media = false
      const boxes = (p: number, limit: number, depth: number) => {
        requireValid(depth <= 6)
        while (p < limit) {
          const n = be(p), t = p + 4, contents = p + 8
          requireValid(++pieces < 16384 && n >= 8 && p + n <= limit)
          if (at(t, 'mdat') && n > 8) media = true
          if (at(t, 'trak')) tracks++
          if (at(t, 'hdlr') && depth === 3) {
            requireValid(n >= 20 && at(contents + 8, 'soun'))
            audio = true
          }
          if (at(t, 'stsd')) {
            requireValid(n >= 52 && be(contents + 4) === 1 && at(contents + 12, 'mp4a'))
            requireValid([1, 2].includes(v.getUint16(contents + 32)))
            aac = true
          }
          if (at(t, 'mdhd') && b[contents] === 0) {
            const scale = be(contents + 12), duration = be(contents + 16)
            if (duration && duration !== 0xffffffff) checkDuration(Math.max(.001, duration / scale - .25))
          }
          if (['moov','trak','mdia','minf','stbl'].some(type => at(t, type))) boxes(contents, p + n, depth + 1)
          p += n
        }
      }
      boxes(0, end, 0)
      requireValid(tracks === 1 && audio && aac && media, 'El archivo M4A debe incluir una única pista de audio AAC.')
      return 0
    }
    if (ext === 'webm') {
      // Una sola pista Opus de MediaRecorder. El tamaño de Segment o Cluster
      // puede ser indefinido cuando se trata de una grabación en vivo.
      requireValid(be(0) === 0x1a45dfa3)
      let doc = false, tracks = 0, audio = false, opus = false, frames = 0, duration = 0
      const elements = (p: number, limit: number, depth: number) => {
        requireValid(depth <= 5)
        const vint = (id = false) => {
          const bytes = Math.clz32(b[p]) - 23
          requireValid(bytes <= (id ? 4 : 8) && p + bytes <= limit)
          let value = b[p++] & (id ? 255 : 255 >> bytes)
          for (let i = 1; i < bytes; i++) value = value * 256 + b[p++]
          return !id && value === 2 ** (7 * bytes) - 1 ? -1 : value
        }
        while (p < limit) {
          const key = vint(true), n = vint()
          const next = n === -1 && (key === 0x18538067 || key === 0x1f43b675) ? limit : p + n
          requireValid(++pieces < 32000 && next <= limit && next >= p)
          if (key === 0x4282) doc = n === 4 && at(p,'webm')
          if (key === 0xae) tracks++
          if (key === 0x83) audio = n === 1 && b[p] === 2
          if (key === 0x86) opus = n === 6 && at(p,'A_OPUS')
          if (key === 0x63a2) requireValid(n >= 19 && at(p, 'OpusHead') && [1, 2].includes(b[p + 9]))
          if (key === 0xa3 || key === 0xa1) {
            // Un paquete por bloque, sin lacing. La TOC de Opus da el tiempo
            // por trama antes de expandir los bytes comprimidos.
            requireValid(vint() > 0 && p + 3 < next && !(b[p + 2] & 6))
            const toc = b[p + 3], cfg = toc >> 3
            const count = (toc & 3) === 3 ? b[p + 4] & 63 : (toc & 3) ? 2 : 1
            const ms = cfg < 12 ? [10,20,40,60][cfg & 3] : cfg < 16 ? [10,20][cfg & 1] : [2.5,5,10,20][cfg & 3]
            requireValid(count && count * ms <= 120)
            duration += count * ms
            frames++
          }
          // Un nuevo Cluster cierra el anterior si no se conoce su longitud.
          if (key === 0x1f43b675 && n === -1) continue
          if ([0x1a45dfa3,0x18538067,0x1654ae6b,0xae,0x1f43b675,0xa0].includes(key))
            elements(p, next, depth + 1)
          p = next
        }
      }
      elements(0, end, 0)
      requireValid(doc && tracks === 1 && audio && opus && frames, 'El WebM debe ser una grabación de voz Opus.')
      checkDuration(Math.max(.001, duration / 1000 - .25))
      return 0
    }
    // Ogg con una sola pista Opus o Vorbis y sin secuencias encadenadas.
    let hz = 0, serial = 0
    for (let p = 0; p < end;) {
      requireValid(++pieces < 16384 && at(p, 'OggS') && b[p + 4] === 0 && p + 27 <= end)
      const offset = p + 27 + b[p + 26]
      const length = b.subarray(p + 27, offset).reduce((a, x) => a + x, 0)
      requireValid(offset + length <= end)
      if (!p) {
        serial = u32(p + 14)
        const opus = at(offset, 'OpusHead')
        requireValid((b[5] & 2) && (opus || at(offset, '\x01vorbis')) && [1,2].includes(b[offset + (opus ? 9 : 11)]))
        hz = opus ? 48000 : u32(offset + 12)
        requireValid(hz >= 8000 && hz <= 96000)
      } else requireValid(serial === u32(p + 14) && !(b[p + 5] & 2))
      const samples = v.getBigInt64(p + 6, true)
      if (samples > 0n) checkDuration(Math.max(.001, Number(samples) / hz - .25))
      p = offset + length
    }
    requireValid(hz && pieces > 1)
    return 0
  }

  async function photo(data: ArrayBuffer, mime: string, pixels: number): Promise<Blob> {
    requireValid(typeof createImageBitmap === 'function', 'El navegador no permite procesar imágenes.')
    const bitmap = await createImageBitmap(new Blob([data], { type: mime }))
      .catch(() => { throw new Error('No se pudo leer la imagen.') })
    const canvas = document.createElement('canvas')
    try {
      const { width, height } = bitmap
      requireValid(width * height === pixels)
      const ctx = canvas.getContext('2d')
      requireValid(ctx, 'El navegador no pudo preparar la imagen.')
      const type = mime === 'image/jpeg' ? 'image/jpeg' : 'image/png'
      for (const side of [2560, 1360]) {
        const ratio = Math.min(1, side / Math.max(width, height))
        canvas.width = Math.max(1, Math.round(width * ratio))
        canvas.height = Math.max(1, Math.round(height * ratio))
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
        const result = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, .93))
        requireValid(result && result.type === type && result.size)
        if (result.size <= maxBytes) return result
      }
      throw new Error('No se pudo reducir la imagen a 8 MB.')
    } finally {
      bitmap.close()
      canvas.width = canvas.height = 0
    }
  }

  async function audio(data: ArrayBuffer): Promise<Blob> {
    requireValid(typeof OfflineAudioContext === 'function', 'El navegador no permite procesar audios.')
    const ctx = new OfflineAudioContext(1, 1, rate)
    const sound = await ctx.decodeAudioData(data)
      .catch(() => { throw new Error('El navegador no pudo leer el audio. Probá otro archivo.') })
    requireValid([1, 2].includes(sound.numberOfChannels) && sound.sampleRate === rate)
    checkDuration(sound.length / rate)
    const samples = sound.length * 2
    const pcm = new DataView(new ArrayBuffer(44 + samples))
    pcm.setUint32(0, 0x52494646) // RIFF
    pcm.setUint32(4, 36 + samples, true)
    pcm.setUint32(8, 0x57415645) // WAVE
    pcm.setUint32(12, 0x666d7420) // fmt
    pcm.setUint32(16, 16, true)
    pcm.setUint16(20, 1, true)
    pcm.setUint16(22, 1, true)
    pcm.setUint32(24, rate, true)
    pcm.setUint32(28, rate * 2, true)
    pcm.setUint16(32, 2, true)
    pcm.setUint16(34, 16, true)
    pcm.setUint32(36, 0x64617461) // data
    pcm.setUint32(40, samples, true)
    const a = sound.getChannelData(0)
    const b = sound.numberOfChannels === 2 ? sound.getChannelData(1) : a
    for (let i = 0; i < sound.length; i++) {
      const value = Math.max(-1, Math.min(1, (a[i] + b[i]) / 2))
      pcm.setInt16(44 + i * 2, Math.round(value * (value < 0 ? 32768 : 32767)), true)
    }
    return new Blob([pcm], { type: 'audio/wav' })
  }

  return async (file: File, received = false, portraitSide=0): Promise<RetroPreparedMedia> => {
    const { ext, name, mime } = info(file, received)
    const data = await file.arrayBuffer()
    requireValid(data.byteLength === file.size)
    let pixels: number
    try {
      pixels = inspect(data, ext, received, portraitSide)
    } catch (err) {
      if (err instanceof RangeError) throw new Error('El archivo está incompleto o dañado.')
      throw err
    }
    const blob = pixels ? await photo(data, mime, pixels) : await audio(data)
    checkSize(blob.size)
    const suffix = blob.type === 'audio/wav' ? '.wav' : blob.type === 'image/jpeg' ? '.jpg' : '.png'
    return { blob, name: name + suffix, kind: pixels ? 'image' : 'audio' }
  }
})()
