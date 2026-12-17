import type { tabLink, TabLink } from './local-peer.js'
import type { localCall } from './local-call.js'
// El servicio XMPP solo negocia invitaciones y descripciones SDP. Ni los datos
// del archivo ni las pistas de una llamada pasan por ese servicio.
export type PeerKind = 'image' | 'drawing' | 'wallpaper' | 'audio' | 'video-call' | 'audio-call'
export type PeerInfo = Readonly<{
  id: string
  jid: string
  kind: PeerKind
  incoming: boolean
  name: string
  size: number
  mime: string
  context: string
}>
type PeerCallbacks = {
  tabLink?:typeof tabLink
  localCall?:typeof localCall
  signal: (jid: string, event: object) => Promise<boolean>
  invite: (info: PeerInfo) => void
  progress: (info: PeerInfo, done: number) => void
  // Se confirma el envío solo después de la validación local del receptor.
  complete: (info: PeerInfo, file: Blob) => void | boolean | Promise<void | boolean>
  stream: (info: PeerInfo, stream: MediaStream, local: boolean) => void
  end: (info: PeerInfo, reason: string) => void
}
type PeerSession = {
  info: PeerInfo
  phase: 'invited' | 'preparing' | 'waiting-offer' | 'waiting-answer' | 'connecting' | 'active' | 'checking' | 'done'
  timeout?: ReturnType<typeof setTimeout>
  stopGather?: () => void
  token?:string
  codec?:Awaited<ReturnType<typeof localCall>>
  bridge?:TabLink
  stopTab?:()=>void
  pc?: RTCPeerConnection
  dc?: RTCDataChannel
  local?: MediaStream
  remote?: MediaStream
  file?: Blob
  buffer?: Uint8Array<ArrayBuffer>
  done: number
  reported: number
}
const peerChunk = 16 * 1024
const peerBytes = 8 * 1024 * 1024
const peerAddress = /^[a-f0-9]{32}@xp\.local\/xp$/
const peerUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const peerOffline = 'No se pudo establecer una conexión directa. Verificá la red de ambos equipos.'
const peerBadFile = 'Se canceló la transferencia porque el archivo no pasó la validación.'
const peerCall = (kind: PeerKind) => kind === 'video-call' || kind === 'audio-call'

function peerAllowed(kind: PeerKind, size: number, mime: string, context: string) {
  if (typeof context !== 'string' || !/^[a-zA-Z0-9_:@.-]{0,96}$/.test(context)) return false
  if (peerCall(kind)) return context === '' && size === 0 && mime === ''
  if (!Number.isSafeInteger(size) || size <= 0 || size > peerBytes) return false
  return (
    (kind === 'drawing' && mime === 'image/png') ||
    ((kind === 'image' || kind === 'wallpaper') && (mime === 'image/png' || mime === 'image/jpeg')) ||
    (kind === 'audio' && mime === 'audio/wav')
  )
}
function peerFilename(kind: PeerKind, mime: string) {
  if (peerCall(kind)) return ''
  if (kind === 'audio') return 'Audio.wav'
  if (kind === 'drawing') return 'Dibujo.png'
  const stem = kind === 'wallpaper' ? 'Fondo' : 'Imagen'
  return stem + (mime === 'image/jpeg' ? '.jpg' : '.png')
}
function peerSdp(kind: PeerKind, value: unknown): value is string {
  // No se permite negociar cámaras ni micrófonos a través de una invitación de archivo.
  if (typeof value !== 'string' || value.length > 15_600 || value.includes('\0')) return false
  const media = value.split(/\r\n|\r|\n/).filter((line) => /^m=/i.test(line))
  if (!peerCall(kind)) return media.length === 1 && /^m=application \d+ (?:UDP\/)?DTLS\/SCTP /i.test(media[0])
  const expected = kind === 'video-call' ? ['audio', 'video'] : ['audio']
  return media.length === expected.length && expected.every((m) =>
    media.some((line) => line.startsWith('m=' + m + ' ') && / (?:UDP\/TLS\/)?RTP\/SAVPF? /i.test(line)),
  )
}
function peerStop(stream?: MediaStream) {
  stream?.getTracks().forEach((track) => {
    track.onended = null
    track.stop()
  })
}

