// Solo estos accesos pueden sustituirse. El valor guardado nunca contiene el archivo original.
const retroIconGames = new Map([
  ['solitario', 'Solitario'],
  ['mines', 'Buscaminas'],
  ['pinball', 'Pinball'],
  ['cs', 'Counter-Strike 1.6'],
  ['gta', 'GTA Vice City'],
  ['duke', 'Duke Nukem'],
  ['aoe', 'Age of Empires II'],
  ['ut','Unreal Tournament'],
  ['redalert', 'Command & Conquer Red Alert'],
  ['commandos', 'Commandos 2: Men of Courage'],
])
const retroIconMemory = new Map<string, string | null>()
const retroIconPrefix = 'retro-icon-'

export function gameIcon(path: string): string | undefined {
  const id = /^apps\/([a-z]+)\.svg$/.exec(path)?.[1]
  if (!id || !retroIconGames.has(id)) return
  try {
    const data = retroIconMemory.has(id)
      ? retroIconMemory.get(id)
      : localStorage.getItem(retroIconPrefix + id)
    // No interpolar rutas arbitrarias, SVG u otro contenido en el HTML del escritorio.
    if (
      data &&
      data.length < 32768 &&
      /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(data)
    )
      return data
  } catch {
    // El navegador puede impedir el acceso a localStorage en una copia local.
  }
}

