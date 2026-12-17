// Claves efímeras de una sola sesión XMPP. El transporte no recibe claves
// privadas, el secreto del canal ni el contenido de los mensajes.
export const sealedNS = 'urn:retro:xp:sealed:1'
const sealUTF = new TextEncoder()
const sealText = new TextDecoder('utf-8', { fatal: true })
const sealContext = (...parts: string[]) => sealUTF.encode(JSON.stringify([sealedNS, ...parts]))
const sealHex = (data: ArrayBuffer) => Array.from(new Uint8Array(data), n => n.toString(16).padStart(2, '0')).join('')
const sealBase64 = (data: Uint8Array) => btoa(String.fromCharCode(...data))
const sealJid = /^[0-9a-f]{32}@xp\.local\/xp$/
const sealCurve = { name: 'ECDH', namedCurve: 'P-256' }
function sealDecode(text: string, limit: number) {
  if (!text || text.length > limit || text.length % 4 || /[^A-Za-z0-9+/=]/.test(text)) throw Error('Sobre inválido')
  const binary = atob(text)
  if (btoa(binary) !== text) throw Error('Codificación inválida')
  return Uint8Array.from(binary, c => c.charCodeAt(0))
}
async function sealMaterial(bytes: ArrayBuffer | Uint8Array) {
  return crypto.subtle.importKey('raw', bytes, 'HKDF', false, ['deriveKey', 'deriveBits'])
}
function sealKdf(salt: Uint8Array, ...parts: string[]) {
  return { name: 'HKDF', hash: 'SHA-256', salt, info: sealContext(...parts) }
}
function sealKey(source: CryptoKey, salt: Uint8Array, ...parts: string[]) {
  return crypto.subtle.deriveKey(sealKdf(salt, ...parts), source, { name: 'AES-GCM', length: 256 }, false, ['encrypt','decrypt'])
}
export async function sealedRoute(secret: string) {
  if (!secret) return ''
  return sealHex(await crypto.subtle.digest('SHA-256', sealContext('route', secret)))
}

// Cada sentido y cada perfil tienen una clave exclusiva por sesión. El contador
// de 64 bits solo avanza al enviar, o tras verificar la etiqueta al recibir.
async function sealWrite(key: CryptoKey, seq: number, aad: Uint8Array, text: string) {
  const bytes = sealUTF.encode(text)
  if (bytes.length > 24576 || !Number.isSafeInteger(seq)) throw Error('Mensaje demasiado grande')
  const iv = new Uint8Array(12)
  new DataView(iv.buffer).setBigUint64(4, BigInt(seq))
  const payload = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, bytes)
  const out = new Uint8Array(12 + payload.byteLength)
  out.set(iv)
  out.set(new Uint8Array(payload), 12)
  return sealBase64(out)
}
async function sealRead(key: CryptoKey, counter: { received: number }, aad: Uint8Array, text: string, limit: number) {
  const data = sealDecode(text, limit)
  const view = new DataView(data.buffer)
  const seq = Number(view.getBigUint64(4))
  if (data.length < 29 || data.length > 24604 || view.getUint32(0) !== 0 ||
      !Number.isSafeInteger(seq) || seq <= counter.received) throw Error('Secuencia inválida')
  const bytes = await crypto.subtle.decrypt(
    { name:'AES-GCM', iv:data.subarray(0, 12), additionalData:aad }, key, data.subarray(12),
  )
  if (seq <= counter.received) throw Error('Sobre repetido')
  counter.received = seq
  return sealText.decode(bytes)
}

type SealKeys = { tx: CryptoKey; rx: CryptoKey; code: string }
type SealPin = {
  pub: string
  key: CryptoKey
  profile?: CryptoKey
  last: string
  value: string
  received: number
  pair?: Promise<SealKeys>
  messages: { sent: number; received: number }
}