export class RetroPeer {
  private readonly hooks: PeerCallbacks
  private readonly sessions = new Map<string, PeerSession>()
  // Evitar que el emisor reutilice el id de un adjunto ya entregado en esta sesión.
  private readonly seen = new Set<string>()
  constructor(hooks: PeerCallbacks) {
    this.hooks = hooks
  }
  private active(s: PeerSession) {
    return this.sessions.get(s.info.id) === s
  }
  private arm(s: PeerSession, ms: number, reason = peerOffline) {
    clearTimeout(s.timeout)
    s.timeout = setTimeout(() => this.finish(s, reason, reason ? 'failed' : ''), ms)
  }
  private async signal(jid: string, id: string, op: string, fields: object = {}) {
    try {
      return await this.hooks.signal(jid, { type: 'rtc', id, op, ...fields })
    } catch {
      return false
    }
  }
  private async post(s: PeerSession, op: string, fields?: object) {
    if (!this.active(s)) return
    if (!(await this.signal(s.info.jid, s.info.id, op, fields)))
      this.finish(s, 'Se perdió la conexión con el contacto.')
  }
  private finish(s: PeerSession, reason: string, op = '') {
    if (!this.active(s)) return
    const { info, pc, dc } = s
    this.sessions.delete(info.id)
    clearTimeout(s.timeout)
    s.stopGather?.()
    s.stopTab?.()
    if (dc) {
      dc.onopen = dc.onclose = dc.onerror = dc.onmessage = dc.onbufferedamountlow = null
      dc.close()
    }
    if (pc) {
      pc.onconnectionstatechange = pc.ontrack = pc.ondatachannel = null
      pc.close()
    }
    peerStop(s.local)
    peerStop(s.remote)
    s.buffer = s.file = undefined
    if (op) void this.signal(info.jid, info.id, op)
    this.hooks.end(info, reason)
  }
  private fail(s: PeerSession, reason = peerOffline) {
    this.finish(s, reason, 'failed')
  }
  private available(info: PeerInfo) {
    if (this.sessions.size >= 12) return false
    let count = 0
    for (const s of this.sessions.values()) {
      if (peerCall(info.kind) && peerCall(s.info.kind)) return false
      if (s.info.jid === info.jid && ++count >= 3) return false
    }
    return true
  }
  private open(info: PeerInfo, file?: Blob): PeerSession {
    const s: PeerSession = { info: Object.freeze(info), phase: 'invited', file, done: 0, reported: 0 }
    this.sessions.set(info.id, s)
    this.seen.add(info.id)
    this.arm(s, 90_000, 'Venció la invitación.')
    return s
  }
  private request(jid: string, kind: PeerKind, context = '', file?: Blob, name = '') {
    if (typeof RTCPeerConnection !== 'function' || !globalThis.crypto?.randomUUID)
      throw Error('Esta función necesita un navegador compatible con WebRTC y una conexión segura.')
    if (peerCall(kind) && !navigator.mediaDevices?.getUserMedia)
      throw Error('No hay acceso a los dispositivos de la llamada. Abrí el sitio por HTTPS.')
    const size = file?.size ?? 0, mime = file?.type ?? ''
    if (!peerAddress.test(jid) || !peerAllowed(kind, size, mime, context)) throw Error(peerBadFile)
    const info = { id: crypto.randomUUID(), jid, kind, incoming: false, name, context, size, mime }
    if (!this.available(info)) throw Error('Terminá otra llamada o transferencia antes de continuar.')
    const s = this.open(info, file)
    // La ruta y el nombre local nunca forman parte de la invitación.
    void this.post(s, 'invite', { kind, context, size, mime })
    return s.info
  }
  send(jid: string, kind: PeerKind, blob: Blob, name: string, context = ''): PeerInfo {
    if (peerCall(kind) || !(blob instanceof Blob)) throw Error(peerBadFile)
    return this.request(jid, kind, context, blob, name)
  }
  call(jid: string, video: boolean): PeerInfo {
    return this.request(jid, video ? 'video-call' : 'audio-call')
  }
  accept(id: string) {
    const s = this.sessions.get(id)
    if (s?.info.incoming && s.phase === 'invited') void this.prepare(s)
  }
  decline(id: string) {
    const s = this.sessions.get(id)
    if (s?.info.incoming && s.phase === 'invited') this.finish(s, 'Rechazaste la invitación.', 'decline')
  }
  abort(id: string) {
    const s = this.sessions.get(id)
    if (s) this.finish(s, peerCall(s.info.kind) ? 'Llamada finalizada.' : 'Transferencia cancelada.', 'cancel')
  }
  drop(jid: string) {
    for (const s of [...this.sessions.values()])
      if (s.info.jid === jid) this.finish(s, 'El contacto se desconectó.')
  }
  clear() {
    for (const s of [...this.sessions.values()]) this.abort(s.info.id)
    this.seen.clear()
  }
  receive(jid: string, event: unknown) {
    if (!peerAddress.test(jid) || !event || typeof event !== 'object') return
    const e = event as Record<string, unknown>
    const { id, op } = e
    if (e.type !== 'rtc' || typeof id !== 'string' || !peerUUID.test(id)) return
    const s = this.sessions.get(id)
    if (op === 'invite') {
      const { kind, size, mime, context } = e as PeerInfo
      if (this.seen.has(id) || !peerAllowed(kind, size, mime, context)) return
      const info = { id, jid, kind, incoming: true, name: peerFilename(kind, mime), size, mime, context }
      if (!this.available(info)) {
        void this.signal(jid, id, 'busy')
        return
      }
      this.hooks.invite(this.open(info).info)
      return
    }
    // El id por sí solo no autoriza: debe coincidir el emisor autenticado y la fase.
    if (!s || s.info.jid !== jid || s.phase === 'done') return
    const incoming = s.info.incoming
    if (op === 'cancel' || op === 'failed') {
      this.finish(s, op === 'failed' ? 'El otro equipo no pudo completar la conexión.' :
        peerCall(s.info.kind) ? 'El contacto finalizó la llamada.' : 'El contacto canceló la transferencia.')
    } else if (s.phase === 'invited' && !incoming) {
      if (op === 'accept') void this.prepare(s,e.local)
      if (op === 'decline' || op === 'busy')
        this.finish(s, op === 'busy' ? 'El contacto está ocupado.' : 'El contacto rechazó la invitación.')
    } else if (
      (s.phase === 'waiting-offer' && incoming && op === 'offer') ||
      (s.phase === 'waiting-answer' && !incoming && op === 'answer')
    ) {
      s.stopTab?.()
      if (!peerSdp(s.info.kind, e.sdp)) return this.fail(s)
      s.phase = 'connecting'
      void this.remoteDescription(s, e.sdp).catch(() => this.fail(s))
    }
  }

