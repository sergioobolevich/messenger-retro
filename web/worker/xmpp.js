// XMPP para invitados de un mismo escritorio web. BOSH con una petición a la vez
// y una única estrofa por petición. No hay federación ni historial en el servidor.
const BOSH = 'http://jabber.org/protocol/httpbind'
const XBOSH = 'urn:xmpp:xbosh'
const STREAM = 'http://etherx.jabber.org/streams'
const CLIENT = 'jabber:client'
const SASL = 'urn:ietf:params:xml:ns:xmpp-sasl'
const BIND = 'urn:ietf:params:xml:ns:xmpp-bind'
const SEALED = 'urn:retro:xp:sealed:1'
const TTL = 180
const MAX_BYTES = 34 * 1024
const chars = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const escapeXML = (value) =>
  value.replace(
    /[<>&'"\r]/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;', '\r': '&#13;' })[c],
  )
const hex = (bytes) => Array.from(bytes, (x) => x.toString(16).padStart(2, '0')).join('')
const random = (n) => hex(crypto.getRandomValues(new Uint8Array(n)))
const digest = async (sid) =>
  hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sid))))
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
async function readBounded(request) {
  valid(request.body && Number(request.headers.get('content-length') || 0) <= MAX_BYTES)
  let size = 0,
    text = ''
  const reader = request.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  for (;;) {
    const { value, done } = await reader.read()
    if (done) return text + decoder.decode()
    size += value.byteLength
    if (size > MAX_BYTES) {
      await reader.cancel()
      valid(false)
    }
    text += decoder.decode(value, { stream: true })
  }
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

// Shared by requests and the scheduled maintenance task. Delete expired data even
// when nobody is connected. D1 executes the batch in one transaction.
function expiredStatements(db,now){
  const sql = (text,...values)=>db.prepare(text).bind(...values)
  return [
    sql(`DELETE FROM xmpp_messages WHERE created <= ?
         OR recipient IN (SELECT jid FROM xmpp_sessions WHERE expires <= ?)
         OR sender IN (SELECT jid FROM xmpp_sessions WHERE expires <= ?)`,now-TTL*1000,now,now),
    sql('DELETE FROM xmpp_sessions WHERE expires <= ?',now),
  ]
}
export async function purgeExpired(db,now=Date.now()){
  await db.batch(expiredStatements(db,now))
}
async function respond(db, op) {
  const now = Date.now(), until = now + TTL * 1000
  const sql = (text, ...values) => db.prepare(text).bind(...values)
  const cleanup = expiredStatements(db,now)
  if (!op.sid) {
    const sid = random(32)
    const [sidHash, channelHash] = await Promise.all([
      digest(sid),
      op.channel ? digest('urn:retro:xp:channel:1:' + op.channel) : '',
    ])
    const result = await db.batch([
      ...cleanup,
      sql(
        `INSERT INTO xmpp_sessions(sid_hash,jid,rid,stage,step,expires,channel_hash)
        SELECT ?, ?, ?, 'auth', '', ?, ? WHERE (SELECT COUNT(*) FROM xmpp_sessions)<128 RETURNING jid`,
        sidHash,
        random(16) + '@xp.local/xp',
        op.rid,
        until,
        channelHash,
      ),
    ])
    if (!result.at(-1).results.length) return terminate('policy-violation', 429)
    return reply(
      features(`<mechanisms xmlns="${SASL}"><mechanism>ANONYMOUS</mechanism></mechanisms>`),
      `sid="${sid}" from="xp.local" wait="0" hold="0" requests="1" polling="2" inactivity="${TTL}" ver="1.6" xmlns:xmpp="${XBOSH}" xmpp:restartlogic="true" xmpp:version="1.0"` +
        (channelHash ? ' xmlns:xp="urn:retro:xp" xp:private="true"' : ''),
    )
  }
  const hash = await digest(op.sid),
    previous = op.rid - 1
  if (op.end) {
    const [, , , done] = await db.batch([
      ...cleanup,
      sql(
        `DELETE FROM xmpp_messages WHERE recipient=(SELECT jid FROM xmpp_sessions WHERE sid_hash=? AND rid=?)
         OR sender=(SELECT jid FROM xmpp_sessions WHERE sid_hash=? AND rid=?)`,
        hash,
        previous,
        hash,
        previous,
      ),
      sql('DELETE FROM xmpp_sessions WHERE sid_hash=? AND rid=? RETURNING jid', hash, previous),
    ])
    return terminate(done.results.length ? '' : 'item-not-found')
  }
  // El paso aleatorio y el avance de rid son atómicos en D1. Ninguna consulta de
  // una petición repetida puede leer ni vaciar la bandeja del paso ganador.
  const step = random(16)
  const change = sql(
    `UPDATE xmpp_sessions SET rid=?, step=?, stage=?, expires=?,
    presence=CASE WHEN ? THEN ? ELSE presence END
    WHERE sid_hash=? AND rid=? AND stage=?
      AND (channel_hash<>'' OR ?<>1) AND (channel_hash='' OR ?<>0) RETURNING jid`,
    op.rid,
    step,
    op.next,
    until,
    Number('presence' in op),
    op.presence ?? null,
    hash,
    previous,
    op.stage,
    op.presence ? Number(op.presence.startsWith('<profile')) : -1,
    op.presence ? Number(op.presence.startsWith('<profile')) : -1,
  )
  const batch = [...cleanup, change]
  const me = 'SELECT jid FROM xmpp_sessions WHERE sid_hash=? AND step=?'
  if (op.stage === 'online') {
    if (op.message) {
      const { to, id, payload } = op.message
      batch.push(
        sql(
          `INSERT INTO xmpp_messages(sender,mid,recipient,payload,created)
        SELECT s.jid, ?, t.jid, ?, ? FROM xmpp_sessions s JOIN xmpp_sessions t ON t.jid=?
        WHERE s.sid_hash=? AND s.step=? AND t.jid<>s.jid AND s.presence IS NOT NULL AND t.presence IS NOT NULL
          AND s.channel_hash=t.channel_hash
          AND instr(s.presence,'urn:retro:xp:sealed:1')>0 AND instr(t.presence,'urn:retro:xp:sealed:1')>0
          AND (SELECT COUNT(*) FROM xmpp_messages WHERE sender=s.jid AND created>?)<?
          AND (SELECT COUNT(*) FROM xmpp_messages WHERE recipient=t.jid)<80
        ON CONFLICT(sender,mid) DO NOTHING RETURNING seq`,
          id,
          payload,
          now,
          to,
          hash,
          step,
          now - 10000,
          64,
        ),
      )
    }
    if (op.presence === null)
      batch.push(sql(`DELETE FROM xmpp_messages WHERE recipient=(${me})`, hash, step))
    batch.push(
      sql(
        `SELECT t.jid,t.presence FROM xmpp_sessions s JOIN xmpp_sessions t ON t.channel_hash=s.channel_hash
         WHERE s.sid_hash=? AND s.step=? AND s.jid<>t.jid AND t.presence IS NOT NULL
           AND instr(t.presence,'urn:retro:xp:sealed:1')>0 ORDER BY t.rowid`,
        hash,
        step,
      ),
      sql(
        `SELECT m.seq,m.sender,m.mid,m.payload
          FROM (SELECT * FROM xmpp_messages WHERE recipient=(${me}) ORDER BY seq LIMIT 24) m
          JOIN xmpp_sessions s ON s.jid=m.recipient
          JOIN xmpp_sessions t ON t.jid=m.sender AND t.channel_hash=s.channel_hash
         WHERE s.presence IS NOT NULL AND t.presence IS NOT NULL
           AND m.payload LIKE '<sealed %' ORDER BY m.seq`,
        hash,
        step,
      ),
      // Al entregar, solo queda un marcador temporal para deduplicación y límite de envíos.
      sql(
        `UPDATE xmpp_messages SET recipient=NULL,payload=NULL WHERE seq IN
        (SELECT seq FROM xmpp_messages WHERE recipient=(${me}) ORDER BY seq LIMIT 24)`,
        hash,
        step,
      ),
    )
  }
  const results = await db.batch(batch)
  const jid = results[2].results[0]?.jid
  if (!jid) return terminate('item-not-found')
  if (op.stage === 'auth') return reply(`<success xmlns="${SASL}"/>`)
  if (op.stage === 'restart') return reply(features(`<bind xmlns="${BIND}"/>`))
  if (op.stage === 'bind')
    return reply(
      `<iq xmlns="${CLIENT}" type="result" id="${op.bindId}"><bind xmlns="${BIND}"><jid>${jid}</jid></bind></iq>`,
    )
  let body = results
    .at(-3)
    .results.map((row) => `<presence xmlns="${CLIENT}" from="${row.jid}">${row.presence}</presence>`)
    .join('')
  if (op.message && !results[3].results.length) {
    body += messageXML(
      op.message.to,
      jid,
      op.message.id,
      '<error type="cancel"><service-unavailable xmlns="urn:ietf:params:xml:ns:xmpp-stanzas"/></error>',
      'error',
    )
  }
  for (const row of results.at(-2).results) body += messageXML(row.sender, jid, row.mid, row.payload)
  return reply(body)
}

export async function xmpp(request, db, publicOrigin = '') {
  if (request.method !== 'POST') return terminate('bad-request', 405)
  const origin = request.headers.get('origin'),
    site = request.headers.get('sec-fetch-site')
  if (
    !origin ||
    (site && site !== 'same-origin') ||
    (origin !== new URL(request.url).origin &&
      !(site === 'same-origin' && publicOrigin && origin === publicOrigin))
  )
    return terminate('policy-violation', 403)
  if (!/^(?:text|application)\/xml(?:\s*;|$)/i.test(request.headers.get('content-type') || ''))
    return terminate('bad-request', 415)
  let operation
  try {
    operation = interpret(parseXML(await readBounded(request)))
  } catch {
    return terminate('bad-request', 400)
  }
  try {
    return await respond(db, operation)
  } catch {
    return terminate('internal-server-error', 503)
  }
}
