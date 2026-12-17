import { random, digest } from './common.mjs'
// Gramática del cliente XP. Sólo se admite un JID previamente verificado por SMS.
// El servidor ignora cualquier remitente declarado por el cliente. BOSH con una petición a la vez
// y una única estrofa por petición. No hay federación ni historial en el servidor.
const BOSH = 'http://jabber.org/protocol/httpbind'
const XBOSH = 'urn:xmpp:xbosh'
const STREAM = 'http://etherx.jabber.org/streams'
const CLIENT = 'jabber:client'
const SASL = 'urn:ietf:params:xml:ns:xmpp-sasl'
const BIND = 'urn:ietf:params:xml:ns:xmpp-bind'
const SEALED = 'urn:retro:xp:sealed:1'
const TTL = 180
export const MAX_BYTES = 34 * 1024
const chars = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const escapeXML = (value) =>
  value.replace(
    /[<>&'"\r]/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;', '\r': '&#13;' })[c],
  )
function reply(data = '', attributes = '', status = 200) {
  return new Response(`<body xmlns="${BOSH}"${attributes ? ' ' + attributes : ''}>${data}</body>`, {
    status,
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  })
}
function terminate(reason = '', status = 200) {
  return reply('', 'type="terminate"' + (reason ? ` condition="${reason}"` : ''), status)
}
function valid(ok) {
  if (!ok) throw new SyntaxError('Invalid BOSH request')
}
// Gramática reducida. Se consume la entrada completa, sin DTD, comentarios,
// instrucciones, atributos duplicados, contenido mixto ni expansión de entidades.
function decode(text) {
  valid(!text.includes(']]>'))
  const result = text.replace(
    /&(amp;|quot;|lt;|gt;|apos;|#(?:[0-9]{1,7}|x[0-9a-fA-F]{1,6});)?/g,
    (_, ref) => {
      valid(ref)
      const name = ref.slice(0, -1)
      return name[0] === '#'
        ? String.fromCodePoint(Number(name[1] === 'x' ? '0' + name.slice(1) : name.slice(1)))
        : chars[name]
    },
  )
  valid(!/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/u.test(result))
  return result
}
function parseXML(xml) {
  xml = xml.replace(/\r\n?/g, '\n').trim()
  let position = 0,
    count = 0
  function node(depth) {
    valid(depth < 5 && ++count <= 12)
    const start = /^<([a-z][a-z0-9-]*)/.exec(xml.slice(position))
    valid(start)
    const name = start[1],
      attrs = Object.create(null),
      children = []
    position += start[0].length
    for (let i = 0; ; i++) {
      valid(i < 20)
      const end = /^[ \n\t]*(\/?>)/.exec(xml.slice(position))
      if (end) {
        position += end[0].length
        if (end[1] === '/>') return { name, attrs, children, text: '' }
        break
      }
      const attr = /^[ \t\n]+([\w:.-]+)[ \t\n]*=[ \t\n]*(?:"([^"<]*)"|'([^'<]*)')/.exec(xml.slice(position))
      valid(attr && !(attr[1] in attrs))
      attrs[attr[1]] = decode(attr[2] ?? attr[3])
      position += attr[0].length
    }
    let text = ''
    for (;;) {
      const next = xml.indexOf('<', position)
      valid(next >= 0)
      text += decode(xml.slice(position, next))
      position = next
      if (xml.startsWith('</' + name + '>', position)) {
        position += name.length + 3
        valid(!children.length || !text.trim())
        return { name, attrs, children, text }
      }
      children.push(node(depth + 1))
    }
  }
  const root = node(0)
  valid(position === xml.length)
  return root
}
function check(el, name, ns, keys = '', count = 0) {
  valid(el && el.name === name && el.attrs.xmlns === ns && el.children.length === count)
  for (const k in el.attrs) valid(k === 'xmlns' || keys.split(' ').includes(k))
  return el.attrs
}
// Solo se aceptan sobres del protocolo actual. La autenticación AES-GCM
// y la validación del contenido se efectúan en los dos navegadores.
function opaque(text, limit, pub = false) {
  valid(text.length <= limit && text.length % 4 === 0 && !/[^A-Za-z0-9+/=]/.test(text))
  const data = atob(text)
  valid(btoa(data) === text)
  if (pub) valid(data.length === 65 && data.charCodeAt(0) === 4)
  else valid(data.length >= 29 && data.length <= 24604 && data.startsWith('\x00\x00\x00\x00') &&
    !data.startsWith('\x00'.repeat(12)))
  return text
}
function presenceData(el) {
  if (el.attrs.type === 'unavailable') {
    check(el, 'presence', CLIENT, 'type')
    valid(!el.text)
    return null
  }
  if (el.children.length === 1) {
    check(el, 'presence', CLIENT, '', 1)
    const [profile] = el.children
    const { key } = check(profile, 'profile', SEALED, 'key')
    return `<profile xmlns="${SEALED}" key="${opaque(key,88,true)}">${opaque(profile.text,6144)}</profile>`
  }
  check(el, 'presence', CLIENT, '', 5)
  const [show, status, nick, x, key] = el.children
  check(key, 'key', SEALED)
  check(show, 'show', undefined)
  check(status, 'status', undefined)
  check(nick, 'nick', 'http://jabber.org/protocol/nick')
  const { state, avatar, scene } = check(x, 'x', 'urn:retro:xp', 'state avatar scene')
  valid(scene === undefined || /^[1-5]$/.test(scene))
  valid(!x.text && ['chat', 'away', 'dnd', 'xa'].includes(show.text))
  valid(nick.text.trim() && nick.text.length <= 80 && status.text.length <= 500)
  valid(
    ['online', 'busy', 'away', 'brb', 'phone', 'lunch'].includes(state) &&
      /^(?:[0-9]|1[0-3])$/.test(avatar || ''),
  )
  return `<show>${show.text}</show><status>${escapeXML(status.text)}</status><nick xmlns="http://jabber.org/protocol/nick">${escapeXML(nick.text)}</nick><x xmlns="urn:retro:xp" state="${state}" avatar="${avatar}"${scene?` scene="${scene}"`:''}/><key xmlns="${SEALED}">${opaque(key.text,88,true)}</key>`
}
function messageData(el) {
  const { to, id, type } = check(el, 'message', CLIENT, 'to type id', 1)
  valid(type === 'chat' && /^[a-f0-9]{32}@xp\.local\/xp$/.test(to || '') && /^[a-zA-Z0-9_.:-]{1,80}$/.test(id || ''))
  const [child] = el.children
  check(child, 'sealed', SEALED)
  return { to, id, payload: `<sealed xmlns="${SEALED}">${opaque(child.text,32808)}</sealed>` }
}
function interpret(root) {
  const a = root.attrs,
    [el] = root.children
  valid(root.children.length <= 1 && !root.text.trim())
  check(
    root,
    'body',
    BOSH,
    'rid sid to hold wait ver content xmlns:xmpp xmpp:version xml:lang xmpp:restart type ack xmlns:xp xp:channel',
    root.children.length,
  )
  valid(/^[0-9]{1,16}$/.test(a.rid || '') && Number.isSafeInteger(Number(a.rid)))
  valid(a.to === undefined || a.to === 'xp.local')
  valid(a['xmlns:xmpp'] === undefined || a['xmlns:xmpp'] === XBOSH)
  valid(a['xmpp:version'] === undefined || a['xmpp:version'] === '1.0')
  const rid = Number(a.rid),
    sid = a.sid
  if (sid === undefined) {
    valid(a.to === 'xp.local' && !el && !a.type && !a['xmpp:restart'])
    valid((a.hold ?? '0') === '0' && (a.wait ?? '0') === '0' && (a.ver ?? '1.6') === '1.6')
    if ('xp:channel' in a || 'xmlns:xp' in a) {
      valid(a['xmlns:xp'] === 'urn:retro:xp' && /^[0-9a-f]{64}$/.test(a['xp:channel'] || ''))
      return { rid, channel: a['xp:channel'] }
    }
    return { rid, channel: '' }
  }
  // El canal es inmutable y pertenece a la sesión, nunca a la estrofa.
  valid(!('xp:channel' in a) && !('xmlns:xp' in a))
  valid(/^[0-9a-f]{64}$/.test(sid))
  const data = { sid, rid, stage: 'online', next: 'online' }
  if (a.type !== undefined) {
    valid(
      a.type === 'terminate' &&
        !a['xmpp:restart'] &&
        (!el || (el.attrs.type === 'unavailable' && presenceData(el) === null)),
    )
    return { ...data, end: true }
  }
  if (a['xmpp:restart'] !== undefined) {
    valid(!el && a['xmpp:restart'] === 'true' && a['xmlns:xmpp'] === XBOSH)
    return { ...data, stage: 'restart', next: 'bind' }
  }
  if (!el) return data
  if (el.name === 'auth') {
    valid(check(el, 'auth', SASL, 'mechanism').mechanism === 'ANONYMOUS' && !el.text)
    return { ...data, stage: 'auth', next: 'restart' }
  }
  if (el.name === 'iq') {
    const { type, id } = check(el, 'iq', CLIENT, 'type id', 1)
    valid(type === 'set' && /^[a-zA-Z0-9_.:-]{1,80}$/.test(id || ''))
    const [bind] = el.children
    check(bind, 'bind', BIND, '', 1)
    check(bind.children[0], 'resource', undefined)
    valid(bind.children[0].text === 'xp')
    return { ...data, stage: 'bind', bindId: id }
  }
  if (el.name === 'presence') return { ...data, presence: presenceData(el) }
  return { ...data, message: messageData(el) }
}
const features = (content) => `<stream:features xmlns:stream="${STREAM}">${content}</stream:features>`
function messageXML(from, to, id, payload, type = 'chat') {
  return `<message xmlns="${CLIENT}" type="${type}" from="${from}" to="${to}" id="${id}">${payload}</message>`
}