export class XpSealed {
  readonly jid: string
  readonly pub: string
  readonly privateRoom: boolean
  private key: CryptoKey
  private secret: string
  private pins = new Map<string, SealPin>()
  private updates = 0
  private constructor(jid: string, pub: string, key: CryptoKey, secret: string) {
    this.jid = jid
    this.pub = pub
    this.key = key
    this.secret = secret
    this.privateRoom = !!secret
  }
  static async create(jid: string, secret = '') {
    if (!sealJid.test(jid) || (secret && !/^[a-f0-9]{64}$/.test(secret))) throw Error('Sesión inválida')
    const keys = await crypto.subtle.generateKey(sealCurve, false, ['deriveBits'])
    const pub = sealBase64(new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey)))
    return new XpSealed(jid, pub, keys.privateKey, secret)
  }
  private async profileKey(jid: string, pub: string) {
    const master = await sealMaterial(sealUTF.encode(this.secret))
    return sealKey(master, sealContext('presence'), 'profile', jid, pub)
  }
  async profile(data: string) {
    if (!this.privateRoom) throw Error('Canal sin clave')
    return sealWrite(await this.profileKey(this.jid, this.pub), ++this.updates, sealContext('profile'), data)
  }
  // Se conserva la primera clave de cada JID incluso si se oculta y reaparece.
  // En canales privados la etiqueta del perfil también autentica JID y clave.
  async observe(jid: string, pub: string, encrypted = '') {
    if (!sealJid.test(jid) || jid === this.jid || this.privateRoom !== !!encrypted || pub === this.pub)
      throw Error('Identidad inválida')
    let pin = this.pins.get(jid)
    if (pin && pin.pub !== pub) throw Error('Cambió la clave del contacto')
    if (!pin) {
      const bytes = sealDecode(pub, 88)
      if (bytes.length !== 65 || bytes[0] !== 4 || this.pins.size >= 4096) throw Error('Clave inválida')
      const key = await crypto.subtle.importKey('raw', bytes, sealCurve, false, [])
      const profile = this.privateRoom ? await this.profileKey(jid,pub) : undefined
      pin = { pub, key, profile, last:'', value:'', received:0, messages:{sent:0, received:0} }
    }
    if (pin.profile && pin.last !== encrypted) {
      pin.value = await sealRead(pin.profile, pin, sealContext('profile'), encrypted, 6144)
      pin.last = encrypted
    }
    const existing = this.pins.get(jid)
    if (existing && existing !== pin) throw Error('Presencia en conflicto')
    this.pins.set(jid, pin)
    return pin.value
  }
  private async agree(jid: string, pin: SealPin): Promise<SealKeys> {
    const shared = await crypto.subtle.deriveBits({ name:'ECDH', public:pin.key }, this.key, 256)
    const material = await sealMaterial(shared)
    new Uint8Array(shared).fill(0)
    const salt = sealContext('pair',this.secret)
    const first = this.jid < jid
    const ordered = first ? [this.jid,this.pub,jid,pin.pub] : [jid,pin.pub,this.jid,this.pub]
    const [tx,rx,bits] = await Promise.all([
      sealKey(material,salt,'messages',this.jid,this.pub,jid,pin.pub),
      sealKey(material,salt,'messages',jid,pin.pub,this.jid,this.pub),
      crypto.subtle.deriveBits(sealKdf(salt,'compare',...ordered), material, 80),
    ])
    return { tx,rx,code: sealHex(bits).toUpperCase().match(/.{4}/g)!.join(' ') }
  }
  private async peer(jid: string) {
    const pin = this.pins.get(jid)
    if (!pin) throw Error('Falta la clave del contacto')
    pin.pair ??= this.agree(jid,pin)
    return { keys:await pin.pair, counter:pin.messages }
  }
  async verification(jid: string) {
    return (await this.peer(jid)).keys.code
  }
  async pack(to: string, id: string, text: string) {
    const { keys, counter } = await this.peer(to)
    return sealWrite(keys.tx,++counter.sent,sealContext('message',this.jid,to,id),text)
  }
  async unpack(from: string, id: string, box: string) {
    const { keys, counter } = await this.peer(from)
    return sealRead(keys.rx,counter,sealContext('message',from,this.jid,id),box,32808)
  }
}
