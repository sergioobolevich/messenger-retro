import { createHmac } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { ApiError, random, badRequest, rejected, slowDown, digest } from './common.mjs'

const MIN = 60_000, HOUR = 60*MIN, DAY = 24*HOUR
const invalidCode = () => new ApiError(400, 'Código incorrecto o vencido. Revisalo o pedí uno nuevo.')

// La cuenta conserva su alias opaco. El acceso y la verificación sólo duran en memoria.
export function identities({ database, secret, prefixes, dailyBudget, provider, now, onRevoke }) {
  if (!/^[0-9a-fA-F]{64}$/.test(secret) || /^([a-f0-9])\1+$/i.test(secret))
    throw new Error('Configurá IDENTITY_KEY con una clave aleatoria de 32 bytes hexadecimales.')
  if (!prefixes.length || !prefixes.every(p => /^\+[1-9]\d{0,8}$/.test(p)) ||
      !Number.isInteger(dailyBudget) || dailyBudget<1 || dailyBudget>10000)
    throw new Error('Revisá SMS_PREFIXES y SMS_DAILY_LIMIT.')
  const key = Buffer.from(secret, 'hex')
  const hmac = (kind, text) => createHmac('sha256', key).update(kind + '\0' + text).digest('hex')
  const db = new DatabaseSync(database)
  db.exec(`
    PRAGMA secure_delete = ON;
    PRAGMA busy_timeout = 2000;
    CREATE TABLE IF NOT EXISTS metadata(id INTEGER PRIMARY KEY CHECK(id=1), fingerprint TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS accounts(alias TEXT PRIMARY KEY,created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS quota(action TEXT NOT NULL,peer TEXT NOT NULL,actor TEXT NOT NULL,ts INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS quota_time ON quota(ts);
    CREATE INDEX IF NOT EXISTS quota_action ON quota(action,ts);
    CREATE INDEX IF NOT EXISTS quota_actor ON quota(action,actor,ts);
    CREATE INDEX IF NOT EXISTS quota_peer ON quota(action,peer,ts);
  `)
  const fingerprint = hmac('metadata','v1')
  db.prepare('INSERT OR IGNORE INTO metadata VALUES (1,?)').run(fingerprint)
  if (db.prepare('SELECT fingerprint FROM metadata').get().fingerprint !== fingerprint) {
    db.close()
    throw new Error('IDENTITY_KEY no coincide con la base de datos.')
  }
  const prune = db.prepare('DELETE FROM quota WHERE ts<=?')
  const count = column => db.prepare('SELECT count(*) AS n FROM quota WHERE action=? AND ts>?'+
    (column ? ' AND '+column+'=?' : ''))
  const byActor = count('actor'), byPeer = count('peer'), global = count()
  const charge = db.prepare('INSERT INTO quota VALUES (?,?,?,?)')
  const persist = db.prepare('INSERT OR IGNORE INTO accounts VALUES (?,?)')
  const challenges = new Map(), sessions = new Map(), byUser = new Map()

  function quota(action, actor, ip) {
    const peer = hmac('ip',ip), ts = now()
    db.exec('BEGIN IMMEDIATE')
    try {
      // Reservar antes de llamar a Verify también contabiliza errores y peticiones simultáneas.
      if (action === 'send') {
        if (byActor.get(action,ts-MIN,actor).n >= 1 ||
            byActor.get(action,ts-HOUR,actor).n >= 3 ||
            byActor.get(action,ts-DAY,actor).n >= 6 ||
            byPeer.get(action,ts-10*MIN,peer).n >= 5 ||
            byPeer.get(action,ts-DAY,peer).n >= 20 ||
            global.get(action,ts-MIN).n >= 10 ||
            global.get(action,ts-DAY).n >= dailyBudget) throw slowDown()
      } else if (byActor.get(action,ts-10*MIN,actor).n >= 8 ||
                 byPeer.get(action,ts-10*MIN,peer).n >= 24 ||
                 global.get(action,ts-MIN).n >= 120) throw slowDown()
      charge.run(action,peer,actor,ts)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  const idFor = phone => {
    if (typeof phone!=='string' || !/^\+[1-9]\d{7,14}$/.test(phone) || !prefixes.some(p=>phone.startsWith(p)))
      throw new ApiError(400,'Usá un celular admitido en formato internacional, sin espacios.')
    return hmac('number',phone)
  }
  function revoke(tokenHash) {
    const session = sessions.get(tokenHash)
    if (!session) return
    sessions.delete(tokenHash)
    byUser.delete(session.alias)
    if(session.jid)onRevoke(session.jid)
  }
  function sweep() {
    const ts = now()
    for(const [id,c] of challenges) if (c.expires<=ts) challenges.delete(id)
    for(const [hash,s] of sessions) if (s.expiresAt<=ts) revoke(hash)
    prune.run(ts-DAY)
  }
  sweep()
  return {
    sweep,
    close() { db.close() },
    async code(phone,ip) {
      const id = idFor(phone)
      if (challenges.get(id)?.busy) throw slowDown()
      quota('send',id,ip)
      const c = { expires:now()+5*MIN, tries:0, busy:true }
      challenges.set(id,c)
      try {
        c.sid = await provider.send(phone)
        if(!c.sid || challenges.get(id)!==c || c.expires<=now()) throw invalidCode()
        c.busy = false
        return {ok:true}
      } catch(error) {
        if(challenges.get(id)===c) challenges.delete(id)
        throw error
      }
    },
    async verify(phone,code,ip) {
      const id = idFor(phone)
      if(typeof code!=='string'||!/^\d{4,10}$/.test(code)) throw badRequest()
      const c = challenges.get(id)
      if(!c?.sid || c.expires<=now() || c.tries>=5) throw invalidCode()
      if(c.busy) throw slowDown()
      quota('verify',id,ip)
      c.tries++
      c.busy = true
      try {
        const approved = await provider.verify(c.sid,code,phone)
        if(approved!==true || challenges.get(id)!==c || c.expires<=now()) throw invalidCode()
        challenges.delete(id)
      } finally {
        c.busy=false
      }
      // La cuenta es estable y privada. El JID público rota con cada conexión BOSH.
      const alias = hmac('account',phone).slice(0,32)
      const expiresAt=now()+HOUR
      persist.run(alias,now())
      revoke(byUser.get(alias))
      const token = random(), hash = digest(token)
      byUser.set(alias,hash)
      sessions.set(hash,{alias,jid:'',hash,expiresAt})
      return {token,expiresAt}
    },
    auth(header) {
      const match = /^Bearer ([0-9a-f]{64})$/.exec(header||'')
      if(!match)throw rejected()
      const hash=digest(match[1]), s=sessions.get(hash)
      if(!s || s.expiresAt<=now()) { revoke(hash); throw rejected() }
      return s
    },
    logout(header) { revoke(this.auth(header).hash); return {ok:true} }
  }
}