async function retroIconPng(file: File) {
  if (!file.size || file.size > 2 * 1024 * 1024) throw Error('Elegí una imagen de hasta 2 MB.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const signature = (at: number, ...magic: number[]) => magic.every((n, i) => bytes[at + i] === n)
  // Identificar los formatos por los bytes. No confiar en el nombre ni en el MIME del archivo.
  const type = signature(0, 137, 80, 78, 71, 13, 10, 26, 10)
    ? 'image/png'
    : signature(0, 255, 216, 255)
      ? 'image/jpeg'
      : signature(0, 71, 73, 70, 56)
        ? 'image/gif'
        : signature(0, 82, 73, 70, 70) && signature(8, 87, 69, 66, 80)
          ? 'image/webp'
          : signature(0, 0, 0, 1, 0)
            ? 'image/x-icon'
            : ''
  if (!type) throw Error('Elegí una imagen ICO, PNG, JPG, WEBP o GIF.')
  const image = new Image()
  const url = URL.createObjectURL(new Blob([bytes], { type }))
  try {
    image.src = url
    await image.decode().catch(() => {
      throw Error('No se pudo leer la imagen. Probá con otro archivo.')
    })
    const w = image.naturalWidth,
      h = image.naturalHeight
    if (!w || !h || w > 4096 || h > 4096) throw Error('El tamaño máximo es de 4096 × 4096 píxeles.')
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error('No se pudo preparar el icono.')
    const scale = 64 / Math.max(w, h)
    const dx = Math.max(1, Math.round(scale * w)),
      dy = Math.max(1, Math.round(scale * h))
    ctx.imageSmoothingEnabled = scale < 1
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, Math.floor((64 - dx) / 2), Math.floor((64 - dy) / 2), dx, dy)
    const png = canvas.toDataURL('image/png')
    if (!png.startsWith('data:image/png;base64,') || png.length >= 32768)
      throw Error('No se pudo convertir el icono. Probá con otra imagen.')
    return png
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function installGameIcons(restoreUrl: (path: string) => string): (id?: string) => void {
  const path = (id: string) => 'apps/' + id + '.svg'
  const original = (id: string) => restoreUrl(path(id))
  const current = (id: string) => gameIcon(path(id)) ?? original(id)
  const repaint = (id: string) => {
    const src = current(id)
    document.querySelectorAll<HTMLImageElement>('img[data-game-icon="' + id + '"]').forEach((img) => {
      img.src = src
    })
  }
  function save(id: string, png: string | null) {
    try {
      if (png === null) localStorage.removeItem(retroIconPrefix + id)
      else localStorage.setItem(retroIconPrefix + id, png)
      retroIconMemory.delete(id)
    } catch {
      retroIconMemory.set(id, png)
    }
    repaint(id)
    return !retroIconMemory.has(id)
  }
  window.addEventListener('storage', (event) => {
    for (const id of retroIconGames.keys()) {
      if (event.key !== null && event.key !== retroIconPrefix + id) continue
      retroIconMemory.delete(id)
      repaint(id)
    }
  })

  function editor(id = 'solitario', warning = false) {
    if (document.getElementById('retro-icon-dialog')) return
    const box = document.createElement('dialog')
    box.id = 'retro-icon-dialog'
    box.className = 'win active'
    box.setAttribute('aria-labelledby', 'retro-icon-caption')
    box.innerHTML = `
      <header class="caption">
        <img alt=""><strong id="retro-icon-caption">Cambiar icono</strong>
        <button class="close" aria-label="Cerrar" type="button"></button>
      </header>
      <div class="client">
        <label for="retro-icon-game">Acceso directo del juego</label>
        <select id="retro-icon-game"></select>
        <fieldset>
          <legend>Icono del acceso directo</legend>
          <div class="ri-image"><img alt="Vista previa" width="32" height="32"></div>
          <div class="ri-options">
            <button type="button" class="xp ri-browse">Examinar…</button>
            <button type="button" class="xp ri-reset">Restaurar icono</button>
          </div>
          <input id="retro-icon-file" type="file" hidden accept=".ico,.png,.jpg,.jpeg,.webp,.gif,image/x-icon,image/vnd.microsoft.icon,image/png,image/jpeg,image/webp,image/gif">
        </fieldset>
        <p class="ri-help">ICO, PNG, JPG, WEBP o GIF de hasta 2 MB. La imagen se procesa en tu equipo.</p>
        <p class="ri-status" role="status" aria-live="polite"></p>
        <div class="ri-actions">
          <button type="button" class="xp primary ri-ok">Aceptar</button>
          <button type="button" class="xp ri-cancel">Cancelar</button>
          <button type="button" class="xp ri-apply">Aplicar</button>
        </div>
      </div>`
    const get = <T extends HTMLElement>(selector: string) => box.querySelector<T>(selector)!
    const select = get<HTMLSelectElement>('select')
    const input = get<HTMLInputElement>('input')
    const preview = get<HTMLImageElement>('.ri-image img')
    const badge = get<HTMLImageElement>('.caption img')
    const message = get('.ri-status')
    const browse = get<HTMLButtonElement>('.ri-browse')
    const restore = get<HTMLButtonElement>('.ri-reset')
    const ok = get<HTMLButtonElement>('.ri-ok')
    const apply = get<HTMLButtonElement>('.ri-apply')
    const temporary = 'El navegador no permite guardar el cambio. Solo durará hasta recargar la página.'
    for (const [game, name] of retroIconGames) select.add(new Option(name, game))
    select.value = id
    let png: string | null = null
    let pending = false
    function show(status = '', error = false) {
      message.textContent = status
      message.classList.toggle('ri-error', error)
      preview.src = png ?? original(select.value)
      badge.src = current(select.value)
      ok.disabled = browse.disabled = select.disabled = pending
      apply.disabled = pending || png === (gameIcon(path(select.value)) ?? null)
      restore.disabled = pending || png === null
    }
    function load() {
      png = gameIcon(path(select.value)) ?? null
      show(retroIconMemory.has(select.value) ? temporary : '')
    }
    function commit(close: boolean) {
      if (pending) return
      if (!apply.disabled) {
        const saved = save(select.value, png)
        show(saved ? 'Se actualizó el icono.' : temporary, !saved)
        if (!saved) return
      }
      if (close) box.close()
    }
    ok.onclick = () => commit(true)
    apply.onclick = () => commit(false)
    get('.close').onclick = get('.ri-cancel').onclick = () => box.close()
    select.onchange = load
    browse.onclick = () => input.click()
    restore.onclick = () => {
      png = null
      show('Se usará el icono original.')
    }
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) return
      input.value = ''
      pending = true
      show('Leyendo imagen…')
      try {
        png = await retroIconPng(file)
        pending = false
        if (box.open) show(file.name)
      } catch (e) {
        pending = false
        if (box.open) show(e instanceof Error ? e.message : 'No se pudo abrir el archivo.', true)
      }
    }
    box.onclose = () => box.remove()
    load()
    if (warning) show(temporary, true)
    document.body.append(box)
    box.showModal()
    select.focus()
  }

  return (id?: string) => editor(id)
}
