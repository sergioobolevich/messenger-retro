import { deploymentOrigin } from './deployment.js'
import { XpSealed, sealedNS, sealedRoute } from './sealed.js'
import type { Contact, Profile } from './model.js'

type XpState = 'connecting' | 'online' | 'offline'
type XpKind = 'text' | 'nudge' | 'typing' | 'event'
type XpCallbacks = {
  onState(state: XpState): void
  onRoster(contacts: Contact[]): void
  onMessage(from: string, kind: XpKind, body: string): void
}
type XpOutgoing = { id: string; to: string; packet: string; resolve(ok: boolean): void }

const xpNS = {
  bosh: 'http://jabber.org/protocol/httpbind',
  sasl: 'urn:ietf:params:xml:ns:xmpp-sasl',
  bind: 'urn:ietf:params:xml:ns:xmpp-bind',
  client: 'jabber:client',
  nick: 'http://jabber.org/protocol/nick',
  profile: 'urn:retro:xp',
}
const xpJid = /^[a-f0-9]{32}@xp\.local\/xp$/
const xpShow = { online: 'chat', busy: 'dnd', away: 'away', brb: 'away', phone: 'dnd', lunch: 'xa' }
const xpHidden = `<presence xmlns='${xpNS.client}' type='unavailable'/>`

// Canales compartidos sin cuentas. El mismo origen y la misma clave deben
// producir el mismo identificador para usuarios distintos. Nunca se persiste.
export async function xpChannel(password: string): Promise<string> {
  if (password === '') return ''
  if (password.length > 256 || !password.trim() || /[\uD800-\uDFFF]/u.test(password))
    throw Error('La clave del canal no es válida.')
  if (!globalThis.crypto?.subtle)
    throw Error('Para entrar a un canal privado usá HTTPS o localhost.')
  const utf8 = new TextEncoder()
  const material = await crypto.subtle.importKey(
    'raw', utf8.encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits'],
  )
  const salt = utf8.encode('urn:retro:xp:channel:1:' + deploymentOrigin)
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 600_000, hash: 'SHA-256' }, material, 256,
  )
  return Array.from(new Uint8Array(bits), (n) => n.toString(16).padStart(2, '0')).join('')
}

function xpValidEvent(body: string): boolean {
  if (body.length > 16384 || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/u.test(body)) return false
  try {
    const data = JSON.parse(body)
    if (!data || !['rtc', 'group', 'wink', 'background', 'format', 'portrait'].includes(data.type)) return false
    if(data.type==='portrait'){
      if(Object.keys(data).length!==3)return false
      if(data.op!=='link')return ['show','get','busy'].includes(data.op)&&typeof data.tag==='string'&&
        (data.tag===''&&data.op==='show'||/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(data.tag))
      if(data.event?.type!=='rtc')return false
    }
    if (data.type === 'format') return Object.keys(data).length===2 && typeof data.code==='string' &&
      /^([0-6])-(?:[89]|1\d|2[0-4])-[a-fA-F0-9]{6}-[0-7]$/.test(data.code)
    if (data.type === 'background') {
      return Object.keys(data).length===5 && ['invite','accept','decline'].includes(data.op) &&
        typeof data.nonce==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(data.nonce) &&
        Number.isInteger(data.n) && data.n>=1 && data.n<=8 && typeof data.room==='string' &&
        (!data.room||/^g-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(data.room))
    }
    if (data.type === 'wink' && (typeof data.id !== 'string' || !/^[a-z0-9_-]{1,64}$/i.test(data.id))) return false
    return !/(?:data:(?:image|audio|video|application|text)\/|blob:https?:)/i.test(body)
  } catch {
    return false
  }
}

