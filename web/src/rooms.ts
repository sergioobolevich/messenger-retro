// Conversaciones efímeras. La identidad de quien habla procede del sobre XMPP.
// El primer participante activo coordina las altas. El historial nunca se reenvía.
type RoomNote = 'text'|'nudge'|'wink'|'typing'
type RoomWire = Record<string, unknown>
type RoomHooks = {
  self: () => string
  available: (jid:string) => boolean
  name: (jid:string) => string
  post: (jid:string,event:object) => Promise<boolean>
  show: (id:string) => void
  update: (id:string,note?:string) => void
  offered: (from:string,id:string,people:string[]) => void
  received: (id:string,from:string,kind:RoomNote,body:string) => void
}
type RoomEntry = { members:string[], pending:Map<string,number>, lastType:number }
export const roomAddress = (id:string) =>
  /^g-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)
export class Switchboard {
  readonly rooms = new Map<string,RoomEntry>()
  readonly offers = new Map<string,{host:string, accepted:boolean, timer:number}>()
  private hooks:RoomHooks
  constructor(hooks:RoomHooks) { this.hooks = hooks }
  members(id:string) {
    return this.rooms.get(id)?.members.filter(jid=>jid!==this.hooks.self() && this.hooks.available(jid)) ?? []
  }
  private emit(to:string,room:string,fields:object) {
    return this.hooks.post(to,{type:'group',room,...fields})
  }
  create(contacts:string[]) {
    if (!this.hooks.self() || this.rooms.size>=12 || !contacts.some(j=>this.hooks.available(j))) return
    const id='g-'+crypto.randomUUID()
    this.rooms.set(id,{members:[this.hooks.self()],pending:new Map(),lastType:0})
    this.hooks.show(id)
    for(const jid of contacts) this.invite(id,jid)
    return id
  }
  invite(id:string,jid:string) {
    const r=this.rooms.get(id)
    if (!r || !this.hooks.available(jid) || r.members.includes(jid) || r.pending.has(jid)) return
    if(r.members.length + r.pending.size>=10) {
      this.hooks.update(id,'Pueden participar hasta diez personas por conversación.')
      return
    }
    if(r.members[0]!==this.hooks.self()) {
      void this.emit(r.members[0],id,{op:'add',jid})
      this.hooks.update(id,'Solicitaste invitar a '+this.hooks.name(jid)+'.')
      return
    }
    const expire = (reason:string) => {
      if (!r.pending.has(jid)) return
      clearTimeout(r.pending.get(jid))
      r.pending.delete(jid)
      this.hooks.update(id,this.hooks.name(jid)+reason)
    }
    r.pending.set(jid,window.setTimeout(()=>expire(' no respondió a la invitación.'),120000))
    this.hooks.update(id,'Has invitado a '+this.hooks.name(jid)+' a participar en la conversación.')
    void this.emit(jid,id,{op:'invite',members:r.members}).then(ok=>{
      if(!ok) expire(' no pudo recibir tu invitación.')
    })
  }
  private forget(id:string) {
    const o=this.offers.get(id)
    if(o) {
      clearTimeout(o.timer)
      this.offers.delete(id)
      this.hooks.update(o.host)
    }
  }
  answer(id:string,accept:boolean) {
    const o=this.offers.get(id)
    if(!o || o.accepted) return
    if(accept && this.rooms.size>=12) accept=false
    if(!accept) this.forget(id)
    else {
      o.accepted=true
      this.hooks.update(o.host)
    }
    void this.emit(o.host,id,{op:accept?'join':'decline'}).then(ok=>{
      if(!ok && accept) this.forget(id)
    })
  }
  private publishMembers(id:string,r:RoomEntry) {
    if (r.members[0] !== this.hooks.self()) return
    const members = [...r.members]
    for (const jid of this.members(id)) void this.emit(jid,id,{op:'members',members})
  }
  private remove(id:string,jid:string) {
    const r=this.rooms.get(id)
    if(!r) return
    clearTimeout(r.pending.get(jid))
    r.pending.delete(jid)
    if(!r.members.includes(jid)) return
    r.members=r.members.filter(j=>j!==jid)
    // Quien acaba de aceptar puede no haber recibido el aviso de salida
    // directo. El coordinador le confirma también la lista corregida.
    this.publishMembers(id,r)
    this.hooks.update(id,this.hooks.name(jid)+' ha abandonado la conversación.')
  }
  drop(jid:string) {
    for(const [id,o] of this.offers) if(o.host===jid) this.forget(id)
    for(const id of this.rooms.keys()) this.remove(id,jid)
  }
  leave(id:string) {
    const room=this.rooms.get(id)
    if(!room) return
    for (const jid of [...this.members(id),...room.pending.keys()]) void this.emit(jid,id,{op:'leave'})
    for (const timer of room.pending.values()) clearTimeout(timer)
    room.pending.clear()
    this.rooms.delete(id)
  }
  clear() {
    for (const id of this.rooms.keys()) this.leave(id)
    for (const id of this.offers.keys()) this.forget(id)
  }
  async send(id:string,kind:RoomNote,body='') {
    const r=this.rooms.get(id),targets=this.members(id)
    if(!r || !targets.length) return false
    if(kind==='typing') {
      if(Date.now()-r.lastType<3500) return true
      r.lastType=Date.now()
    }
    const results=await Promise.all(targets.map(j=>this.emit(j,id,{op:'message',kind,body})))
    return results.every(Boolean)
  }
  handle(from:string,e:RoomWire) {
    const id=e.room, self=this.hooks.self()
    if(!self || !this.hooks.available(from) || typeof id!=='string' || !roomAddress(id)) return
    const r=this.rooms.get(id), offer=this.offers.get(id)
    const validList = (members:unknown):members is string[] => Array.isArray(members) &&
      members.length>=1 && members.length<=10 && members[0]===from &&
      new Set(members).size===members.length &&
      members.every(j=>typeof j==='string' && (j===self || this.hooks.available(j)))
    if (e.op==='invite') {
      if (r || offer || !validList(e.members) || e.members.includes(self) || this.offers.size>=12) return
      const timer=window.setTimeout(()=>this.forget(id),110000)
      this.offers.set(id,{host:from,accepted:false,timer})
      this.hooks.offered(from,id,e.members)
      return
    }
    if (e.op==='leave') {
      if(offer?.host===from) this.forget(id)
      this.remove(id,from)
      return
    }
    if (e.op==='members') {
      if (!validList(e.members) || !e.members.includes(self)) return
      if(!r) {
        if (offer?.host!==from || !offer.accepted || this.rooms.size>=12) return
        this.forget(id)
        this.rooms.set(id,{members:e.members,pending:new Map(),lastType:0})
        this.hooks.show(id)
        this.hooks.update(id,'Te has unido a la conversación con '+this.members(id).map(this.hooks.name).join(', ')+'.')
      } else if (r.members[0]===from) {
        const added=e.members.filter(j=>!r.members.includes(j))
        r.members=e.members
        this.hooks.update(id,added.length?added.map(this.hooks.name).join(', ')+' se ha unido a la conversación.':undefined)
      }
      return
    }
    if (!r) return
    if ((e.op==='join'||e.op==='decline') && r.members[0]===self && r.pending.has(from)) {
      clearTimeout(r.pending.get(from))
      r.pending.delete(from)
      if (e.op==='decline') {
        this.hooks.update(id,this.hooks.name(from)+' rechazó la invitación.')
        return
      }
      r.members.push(from)
      this.publishMembers(id,r)
      this.hooks.update(id,this.hooks.name(from)+' se ha unido a la conversación.')
      return
    }
    if(!r.members.includes(from)) return
    if (e.op==='add' && r.members[0]===self && typeof e.jid==='string') this.invite(id,e.jid)
    if(e.op!=='message') return
    const body=typeof e.body==='string'?e.body:''
    if ((e.kind==='text' && body.trim() && [...body].length<=1600) ||
        (e.kind==='wink' && /^(?:[0-9]|1[0-5])$/.test(body)) ||
        e.kind==='nudge' || e.kind==='typing') {
      this.hooks.received(id,from,e.kind,body)
    }
  }
}
