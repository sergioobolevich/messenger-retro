// La bandeja de Messenger tiene su propio ciclo de vida aunque se cierre la lista.
type MsnTrayItem = { id: string; label: string; image: string }
type MsnTrayConfig = {
  signed: boolean
  signing: boolean
  edition: number
  brand: string
  status: string
  statuses: MsnTrayItem[]
  contacts?: MsnTrayItem[]
  icon: (name: string) => string
  run: (act: string, val?: string) => void
  closeOthers: () => void
}

let closeMsnTray: (() => void) | undefined
export function openMsnTray(anchor: HTMLElement, config: MsnTrayConfig): void {
  closeMsnTray?.()
  config.closeOthers()
  const controller = new AbortController()
  const { signal } = controller
  const menu = document.createElement('div')
  menu.id = 'msn-tray-menu'
  menu.setAttribute('role', 'menu')
  menu.setAttribute('aria-label', config.brand)
  menu.tabIndex = -1
  const branches = new Map<HTMLButtonElement, HTMLElement>()
  const add = (parent: HTMLElement, cmd: string, label: string, image = '', val?: string) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.tabIndex = -1
    b.dataset.msnCommand = cmd
    b.setAttribute('role', cmd === 'presence' ? 'menuitemradio' : 'menuitem')
    if (val !== undefined) b.dataset.val = val
    if (cmd === 'presence') b.setAttribute('aria-checked', String(val === config.status))
    const icon = document.createElement('i')
    icon.setAttribute('aria-hidden', 'true')
    icon.innerHTML = image // Sólo HTML de los iconos locales de Messenger.
    const name = document.createElement('span')
    name.dir = 'auto'
    name.textContent = label
    b.append(icon, name)
    parent.append(b)
    return b
  }
  const divider = (panel: HTMLElement) => panel.append(document.createElement('hr'))
  const branch = (id: string, label: string, image: string) => {
    const button = add(menu, id, label, image)
    const panel = document.createElement('div')
    panel.id = 'msn-tray-' + id
    panel.hidden = true
    panel.setAttribute('role', 'menu')
    panel.setAttribute('aria-label', label)
    button.setAttribute('aria-haspopup', 'menu')
    button.setAttribute('aria-controls', panel.id)
    button.setAttribute('aria-expanded', 'false')
    branches.set(button, panel)
    menu.append(panel)
    return panel
  }

  if (config.signed) {
    add(menu, 'inbox', config.edition >= 11 ? 'Bandeja de entrada' : 'Mi bandeja de entrada de Hotmail', config.icon('mail'))
    divider(menu)
    const send = 'Enviar un mensaje instantáneo'
    if (config.contacts?.length) {
      const friends = branch('contacts', send, config.icon('2003'))
      for (const c of config.contacts) add(friends, 'open', c.label, c.image, c.id)
      divider(friends)
      add(friends, 'choose', 'Otros…')
    } else add(menu, 'choose', send + '…', config.icon('2003'))
    const states = branch('status', 'Mi estado', config.statuses.find(s => s.id === config.status)?.image || '')
    const order = ['online', 'busy', 'brb', 'away', 'phone', 'lunch', 'invisible']
    for (const state of [...config.statuses].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)))
      add(states, 'presence', state.label, state.image, state.id)
    divider(menu)
    add(menu, 'logout', 'Cerrar sesión')
  } else if (config.signing) add(menu, 'cancelLogin', 'Cancelar inicio de sesión')
  else add(menu, 'login', 'Iniciar sesión')
  add(menu, 'home', 'Abrir ' + config.brand, config.icon('2028'))
  divider(menu)
  add(menu, 'exitMsn', 'Salir')
  document.body.append(menu)
  anchor.setAttribute('aria-controls', menu.id)
  anchor.setAttribute('aria-expanded', 'true')

  const rect = anchor.getBoundingClientRect()
  const bottom = Math.max(44, rect.top - 4)
  menu.style.maxHeight = Math.floor(bottom - 2) + 'px'
  const clamp = (v: number, upper: number) => Math.max(1, Math.min(v, upper - 2))
  menu.style.left = clamp(Math.ceil(rect.right - menu.offsetWidth), innerWidth - menu.offsetWidth) + 'px'
  menu.style.top = clamp(Math.floor(bottom - menu.offsetHeight), innerHeight - menu.offsetHeight) + 'px'
  const left = menu.getBoundingClientRect().right + 185 > innerWidth
  if (left) menu.classList.add('msn-drop-left')
  let opened: HTMLButtonElement | undefined
  let delayed = 0
  const stop = () => window.clearTimeout(delayed)
  function close(restore = false) {
    if (signal.aborted) return
    stop()
    controller.abort()
    menu.remove()
    closeMsnTray = undefined
    anchor.removeAttribute('aria-controls')
    anchor.setAttribute('aria-expanded', 'false')
    if (restore && anchor.isConnected) anchor.focus({ preventScroll: true })
  }
  closeMsnTray = () => close()
  function collapse(restore = false) {
    stop()
    if (!opened) return
    branches.get(opened)!.hidden = true
    opened.setAttribute('aria-expanded', 'false')
    if (restore) opened.focus({ preventScroll: true })
    opened = undefined
  }
  function expand(button: HTMLButtonElement, keyboard = false) {
    stop()
    if (opened !== button) collapse()
    const panel = branches.get(button)
    if (!panel) return
    opened = button
    button.setAttribute('aria-expanded', 'true')
    panel.hidden = false
    const r = menu.getBoundingClientRect()
    // Los bordes se solapan para no perder el submenú al cruzar en diagonal.
    panel.style.left = clamp(left ? r.left - panel.offsetWidth + 3 : r.right - 3, innerWidth - panel.offsetWidth) + 'px'
    panel.style.top = clamp(button.getBoundingClientRect().top - 3, bottom - panel.offsetHeight) + 'px'
    if (keyboard) (panel.querySelector<HTMLButtonElement>('[aria-checked=true]') || panel.querySelector('button'))?.focus()
  }
  function execute(button: HTMLButtonElement, keyboard: boolean) {
    if (branches.has(button)) {
      expand(button, keyboard)
      return
    }
    close()
    config.run(button.dataset.msnCommand!, button.dataset.val)
  }

  menu.onpointerover = e => {
    if (e.pointerType === 'touch') return
    const b = (e.target as Element).closest('button')
    if (e.relatedTarget instanceof Node && b?.contains(e.relatedTarget)) return
    stop()
    if (!b) return
    if (b.parentElement !== menu || b === opened || !opened) b.focus({ preventScroll: true })
    if (b.parentElement !== menu || b === opened) return
    if (opened || branches.has(b)) {
      delayed = window.setTimeout(() => {
        b.focus({ preventScroll: true })
        expand(b)
      }, opened ? 430 : 210)
    }
  }
  menu.onpointerleave = stop
  menu.onpointerdown = e => { stop(); e.stopPropagation() }
  menu.oncontextmenu = e => { e.preventDefault(); e.stopPropagation() }
  menu.onclick = e => {
    e.stopPropagation()
    const b = (e.target as Element).closest('button')
    if (b) execute(b, e.detail === 0)
  }
  menu.onkeydown = e => {
    e.stopPropagation()
    stop()
    if (e.key === 'Tab') { close(true); return }
    e.preventDefault()
    const current = (e.target as Element).closest('button')
    const inside = !!current && current.parentElement !== menu
    if (e.key === 'Escape') {
      if (opened) collapse(true)
      else close(true)
      return
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (inside) collapse(true)
      else if (current && branches.has(current)) expand(current, true)
      else if (opened) expand(opened, true)
      return
    }
    if ((e.key === 'Enter' || e.key === ' ') && current) {
      execute(current, true)
      return
    }
    const panel = inside ? current.parentElement! : menu
    const rows = [...panel.querySelectorAll<HTMLButtonElement>(':scope > button')]
    if (!rows.length) return
    const i = current ? rows.indexOf(current) : -1
    let next = -1
    if (e.key === 'ArrowDown') next = (i + 1) % rows.length
    else if (e.key === 'ArrowUp') next = (Math.max(0, i) + rows.length - 1) % rows.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = rows.length - 1
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      for (let j = 1; j <= rows.length; j++) {
        const n = (i + j) % rows.length
        if (rows[n].textContent?.toLowerCase().startsWith(e.key.toLowerCase())) { next = n; break }
      }
    }
    if (next < 0) return
    if (!inside) collapse()
    rows[next].focus()
  }
  const outside = (e: Event) => { if (!menu.contains(e.target as Node)) close() }
  document.addEventListener('pointerdown', outside, { capture: true, signal })
  document.addEventListener('focusin', outside, { capture: true, signal })
  document.addEventListener('click', outside, { capture: true, signal })
  document.addEventListener('visibilitychange', () => { if (document.hidden) close() }, { signal })
  window.addEventListener('resize', () => close(), { signal })
  window.addEventListener('blur', () => { if (document.activeElement instanceof HTMLIFrameElement) close() }, { signal })
  menu.addEventListener('scroll', () => collapse(), { signal })
  menu.focus({ preventScroll: true })
}