function xpText(input: string, limit: number) {
  return input
    .slice(0, limit)
    .replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

function xpPacket(kind: unknown, body: unknown): kind is XpKind {
  if (typeof body !== 'string') return false
  if (kind === 'event') return xpValidEvent(body)
  if (kind === 'text') return body.length <= 3200 && [...body].length <= 1600 && !!xpText(body,3200).trim()
  return (kind === 'nudge' || kind === 'typing') && body === ''
}

function xpPresence({ name, status, personal, avatar, scene }: Profile) {
  if (!Object.hasOwn(xpShow, status)) return xpHidden
  const n = Number.isInteger(avatar) && avatar >= 0 && avatar <= 13 ? avatar : 0
  return JSON.stringify({ name:name.trim().slice(0,80) || 'Visitante', status, personal:personal.slice(0,500), avatar:n, ...(scene && Number.isInteger(scene) && scene>0 && scene<=5?{scene}:{}) })
}

async function xpAnnounce(box: XpSealed, value: string) {
  if (value === xpHidden) return xpHidden
  const {name,status,personal,avatar,scene} = JSON.parse(value)
  const identity = box.privateRoom
    ? `<profile xmlns='${sealedNS}' key='${box.pub}'>${await box.profile(value)}</profile>`
    : `<show>${xpShow[status as keyof typeof xpShow]}</show><status>${xpText(personal,500)}</status><nick xmlns='${xpNS.nick}'>${xpText(name,80)}</nick><x xmlns='${xpNS.profile}' state='${status}' avatar='${avatar}'${scene?` scene='${scene}'`:''}/><key xmlns='${sealedNS}'>${box.pub}</key>`
  return `<presence xmlns='${xpNS.client}'>${identity}</presence>`
}

function xpChild(node: Element, localName: string, namespaceURI: string) {
  return Array.from(node.children).find(
    (el) => el.localName === localName && el.namespaceURI === namespaceURI,
  )
}

async function xpContact(box: XpSealed, node: Element): Promise<Contact | undefined> {
  const id = node.getAttribute('from') || ''
  if (!xpJid.test(id) || node.getAttribute('type') === 'unavailable') return
  const closed = xpChild(node, 'profile', sealedNS)
  let data
  if (box.privateRoom) {
    if (!closed || node.children.length !== 1) return
    const value = await box.observe(id, closed.getAttribute('key') || '', closed.textContent || '')
    data = JSON.parse(value)
  } else {
    const key = xpChild(node, 'key', sealedNS)
    if (closed || !key || node.children.length !== 5) return
    await box.observe(id, key.textContent || '')
    const x = xpChild(node, 'x', xpNS.profile)
    data = {
      name: xpChild(node, 'nick', xpNS.nick)?.textContent,
      personal: xpChild(node, 'status', xpNS.client)?.textContent,
      status: x?.getAttribute('state'), avatar:Number(x?.getAttribute('avatar')), scene:Number(x?.getAttribute('scene')),
    }
  }
  const { name, status, personal, avatar } = data
  if (typeof name !== 'string' || !name.trim() || name.length > 80 || typeof personal !== 'string' ||
    personal.length > 500 || typeof status !== 'string' || !Object.hasOwn(xpShow,status) ||
    !Number.isInteger(avatar) || avatar < 0 || avatar > 13) return
  return { id, name, personal, status: status as keyof typeof xpShow, avatar, ...(Number.isInteger(data.scene)&&data.scene>0&&data.scene<=5?{scene:data.scene}:{}), group:'En Windows XP' }
}

class XpBinding {
  constructor(private readonly endpoint:string){}
  box!: XpSealed
  sid = ''
  jid = ''
  rid = crypto.getRandomValues(new Uint32Array(1))[0] + 1
  controller = new AbortController()
  wake?: () => void
  private post(content = '', attributes = '', closing = false, rid = this.rid++, sid = this.sid) {
    const session = sid ? ` sid='${sid}'` : ''
    return fetch(this.endpoint, {
      method: 'POST',
      mode: 'same-origin',
      credentials: 'same-origin',
      redirect: 'error',
      cache: 'no-store',
      referrerPolicy: 'origin',
      headers: { 'Content-Type': 'text/xml; charset=utf-8' },
      body: `<body xmlns='${xpNS.bosh}' rid='${rid}'${session}${attributes}>${content}</body>`,
      keepalive: closing,
      signal: closing ? undefined : this.controller.signal,
    })
  }
  async request(content = '', attributes = '') {
    const timeout = setTimeout(() => this.controller.abort(), 15000)
    try {
      const res = await this.post(content, attributes)
      if(res.status===401 && !this.controller.signal.aborted)window.dispatchEvent(new Event('token-expired'))
      if (!res.ok) throw Error('No se pudo conectar a Messenger.')
      const text = await res.text()
      this.controller.signal.throwIfAborted()
      if (/<!DOCTYPE/i.test(text)) throw Error('XML no permitido.')
      const root = new DOMParser().parseFromString(text, 'application/xml').documentElement
      if (
        root.localName !== 'body' ||
        root.namespaceURI !== xpNS.bosh ||
        root.getAttribute('type') === 'terminate' ||
        root.getAttribute('type') === 'error'
      ) {
        throw Error('Sesión de Messenger interrumpida.')
      }
      return root
    } finally {
      clearTimeout(timeout)
    }
  }
  async open(channel: string) {
    const route = await sealedRoute(channel)
    this.controller.signal.throwIfAborted()
    const scope = route ? ` xmlns:xp='${xpNS.profile}' xp:channel='${route}'` : ''
    const initial = await this.request(
      '',
      " to='xp.local' ver='1.6' hold='0' wait='0' xml:lang='es' xmpp:version='1.0' xmlns:xmpp='urn:xmpp:xbosh'" + scope,
    )
    const sid = initial.getAttribute('sid') || ''
    if (!/^[a-f0-9]{64}$/.test(sid)) throw Error('Sesión inválida.')
    this.sid = sid
    if (channel && initial.getAttribute('xp:private') !== 'true')
      throw Error('El servidor no confirmó el canal privado.')
    const auth = await this.request(`<auth xmlns='${xpNS.sasl}' mechanism='ANONYMOUS'/>`)
    if (!xpChild(auth, 'success', xpNS.sasl)) throw Error('Sesión anónima rechazada.')
    const features = await this.request('', " xmpp:restart='true' xmlns:xmpp='urn:xmpp:xbosh'")
    if (!features.getElementsByTagNameNS(xpNS.bind, 'bind').length) throw Error('Recurso no disponible.')
    const response = await this.request(
      `<iq xmlns='${xpNS.client}' type='set' id='bind'><bind xmlns='${xpNS.bind}'><resource>xp</resource></bind></iq>`,
    )
    const iq = xpChild(response, 'iq', xpNS.client)
    const jid = iq?.getElementsByTagNameNS(xpNS.bind, 'jid')[0]?.textContent || ''
    if (iq?.getAttribute('type') !== 'result' || iq.getAttribute('id') !== 'bind' || !xpJid.test(jid)) {
      throw Error('Identidad de Messenger inválida.')
    }
    this.jid = jid
    this.box = await XpSealed.create(jid, channel)
  }
  wait(ms: number) {
    return new Promise<void>((resolve) => {
      const timer = setTimeout(() => this.wake?.(), ms)
      this.wake = () => {
        clearTimeout(timer)
        this.wake = undefined
        resolve()
      }
    })
  }
  // Si el usuario vuelve a la ventana, interrumpir la espera del sondeo.
  // No modificar las pausas de reconexión ni iniciar dos solicitudes BOSH a la vez.
  async waitForMessages() {
    if (typeof document === 'undefined') return this.wait(2100)
    const resume = () => { if (!document.hidden) this.wake?.() }
    document.addEventListener('visibilitychange', resume)
    try {
      await this.wait(document.hidden ? 8000 : 2100)
    } finally {
      document.removeEventListener('visibilitychange', resume)
    }
  }
  end() {
    this.wake?.()
    this.controller.abort()
    const { sid, rid } = this
    this.sid = ''
    if (!sid) return
    // Si el último POST no llegó, el servidor todavía espera ese mismo rid.
    const close = (requestId: number) => this.post('', " type='terminate'", true, requestId, sid)
    void close(rid)
      .then(async (res) => {
        if (res.ok && /condition=["']item-not-found["']/.test(await res.text())) await close(rid - 1)
      })
      .catch(() => {})
  }
}

/** Un único ciclo serializa presencia, mensajes y consultas BOSH para respetar el orden de rid. */
export class XpXmpp {
  private callbacks: XpCallbacks
  private channel = ''
  private state: XpState = 'offline'
  private session?: XpBinding
  private presence = xpHidden
  private contacts = new Set<string>()
  private rosterKey = ''
  private queue: XpOutgoing[] = []
  private lastTyping = new Map<string, number>()

  constructor(callbacks: XpCallbacks) {
    this.callbacks = callbacks
  }
  get myJid(): string {
    return this.state === 'online' ? this.session?.jid ?? '' : ''
  }
  async verification(jid: string) {
    const session = this.session
    if (!session || !this.contacts.has(jid) || this.state !== 'online') return ''
    const code = await session.box.verification(jid).catch(() => '')
    return session === this.session && this.contacts.has(jid) ? code : ''
  }
  setChannel(key: string) {
    if (key !== '' && !/^[0-9a-f]{64}$/.test(key)) throw Error('Identificador de canal inválido.')
    if (this.session && key !== this.channel) throw Error('Cerrá la sesión antes de cambiar de canal.')
    this.channel = key
  }
  private change(state: XpState) {
    if (this.state === state) return
    this.state = state
    this.callbacks.onState(state)
  }
  private endpoint='/http-bind'
  start(profile: Profile, phone=false) {
    this.endpoint=phone?'/phone-bind':'/http-bind'
    if (this.session) {
      this.update(profile)
      return
    }
    this.presence = xpPresence(profile)
    void this.run()
  }
  update(profile: Profile) {
    const next = xpPresence(profile)
    if (this.presence === next) return
    this.presence = next
    if (next === xpHidden) this.rejectQueue()
    if (this.state === 'online') this.session?.wake?.()
  }
  stop() {
    const current = this.session
    this.session = undefined
    current?.end()
    this.presence = xpHidden
    this.clear()
  }
  send(to: string, kind: XpKind, body = ''): Promise<boolean> {
    if (kind === 'typing' || kind === 'nudge') body = ''
    if (
      this.state !== 'online' ||
      this.presence === xpHidden ||
      !this.contacts.has(to) ||
      this.queue.length >= 64 ||
      !xpPacket(kind,body)
    ) {
      return Promise.resolve(false)
    }
    if (kind === 'typing') {
      const now = Date.now()
      if (now - (this.lastTyping.get(to) ?? -Infinity) < 3000) return Promise.resolve(true)
      this.lastTyping.set(to, now)
    }
    const id = crypto.randomUUID()
    const packet = JSON.stringify([kind, body])
    if (new TextEncoder().encode(packet).length > 24576) return Promise.resolve(false)
    return new Promise((resolve) => {
      this.queue.push({ id, to, packet, resolve })
      this.session?.wake?.()
    })
  }
  private rejectQueue() {
    for (const pending of this.queue.splice(0)) pending.resolve(false)
  }
  private clear() {
    this.rejectQueue()
    this.lastTyping.clear()
    this.contacts.clear()
    const hadRoster = !!this.rosterKey
    this.rosterKey = ''
    this.change('offline')
    if (hadRoster) this.callbacks.onRoster([])
  }
  private async snapshot(session: XpBinding, root: Element, outgoing?: XpOutgoing) {
    const roster = new Map<string, Contact>()
    const messages: Element[] = []
    let ok = true
    for (const el of root.children) {
      if (el.namespaceURI !== xpNS.client) continue
      if (el.localName === 'presence') {
        const contact = await xpContact(session.box, el).catch(() => undefined)
        if (this.session !== session) return false
        if (contact && contact.id !== session.jid) roster.set(contact.id, contact)
      }
      if (el.localName !== 'message') continue
      if (el.getAttribute('type') === 'error') {
        if (el.getAttribute('id') === outgoing?.id) ok = false
      } else if (el.getAttribute('type') === 'chat') messages.push(el)
    }
    this.contacts = new Set(roster.keys())
    for (const id of this.lastTyping.keys()) if (!this.contacts.has(id)) this.lastTyping.delete(id)
    const list = Array.from(roster.values())
    const key = JSON.stringify(list)
    if (key !== this.rosterKey || messages.length) {
      this.rosterKey = key
      this.callbacks.onRoster(list)
    }
    for (const message of messages) {
      if (this.session !== session || this.presence === xpHidden) break
      const from = message.getAttribute('from') || ''
      if (!this.contacts.has(from)) continue
      const id = message.getAttribute('id') || ''
      if (message.getAttribute('to') !== session.jid || !/^[a-zA-Z0-9_.:-]{1,80}$/.test(id) ||
          message.children.length !== 1) continue
      const sealed = xpChild(message, 'sealed', sealedNS)
      if (!sealed || sealed.children.length) continue
      let packet
      try {
        packet = JSON.parse(await session.box.unpack(from,id,sealed.textContent || ''))
      } catch {
        continue
      }
      if (this.session !== session || this.presence === xpHidden || !this.contacts.has(from)) break
      if (Array.isArray(packet) && packet.length === 2 && xpPacket(packet[0],packet[1]))
        this.callbacks.onMessage(from,packet[0],packet[1])
    }
    return ok
  }
  private async run() {
    let backoff = 1000
    for (;;) {
      const session = new XpBinding(this.endpoint)
      this.session = session
      this.change('connecting')
      try {
        await session.open(this.channel)
        let sent = ''
        while (this.session === session) {
          const current = this.presence
          const outgoing = sent === current ? this.queue[0] : undefined
          if (outgoing && !this.contacts.has(outgoing.to)) {
            this.queue.shift()?.resolve(false)
            continue
          }
          let xml = ''
          if (sent !== current) xml = await xpAnnounce(session.box, current)
          if (outgoing) {
            const { to, id, packet } = outgoing
            const sealed = await session.box.pack(to,id,packet)
            if (this.queue[0] !== outgoing) continue
            xml = `<message xmlns='${xpNS.client}' to='${to}' type='chat' id='${id}'><sealed xmlns='${sealedNS}'>${sealed}</sealed></message>`
          }
          if (this.session !== session) return
          if (this.presence !== current) continue
          const root = await session.request(xml)
          if (this.session !== session) return
          sent = current
          backoff = 1000
          this.change('online')
          if (this.session !== session) return
          const ok = await this.snapshot(session, root, outgoing)
          if (outgoing && this.queue[0] === outgoing) this.queue.shift()?.resolve(ok)
          if (this.session !== session) return
          if (sent === this.presence && !this.queue.length) {
            await session.waitForMessages()
          }
        }
        return
      } catch {
        if (this.session !== session) return
        session.end()
        // Si se perdió una respuesta no se puede saber si se entregó. Evitar reenvíos duplicados.
        this.clear()
        if (this.session !== session) return
        await session.wait(backoff)
        if (this.session !== session) return
        backoff = Math.min(30000, backoff * 2)
      }
    }
  }
}