// Sólo el proceso activo guarda presencias, SID y sobres cifrados.
// Cada operación se ejecuta sin await después de validar el token en el servidor.
export function createBosh(now) {
  const active = new Map(), lifetime = TTL*1000
  const drop = jid => {
    if(!active.delete(jid))return
    for(const contact of active.values()) contact.inbox=contact.inbox.filter(m=>m.from!==jid)
  }
  function sweep() {
    const ts = now()
    for(const [jid,s] of active) {
      if(s.expires<=ts) { drop(jid); continue }
      s.inbox=s.inbox.filter(m=>m.at>ts-lifetime)
      for(const [mid,at] of s.sent)if(at<=ts-lifetime)s.sent.delete(mid)
      s.recent=s.recent.filter(at=>at>ts-10_000)
    }
  }
  function exchange(user, xml) {
    let op
    try {
      valid(Buffer.byteLength(xml)<=MAX_BYTES)
      op = interpret(parseXML(xml))
    } catch {
      return terminate('bad-request',400)
    }
    const ts=now(), {hash,expiresAt}=user
    let jid=user.jid
    const until = Math.min(ts+lifetime,expiresAt)
    if(!/^[a-f0-9]{64}$/.test(hash)||!(until>ts)) return terminate('policy-violation',401)
    if(!op.sid){
      sweep()
      if(!active.has(jid) && active.size>=128) return terminate('policy-violation',429)
      if(jid)drop(jid)
      // La identidad pública va asociada a la nueva clave ECDH, incluso tras
      // reconectar con el mismo token. Los contactos no tienen que soltar su pin.
      do { jid=random().slice(0,32)+'@xp.local/xp' } while(active.has(jid))
      user.jid=jid
      const sid=random(), channel=op.channel?digest('urn:retro:xp:channel:1:'+op.channel):''
      active.set(jid,{
        jid,hash,channel,sid:digest(sid),stage:'auth',rid:op.rid,expires:until,
        presence:null,sent:new Map(),inbox:[],recent:[]
      })
      // Se conserva el nombre del mecanismo del protocolo anterior. Sólo se alcanza
      // después del token HTTP y nunca permite elegir otro JID.
      return reply(features(`<mechanisms xmlns="${SASL}"><mechanism>ANONYMOUS</mechanism></mechanisms>`),
        `sid="${sid}" from="xp.local" wait="0" hold="0" requests="1" polling="2" inactivity="${TTL}" ver="1.6" xmlns:xmpp="${XBOSH}" xmpp:restartlogic="true" xmpp:version="1.0"`+
          (channel?' xmlns:xp="urn:retro:xp" xp:private="true"':''))
    }
    const s=active.get(jid)
    if(!s || s.hash!==hash || s.sid!==digest(op.sid) || s.expires<=ts || s.rid!==op.rid-1)
      return terminate('item-not-found')
    if(op.end) { drop(jid); return terminate() }
    if(op.stage!==s.stage || (op.presence && !!s.channel!==op.presence.startsWith('<profile')))
      return terminate('item-not-found')
    s.rid=op.rid
    s.stage=op.next
    s.expires=until
    if(op.stage==='auth') return reply(`<success xmlns="${SASL}"/>`)
    if(op.stage==='restart') return reply(features(`<bind xmlns="${BIND}"/>`))
    if(op.stage==='bind') return reply(
      `<iq xmlns="${CLIENT}" type="result" id="${op.bindId}"><bind xmlns="${BIND}"><jid>${jid}</jid></bind></iq>`)
    if('presence' in op) {
      s.presence=op.presence
      if(!s.presence)s.inbox=[]
    }
    const visible=t=>t && t!==s && !!t.presence && t.channel===s.channel && t.expires>ts
    let body=''
    for(const t of active.values())if(visible(t))
      body+=`<presence xmlns="${CLIENT}" from="${t.jid}">${t.presence}</presence>`
    if(op.message){
      const {to,id,payload}=op.message
      const dest=active.get(to)
      s.recent=s.recent.filter(at=>at>ts-10_000)
      if(!s.presence||!visible(dest)||s.sent.has(id)||s.recent.length>=64||dest.inbox.length>=80) {
        body+=messageXML(to,jid,id,'<error type="cancel"><service-unavailable xmlns="urn:ietf:params:xml:ns:xmpp-stanzas"/></error>','error')
      }else{
        s.recent.push(ts)
        s.sent.set(id,ts)
        dest.inbox.push({from:jid,id,payload,at:ts})
      }
    }
    if(s.presence)for(const m of s.inbox.splice(0,24))
      if(m.at>ts-lifetime&&visible(active.get(m.from)))body+=messageXML(m.from,jid,m.id,m.payload)
    return reply(body)
  }
  return {drop,sweep,exchange}
}
