// El escritorio guarda solo preferencias de presentación. Los destinos de los accesos son fijos.
export function installDesktopMenus(
  desk: HTMLElement,
  open: (act: string) => void,
  changeGameIcon: (id?: string) => void,
): void {
  const grid = desk.querySelector<HTMLElement>('.shortcuts')
  if (!grid) return
  const icons = [...grid.querySelectorAll<HTMLButtonElement>('button.shortcut[data-act]')]
  const games = new Set(['cs', 'gta', 'aoe', 'redalert', 'ut', 'commandos', 'duke'])
  const key = 'retro-desktop-v1'
  const orders = ['Predeterminado', 'Nombre', 'Tipo']
  const backgrounds = ['Felicidad (Bliss)', 'Azul clásico', 'Color sólido']
  const clean = (value: unknown) =>
    typeof value === 'string'
      ? value
          .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '')
          .trim()
          .slice(0, 48)
      : ''
  const itemList = icons.map((button) => {
    const label = button.querySelector('span')!
    const original = label.cloneNode(true) as HTMLElement
    const name = [...label.childNodes]
      .map((n) => n.textContent || ' ')
      .join('')
      .trim()
    const id = button.dataset.act!
    const type = games.has(id)
      ? 'Juego en Internet'
      : ['pinball', 'mines', 'solitario'].includes(id)
        ? 'Juego'
        : ['flog', 'ie', 'fl-gallery'].includes(id)
          ? 'Internet'
          : 'Aplicación'
    return { button, id, type, name, original, title: button.title, alias: '' }
  })
  type Item = (typeof itemList)[number]
  let order = 0,
    background = 0,
    color = '#008080',
    hidden = false
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}')
    if ([0, 1, 2].includes(saved.order)) order = saved.order
    if ([0, 1, 2].includes(saved.background)) background = saved.background
    if (/^#[\da-f]{6}$/i.test(saved.color)) color = saved.color
    hidden = saved.hidden === true
    for (const i of itemList) i.alias = clean(saved.aliases?.[i.id])
  } catch {
    /* Permitir la ejecución sin almacenamiento. */
  }

  const nameOf = (i: Item) => i.alias || i.name
  function draw(save = true) {
    const sorted = [...itemList]
    if (order)
      sorted.sort(
        (a, b) =>
          (order === 2 && a.type.localeCompare(b.type, 'es')) ||
          nameOf(a).localeCompare(nameOf(b), 'es', { numeric: true }),
      )
    for (const item of sorted) {
      const { button, title, original, alias } = item
      const label = original.cloneNode(true) as HTMLElement
      if (alias) {
        label.classList.add('custom-alias')
        label.textContent = alias
      }
      button.querySelector('span')!.replaceWith(label)
      button.title = alias ? alias + ' — ' + title : title
      button.setAttribute('aria-label', button.title)
    }
    grid!.replaceChildren(...sorted.map((i) => i.button))
    grid!.hidden = hidden
    desk.style.background = background === 0 ? '' : background === 1 ? '#3a6ea5' : color
    if (!save) return
    const aliases = Object.fromEntries(itemList.filter((i) => i.alias).map((i) => [i.id, i.alias]))
    try {
      localStorage.setItem(key, JSON.stringify({ order, background, color, hidden, aliases }))
    } catch {
      /* Los cambios siguen activos en esta sesión. */
    }
  }
  draw(false)
  desk.tabIndex = 0
  const select = (item?: Item) => {
    for (const icon of icons) icon.classList.toggle('selected', icon === item?.button)
  }
  function refresh() {
    select()
    draw(false)
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      grid!.animate([{ opacity: 0 }, { opacity: 1 }], 160)
  }
  function rename(item: Item) {
    const input = document.createElement('input')
    input.className = 'desktop-rename'
    input.maxLength = 48
    input.value = nameOf(item)
    input.setAttribute('aria-label', 'Cambiar nombre')
    const rect = item.button.querySelector('span')!.getBoundingClientRect()
    document.body.append(input)
    place(input, (rect.left + rect.right - input.offsetWidth) / 2, rect.top - 2)
    let done = false
    const finish = (cancel = false) => {
      if (done) return
      done = true
      const alias = clean(input.value)
      input.remove()
      if (!cancel && alias) {
        item.alias = alias === item.name ? '' : alias
        draw()
      }
    }
    input.onblur = () => finish()
    input.onkeydown = (e) => {
      if (e.isComposing || !['Enter', 'Escape'].includes(e.key)) return
      e.stopPropagation()
      e.preventDefault()
      finish(e.key === 'Escape')
      item.button.focus()
    }
    input.focus()
    input.select()
  }
  function properties(item?: Item) {
    const box = document.createElement('dialog')
    box.id = 'desktop-properties'
    box.className = 'win active'
    box.setAttribute('aria-labelledby', 'desk-prop-title')
    box.innerHTML = `<header class="caption"><i></i><strong id="desk-prop-title"></strong><button class="close" aria-label="Cerrar"></button></header>
      <div class="client"><b class="dp-tab"></b><section></section>
      <div class="dp-buttons"><button class="xp primary">Aceptar</button><button class="xp">Cancelar</button><button class="xp" disabled>Aplicar</button></div></div>`
    const section = box.querySelector('section')!
    const [close, ok, cancel, apply] = box.querySelectorAll('button')
    close.onclick = cancel.onclick = () => box.close()
    box.querySelector('strong')!.textContent = item
      ? 'Propiedades de ' + nameOf(item)
      : 'Propiedades de Pantalla'
    box.querySelector('b')!.textContent = item ? 'Acceso directo' : 'Escritorio'
    let commit: () => void
    if (item) {
      section.innerHTML = `<div class="dp-shortcut"><label>Nombre <input type="text" maxlength="48"></label></div>
        <hr><dl><dt>Tipo</dt><dd></dd><dt>Destino</dt><dd></dd><dt>Ubicación</dt><dd>Escritorio</dd></dl>
        <div class="dp-buttons"><button class="xp">Restaurar nombre</button></div>`
      const img = item.button.firstElementChild?.cloneNode(true)
      if (img) section.firstElementChild!.prepend(img)
      const [type, destination] = section.querySelectorAll('dd')
      type.textContent = item.type
      destination.textContent = item.title.replace(/^Abrir /, '') || item.name
      const input = section.querySelector('input')!
      input.value = nameOf(item)
      const update = () => {
        apply.disabled = !clean(input.value) || clean(input.value) === nameOf(item)
        ok.disabled = !clean(input.value)
      }
      input.oninput = update
      section.querySelector('button')!.onclick = () => {
        input.value = item.name
        update()
      }
      if (games.has(item.id)) {
        const change = document.createElement('button')
        change.className = 'xp'
        change.textContent = 'Cambiar icono…'
        change.onclick = () => changeGameIcon(item.id)
        section.lastElementChild!.append(change)
      }
      commit = () => {
        const alias = clean(input.value)
        if (alias) item.alias = alias === item.name ? '' : alias
      }
    } else {
      section.innerHTML = `<div class="dp-monitor"><div></div></div>
        <div class="dp-controls"><label>Fondo<select size="3"></select></label><label>Color<input type="color"></label></div>`
      const list = section.querySelector('select')!
      const picker = section.querySelector('input')!
      const preview = section.querySelector('div div') as HTMLElement
      backgrounds.forEach((name, i) => list.add(new Option(name, String(i))))
      list.selectedIndex = background
      picker.value = color
      const show = () => {
        const mode = list.selectedIndex
        preview.style.background = mode === 0 ? '' : mode === 1 ? '#3a6ea5' : picker.value
        apply.disabled = mode === background && picker.value === color
      }
      list.onchange = show
      picker.oninput = () => {
        list.selectedIndex = 2
        show()
      }
      show()
      commit = () => {
        background = list.selectedIndex
        color = picker.value
      }
    }
    apply.onclick = () => {
      commit()
      draw()
      apply.disabled = true
    }
    ok.onclick = () => {
      if (!apply.disabled) apply.click()
      box.close()
    }
    box.onkeydown = (e) => {
      if (e.key === 'Enter' && e.target instanceof HTMLInputElement && e.target.type === 'text') ok.click()
    }
    box.onclose = () => box.remove()
    document.body.append(box)
    box.showModal()
    section.querySelector<HTMLElement>('select,input')?.focus()
  }

  function place(node: HTMLElement, x: number, y: number) {
    node.style.left = Math.max(0, Math.min(x, innerWidth - node.offsetWidth - 2)) + 'px'
    node.style.top = Math.max(0, Math.min(y, innerHeight - node.offsetHeight - 2)) + 'px'
  }
  const menu = document.createElement('div')
  const sub = document.createElement('div')
  menu.id = 'desktop-menu'
  sub.id = 'desktop-submenu'
  for (const panel of [menu, sub]) {
    panel.className = 'desk-context'
    panel.setAttribute('role', 'menu')
    panel.oncontextmenu = (e) => e.preventDefault()
  }
  let trigger: HTMLElement = desk
  const closeSub = () => {
    sub.remove()
    menu.querySelector('[aria-haspopup]')?.setAttribute('aria-expanded', 'false')
  }
  function dismiss(focus = false) {
    if (!menu.isConnected) return
    closeSub()
    menu.remove()
    if (focus) trigger.focus({ preventScroll: true })
  }
  function context(x: number, y: number, item?: Item) {
    dismiss()
    select(item)
    trigger = item?.button ?? desk
    menu.replaceChildren()
    sub.replaceChildren()
    menu.setAttribute('aria-label', item ? nameOf(item) : 'Escritorio')
    const separator = (panel = menu) => panel.append(document.createElement('hr'))
    function add(label: string, run: () => void, hint = '', panel = menu) {
      const b = document.createElement('button')
      b.setAttribute('role', 'menuitem')
      b.tabIndex = -1
      b.textContent = label
      if (hint) {
        const span = document.createElement('span')
        span.textContent = hint
        b.append(span)
      }
      b.onpointerenter = (e) => {
        if (e.pointerType !== 'mouse') return
        if (panel === menu) closeSub()
        b.focus({ preventScroll: true })
      }
      b.onclick = () => {
        dismiss(true)
        run()
      }
      panel.append(b)
      return b
    }
    if (item) {
      add('Abrir', () => open(item.id)).style.fontWeight = 'bold'
      separator()
      if (games.has(item.id)) add('Cambiar icono…', () => changeGameIcon(item.id))
      add('Cambiar nombre', () => rename(item), 'F2')
      if (item.alias)
        add('Restaurar nombre', () => {
          item.alias = ''
          draw()
        })
    } else {
      const organize = add('Organizar iconos', () => {})
      organize.setAttribute('aria-haspopup', 'menu')
      organize.setAttribute('aria-expanded', 'false')
      sub.setAttribute('aria-label', 'Ordenar por')
      const showSub = (focus: boolean) => {
        organize.setAttribute('aria-expanded', 'true')
        document.body.append(sub)
        const r = organize.getBoundingClientRect()
        const right = r.right + sub.offsetWidth <= innerWidth
        const narrow = !right && r.left < sub.offsetWidth
        place(
          sub,
          right ? r.right : narrow ? r.left : r.left - sub.offsetWidth,
          narrow ? r.bottom : r.top - 3,
        )
        if (focus) sub.querySelector('button')!.focus()
      }
      organize.onpointerenter = (e) => {
        if (e.pointerType === 'mouse') {
          organize.focus()
          showSub(false)
        }
      }
      organize.onclick = () => showSub(true)
      orders.forEach((name, i) => {
        const b = add(
          name,
          () => {
            order = i
            draw()
          },
          '',
          sub,
        )
        b.setAttribute('role', 'menuitemradio')
        b.setAttribute('aria-checked', String(order === i))
      })
      separator(sub)
      const visible = add(
        'Mostrar iconos del escritorio',
        () => {
          hidden = !hidden
          draw()
        },
        '',
        sub,
      )
      visible.setAttribute('role', 'menuitemcheckbox')
      visible.setAttribute('aria-checked', String(!hidden))
      add('Actualizar', refresh, 'F5')
      if (desk.querySelector('.win:not(.minimized):not([hidden])'))
        add('Mostrar el escritorio', () => open('desktop'))
    }
    separator()
    add('Propiedades', () => properties(item))
    document.body.append(menu)
    place(menu, x, y)
    menu.querySelector('button')!.focus({ preventScroll: true })
  }
  for (const panel of [menu, sub]) {
    panel.onkeydown = (e) => {
      const buttons = [...panel.querySelectorAll('button')]
      const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
      const k = e.key
      if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'Home' || k === 'End') {
        if (panel === menu) closeSub()
        const n =
          k === 'Home'
            ? 0
            : k === 'End'
              ? buttons.length - 1
              : (i + (k === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length
        buttons[n].focus()
      } else if (k === 'ArrowRight' && buttons[i]?.hasAttribute('aria-haspopup')) buttons[i].click()
      else if ((k === 'ArrowLeft' || k === 'Escape') && sub.isConnected) {
        closeSub()
        menu.querySelector('button')!.focus()
      } else if (k === 'Escape' || k === 'Tab') dismiss(true)
      else return
      e.stopPropagation()
      e.preventDefault()
    }
  }
  const outside = (e: Event) => {
    if (!menu.contains(e.target as Node) && !sub.contains(e.target as Node)) dismiss()
  }
  document.addEventListener('pointerdown', outside, true)
  document.addEventListener('focusin', outside)
  document.addEventListener('scroll', outside, true)
  window.addEventListener('resize', () => dismiss())
  window.addEventListener('blur', () => dismiss())
  function target(e: Event) {
    if (e.target === desk || e.target === grid) return { item: undefined }
    const item = itemList.find((i) => i.button.contains(e.target as Node))
    if (item) return { item }
  }
  function keyboardMenu(item?: Item) {
    const r = (item?.button || desk).getBoundingClientRect()
    context(r.left + 18, item ? r.bottom : r.top + 18, item)
  }
  desk.addEventListener('keydown', (e) => {
    const hit = target(e)
    if (!hit) return
    const { item } = hit
    if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) keyboardMenu(item)
    else if (e.key === 'F2' && item) rename(item)
    else if (e.key === 'F5' && !e.ctrlKey && !e.shiftKey) refresh()
    else if (e.altKey && e.key === 'Enter') properties(item)
    else return
    e.preventDefault()
    e.stopPropagation()
  })
  let hold = 0,
    startX = 0,
    startY = 0,
    suppress = 0
  const cancelHold = () => clearTimeout(hold)
  desk.addEventListener('contextmenu', (e) => {
    const hit = target(e)
    if (!hit) return
    cancelHold()
    e.preventDefault()
    if (menu.isConnected && performance.now() < suppress) return
    if (!e.clientX && !e.clientY) keyboardMenu(hit.item)
    else context(e.clientX, e.clientY, hit.item)
  })
  desk.addEventListener('pointerdown', (e) => {
    cancelHold()
    suppress = 0
    const hit = target(e)
    if (!hit) return
    if (!hit.item) select()
    if (e.pointerType !== 'touch' || !e.isPrimary) return
    startX = e.clientX
    startY = e.clientY
    hold = window.setTimeout(() => {
      suppress = performance.now() + 1250
      context(startX, startY, hit.item)
    }, 530)
  })
  desk.addEventListener('pointermove', (e) => {
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 9) cancelHold()
  })
  for (const type of ['pointerup', 'pointercancel']) desk.addEventListener(type, cancelHold)
  desk.addEventListener(
    'click',
    (e) => {
      if (performance.now() < suppress && target(e)) {
        e.preventDefault()
        e.stopImmediatePropagation()
      }
    },
    true,
  )
}
