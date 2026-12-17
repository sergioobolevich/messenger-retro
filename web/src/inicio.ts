import { launchers } from './links.js'

type StartHost = {
  image(path: string): string
  launch(act: string): void
  cancel(): void
  dialog(id: string, title: string, html: string, done?: (data: FormData) => void): HTMLDialogElement
}

function startText(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

// El usuario de Windows no cambia cuando se conecta o se desconecta Messenger.
export function startHTML(name: string, _signed: boolean, image: (path: string) => string): string {
  const username = startText(name.trim() || 'Visitante')
  function item(action: string, icon: string, label: string, detail = '') {
    const key = action.slice(1)
    const attr = action.startsWith('>')
      ? `data-start-menu="${key}" aria-expanded="false" aria-haspopup="true" aria-controls="start-${key}"`
      : action.startsWith(':')
        ? `data-start-cmd="${key}"`
        : `data-act="${action}"`
    const path = icon.includes('/') ? icon : `ie/${icon}.png`
    return `<button type="button" ${attr}${detail ? ' class="start-pin"' : ''}>
      ${icon ? `<span class="start-icon">${image(path)}</span>` : ''}
      <span>${label}${detail ? '<small>' + detail + '</small>' : ''}</span>
    </button>`
  }
  const program = (id: string) => item(id, 'apps/' + id + '.svg', startText(launchers[id].title))
  const menu = (id: string, title: string, content: string) =>
    `<div class="start-flyout" role="group" aria-label="${title}" id="start-${id}" hidden>${content}</div>`
  const notepad = item('notepad', 'notepad', 'Bloc de notas')
  const paint = item('paint', 'paint', 'Paint')
  const media = item('wmp', 'media-player', 'Windows Media Player')
  const winamp = item('winamp', 'winamp', 'Winamp')
  const explorer = item(':computer', 'folder', 'Explorador de Windows')
  return `<div class="start-user">${image('ie/user.png')}<strong title="${username}">${username}</strong></div>
    <div class="start-body">
      <div class="start-programs" role="group" aria-label="Programas">
        ${item('ie', 'ie', 'Internet', 'Internet Explorer')}
        ${item(':mail', 'outlook', 'Correo electrónico', 'Outlook Express')}
        <hr>
        ${media}
        ${winamp}
        ${paint}
        ${notepad}
        ${explorer}
        <div class="start-flex"></div>
        <hr>
        ${item('>programs', '', 'Todos los programas')}
      </div>
      <div class="start-places" role="group" aria-label="Accesos y configuración">
        ${item(':documents', 'documents', 'Mis documentos')}
        ${item('>recent', 'recent', 'Documentos recientes')}
        ${item('fl-gallery', 'pictures', 'Mis imágenes')}
        ${item('winamp', 'music', 'Mi música')}
        ${item(':computer', 'computer', 'Mi PC')}
        <hr>
        ${item(':control', 'control-panel', 'Panel de control')}
        ${item('>connect', 'connect', 'Conectar a')}
        ${item(':printers', 'print', 'Impresoras y faxes')}
        <hr>
        ${item(':help', 'help', 'Ayuda y soporte técnico')}
        ${item(':search', 'search', 'Buscar')}
        ${item(':run', 'run', 'Ejecutar...')}
      </div>
    </div>
    <div class="start-exit">
      ${item('exit-xp', 'logoff', 'Cerrar sesión')}
      ${item(':power', 'shutdown', 'Apagar equipo')}
    </div>
    ${menu(
      'programs',
      'Todos los programas',
      `
      ${item('>accessories', 'folder', 'Accesorios')}
      ${item('>games', 'folder', 'Juegos')}
      <hr>
      ${program('aoe')}
      ${program('redalert')}
      ${program('ut')}
      ${program('commandos')}
      ${program('cs')}
      ${program('duke')}
      ${program('gta')}
      ${item('ie', 'ie', 'Internet Explorer')}
      ${item(':mail', 'outlook', 'Outlook Express')}
      ${media}
      ${winamp}`,
    )}
    ${menu('accessories', 'Accesorios', notepad + explorer + paint)}
    ${menu(
      'games',
      'Juegos',
      `
      ${item('mines', 'apps/mines.svg', 'Buscaminas')}
      ${item('pinball', 'apps/pinball.svg', 'Pinball')}
      ${item('solitario', 'apps/solitario.svg', 'Solitario')}
      <hr>
      ${item('online-games', 'earth', 'Juegos en Internet')}`,
    )}
    ${menu('connect', 'Conectar a', item('network', 'connect', 'Conexión a Internet'))}
    ${menu('recent', 'Documentos recientes', '<button type="button" disabled>(Vacío)</button>')}`
}

/** Las cascadas permanecen dentro de #popup. Al cerrarlo desaparecen todos sus controladores. */
export function bindStart(root: HTMLElement, host: StartHost) {
  const panel = (button: HTMLButtonElement) =>
    root.querySelector<HTMLElement>('#start-' + button.dataset.startMenu)!
  const expanded: HTMLButtonElement[] = []
  // Los paneles son hermanos en el DOM. La ruta abierta determina el nivel real
  // de cada botón, incluido un juego dentro de Todos los programas > Juegos.
  const level = (button: HTMLButtonElement) => {
    const container = button.closest('.start-flyout')
    if (!container) return 0
    const index = expanded.findIndex((trigger) => panel(trigger) === container)
    return index === -1 ? -1 : index + 1
  }
  const clearFrom = (depth: number) => {
    for (const t of expanded.splice(depth)) {
      t.setAttribute('aria-expanded', 'false')
      delete t.dataset.startSide
      if (panel(t).contains(document.activeElement)) root.focus({ preventScroll: true })
      panel(t).hidden = true
    }
  }
  function expand(button: HTMLButtonElement, focus = false) {
    if (!root.isConnected) return
    const depth = level(button)
    if (depth < 0) return
    if (expanded[depth] !== button) clearFrom(depth)
    if (!button.dataset.startMenu) return
    const menu = panel(button)
    if (menu.hidden) {
      expanded.push(button)
      menu.hidden = false
      button.setAttribute('aria-expanded', 'true')
      const desk = root.parentElement!
      const bounds = desk.getBoundingClientRect()
      const origin = root.getBoundingClientRect()
      const anchor = button.getBoundingClientRect()
      const { width, height } = menu.getBoundingClientRect()
      // El borde del hijo solapa el botón de origen en ambos sentidos.
      const right = anchor.right - 2
      const left = anchor.left - width + 2
      const flip = right + width > bounds.right &&
        (left >= bounds.left || anchor.left - bounds.left > bounds.right - anchor.right)
      const x = Math.max(bounds.left, Math.min(flip ? left : right, bounds.right - width))
      const top = button.dataset.startMenu === 'programs' ? anchor.bottom - height : anchor.top - 3
      const y = Math.max(bounds.top, Math.min(top, bounds.bottom - height))
      button.dataset.startSide = flip ? 'left' : 'right'
      menu.style.zIndex = String(depth + 1)
      menu.style.left = Math.round(x - origin.left) + 'px'
      menu.style.top = Math.round(y - origin.top) + 'px'
    }
    if (focus) {
      clearFrom(depth + 1)
      menu.querySelector<HTMLButtonElement>('button:enabled')?.focus()
    }
  }
  let hover: number | undefined
  let pending: HTMLButtonElement | null = null
  let previousX: number | undefined
  function stop() {
    clearTimeout(hover)
    hover = undefined
    pending = null
  }
  function schedule(button: HTMLButtonElement, delay: number) {
    stop()
    pending = button
    hover = window.setTimeout(() => {
      stop()
      if (button.isConnected && !button.closest('[hidden]')) expand(button)
    }, delay)
  }
  root.tabIndex = -1
  root.focus({ preventScroll: true })
  root.onpointerout = (e) => {
    // Salir del conjunto cancela aperturas pendientes, sin cerrar una rama abierta.
    if (e.relatedTarget instanceof Node && root.contains(e.relatedTarget)) return
    previousX = undefined
    stop()
  }
  root.onpointercancel = stop
  root.querySelector('.start-body')!.addEventListener('scroll', () => {
    stop()
    clearFrom(0)
  })
  root.onpointerover = (e) => {
    if (e.pointerType !== 'mouse') return
    const button = (e.target as HTMLElement).closest('button')
    if (e.relatedTarget instanceof Node && button?.contains(e.relatedTarget)) return
    stop()
    if (!button || button.disabled) return
    const depth = level(button)
    if (depth < 0 || expanded[depth] === button) return
    // En una hoja no hay nada que abrir ni cerrar: se puede dejar el puntero
    // tanto tiempo como se quiera encima de cualquiera de los juegos.
    if (!button.dataset.startMenu && !expanded[depth]) return
    schedule(button, expanded[depth] ? 360 : 230)
  }
  root.onpointermove = (e) => {
    if (e.pointerType !== 'mouse') return
    const x = previousX
    previousX = e.clientX
    if (!pending || x === undefined) return
    const trigger = expanded[level(pending)]
    if (!trigger) return
    // Una trayectoria oblicua hasta la última fila del hijo puede cruzar varias
    // filas vecinas. Mientras avance hacia él se conserva la rama de origen.
    const left = trigger.dataset.startSide === 'left'
    if (left ? e.clientX >= x : e.clientX <= x) return
    const target = panel(trigger).getBoundingClientRect()
    if (e.clientY >= target.top - 10 && e.clientY <= target.bottom + 10) schedule(pending, 480)
  }
  root.onclick = (e) => {
    stop()
    const button = (e.target as HTMLElement).closest('button')
    if (!button || button.dataset.act) return
    e.stopPropagation()
    if (button.dataset.startMenu) expand(button, e.detail === 0)
    if (button.dataset.startCmd) startCommand(button.dataset.startCmd, root, host)
  }
  root.onkeydown = (e) => {
    if (
      !['Escape', 'Tab', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)
    )
      return
    stop()
    const current = (e.target as HTMLElement).closest('button')
    const last = expanded.at(-1)
    if (e.key === 'Escape' && !last) {
      document.getElementById('start')?.focus()
      return
    }
    e.preventDefault()
    e.stopPropagation()
    if (last && (e.key === 'Escape' || e.key === 'ArrowLeft')) {
      clearFrom(expanded.length - 1)
      last.focus()
      return
    }
    if (e.key === 'ArrowRight' && current?.dataset.startMenu) {
      expand(current, true)
      return
    }
    if (last && e.key === 'ArrowRight') return
    const scope = last ? panel(last) : root
    const buttons = [...scope.querySelectorAll<HTMLButtonElement>('button:enabled')].filter(
      (b) => !b.closest('[hidden]'),
    )
    if (!buttons.length) return
    let i = current ? buttons.indexOf(current) : -1
    if (e.key === 'Home') i = 0
    else if (e.key === 'End') i = buttons.length - 1
    else if (!last && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      i = buttons.findIndex((b) => b.closest(e.key === 'ArrowRight' ? '.start-places' : '.start-programs'))
    } else if (e.key === 'ArrowUp' || e.shiftKey) i = (Math.max(i, 0) + buttons.length - 1) % buttons.length
    else i = (i + 1) % buttons.length
    buttons[i]?.focus()
  }
  const recent = root.querySelector('#start-recent')!
  try {
    const saved = JSON.parse(localStorage.getItem('msn-retro-v1:notepad') || '{}')
    const live = document.querySelector('.np-root')?.closest('.win')?.querySelector('strong')?.textContent
    const label = live?.replace(/ - Bloc de notas.*$/, '') || saved.name || (saved.text ? 'Sin título' : '')
    if (label && typeof label === 'string') {
      const b = root.querySelector('button[data-act=notepad]')!.cloneNode(true) as HTMLButtonElement
      b.querySelector('span:last-child')!.textContent = label
      recent.replaceChildren(b)
    }
  } catch {
    /* Los documentos recientes son opcionales sin almacenamiento local. */
  }
}

function startCommand(command: string, root: HTMLElement, host: StartHost) {
  const { launch, cancel, image } = host
  const open = (title: string, icon: string, body: string, done?: (f: FormData) => void) => {
    const d = host.dialog('main', title, body, done)
    d.classList.add('start-window')
    d.querySelector('.caption img')!.outerHTML = image('ie/' + icon + '.png')
    return d
  }
  const label = (id: string, icon: string, name: string) =>
    `<button type="button" data-target="${id}">${image('ie/' + icon + '.png')}${name}</button>`
  const run = (id: string) => {
    cancel()
    if (id.startsWith(':')) startCommand(id.slice(1), root, host)
    else launch(id)
  }
  function folder(title: string, icon: string, html: string) {
    const d = open(title, icon, '<div class="start-tiles">' + html + '</div>')
    d.querySelector<HTMLElement>('.start-tiles')!.onclick = (e) => {
      const target = (e.target as HTMLElement).closest('button')?.dataset.target
      if (target) run(target)
    }
  }
  const images = label('fl-gallery', 'pictures', 'Mis imágenes')
  const music = label('winamp', 'music', 'Mi música')
  const connection = label('network', 'connect', 'Conexión a Internet')
  const control = label(':control', 'control-panel', 'Panel de control')
  switch (command) {
    case 'mail':
      open(
        'Outlook Express',
        'outlook',
        '<p>Para escribir un mensaje se usará el programa de correo de tu equipo.</p><a href="mailto:" class="xp">Crear correo</a>',
      )
      break
    case 'documents':
      folder('Mis documentos', 'documents', images + music + label('notepad', 'notepad', 'Bloc de notas'))
      break
    case 'computer':
      folder(
        'Mi PC',
        'computer',
        label(':documents', 'documents', 'Mis documentos') +
          images +
          music +
          control +
          connection +
          label('desktop', 'computer', 'Mostrar escritorio'),
      )
      break
    case 'control':
      folder(
        'Panel de control',
        'control-panel',
        connection +
          label('masterVolume', 'media-player', 'Dispositivos de sonido y audio') +
          label('game-icons', 'pictures', 'Iconos de juegos') +
          label(':printers', 'print', 'Impresoras y faxes'),
      )
      break
    case 'printers': {
      const d = open(
        'Impresoras y faxes',
        'print',
        '<p>Elegí una impresora o guardá una copia del escritorio en PDF desde el navegador.</p><button class="xp" type="button" data-print>Imprimir escritorio...</button>',
      )
      d.querySelector<HTMLButtonElement>('[data-print]')!.onclick = () => {
        cancel()
        window.print()
      }
      break
    }
    case 'help':
      open(
        'Ayuda y soporte técnico',
        'help',
        '<p>Hacé doble clic en un acceso directo para abrirlo. Con el botón derecho podés renombrarlo o personalizar el escritorio.</p><p>Para navegar, elegí Inicio → Conectar a → Conexión a Internet.</p><p>Encontrá los clásicos en Inicio → Todos los programas → Juegos.</p>',
      )
      break
    case 'power': {
      const d = open(
        'Apagar equipo',
        'shutdown',
        `<div class="xp-power-heading">Apagar equipo${image('desktop/windows.png')}</div>
         <div class="start-power">
           ${label('off', 'shutdown', 'Apagar')}
           <button type="button" data-target="restart">
             <span class="xp-power-icon" aria-hidden="true">
               <svg width="24" height="24" viewBox="0 0 24 24">
                 <path d="M5.8 8a7.5 7.5 0 1 0 7.1-3.45" stroke="white" stroke-width="2.8" fill="none"/>
                 <path d="M2 1.8 10 9H2Z" fill="white"/>
               </svg>
             </span>Reiniciar
           </button>
         </div>
         <p>Guardá los archivos abiertos antes de continuar.</p>`,
      )
      d.classList.add('xp-power-dialog')
      const close = d.querySelector<HTMLButtonElement>('.actions button')!
      close.textContent = 'Cancelar'
      close.focus()
      d.querySelector<HTMLElement>('.start-power')!.onclick = (e) => {
        const target = (e.target as HTMLElement).closest('button')?.dataset.target
        if (target)
          location.replace(
            location.href.split('#')[0].split('?')[0] + (target === 'off' ? '?power=off' : ''),
          )
      }
      break
    }
    case 'search':
    case 'run': {
      const search = command === 'search'
      const entries = new Map<string, HTMLButtonElement>()
      for (const b of root.querySelectorAll<HTMLButtonElement>(
        '#start-programs button[data-act],#start-accessories button,#start-games button,[data-act=network],.start-places [data-start-cmd=control]',
      )) {
        const id = b.dataset.act || ':' + b.dataset.startCmd
        entries.set(id, b)
      }
      const norm = (s: string) =>
        s
          .toLowerCase()
          .trim()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
      const aliases = new Map(
        Object.entries({
          wmplayer: 'wmp',
          wmp: 'wmp',
          mspaint: 'paint',
          iexplore: 'ie',
          sol: 'solitario',
          winmine: 'mines',
          explorer: ':computer',
          control: ':control',
          rasphone: 'network',
        }),
      )
      const matches = (query: string) => {
        const s = norm(query).replace(/\.exe$/, '')
        return [...entries].filter(([id, button]) => {
          const title = norm(button.textContent || '')
          return s === id || aliases.get(s) === id || (search ? title.includes(s) : s === title)
        })
      }
      const d = open(
        search ? 'Buscar' : 'Ejecutar',
        search ? 'search' : 'run',
        (search ? '' : '<p>Escriba el nombre de un programa para abrirlo en este escritorio.</p>') +
          `<label class="field">${search ? 'Buscar programas' : 'Abrir'}<input name="name" autocomplete="off" required></label><div class="start-results" aria-live="polite"></div>
        <div class="actions"><button class="xp primary" type="submit">Aceptar</button><button type="button" class="xp" data-act="cancel">Cancelar</button></div>`,
        (f) => {
          const query = String(f.get('name') || '')
          const match = query.trim() && matches(query)[0]
          if (match) run(match[0])
          else
            open(
              'Ejecutar',
              'run',
              '<p>Windows no puede encontrar el programa. Compruebe el nombre e inténtelo de nuevo.</p>',
            )
        },
      )
      const field = d.querySelector('input')!
      const results = d.querySelector<HTMLElement>('.start-results')!
      if (search) {
        const update = () => {
          const found = matches(field.value)
          results.textContent = found.length ? '' : 'No se encontraron programas.'
          for (const [id, original] of found) {
            const b = document.createElement('button')
            b.type = 'button'
            b.append(original.querySelector('img')!.cloneNode(), original.textContent!.trim())
            b.onclick = () => run(id)
            results.append(b)
          }
        }
        field.oninput = update
        update()
      }
      break
    }
  }
}
