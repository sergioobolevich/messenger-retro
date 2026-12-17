import type { Contact } from './model.js'

// Windows Live Messenger 2009 added separate display sizes for contacts and favorites.
// https://blogs.windows.com/windowsexperience/2009/08/12/customizing-your-windows-live-messenger-contact-list/
const liveListSizes = { large: 'Grande', medium: 'Mediano', small: 'Pequeño', status: 'Solo estado' }
type LiveListSize = keyof typeof liveListSizes
type LiveListPrefs = { contacts: LiveListSize; favorites: LiveListSize; offline: boolean; ticker: boolean }
const liveLayoutStorage = 'msn-retro-v1:liveLayout'
const supportsLiveList = (id: string) => id === 'live09' || id === 'live11' || id === 'live12'

function liveListPreferences(): LiveListPrefs {
  const prefs: LiveListPrefs = { contacts: 'status', favorites: 'medium', offline: true, ticker: true }
  try {
    const saved = JSON.parse(localStorage.getItem(liveLayoutStorage) || 'null')
    if (saved && typeof saved === 'object') {
      for (const option of ['contacts', 'favorites'] as const)
        if (typeof saved[option] === 'string' && Object.hasOwn(liveListSizes, saved[option])) prefs[option] = saved[option] as LiveListSize
      for (const option of ['ticker', 'offline'] as const)
        if (typeof saved[option] === 'boolean') prefs[option] = saved[option]
    }
  } catch { /* La vista funciona en memoria si no hay almacenamiento local. */ }
  return prefs
}
const liveListPrefs = liveListPreferences()

export function liveListVisible(_id: string, status: string, edition: string) {
  return !supportsLiveList(edition) || liveListPrefs.offline || (status !== 'offline' && status !== 'invisible')
}

function liveListDialog(main: HTMLElement, edition: string, rerender: () => void) {
  if (document.querySelector('dialog[open]')) return
  const panel = document.createElement('dialog')
  panel.className = 'win active dialog live-layout-panel'
  panel.setAttribute('aria-label', 'Diseño de la lista de contactos')
  const size = (name: 'contacts' | 'favorites', label: string) =>
    '<label class="live-size-row">' + label + '<select name="' + name + '" class="live-size-' + name + '">' +
    Object.entries(liveListSizes).map(([value, title]) =>
      '<option value="' + value + '"' + (liveListPrefs[name] === value ? ' selected' : '') + '>' + title + '</option>',
    ).join('') + '</select></label>'
  const toggle = (name: 'offline' | 'ticker', label: string) =>
    '<label><input type="checkbox" name="' + name + '"' + (liveListPrefs[name] ? ' checked' : '') + '> ' + label + '</label>'
  panel.innerHTML =
    '<header class="caption"><strong>Diseño de la lista de contactos</strong><button type="button" class="close" aria-label="Cerrar"></button></header>' +
    '<form class="client"><fieldset><legend>Tamaño de la imagen para mostrar</legend>' +
    size('favorites', 'Favoritos') + size('contacts', 'Otros contactos') + '</fieldset>' +
    '<fieldset><legend>Mostrar en la lista de contactos</legend>' +
    toggle('offline', 'Mostrar contactos sin conexión') +
    (edition === 'live09' ? toggle('ticker', 'Mostrar Novedades') : '') + '</fieldset>' +
    '<div class="actions"><button type="submit" class="xp primary">Aceptar</button>' +
    '<button type="button" class="xp cancel">Cancelar</button></div></form>'
  // Anidar el diálogo en el panel principal evita conservarlo al cambiar de cuenta o edición.
  main.querySelector('.client')!.append(panel)
  for (const button of panel.querySelectorAll('button[type=button]'))
    button.addEventListener('click', () => panel.close())
  panel.onclose = () => panel.remove()
  const form = panel.querySelector('form')!
  form.onsubmit = (event) => {
    event.preventDefault()
    const data = new FormData(form)
    for (const option of ['contacts','favorites'] as const) {
      const value = String(data.get(option))
      if (Object.hasOwn(liveListSizes, value)) liveListPrefs[option] = value as LiveListSize
    }
    liveListPrefs.offline = data.has('offline')
    if (edition === 'live09') liveListPrefs.ticker = data.has('ticker')
    try { localStorage.setItem(liveLayoutStorage, JSON.stringify(liveListPrefs)) } catch {}
    panel.close()
    rerender()
  }
  panel.showModal()
}

