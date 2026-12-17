import { symbols } from './emoticons.js'

export type Presence = 'online' | 'away' | 'busy' | 'brb' | 'phone' | 'lunch' | 'offline' | 'invisible'

export type Contact = {
  id: string
  name: string
  status: Presence
  personal: string
  group: string
  avatar: number
  scene?: number
  blocked?: boolean
}

export type Profile = {
  name: string
  email: string
  personal: string
  status: Presence
  avatar: number
  scene?: number
}

export type Message = {
  from: string
  body: string
  at: number
  kind: 'text' | 'nudge' | 'wink' | 'system'
  color?: string
  font?: string
  bold?: boolean
  italic?: boolean
  size?: number
  underline?: boolean
  picture?: string
  by?:string
  wallOffer?:string
  room?:string
  media?:string
}

export const labels: Record<Presence, string> = {
  online: 'Disponible',
  away: 'Ausente',
  busy: 'Ocupado',
  brb: 'Vuelvo enseguida',
  phone: 'Al teléfono',
  lunch: 'Salí a comer',
  offline: 'Desconectado',
  invisible: 'No conectado',
}

export const initialContacts: Contact[] = [
  {
    id: 'mariana@example.test',
    name: '~ Mariana ~',
    status: 'online',
    personal: '♫ Escuchando música...',
    group: 'Amigos',
    avatar: 1,
  },
  {
    id: 'lucas@example.test',
    name: 'Lucas',
    status: 'online',
    personal: 'Programando...',
    group: 'Amigos',
    avatar: 2,
  },
  {
    id: 'martin@example.test',
    name: 'Martín',
    status: 'away',
    personal: 'Vuelvo en un rato',
    group: 'Amigos',
    avatar: 3,
  },
  { id: 'flor@example.test', name: 'Flor', status: 'busy', personal: '', group: 'Amigos', avatar: 4 },
  { id: 'pablo@example.test', name: 'Pablo', status: 'offline', personal: '', group: 'Amigos', avatar: 5 },
  {
    id: 'diego@example.test',
    name: 'Diego',
    status: 'online',
    personal: '',
    group: 'Otros contactos',
    avatar: 6,
  },
  {
    id: 'ana@example.test',
    name: 'Ana',
    status: 'offline',
    personal: '',
    group: 'Otros contactos',
    avatar: 7,
  },
]

export const defaultProfile: Profile = {
  name: 'Sergio',
  email: 'sergio@example.test',
  personal: '',
  status: 'online',
  avatar: 0,
}

export const shortcuts = symbols.map((symbol) => symbol.shortcut)

export interface MessengerTransport {
  connect(jid: string, password: string): Promise<void>
  disconnect(): Promise<void>
  setPresence(status: Presence, personal: string): Promise<void>
  sendMessage(to: string, body: string): Promise<void>
  sendNudge(to: string): Promise<void>
  getContacts(): Promise<Contact[]>
  subscribe(listener: (event: DemoEvent) => void): () => void
}

export type DemoEvent =
  | { type: 'typing' | 'message' | 'nudge'; from: string; body?: string }
  | { type: 'presence'; from: string; status: Presence }

type DemoTimer = ReturnType<typeof setTimeout>
type PendingReply = { typing: DemoTimer; reply: DemoTimer }

function demoReply(contact: Contact, body: string, turn: number): string {
  const text = body
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  if (contact.status === 'away' || contact.status === 'brb') return 'En un ratito vuelvo y te cuento :)'
  if (contact.status === 'busy' || contact.status === 'phone')
    return 'Estoy a mil, ¿te escribo en un rato? ;)'
  if (contact.status === 'lunch') return 'Estoy comiendo, ya vuelvo (pi)'
  if (/\b(chau+|adios|hasta luego|me voy|nos vemos)\b/.test(text))
    return '¡Nos vemos! Mandame un zumbido cuando vuelvas ;)'
  if (/\b(como (estas|andas|va)|todo bien|que tal)\b/.test(text)) return 'Todo bien por acá :) ¿Y vos?'
  if (/\b(hol+a+|buenas+|hey+|buen (dia|finde)|buenos dias)\b/.test(text)) return '¡Holaaa! :D ¿Cómo andás?'
  if (/\b(gracias+|genial|buenisimo)\b/.test(text)) return '¡De nada! :)'
  if (/\b(musica|tema|cancion|escuchando)\b/.test(text) || text.includes('(8)'))
    return 'Tengo el Winamp en aleatorio (8) ¿Qué estás escuchando vos?'
  if (/\b(mate|cafe|merienda)\b/.test(text)) return '¡Dale! Yo llevo las facturas (C)'
  if (/\b(jugar|juego|partida|tateti)\b/.test(text)) return '¡Dale! Hoy te gano, vas a ver :P'
  if (/\b(msn|messenger|zumbido|zumbidos)\b/.test(text))
    return '¡Qué épocas! Casi me olvido de los zumbidos :D'
  if (/\b(ja){2,}|:d|:p/.test(text)) return 'jajaja :D'
  if (text.includes('(l)') || text.includes('(k)')) return '¡Qué lindo! (L)'
  if (text.includes('?')) return 'Mmm... dejame pensarlo un segundo *-)'
  const answers = [
    '¡Contame un poco más! :)',
    'Jajaja, me hiciste acordar al Fotolog :D',
    '¡Qué bueno volver a charlar por acá! (M)',
    '¿Y qué planes tenés para el finde? ;)',
  ]
  return answers[(turn + contact.avatar) % answers.length] ?? answers[0]
}