  private async media(s: PeerSession) {
    const video = s.info.kind === 'video-call'
    const device = video ? 'la cámara y el micrófono' : 'el micrófono'
    if (!navigator.mediaDevices?.getUserMedia)
      return this.fail(s, 'No se puede acceder a ' + device + ' en este navegador. Verificá el acceso por HTTPS.')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: video && { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 20 } },
      })
      if (!this.active(s)) return peerStop(stream)
      s.local = stream
      for (const track of stream.getTracks())
        track.onended = () => this.fail(s, 'Se desconectó un dispositivo de la llamada.')
      this.hooks.stream(s.info, stream, true)
    } catch (error) {
      const name = (error as Error)?.name
      this.fail(s, name === 'NotAllowedError' || name === 'SecurityError'
        ? 'Permití el acceso a ' + device + ' en el navegador para llamar.'
        : 'No se pudo iniciar ' + device + '. Revisá los dispositivos disponibles.')
    }
  }
  private async tabSession(s:PeerSession,secret:unknown) {
    if(!this.hooks.tabLink||!this.hooks.localCall||typeof BroadcastChannel!=='function'||(typeof secret!=='string'&&!s.info.incoming))return false
    const {id,incoming,kind,mime,size}=s.info
    const token=incoming?Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join(''):secret
    if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return false
    let probing=true
    let resolve:(value:boolean)=>void=()=>{}
    const connected=new Promise<boolean>(done=>{resolve=done})
    const close=()=>{
      probing=false
      resolve(false)
      s.codec?.close()
      s.bridge?.close()
      s.bridge=undefined
    }
    const fail=()=>this.fail(s,'Se interrumpió la conexión entre pestañas.')
    const start=async()=>{
      if(!this.active(s)||!s.bridge)return
      s.phase='active'
      if(!s.local)return this.report(s)
      const codec=await this.hooks.localCall!(s.local,
        async data=>{if(this.active(s))await s.bridge?.send('media',data)},
        stream=>{
          if(!this.active(s)){peerStop(stream);return}
          s.remote=stream
          this.hooks.stream(s.info,stream,false)
        },fail)
      if(!this.active(s)){codec.close();return}
      s.codec=codec
      this.arm(s,45_000)
    }
    const bridge=await this.hooks.tabLink(id,incoming,token,async(op,data)=>{
      if(!this.active(s)||s.bridge!==bridge)return
      if(incoming&&s.phase==='waiting-offer') {
        if(op==='ping')await bridge.send('pong')
        if(op==='start')await start()
        return
      }
      if(!incoming&&probing&&s.phase==='preparing'&&op==='pong') {
        probing=false
        resolve(true)
        return
      }
      if(s.phase!=='active')return
      if(peerCall(kind)) {
        if(op==='media'&&s.codec) {
          this.arm(s,45000)
          s.codec.receive(data)
        }
        return
      }
      if(incoming&&op==='file'&&data.byteLength===size || !incoming&&op==='ok'&&data.byteLength===0){
        s.phase='checking'
        s.done=size
        this.report(s)
        const blob=incoming?new Blob([data],{type:mime}):s.file!
        if(await this.hooks.complete(s.info,blob)===false)return this.fail(s,peerBadFile)
        if(this.active(s)&&incoming)await bridge.send('ok')
        this.finish(s,'')
      }else this.fail(s,peerBadFile)
    },fail)
    if(!this.active(s)){bridge.close();return true}
    s.bridge=bridge
    s.stopTab=close
    if(incoming){s.token=token;return false}
    const timeout=setTimeout(()=>{if(probing)close()},600)
    await bridge.send('ping')
    const found=await connected
    clearTimeout(timeout)
    if(!this.active(s))return true
    if(!found)return false
    await bridge.send('start')
    await start()
    if(s.file&&this.active(s))await bridge.send('file',await s.file.arrayBuffer())
    return true
  }
  private async prepare(s: PeerSession, secret?:unknown) {
    // Nunca se consulta STUN ni se activa la cámara antes de la aceptación.
    s.phase = 'preparing'
    this.arm(s, 75_000, 'No se pudo completar la conexión a tiempo.')
    if (typeof RTCPeerConnection !== 'function')
      return this.fail(s, 'Tu navegador no admite conexiones directas mediante WebRTC.')
    try {
      const { kind, incoming } = s.info
      if (peerCall(kind)) await this.media(s)
      if (!this.active(s)) return
      if(this.hooks.tabLink){
        try{if(await this.tabSession(s,secret))return}
        catch{if(s.bridge)return this.fail(s)}
      }
      if(!this.active(s))return
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }],
        bundlePolicy: 'max-bundle',
      })
      s.pc = pc
      pc.ondatachannel = ({ channel }) => channel.close()
      pc.onconnectionstatechange = () => {
        if (!this.active(s) || s.phase === 'done') return
        switch (pc.connectionState) {
          case 'failed':
          case 'closed': return this.fail(s)
          case 'disconnected': return this.arm(s, 15_000)
          case 'connected':
            if (peerCall(kind)) {
              clearTimeout(s.timeout)
              s.phase = 'active'
            } else this.arm(s, 40_000)
        }
      }
      if (s.local) {
        const remote = s.remote = new MediaStream()
        pc.ontrack = ({ track }) => {
          if (!this.active(s) || (track.kind === 'video' && kind !== 'video-call')) return track.stop()
          remote.addTrack(track)
          this.hooks.stream(s.info, remote, false)
        }
        for (const t of s.local.getTracks()) pc.addTrack(t, s.local)
      } else this.data(s, pc)
      if (incoming) {
        s.phase = 'waiting-offer'
        await this.post(s, 'accept',s.token?{local:s.token}:undefined)
      } else await this.localDescription(s, true)
    } catch {
      this.fail(s)
    }
  }
  private async remoteDescription(s: PeerSession, sdp: string) {
    const { incoming } = s.info
    this.arm(s, 45_000)
    await s.pc!.setRemoteDescription({ type: incoming ? 'offer' : 'answer', sdp })
    if (incoming && this.active(s)) await this.localDescription(s, false)
  }
  private async localDescription(s: PeerSession, offer: boolean) {
    const pc = s.pc!
    const desc = offer ? await pc.createOffer() : await pc.createAnswer()
    if (!this.active(s)) return
    await pc.setLocalDescription(desc)
    // Dos mensajes, con sus candidatos ICE incluidos. No se envía un evento
    // XMPP por cada interfaz, ni se espera a un STUN que no responde.
    if (this.active(s) && pc.iceGatheringState !== 'complete') {
      await new Promise<void>((resolve) => {
        const finish = () => {
          clearTimeout(timer)
          pc.onicegatheringstatechange = null
          s.stopGather = undefined
          resolve()
        }
        const timer = setTimeout(finish, 3500)
        s.stopGather = finish
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === 'complete') finish()
        }
      })
    }
    if (!this.active(s)) return
    const sdp = pc.localDescription?.sdp
    if (!peerSdp(s.info.kind, sdp) || JSON.stringify(sdp).length > 16_000) return this.fail(s)
    if (pc.iceGatheringState==='complete' && 'onicecandidate' in pc && !/^a=candidate:/m.test(sdp))
      return this.fail(s,'Tu navegador no encontró una ruta WebRTC. Probá otra red para conectarte directamente.')
    if (offer) s.phase = 'waiting-answer'
    await this.post(s, offer ? 'offer' : 'answer', { sdp })
  }
  private report(s: PeerSession) {
    this.arm(s, 40_000)
    const now = performance.now()
    if (s.done === s.info.size || s.done === 0 || now - s.reported > 120) {
      s.reported = now
      this.hooks.progress(s.info, s.done)
    }
  }
  private data(s: PeerSession, pc: RTCPeerConnection) {
    const { incoming, size } = s.info
    const dc = s.dc = pc.createDataChannel('xp-file', { ordered: true, negotiated: true, id: 0 })
    dc.binaryType = 'arraybuffer'
    dc.bufferedAmountLowThreshold = peerChunk * 4
    let sending = false
    const pump = async () => {
      if (sending || incoming || s.phase !== 'active') return
      sending = true
      try {
        while (this.active(s) && s.done < size && dc.bufferedAmount < peerChunk * 16) {
          const bytes = await s.file!.slice(s.done, s.done + peerChunk).arrayBuffer()
          if (!this.active(s)) return
          dc.send(bytes)
          s.done += bytes.byteLength
          this.report(s)
        }
      } catch {
        this.fail(s)
      } finally {
        sending = false
      }
    }
    dc.onopen = () => {
      if (!this.active(s)) return
      s.phase = 'active'
      this.report(s)
      void pump()
    }
    dc.onbufferedamountlow = () => void pump()
    dc.onmessage = ({ data }) => {
      if (!this.active(s)) return
      if (s.phase !== 'active') return this.fail(s, peerBadFile)
      if (!incoming) {
        if (data !== 'ok' || s.done !== size) return this.fail(s, peerBadFile)
        s.phase = 'checking'
        void this.verify(s, s.file!).catch(() => this.fail(s, peerBadFile))
        return
      }
      if (!(data instanceof ArrayBuffer) || data.byteLength !== Math.min(peerChunk, size - s.done))
        return this.fail(s, peerBadFile)
      s.buffer ??= new Uint8Array(size)
      s.buffer.set(new Uint8Array(data), s.done)
      s.done += data.byteLength
      this.report(s)
      if (s.done === size && this.active(s)) {
        s.phase = 'checking'
        const file = new Blob([s.buffer], { type: s.info.mime })
        s.buffer = undefined
        void this.verify(s, file).catch(() => this.fail(s, peerBadFile))
      }
    }
    dc.onerror = dc.onclose = () => {
      if (s.phase === 'done') this.finish(s, '')
      else this.fail(s, 'La transferencia se interrumpió.')
    }
  }
  private async verify(s: PeerSession, blob: Blob) {
    if ((await this.hooks.complete(s.info, blob)) === false) return this.fail(s, peerBadFile)
    if (!this.active(s)) return
    if (!s.info.incoming) return this.finish(s, '')
    s.phase = 'done'
    // Mantener abierto el canal hasta que el emisor reciba la confirmación y lo cierre.
    s.dc!.send('ok')
    this.arm(s, 6000, '')
  }
}