export function liveListOptions(main: HTMLElement, edition: string, rerender: () => void) {
  const find = main.querySelector('.find')
  main.querySelector('.live-layout-button')?.remove()
  if (!find || !supportsLiveList(edition)) return
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'live-layout-button'
  button.title = 'Cambiar el diseño de la lista de contactos'
  button.setAttribute('aria-label', button.title)
  button.setAttribute('aria-haspopup', 'dialog')
  button.innerHTML = '<i aria-hidden="true"></i>'
  button.onclick = () => liveListDialog(main, edition, rerender)
  find.append(button)
}

// Novedades de 2009, basadas en los mensajes personales publicados en la sesión actual.
// El reloj pertenece al elemento animado y desaparece al salir o al cambiar de edición.
function liveNewsStrip(main: HTMLElement, edition: string, contacts: Contact[], av: (n: number) => string) {
  let strip = main.querySelector<HTMLElement>('.live-ticker')
  const people = edition === 'live09' && liveListPrefs.ticker ? contacts.filter(c =>
    !c.blocked && c.status !== 'offline' && c.status !== 'invisible' && c.personal.trim(),
  ) : []
  if (!people.length) { strip?.remove(); return }
  if (!strip) {
    strip = document.createElement('section')
    strip.className = 'live-ticker'
    strip.setAttribute('aria-label', 'Novedades')
    strip.innerHTML =
      '<button type="button" class="live-update" data-act="open"><i></i><span><b>Novedades</b><span></span></span></button>' +
      '<button type="button" class="live-prev" title="Anterior" aria-label="Novedad anterior"></button>' +
      '<button type="button" class="live-next" title="Siguiente" aria-label="Novedad siguiente"></button>'
    main.querySelector('.roster')!.after(strip)
  }
  const item = strip.querySelector<HTMLButtonElement>('.live-update')!
  const prev = strip.querySelector<HTMLButtonElement>('.live-prev')!
  const next = strip.querySelector<HTMLButtonElement>('.live-next')!
  prev.hidden = next.hidden = people.length < 2
  strip.classList.toggle('rotating', people.length > 1)
  let index = Math.max(people.findIndex(c => c.id === item.dataset.val), 0)
  function show(direction: number) {
    index = (index + direction + people.length) % people.length
    const contact = people[index]
    item.dataset.val = contact.id
    item.title = contact.name + ' · ' + contact.personal
    item.querySelector('span > span')!.textContent = item.title
    item.querySelector('i')!.innerHTML = av(contact.avatar)
  }
  prev.onclick = () => show(-1)
  next.onclick = () => show(1)
  strip.onanimationiteration = event => { if (event.animationName === 'live-news-rotate') show(1) }
  show(0)
}

export function liveListRender(main: HTMLElement, edition: string, contacts: Contact[], favorites: string[], av: (n: number) => string) {
  if (!supportsLiveList(edition)) { main.querySelector('.live-ticker')?.remove(); return }
  const people = new Map(contacts.map(person => [person.id, person]))
  const starred = new Set(favorites)
  for (const row of main.querySelectorAll<HTMLElement>('.list .friend')) {
    const person = people.get(row.dataset.val || '')
    if (!person || person.blocked) continue
    const size = starred.has(person.id) ? liveListPrefs.favorites : liveListPrefs.contacts
    row.querySelector('.live-contact-photo')?.remove()
    row.dataset.liveSize = size
    if (size === 'status') continue
    row.insertAdjacentHTML('afterbegin','<i class="live-contact-photo" aria-hidden="true">' + av(person.avatar) + '</i>')
    const message = row.querySelector('em')
    if (message && size !== 'small') message.textContent = person.personal
  }
  liveNewsStrip(main, edition, contacts, av)
}