/** Simulación local. Consume el mismo registro de contactos que la interfaz. */
export class DemoTransport implements MessengerTransport {
  private contacts: Contact[]
  private connected = false
  private status: Presence = 'offline'
  private listeners = new Set<(event: DemoEvent) => void>()
  private pending = new Map<string, PendingReply>()
  private arrivals = new Set<DemoTimer>()
  private slowLink = false
  private turns = new Map<string, number>()

  constructor(contacts: Contact[]) {
    this.contacts = contacts
  }

  async connect(_jid: string, _password: string): Promise<void> {
    this.cancelAll()
    this.turns.clear()
    this.connected = true
    this.status = 'online'
  }

  async disconnect(): Promise<void> {
    this.connected = false
    this.status = 'offline'
    this.cancelAll()
    this.turns.clear()
  }

  async setPresence(status: Presence, _personal: string): Promise<void> {
    this.status = status
    if (status === 'offline') this.cancelAll()
  }

  setContacts(contacts: Contact[]): void {
    this.contacts = contacts
    for (const id of this.pending.keys()) {
      if (!this.available(id)) this.cancel(id)
    }
  }

  async getContacts(): Promise<Contact[]> {
    return this.contacts.map((contact) => ({ ...contact }))
  }

  subscribe(listener: (event: DemoEvent) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  async sendMessage(to: string, body: string): Promise<void> {
    if (body.trim()) this.schedule(to, 'message', body)
  }

  async sendNudge(to: string): Promise<void> {
    this.schedule(to, 'nudge', '')
  }

  useModem(slow: boolean) {
    this.slowLink = slow
  }

  // La lista la actualiza el consumidor del evento, igual que con un servidor de presencia.
  simulateArrival(id?: string): boolean {
    if (!this.connected || this.status === 'offline') return false
    const who = this.contacts.find((c) => (!id || id === c.id) && !c.blocked && c.status === 'offline')
    if (!who) return false
    this.emit({ type: 'presence', from: who.id, status: 'online' })
    return true
  }

  scheduleArrivals(): void {
    this.stopArrivals()
    if (!this.connected || this.status === 'offline') return
    this.contacts
      .filter((c) => !c.blocked && c.status === 'offline')
      .slice(0, 2)
      .forEach((c, i) => {
        const timer = setTimeout(
          () => {
            this.arrivals.delete(timer)
            this.simulateArrival(c.id)
          },
          (i === 0 ? 4200 : 23700) + (this.slowLink ? 900 : 0),
        )
        this.arrivals.add(timer)
      })
  }

  private stopArrivals() {
    for (const timer of this.arrivals) clearTimeout(timer)
    this.arrivals.clear()
  }
  private available(id: string): Contact | undefined {
    if (!this.connected || this.status === 'offline') return
    return this.contacts.find(
      (c) => c.id === id && !c.blocked && c.status !== 'offline' && c.status !== 'invisible',
    )
  }

  private emit(event: DemoEvent): void {
    for (const listener of this.listeners) listener(event)
  }

  private cancel(id: string): void {
    const timers = this.pending.get(id)
    if (!timers) return
    clearTimeout(timers.typing)
    clearTimeout(timers.reply)
    this.pending.delete(id)
  }

  private cancelAll(): void {
    this.stopArrivals()
    for (const id of this.pending.keys()) this.cancel(id)
  }

  private schedule(from: string, type: 'message' | 'nudge', body: string): void {
    if (!this.available(from)) {
      this.cancel(from)
      return
    }

    // Una ráfaga conserva el indicador de escritura y responde al último envío.
    const previous = this.pending.get(from)
    if (previous) clearTimeout(previous.reply)
    const typing =
      previous?.typing ??
      setTimeout(
        () => {
          if (this.available(from)) this.emit({ type: 'typing', from })
          else this.cancel(from)
        },
        this.slowLink ? 760 : 330,
      )

    const reply = setTimeout(
      () => {
        this.pending.delete(from)
        const contact = this.available(from)
        if (!contact) return
        const turn = this.turns.get(from) ?? 0
        this.turns.set(from, turn + 1)
        const response = type === 'nudge' ? '¡Ahí va uno de vuelta! :P' : demoReply(contact, body, turn)
        this.emit({ type, from, body: response })
      },
      this.slowLink ? 2290 : 1400,
    )
    this.pending.set(from, { typing, reply })
  }
}
