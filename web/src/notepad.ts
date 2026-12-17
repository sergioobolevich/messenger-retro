/** Editor local. La copia de trabajo se conserva aparte de las descargas .txt. */
export function mountNotepad(
  pane: HTMLElement,
  onTitle: (title: string) => void,
  onClose: () => void,
): () => void {
  const controller = new AbortController(),
    signal = controller.signal
  const root = document.createElement('div')
  root.className = 'np-root'
  pane.replaceChildren(root)
  const q = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!
  const controls = (selector: string) => Array.from(root.querySelectorAll<HTMLButtonElement>(selector))
  const key = 'msn-retro-v1:notepad'
  const fonts = [
    'Lucida Console',
    'Courier New',
    'Consolas',
    'Tahoma',
    'Arial',
    'Georgia',
    'Times New Roman',
    'Verdana',
  ]
  const styles = ['Normal', 'Negrita', 'Cursiva', 'Negrita cursiva']
  const defaults = {
    text: '',
    name: '',
    dirty: false,
    wrap: false,
    status: true,
    font: fonts[0],
    style: 0,
    size: 10,
  }
  let prefs = { ...defaults }
  try {
    const draft = JSON.parse(localStorage.getItem(key) || 'null')
    if (draft && typeof draft.text === 'string' && typeof draft.name === 'string') {
      prefs = { ...defaults, ...draft }
      if (!fonts.includes(prefs.font)) prefs.font = defaults.font
      if (!Number.isInteger(prefs.style) || !styles[prefs.style]) prefs.style = 0
      if (!Number.isInteger(prefs.size) || prefs.size < 6 || prefs.size > 72) prefs.size = defaults.size
    }
  } catch {}
  const button = (act: string, text: string, extra = '') =>
    `<button type="button" data-np-act="${act}" ${extra}>${text}</button>`
  const menuRows: Record<string, string[][]> = {
    Archivo: [
      ['new', 'Nuevo', 'Ctrl+N'],
      ['open', 'Abrir…', 'Ctrl+O'],
      ['save', 'Guardar', 'Ctrl+S'],
      ['saveAs', 'Guardar como…', 'Ctrl+Mayús+S'],
      [],
      ['quit', 'Salir'],
    ],
    Edición: [
      ['undo', 'Deshacer', 'Ctrl+Z'],
      ['redo', 'Rehacer', 'Ctrl+Y'],
      [],
      ['cut', 'Cortar', 'Ctrl+X'],
      ['copy', 'Copiar', 'Ctrl+C'],
      ['paste', 'Pegar', 'Ctrl+V'],
      ['delete', 'Eliminar', 'Supr'],
      [],
      ['find', 'Buscar…', 'Ctrl+F'],
      ['next', 'Buscar siguiente', 'F3'],
      ['replace', 'Reemplazar…', 'Ctrl+H'],
      ['goto', 'Ir a…', 'Ctrl+G'],
      [],
      ['all', 'Seleccionar todo', 'Ctrl+A'],
      ['date', 'Hora y fecha', 'F5'],
    ],
    Formato: [
      ['wrap', 'Ajuste de línea'],
      ['font', 'Fuente…'],
    ],
    Ver: [['status', 'Barra de estado']],
    Ayuda: [['help', 'Ver la ayuda', 'F1'], [], ['about', 'Acerca del Bloc de notas']],
  }
  const menuNames = Object.keys(menuRows)
  root.innerHTML = `<div class="np-bar" role="menubar">${menuNames
    .map(
      (title, i) =>
        `<div class="np-group">${button('menu' + i, '<u>' + title[0] + '</u>' + title.slice(1), 'aria-expanded="false" aria-haspopup="menu"')}<div class="np-menu" role="menu" hidden>${menuRows[title].map(([a, n, hotkey]) => (a ? button(a, n + (hotkey ? '<span>' + hotkey + '</span>' : ''), 'role="menuitem"') : '<hr>')).join('')}</div></div>`,
    )
    .join('')}</div>
   <textarea class="np-editor" aria-label="Texto del Bloc de notas" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" wrap="off"></textarea>
   <input class="np-file" type="file" hidden accept=".txt,text/plain">
   <div class="np-status"><span class="np-note" role="status"></span><span class="np-position"></span></div>
   <div class="np-layer" hidden></div>`
  const editor = q<HTMLTextAreaElement>('.np-editor'),
    file = q<HTMLInputElement>('.np-file')
  const layer = q('.np-layer'),
    bar = q('.np-bar'),
    status = q('.np-status')
  editor.value = prefs.text
  let saved = prefs.dirty ? null : prefs.text
  let storageFailed = false,
    writeTimer = 0,
    noteTimer = 0,
    openMenu = -1,
    panel = '',
    lastTitle = ''
  let search = '',
    replacement = '',
    caseSensitive = false,
    clip = '',
    afterSave: (() => void) | undefined
  let deferred: (() => void) | undefined
  let readToken = 0
  type Snapshot = { text: string; start: number; end: number; scroll: number }
  let undo: Snapshot[] = [],
    redo: Snapshot[] = []
  let editing = '',
    lastEdit = 0,
    lastCursor = -1
  const snap = (): Snapshot => ({
    text: editor.value,
    start: editor.selectionStart,
    end: editor.selectionEnd,
    scroll: editor.scrollTop,
  })
  const selection = () => editor.value.slice(editor.selectionStart, editor.selectionEnd)
  function push(stack: Snapshot[], x: Snapshot) {
    stack.push(x)
    const cap = Math.max(2, Math.min(100, Math.floor(3000000 / Math.max(1, x.text.length))))
    if (stack.length > cap) stack.splice(0, stack.length - cap)
  }
  function persist() {
    window.clearTimeout(writeTimer)
    prefs.text = editor.value
    try {
      localStorage.setItem(key, JSON.stringify(prefs))
      storageFailed = false
    } catch {
      storageFailed = true
      title()
    }
  }
  function title() {
    const label =
      (prefs.dirty ? '*' : '') +
      (prefs.name || 'Sin título') +
      ' - Bloc de notas' +
      (storageFailed ? ' (guardá una copia)' : '')
    if (lastTitle !== label) {
      lastTitle = label
      onTitle(label)
    }
  }
  function toast(message: string) {
    window.clearTimeout(noteTimer)
    q('.np-note').textContent = message
    noteTimer = window.setTimeout(() => (q('.np-note').textContent = ''), 3900)
  }
  function line() {
    const before = editor.value.slice(0, editor.selectionEnd)
    return {
      num: before.split('\n').length,
      col: Array.from(before.slice(before.lastIndexOf('\n') + 1)).length + 1,
    }
  }
  function caret() {
    if (status.hidden) return
    const { num, col } = line()
    q('.np-position').textContent = `Lín. ${num}, col. ${col}`
  }
  function update() {
    prefs.dirty = editor.value !== saved
    title()
    caret()
    window.clearTimeout(writeTimer)
    writeTimer = window.setTimeout(persist, 180)
  }
  function setFont(el: HTMLElement, font: string, style: number, size: number) {
    el.style.fontFamily =
      '"' + font + '", ' + (fonts.indexOf(font) < 3 ? '"DejaVu Sans Mono", monospace' : 'Retro, sans-serif')
    el.style.fontWeight = style & 1 ? 'bold' : 'normal'
    el.style.fontStyle = style & 2 ? 'italic' : 'normal'
    el.style.fontSize = size + 'pt'
  }
  function layout() {
    editor.wrap = prefs.wrap ? 'soft' : 'off'
    editor.classList.toggle('np-wrap', prefs.wrap)
    status.hidden = !prefs.status
    for (const mode of ['wrap', 'status'] as const)
      q('[data-np-act=' + mode + ']').classList.toggle('np-checked', prefs[mode])
    setFont(editor, prefs.font, prefs.style, prefs.size)
    caret()
  }
  function select(start: number, end = start, focus = true) {
    if (focus) editor.focus({ preventScroll: true })
    editor.setSelectionRange(start, end)
    caret()
  }
  function replace(text: string, start = editor.selectionStart, end = editor.selectionEnd) {
    if (start === end && !text) return
    push(undo, snap())
    redo = []
    editing = ''
    editor.setRangeText(text, start, end, 'end')
    if (!panel) editor.focus({ preventScroll: true })
    update()
  }
  function rewind(back: boolean) {
    const previous = (back ? undo : redo).pop()
    if (!previous) return
    push(back ? redo : undo, snap())
    editor.value = previous.text
    select(previous.start, previous.end)
    editor.scrollTop = previous.scroll
    editing = ''
    update()
  }
  editor.addEventListener(
    'beforeinput',
    (e) => {
      const type = e.inputType
      if (type === 'historyUndo' || type === 'historyRedo') {
        if (e.cancelable) {
          e.preventDefault()
          rewind(type === 'historyUndo')
        }
        return
      }
      const now = performance.now()
      if (
        !['insertText', 'deleteContentBackward', 'deleteContentForward'].includes(type) ||
        type !== editing ||
        now - lastEdit > 900 ||
        lastCursor !== editor.selectionStart ||
        editor.selectionStart !== editor.selectionEnd
      ) {
        push(undo, snap())
      }
      editing = type
      lastEdit = now
      redo = []
    },
    { signal },
  )
  editor.addEventListener(
    'input',
    () => {
      lastCursor = editor.selectionEnd
      update()
    },
    { signal },
  )
  for (const event of ['keyup', 'click', 'select', 'pointerup', 'selectionchange'])
    editor.addEventListener(event, caret, { signal })

  function closeMenu() {
    controls('[aria-expanded=true]').forEach((button) => button.setAttribute('aria-expanded', 'false'))
    root.querySelectorAll<HTMLElement>('.np-menu').forEach((el) => (el.hidden = true))
    openMenu = -1
  }
  function menu(i: number) {
    const toggle = openMenu === i
    closeMenu()
    if (toggle) {
      editor.focus({ preventScroll: true })
      return
    }
    openMenu = i
    const head = q<HTMLButtonElement>('[data-np-act=menu' + i + ']')
    const list = head.nextElementSibling as HTMLElement
    head.setAttribute('aria-expanded', 'true')
    list.hidden = false
    list.style.left = '0px'
    list.style.left =
      Math.max(
        -head.parentElement!.offsetLeft,
        Math.min(0, root.clientWidth - head.parentElement!.offsetLeft - list.offsetWidth - 2),
      ) + 'px'
    for (const action of ['cut', 'copy', 'delete', 'undo', 'redo', 'all']) {
      q<HTMLButtonElement>('[data-np-act=' + action + ']').disabled =
        action === 'undo'
          ? !undo.length
          : action === 'redo'
            ? !redo.length
            : action === 'all'
              ? !editor.value
              : !selection()
    }
  }
  function hide(focus = true) {
    panel = ''
    layer.hidden = true
    layer.innerHTML = ''
    editor.inert = false
    bar.inert = false
    if (focus) editor.focus({ preventScroll: true })
  }
  function dialog(type: string, caption: string, body: string, actions: string, submit: string) {
    closeMenu()
    panel = type
    layer.hidden = false
    const floating = type === 'find' || type === 'replace'
    layer.classList.toggle('np-floating', floating)
    bar.inert = !floating
    editor.inert = !floating
    layer.innerHTML = `<form class="np-popup" data-np-submit="${submit}" role="dialog" aria-label="${caption}" aria-modal="${!floating}">
       <div class="np-caption"><strong>${caption}</strong>${button('cancel', '×', 'aria-label="Cerrar"')}</div>
       <div class="np-fields">${body}<div class="np-message" role="status"></div></div>
       <div class="np-actions">${actions}</div></form>`
    const form = q<HTMLFormElement>('.np-popup')
    form.onsubmit = (e) => {
      e.preventDefault()
      action(submit)
    }
    q('.np-fields input,.np-fields select,.np-actions button').focus({ preventScroll: true })
  }
  const cancel = button('cancel', 'Cancelar')
  const label = (name: string, cls: string) =>
    `<label>${name}<input type="text" class="np-${cls}" autocomplete="off"></label>`
  function message(text: string) {
    q('.np-message').textContent = text
  }
  function loadDocument(name = '', text = '') {
    prefs.name = name
    editor.value = text
    saved = editor.value
    undo = []
    redo = []
    editing = ''
    editor.scrollTop = 0
    editor.scrollLeft = 0
    select(0)
    update()
    persist()
  }
  function confirmLoss(next: () => void) {
    if (!prefs.dirty) {
      next()
      return
    }
    deferred = next
    dialog(
      'confirm',
      'Bloc de notas',
      '<p>¿Querés guardar los cambios antes de reemplazar este documento?</p>',
      button('yes', 'Guardar') + button('skip', 'No guardar') + cancel,
      'yes',
    )
  }
  function download(name: string) {
    const normalized = name
      .trim()
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
      .replace(/[. ]+$/g, '')
    if (!normalized) {
      message('Escribí un nombre de archivo.')
      return
    }
    const filename = /\.txt$/i.test(normalized) ? normalized : normalized + '.txt'
    const blob = new Blob(['\ufeff', editor.value.replace(/\n/g, '\r\n')], {
      type: 'text/plain;charset=utf-8',
    })
    const url = URL.createObjectURL(blob),
      anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 15000)
    prefs.name = filename
    saved = editor.value
    const next = afterSave
    afterSave = undefined
    hide()
    update()
    persist()
    toast('Descarga solicitada · ' + filename)
    next?.()
  }
  function save(as: boolean, then?: () => void) {
    afterSave = then
    if (prefs.name && !as) {
      download(prefs.name)
      return
    }
    dialog(
      'saveAs',
      'Guardar como',
      label('Nombre', 'filename') + '<p>Documento de texto (.txt) · UTF-8</p>',
      button('download', 'Guardar') + cancel,
      'download',
    )
    const name = q<HTMLInputElement>('.np-filename')
    name.value = prefs.name || 'Sin título.txt'
    name.maxLength = 200
    name.setSelectionRange(0, name.value.replace(/\.txt$/i, '').length)
  }
  function info(caption: string, html: string) {
    dialog('info', caption, html, button('cancel', 'Aceptar'), 'cancel')
  }
  file.addEventListener(
    'change',
    async () => {
      const choice = file.files?.[0]
      if (!choice) return
      file.value = ''
      const token = ++readToken
      try {
        const bytes = new Uint8Array(await choice.arrayBuffer())
        if (token !== readToken || signal.aborted) return
        let text = ''
        if (bytes[0] === 255 && bytes[1] === 254) text = new TextDecoder('utf-16le').decode(bytes)
        else if (bytes[0] === 254 && bytes[1] === 255) text = new TextDecoder('utf-16be').decode(bytes)
        else {
          try {
            text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
          } catch {
            text = new TextDecoder('windows-1252').decode(bytes)
          }
        }
        if (text.includes('\x00')) throw Error('binario')
        confirmLoss(() => loadDocument(choice.name, text))
      } catch {
        if (!signal.aborted)
          info('Abrir', '<p>No se pudo abrir el documento. Elegí un archivo de texto.</p>')
      }
    },
    { signal },
  )

  function openSearch(withReplacement: boolean) {
    const chosen = selection()
    if (chosen && !chosen.includes('\n')) search = chosen
    dialog(
      withReplacement ? 'replace' : 'find',
      withReplacement ? 'Reemplazar' : 'Buscar',
      label('Buscar', 'query') +
        (withReplacement ? label('Reemplazar por', 'subst') : '') +
        '<label class="np-checkbox"><input class="np-case" type="checkbox">Coincidir mayúsculas y minúsculas</label>',
      button('next', 'Buscar siguiente') +
        (withReplacement
          ? button('replaceOne', 'Reemplazar') + button('replaceAll', 'Reemplazar todo')
          : '') +
        cancel,
      'next',
    )
    const input = q<HTMLInputElement>('.np-query')
    input.value = search
    if (withReplacement) q<HTMLInputElement>('.np-subst').value = replacement
    q<HTMLInputElement>('.np-case').checked = caseSensitive
    input.select()
  }
  function searchAction(cmd: string) {
    const floating = panel === 'find' || panel === 'replace'
    if (floating) {
      search = q<HTMLInputElement>('.np-query').value
      caseSensitive = q<HTMLInputElement>('.np-case').checked
      if (panel === 'replace') replacement = q<HTMLInputElement>('.np-subst').value
    }
    const announce = (text: string) => (floating ? message(text) : toast(text))
    if (!search) {
      if (!floating) openSearch(false)
      else {
        message('Escribí el texto que querés buscar.')
        q('.np-query').focus()
      }
      return
    }
    const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), caseSensitive ? 'gu' : 'giu')
    if (cmd === 'replaceAll') {
      let n = 0
      const output = editor.value.replace(pattern, () => {
        n++
        return replacement
      })
      if (n) replace(output, 0, editor.value.length)
      announce('Reemplazos realizados · ' + n)
      return
    }
    const found = cmd === 'replaceOne' && selection().match(pattern)?.[0] === selection()
    if (found) replace(replacement)
    pattern.lastIndex = editor.selectionEnd
    let hit = pattern.exec(editor.value)
    const fromTop = !hit
    if (!hit) hit = pattern.exec(editor.value)
    if (!hit) {
      announce(found ? 'Reemplazo realizado.' : 'No se encontró el texto.')
      return
    }
    const end = hit.index + hit[0].length
    select(hit.index, end)
    const row = editor.value.slice(0, hit.index).split('\n').length - 1
    const height = parseFloat(getComputedStyle(editor).lineHeight)
    if (!prefs.wrap) editor.scrollTop = Math.max(0, row * height - 20)
    else
      editor.scrollTop = Math.max(
        0,
        (editor.scrollHeight * hit.index) / Math.max(1, editor.value.length) - 20,
      )
    announce(fromTop ? 'Se continuó desde el principio.' : '')
  }
  function fontDialogue() {
    const options = (items: string[]) => items.map((n) => '<option>' + n + '</option>').join('')
    dialog(
      'font',
      'Fuente',
      `<label>Fuente<select class="np-font">${options(fonts)}</select></label>
       <label>Estilo<select class="np-style">${options(styles)}</select></label>
       <label>Tamaño<input type="number" class="np-size" min="6" max="72" value="${prefs.size}"></label>
       <div class="np-sample">AaBbYyZz</div>`,
      button('applyFont', 'Aceptar') + cancel,
      'applyFont',
    )
    const font = q<HTMLSelectElement>('.np-font'),
      style = q<HTMLSelectElement>('.np-style'),
      size = q<HTMLInputElement>('.np-size')
    font.value = prefs.font
    style.selectedIndex = prefs.style
    const example = () =>
      setFont(
        q('.np-sample'),
        font.value,
        style.selectedIndex,
        Math.max(6, Math.min(72, Number(size.value))),
      )
    q('.np-fields').oninput = example
    example()
  }
  async function clipboard(act: string) {
    const prev = snap()
    const unchanged = () => !signal.aborted && prev.text === editor.value
    if (act === 'paste') {
      try {
        const data = await navigator.clipboard.readText()
        if (unchanged()) replace(data.replace(/\r\n?/g, '\n'), prev.start, prev.end)
      } catch {
        if (!unchanged()) return
        if (clip) replace(clip, prev.start, prev.end)
        else
          info(
            'Pegar',
            '<p>El navegador no permite leer el portapapeles. Pegá el texto con Ctrl+V o ⌘V.</p>',
          )
      }
      return
    }
    const value = selection()
    if (!value) return
    clip = value
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      if (unchanged()) toast('Copiado al portapapeles del Bloc.')
    }
    if (act === 'cut' && unchanged()) replace('', prev.start, prev.end)
    else if (!signal.aborted) editor.focus({ preventScroll: true })
  }
  function action(act: string) {
    if (act.startsWith('menu')) {
      menu(Number(act.slice(4)))
      return
    }
    closeMenu()
    if (
      layer.classList.contains('np-floating') &&
      panel &&
      !['next', 'replaceOne', 'replaceAll', 'cancel', 'find', 'replace'].includes(act)
    )
      hide(false)
    switch (act) {
      case 'cancel':
        afterSave = undefined
        deferred = undefined
        hide()
        break
      case 'new':
        confirmLoss(() => loadDocument())
        break
      case 'open':
        file.click()
        break
      case 'save':
      case 'saveAs':
        save(act === 'saveAs')
        break
      case 'download':
        download(q<HTMLInputElement>('.np-filename').value)
        break
      case 'yes':
      case 'skip': {
        const fn = deferred
        deferred = undefined
        hide()
        if (act === 'yes') save(false, fn)
        else fn?.()
        break
      }
      case 'quit':
        persist()
        onClose()
        break
      case 'undo':
      case 'redo':
        rewind(act === 'undo')
        break
      case 'cut':
      case 'copy':
      case 'paste':
        void clipboard(act)
        break
      case 'delete':
        replace('')
        break
      case 'all':
        select(0, editor.value.length)
        break
      case 'date': {
        const now = new Date()
        replace(
          now.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }) +
            ' ' +
            now.toLocaleDateString('es-AR'),
        )
        break
      }
      case 'find':
      case 'replace':
        openSearch(act === 'replace')
        break
      case 'next':
      case 'replaceOne':
      case 'replaceAll':
        searchAction(act)
        break
      case 'goto': {
        dialog(
          'goto',
          'Ir a la línea',
          label('Número de línea', 'number'),
          button('jump', 'Ir a') + cancel,
          'jump',
        )
        const input = q<HTMLInputElement>('.np-number')
        input.value = String(line().num)
        input.inputMode = 'numeric'
        input.select()
        break
      }
      case 'jump': {
        const lines = editor.value.split('\n'),
          n = Number(q<HTMLInputElement>('.np-number').value)
        if (!Number.isInteger(n) || n < 1 || n > lines.length) {
          message('Ingresá una línea entre 1 y ' + lines.length + '.')
          return
        }
        hide()
        select(n === 1 ? 0 : lines.slice(0, n - 1).join('\n').length + 1)
        editor.scrollTop = (n - 1) * parseFloat(getComputedStyle(editor).lineHeight)
        break
      }
      case 'status':
      case 'wrap':
        prefs[act] = !prefs[act]
        layout()
        persist()
        editor.focus({ preventScroll: true })
        break
      case 'font':
        fontDialogue()
        break
      case 'applyFont': {
        const size = Number(q<HTMLInputElement>('.np-size').value)
        if (!Number.isInteger(size) || size < 6 || size > 72) {
          message('Elegí un tamaño entre 6 y 72 puntos.')
          return
        }
        prefs.font = q<HTMLSelectElement>('.np-font').value
        prefs.style = q<HTMLSelectElement>('.np-style').selectedIndex
        prefs.size = size
        hide()
        layout()
        persist()
        break
      }
      case 'help':
        info(
          'Ayuda del Bloc de notas',
          '<p>El borrador se conserva en este navegador al cerrar la ventana.</p><p>Usá Archivo → Guardar para descargar una copia .txt. Abrir lee el archivo en tu equipo. No se sobrescribe el original.</p><p>F3 busca la siguiente coincidencia y F5 inserta la hora y fecha. En Formato podés cambiar la fuente y ajustar los renglones.</p>',
        )
        break
      case 'about':
        info(
          'Acerca del Bloc de notas',
          '<p><b>Bloc de notas</b></p><p>Escritorio Retro · Editor local de texto sin formato.</p><p>Los documentos se descargan en UTF-8.</p>',
        )
        break
    }
  }
  root.addEventListener(
    'click',
    (e) => {
      const item = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-np-act]') : null
      if (item) action(item.dataset.npAct!)
    },
    { signal },
  )
  bar.addEventListener(
    'pointerover',
    (e) => {
      if (openMenu < 0 || e.pointerType !== 'mouse' || !(e.target instanceof Element)) return
      const head = e.target.closest<HTMLElement>('[data-np-act^="menu"]')
      if (head && head.dataset.npAct !== 'menu' + openMenu) action(head.dataset.npAct!)
    },
    { signal },
  )
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!(e.target instanceof Node && bar.contains(e.target))) closeMenu()
    },
    { signal },
  )
  document.addEventListener(
    'keydown',
    (e) => {
      const win = pane.closest('.win')
      if (
        (win && !win.classList.contains('active')) ||
        !root.offsetWidth ||
        document.querySelector('dialog[open]') ||
        e.isComposing
      )
        return
      const k = e.key.toLowerCase()
      const command = e.ctrlKey || e.metaKey
      function stop() {
        e.preventDefault()
        e.stopPropagation()
      }
      if (k === 'escape') {
        if (openMenu >= 0) {
          stop()
          closeMenu()
          editor.focus({ preventScroll: true })
        } else if (panel) {
          stop()
          action('cancel')
        }
        return
      }
      if (panel && layer.contains(e.target as Node)) {
        if (k === 'enter' && !(e.target instanceof HTMLButtonElement)) {
          stop()
          action(q('.np-popup').dataset.npSubmit!)
        }
        return
      }
      if (panel && !layer.classList.contains('np-floating')) return
      if (openMenu >= 0 && k.startsWith('arrow')) {
        stop()
        if (k === 'arrowleft' || k === 'arrowright')
          menu((openMenu + (k === 'arrowright' ? 1 : -1) + menuNames.length) % menuNames.length)
        const items = controls('.np-menu:not([hidden]) button:enabled')
        const pos = items.indexOf(document.activeElement as HTMLButtonElement)
        const i =
          pos < 0
            ? k === 'arrowup'
              ? items.length - 1
              : 0
            : (pos + (k === 'arrowup' ? -1 : 1) + items.length) % items.length
        items[i]?.focus()
        return
      }
      if (e.altKey && !command) {
        const i = menuNames.findIndex((n) => n[0].toLowerCase() === k)
        if (i >= 0) {
          stop()
          menu(i)
        }
        return
      }
      const commands: Record<string, string> = command
        ? {
            n: 'new',
            o: 'open',
            s: e.shiftKey ? 'saveAs' : 'save',
            a: 'all',
            z: e.shiftKey ? 'redo' : 'undo',
            y: 'redo',
            f: 'find',
            h: 'replace',
            g: 'goto',
          }
        : { f1: 'help', f3: 'next', f5: 'date' }
      if (commands[k]) {
        stop()
        action(commands[k])
      } else if (!command && k === 'tab' && e.target === editor && !e.shiftKey) {
        stop()
        replace('\t')
      }
    },
    { capture: true, signal },
  )
  window.addEventListener('pagehide', persist, { signal })
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) persist()
    },
    { signal },
  )
  layout()
  title()
  if (!window.matchMedia('(pointer:coarse)').matches) editor.focus({ preventScroll: true })
  return () => {
    persist()
    controller.abort()
    window.clearTimeout(noteTimer)
    root.remove()
  }
}
