/** Editor de dibujo local. Los iconos se dibujan con geometría propia a escala de 16 px. */
export function mountPaint(pane: HTMLElement): () => void {
  type Point = { x: number; y: number }
  type Box = Point & { w: number; h: number }
  type Pick = Box & { path?: Point[] }
  type Memory = { pixels: ImageData; name: string }
  const tools = [
    [
      'free',
      'Selección libre',
      '<path stroke-dasharray="2 1" d="M4 2h6l5 5-2 5-5-1-4 4-3-2 1-9Z"/><path stroke="#154c95" d="M5 6h3v4H5Z"/>',
    ],
    ['select', 'Selección', '<path stroke="#133d78" stroke-dasharray="2 1" d="M1 2h13v12H1Z"/>'],
    [
      'eraser',
      'Borrador',
      '<path fill="#ffa9d3" d="M2 9 9 2l6 4-7 8H5Z"/><path fill="#ffe6ef" d="m2 9 6 4-3 1Z"/><path d="m5 6 6 4m-5 4h9"/>',
    ],
    [
      'fill',
      'Relleno con color',
      '<path fill="#c7cbe4" d="M1 9 8 2l6 6-7 7Z"/><path d="M5 8V2h5v3"/><path fill="#154bdc" stroke="#154bdc" d="M3 9h9l-5 5ZM14 9l1 4h-2Z"/>',
    ],
    [
      'drop',
      'Seleccionar color',
      '<path fill="#ebefff" d="m2 12 8-8 2 2-8 8H2Z"/><path fill="#234885" d="M8 4h3l2-3 2 2-3 3v2Z"/><path stroke="#234885" d="m1 15 6-6"/>',
    ],
    [
      'zoom',
      'Lupa',
      '<circle fill="#aacdfa" cx="6" cy="6" r="5"/><path stroke="#fff" d="M3 6V4h3"/><path stroke="#192839" stroke-width="3" d="m10 10 5 5"/>',
    ],
    [
      'pencil',
      'Lápiz',
      '<path fill="#ffe55d" d="m2 10 9-9 4 4-9 9-5 1Z"/><path fill="#ec836f" d="m9 3 2-2 4 4-2 2Z"/><path fill="#ffdfae" d="M2 10 1 15l5-1Z"/><path d="m1 15 2-2m1-1 7-7"/>',
    ],
    [
      'brush',
      'Pincel',
      '<path fill="#b4763b" d="M6 9 13 1h2v2l-8 8Z"/><path fill="#354068" d="M1 14c3-1 1-6 5-6l2 3c0 3-3 4-7 3Z"/><path stroke="#ced7ff" d="m7 8 2 1"/>',
    ],
    [
      'spray',
      'Aerógrafo',
      '<path fill="#cbd7f2" d="M7 7h6l1 7H8Z"/><path stroke="#054eaf" d="M8 10h5"/><path d="M10 7V4H7"/><path stroke="#1b56ce" d="M1 1h2M3 4h2M1 7h2M5 2h1M5 6h1M2 9h1"/>',
    ],
    ['text', 'Texto', '<path stroke-width="2" d="M2 14 8 2l5 12M4 10h8"/><path d="M0 14h5m5 0h6"/>'],
    ['line', 'Línea', '<path stroke-width="1.4" d="M1 14 14 1"/>'],
    ['curve', 'Curva', '<path stroke-width="1.35" d="M1 14C1-4 18 20 14 1"/>'],
    ['rect', 'Rectángulo', '<path d="M1 3h14v10H1Z"/>'],
    ['polygon', 'Polígono', '<path d="m2 2 6 4 6-2-1 10-6-2-5 2Z"/>'],
    ['ellipse', 'Elipse', '<ellipse cx="8" cy="8" rx="7" ry="5"/>'],
    ['round', 'Rectángulo redondeado', '<rect x="1" y="3" width="14" height="10" rx="3"/>'],
  ]
  const colors = [
    '000000',
    '808080',
    '800000',
    '808000',
    '008000',
    '008080',
    '000080',
    '800080',
    '808040',
    '004040',
    '0080ff',
    '004080',
    '4000ff',
    '804000',
    'ffffff',
    'c0c0c0',
    'ff0000',
    'ffff00',
    '00ff00',
    '00ffff',
    '0000ff',
    'ff00ff',
    'ffff80',
    '00ff80',
    '80ffff',
    '8080ff',
    'ff0080',
    'ff8040',
  ]
  const menus: Record<string, string[][]> = {
    Archivo: [
      ['new', 'Nuevo', 'Ctrl+N'],
      ['open', 'Abrir…', 'Ctrl+O'],
      ['save', 'Guardar como PNG…', 'Ctrl+S'],
    ],
    Edición: [
      ['undo', 'Deshacer', 'Ctrl+Z'],
      ['redo', 'Rehacer', 'Ctrl+Y'],
      [],
      ['cut', 'Cortar', 'Ctrl+X'],
      ['copy', 'Copiar', 'Ctrl+C'],
      ['paste', 'Pegar', 'Ctrl+V'],
      ['delete', 'Borrar selección', 'Supr'],
      ['all', 'Seleccionar todo', 'Ctrl+A'],
    ],
    Ver: [
      ['fit', 'Ajustar a la ventana'],
      ['actual', 'Tamaño normal', '100 %'],
      ['in', 'Acercar', '+'],
      ['out', 'Alejar', '−'],
      [],
      ['toolbox', 'Cuadro de herramientas'],
      ['palette', 'Cuadro de colores'],
      ['status', 'Barra de estado'],
    ],
    Imagen: [
      ['mirror', 'Voltear horizontalmente'],
      ['flip', 'Voltear verticalmente'],
      ['rotate', 'Girar 90° a la derecha'],
      ['invert', 'Invertir colores', 'Ctrl+I'],
      [],
      ['size', 'Atributos…', 'Ctrl+E'],
      ['clear', 'Borrar imagen'],
    ],
    Colores: [
      ['color', 'Modificar colores…'],
      ['swap', 'Intercambiar colores'],
    ],
    Ayuda: [
      ['help', 'Temas de Ayuda'],
      ['about', 'Acerca de Paint'],
    ],
  }
  const app = document.createElement('div')
  app.className = 'pnt-app'
  app.tabIndex = -1
  app.innerHTML = `
    <div class="pnt-nav" role="menubar">${Object.keys(menus)
      .map((title) => `<button data-pmenu="${title}" aria-haspopup="true">${title}</button>`)
      .join('')}</div>
    <div class="pnt-menu" hidden></div>
    <div class="pnt-main">
      <div class="pnt-tools">
        <div class="pnt-grid" role="toolbar" aria-label="Herramientas">${tools.map(([id, title, svg]) => `<button data-ptool="${id}" title="${title}" aria-label="${title}"><svg viewBox="0 0 16 16" fill="none" stroke="#151719" stroke-width="1.05" aria-hidden="true">${svg}</svg></button>`).join('')}</div>
        <div class="pnt-options"></div>
      </div>
      <div class="pnt-work">
        <div class="pnt-frame">
          <canvas width="640" height="416" class="pnt-paper" aria-label="Lienzo de dibujo"></canvas>
          <div class="pnt-border" hidden></div>
          <i class="pnt-handle" data-pgrip="x" title="Ancho"></i>
          <i class="pnt-handle" data-pgrip="y" title="Alto"></i>
          <i class="pnt-handle" data-pgrip="xy" title="Tamaño del lienzo"></i>
        </div>
      </div>
    </div>
    <div class="pnt-palette">
      <button data-pcmd="swap" class="pnt-pair" title="Intercambiar colores" aria-label="Intercambiar colores"><b></b><i></i></button>
      <div class="pnt-colors">${colors.map((hex) => `<button data-pswatch="#${hex}" style="background-color:#${hex}" aria-label="Color #${hex}" title="#${hex}"></button>`).join('')}</div>
      <input class="pnt-custom" type="color" aria-label="Modificar color" title="Modificar color">
    </div>
    <div class="pnt-status"><span class="pnt-help"></span><span class="pnt-coord"></span><span class="pnt-dims"></span><button data-pcmd="fit" class="pnt-percent" title="Ajustar a la ventana"></button></div>
    <input class="pnt-file" hidden type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/bmp">
    <div class="pnt-cover" hidden><form class="pnt-dialog"><b></b><div class="pnt-body"></div><div class="pnt-buttons"><button type="submit">Aceptar</button><button type="button" data-pcmd="cancel">Cancelar</button></div></form></div>`
  pane.replaceChildren(app)
  function el<T extends HTMLElement = HTMLElement>(selector: string) {
    return app.querySelector<T>(selector)!
  }
  const canvas = el<HTMLCanvasElement>('.pnt-paper')
  const ctx = canvas.getContext('2d', { willReadFrequently: true, alpha: false })!
  const frame = el('.pnt-frame'),
    border = el('.pnt-border'),
    work = el('.pnt-work'),
    menu = el('.pnt-menu')
  const box = el('.pnt-tools'),
    palette = el('.pnt-palette'),
    status = el('.pnt-status'),
    custom = el<HTMLInputElement>('.pnt-custom')
  const file = el<HTMLInputElement>('.pnt-file'),
    form = el<HTMLFormElement>('.pnt-dialog'),
    cover = el('.pnt-cover')
  const history: Memory[] = [],
    future: Memory[] = []
  let name = 'Dibujo',
    tool = 'pencil',
    fg = '#000000',
    bg = '#ffffff',
    color = fg,
    other = bg
  let width = 2,
    brushSize = 6,
    shapeMode = 0,
    zoom = 1,
    fit = true,
    alive = true
  let pick: Pick | null = null,
    clipboard: HTMLCanvasElement | null = null
  let floating: HTMLCanvasElement | null = null,
    base: Memory | null = null
  let start: Point = { x: 0, y: 0 },
    last = start,
    pointer: number | null = null,
    action = '',
    dots: Point[] = []
  let srcPick: Pick | null = null,
    points: Point[] = [],
    curve: [Point, Point] | null = null
  let preview: Memory | null = null,
    upload = 0
  let finishModal: ((data: FormData) => void) | undefined
  const shapeTools = ['rect', 'ellipse', 'round', 'polygon']
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max))
  const help = (s: string) => {
    el('.pnt-help').textContent = s
  }
  const snapshot = (): Memory => ({ pixels: ctx.getImageData(0, 0, canvas.width, canvas.height), name })
  function push(list: Memory[], m: Memory) {
    list.push(m)
    let bytes = list.reduce((sum, s) => sum + s.pixels.data.byteLength, 0)
    while (list.length > 1 && (bytes > 48 * 1024 * 1024 || list.length > 30))
      bytes -= list.shift()!.pixels.data.byteLength
  }
  function remember(m = snapshot()) {
    push(history, m)
    future.length = 0
  }
  function restore(m: Memory) {
    const { pixels } = m
    if (pixels.width !== canvas.width || pixels.height !== canvas.height) {
      canvas.width = pixels.width
      canvas.height = pixels.height
      layout()
    }
    name = m.name
    ctx.putImageData(pixels, 0, 0)
  }
  function setSize(w: number, h: number) {
    canvas.width = w
    canvas.height = h
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)
    layout()
  }
  function layout() {
    if (work.clientWidth === 0) return
    if (fit)
      zoom = Math.min(
        1,
        Math.max(1, work.clientWidth - 17) / canvas.width,
        Math.max(1, work.clientHeight - 17) / canvas.height,
      )
    frame.style.width = canvas.width * zoom + 'px'
    frame.style.height = canvas.height * zoom + 'px'
    el('.pnt-dims').textContent = canvas.width + ' × ' + canvas.height
    el('.pnt-percent').textContent = Math.round(zoom * 100) + ' %'
    selection(pick)
  }
  function selection(b: Pick | null) {
    pick = b
    border.hidden = !b
    if (b)
      Object.assign(border.style, {
        left: zoom * b.x + 'px',
        top: zoom * b.y + 'px',
        width: zoom * b.w + 'px',
        height: zoom * b.h + 'px',
      })
  }
  function reset() {
    preview = null
    curve = null
    points = []
    selection(null)
  }
  function activeHint() {
    help(
      (
        {
          polygon: 'Marcá los vértices. Doble clic o Enter para cerrar.',
          curve: 'Trazá la línea y arrastrá de nuevo para doblarla.',
          select: 'Seleccioná un área y arrastrala para moverla.',
          free: 'Trazá el contorno y arrastrá la selección.',
          zoom: 'Clic para acercar. Botón derecho para alejar.',
          drop: 'Elegí un color del dibujo.',
          text: 'Hacé clic donde quieras escribir.',
        } as Record<string, string>
      )[tool] || 'Para obtener ayuda, presioná F1.',
    )
  }
  function updateColors() {
    el('.pnt-pair b').style.backgroundColor = fg
    el('.pnt-pair i').style.backgroundColor = bg
    custom.value = fg
  }
  function toolOptions() {
    const sizes = ['brush', 'eraser', 'spray'].includes(tool)
    const options = el('.pnt-options')
    if (shapeTools.includes(tool)) {
      options.innerHTML = ['Solo contorno', 'Contorno y fondo', 'Relleno']
        .map(
          (a, i) =>
            `<button title="${a}" aria-label="${a}" data-pmode="${i}" aria-pressed="${i === shapeMode}"><i class="pnt-mode${i}"></i></button>`,
        )
        .join('')
    } else if (tool === 'zoom') {
      options.innerHTML = [1, 2, 4, 8]
        .map((v) => `<button data-pzoom="${v}" aria-pressed="${zoom === v}">${v}×</button>`)
        .join('')
    } else if (sizes || ['line', 'curve'].includes(tool)) {
      options.innerHTML = (sizes ? [2, 4, 6, 10, 16] : [1, 2, 3, 4, 6])
        .map(
          (n) =>
            `<button title="${n} px" aria-label="Trazo de ${n} píxeles" data-psize="${n}" aria-pressed="${n === (sizes ? brushSize : width)}"><i style="height:${n}px;width:${sizes ? n : 31}px;${tool === 'brush' ? 'border-radius:50%' : ''}"></i></button>`,
        )
        .join('')
    } else options.replaceChildren()
  }
  function chooseTool(t: string) {
    reset()
    tool = t
    for (const b of app.querySelectorAll<HTMLElement>('[data-ptool]'))
      b.setAttribute('aria-pressed', String(t === b.dataset.ptool))
    canvas.style.cursor = t === 'text' ? 'text' : t === 'zoom' ? 'zoom-in' : 'crosshair'
    toolOptions()
    activeHint()
  }
  function point(e: PointerEvent): Point {
    const b = canvas.getBoundingClientRect()
    return {
      x: clamp(Math.floor(((e.clientX - b.left) * canvas.width) / b.width), 0, canvas.width - 1),
      y: clamp(Math.floor(((e.clientY - b.top) * canvas.height) / b.height), 0, canvas.height - 1),
    }
  }
  function rect(a: Point, b: Point): Box {
    return {
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      w: Math.abs(a.x - b.x) + 1,
      h: Math.abs(a.y - b.y) + 1,
    }
  }
  function line(a: Point, b: Point) {
    let { x, y } = a
    const dx = Math.abs(b.x - x),
      dy = -Math.abs(b.y - y),
      sx = x < b.x ? 1 : -1,
      sy = y < b.y ? 1 : -1
    let error = dx + dy
    for (;;) {
      if (tool === 'pencil') ctx.fillRect(x, y, 1, 1)
      else if (tool === 'eraser')
        ctx.fillRect(x - Math.floor(brushSize / 2), y - Math.floor(brushSize / 2), brushSize, brushSize)
      else if (tool === 'spray') {
        for (let i = 0; i < 8; i++) {
          const angle = Math.random() * Math.PI * 2,
            r = brushSize * 1.4 * Math.sqrt(Math.random())
          ctx.fillRect(x + Math.round(Math.cos(angle) * r), y + Math.round(Math.sin(angle) * r), 1, 1)
        }
      } else {
        ctx.beginPath()
        ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2)
        ctx.fill()
      }
      if (x === b.x && y === b.y) return
      const step = 2 * error
      if (step >= dy) {
        error += dy
        x += sx
      }
      if (step <= dx) {
        error += dx
        y += sy
      }
    }
  }
  // Cola acotada al tamaño de la imagen. Cada píxel se marca antes de encolarlo.
  function flood(p: Point, tint: string) {
    const before = snapshot(),
      { width: w, height: h } = before.pixels
    const next = ctx.getImageData(0, 0, w, h),
      pixels = new Uint32Array(next.data.buffer)
    const first = p.y * w + p.x,
      target = pixels[first]
    const bytes = new Uint8ClampedArray([
      parseInt(tint.slice(1, 3), 16),
      parseInt(tint.slice(3, 5), 16),
      parseInt(tint.slice(5, 7), 16),
      255,
    ])
    const value = new Uint32Array(bytes.buffer)[0]
    if (target === value) return
    remember(before)
    const queue = new Int32Array(w * h)
    let read = 0,
      write = 0
    function enqueue(i: number) {
      if (pixels[i] === target) {
        pixels[i] = value
        queue[write++] = i
      }
    }
    enqueue(first)
    while (read < write) {
      const i = queue[read++],
        x = i % w
      if (x > 0) enqueue(i - 1)
      if (x + 1 < w) enqueue(i + 1)
      if (i >= w) enqueue(i - w)
      if (i + w < w * h) enqueue(i + w)
    }
    ctx.putImageData(next, 0, 0)
  }

  function path(g: CanvasRenderingContext2D, pts: Point[]) {
    g.beginPath()
    g.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y)
    g.closePath()
  }
  function copy(b: Pick) {
    const img = document.createElement('canvas')
    img.width = b.w
    img.height = b.h
    const g = img.getContext('2d')!
    g.translate(-b.x, -b.y)
    if (b.path) {
      path(g, b.path)
      g.clip()
    }
    g.drawImage(canvas, 0, 0)
    return img
  }
  function clearPick(b: Pick) {
    ctx.save()
    if (b.path) {
      path(ctx, b.path)
      ctx.clip()
    }
    ctx.fillStyle = bg
    ctx.fillRect(b.x, b.y, b.w, b.h)
    ctx.restore()
  }
  function strokeShape() {
    ctx.lineWidth = width
    ctx.strokeStyle = color
    if (shapeTools.includes(tool) && shapeMode !== 0) {
      ctx.fillStyle = shapeMode === 1 ? other : color
      ctx.fill()
    }
    if (!shapeTools.includes(tool) || shapeMode !== 2) ctx.stroke()
  }
  function drawShape(pt: Point) {
    const { x, y, w, h } = rect(start, pt)
    const offset = width % 2 ? 0.5 : 0
    ctx.beginPath()
    if (tool === 'ellipse') ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 2 * Math.PI)
    else if (tool === 'rect') ctx.rect(x + offset, y + offset, w - 1, h - 1)
    else if (tool === 'round') ctx.roundRect(x, y, w, h, Math.min(12, w / 3, h / 3))
    else if (tool === 'curve' && curve) {
      const [a, b] = curve
      ctx.moveTo(a.x, a.y)
      ctx.quadraticCurveTo(pt.x * 2 - (a.x + b.x) / 2, pt.y * 2 - (a.y + b.y) / 2, b.x, b.y)
    } else {
      ctx.moveTo(start.x + offset, start.y + offset)
      ctx.lineTo(pt.x + offset, pt.y + offset)
    }
    strokeShape()
  }
  function polygon(p?: Point) {
    if (!preview || points.length < 1) return
    restore(preview)
    path(ctx, p ? [...points, p] : points)
    strokeShape()
  }
  function restartShape() {
    if (preview) restore(preview)
    reset()
  }
  function modal(title: string, body: string, ok?: (d: FormData) => void) {
    finishModal = ok
    el('.pnt-dialog b').textContent = title
    el('.pnt-body').innerHTML = body
    cover.hidden = false
    el('[data-pcmd="cancel"]').hidden = !ok
    const first =
      app.querySelector<HTMLElement>('.pnt-body input,.pnt-body textarea') || el('.pnt-buttons button')
    first.focus()
  }
  function dismiss() {
    cover.hidden = true
    finishModal = undefined
    app.focus({ preventScroll: true })
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    const cb = finishModal,
      d = new FormData(form)
    dismiss()
    cb?.(d)
  }
  function textAt(p: Point, tint: string) {
    modal(
      'Insertar texto',
      `<textarea name="body" aria-label="Texto" rows="3" maxlength="600" required></textarea><label>Fuente <select name="font"><option>Arial</option><option>Tahoma</option><option>Courier New</option><option>Georgia</option><option>Comic Sans MS</option></select></label><label>Tamaño <input name="px" type="number" min="6" max="200" value="22" required> px</label><label><input name="bold" type="checkbox"> Negrita</label>`,
      (d) => {
        remember()
        const n = Number(d.get('px'))
        ctx.font = (d.has('bold') ? 'bold ' : '') + n + 'px "' + d.get('font') + '",sans-serif'
        ctx.fillStyle = tint
        ctx.textBaseline = 'top'
        String(d.get('body'))
          .split('\n')
          .forEach((s, i) => ctx.fillText(s, p.x, p.y + i * n * 1.25))
        activeHint()
      },
    )
  }
  function zoomTo(v: number, p?: Point) {
    zoom = clamp(v, 0.125, 8)
    fit = false
    layout()
    if (p) {
      work.scrollLeft = p.x * zoom - work.clientWidth / 2
      work.scrollTop = p.y * zoom - work.clientHeight / 2
    }
    if (tool === 'zoom') toolOptions()
  }
  let timer = 0
  function begin(e: PointerEvent) {
    if (pointer !== null || !cover.hidden || (e.button !== 0 && e.button !== 2)) return
    e.preventDefault()
    app.focus({ preventScroll: true })
    const p = (start = last = point(e))
    const right = e.button === 2
    color = right ? bg : fg
    other = right ? fg : bg
    if (tool === 'drop') {
      const sample =
        '#' +
        Array.from(ctx.getImageData(p.x, p.y, 1, 1).data.slice(0, 3))
          .map((x) => x.toString(16).padStart(2, '0'))
          .join('')
      if (right) bg = sample
      else fg = sample
      updateColors()
      chooseTool('pencil')
      return
    }
    if (tool === 'fill') {
      flood(p, color)
      return
    }
    if (tool === 'zoom') {
      zoomTo(zoom * (right ? 0.5 : 2), p)
      return
    }
    if (tool === 'text') {
      textAt(p, color)
      return
    }
    if (tool === 'polygon') {
      if (!preview) preview = snapshot()
      if (points.length > 2 && Math.hypot(p.x - points[0].x, p.y - points[0].y) < 6) {
        polygon()
        remember(preview)
        reset()
      } else {
        points.push(p)
        polygon()
      }
      return
    }
    pointer = e.pointerId
    canvas.setPointerCapture(pointer)
    action = tool
    dots = []
    if (tool === 'free' || tool === 'select') {
      if (pick && p.x >= pick.x && p.y >= pick.y && p.x < pick.x + pick.w && p.y < pick.y + pick.h) {
        action = 'move'
        srcPick = pick
        floating = copy(pick)
        preview = snapshot()
        clearPick(pick)
        base = snapshot()
        ctx.drawImage(floating, pick.x, pick.y)
      } else {
        reset()
        dots = [p]
        base = tool === 'free' ? snapshot() : null
      }
    } else {
      base = preview || snapshot()
      if (['pencil', 'brush', 'eraser', 'spray'].includes(tool)) {
        ctx.fillStyle = tool === 'eraser' ? other : color
        action = 'draw'
        line(p, p)
        if (tool === 'spray') timer = window.setInterval(() => line(last, last), 45)
      }
    }
  }
  function move(e: PointerEvent) {
    if (pointer !== null && pointer !== e.pointerId) return
    const p = point(e)
    el('.pnt-coord').textContent = p.x + ', ' + p.y
    if (pointer === null) {
      if (tool === 'polygon' && points.length) polygon(p)
      if (tool === 'select' || tool === 'free')
        canvas.style.cursor =
          pick && p.x >= pick.x && p.y >= pick.y && p.x < pick.x + pick.w && p.y < pick.y + pick.h
            ? 'move'
            : 'crosshair'
      return
    }
    if (action === 'draw') line(last, p)
    else if (action === 'select') selection(rect(start, p))
    else if (action === 'move' && floating && base && srcPick) {
      restore(base)
      const x = clamp(srcPick.x + p.x - start.x, 0, canvas.width - srcPick.w),
        y = clamp(srcPick.y + p.y - start.y, 0, canvas.height - srcPick.h)
      ctx.drawImage(floating, x, y)
      selection({
        ...srcPick,
        x,
        y,
        path: srcPick.path?.map((t) => ({ x: t.x + x - srcPick!.x, y: t.y + y - srcPick!.y })),
      })
    } else if (base) {
      restore(base)
      if (action === 'free') {
        dots.push(p)
        ctx.save()
        ctx.lineWidth = 1
        ctx.strokeStyle = '#174aab'
        ctx.setLineDash([3, 2])
        path(ctx, dots)
        ctx.stroke()
        ctx.restore()
      } else drawShape(p)
    }
    last = p
  }
  function stop(e: PointerEvent) {
    if (pointer !== e.pointerId) return
    clearInterval(timer)
    if (e.type === 'pointercancel') {
      if (preview || base) restore((preview || base)!)
      reset()
    } else {
      move(e)
      if (action === 'free' && base) {
        restore(base)
        const a = { ...start },
          b = { ...start }
        for (const p of dots) {
          a.x = Math.min(p.x, a.x)
          a.y = Math.min(p.y, a.y)
          b.x = Math.max(p.x, b.x)
          b.y = Math.max(p.y, b.y)
        }
        selection(dots.length > 2 ? { ...rect(a, b), path: dots } : null)
      } else if (action === 'select') {
        if (start.x === last.x && start.y === last.y) selection(null)
      } else if (action === 'curve' && !curve && base) {
        curve = [start, last]
        preview = base
        help('Arrastrá la línea para curvarla o presioná Enter.')
      } else if (base) {
        remember(preview || base)
        preview = null
        curve = null
        activeHint()
      }
    }
    base = null
    floating = null
    srcPick = null
    pointer = null
    action = ''
  }
  canvas.onpointerdown = begin
  canvas.onpointermove = move
  canvas.onpointerup = canvas.onpointercancel = stop
  canvas.onpointerleave = () => {
    el('.pnt-coord').textContent = ''
  }
  canvas.ondblclick = () => {
    if (tool === 'polygon') finishShape()
  }
  function finishShape() {
    if (!preview) return
    if (points.length < 3 && !curve) {
      restartShape()
      return
    }
    if (points.length) polygon()
    remember(preview)
    reset()
  }
  function resize(w: number, h: number) {
    const saved = snapshot()
    remember(saved)
    reset()
    setSize(w, h)
    ctx.putImageData(saved.pixels, 0, 0)
  }
  for (const handle of app.querySelectorAll<HTMLElement>('[data-pgrip]')) {
    handle.onpointerdown = (e) => {
      if (pointer !== null || e.button !== 0) return
      e.preventDefault()
      handle.setPointerCapture(e.pointerId)
      const scale = zoom,
        axis = handle.dataset.pgrip!
      let w = canvas.width,
        h = canvas.height
      handle.onpointermove = (ev) => {
        if (axis.includes('x'))
          w = clamp(Math.round(canvas.width + (ev.clientX - e.clientX) / scale), 1, 2048)
        if (axis.includes('y'))
          h = clamp(Math.round(canvas.height + (ev.clientY - e.clientY) / scale), 1, 2048)
        el('.pnt-dims').textContent = w + ' × ' + h
      }
      handle.onpointerup = () => {
        handle.onpointermove = null
        finishShape()
        resize(w, h)
      }
      handle.onpointercancel = () => {
        handle.onpointermove = null
        layout()
      }
    }
  }
  function transform(mode: string) {
    const img = copy({ x: 0, y: 0, w: canvas.width, h: canvas.height })
    remember()
    reset()
    if (mode === 'rotate') setSize(img.height, img.width)
    ctx.save()
    ctx.translate(canvas.width / 2, canvas.height / 2)
    if (mode === 'rotate') ctx.rotate(Math.PI / 2)
    else ctx.scale(mode === 'mirror' ? -1 : 1, mode === 'flip' ? -1 : 1)
    ctx.drawImage(img, -img.width / 2, -img.height / 2)
    ctx.restore()
  }
  file.onchange = async () => {
    const f = file.files?.[0]
    file.value = ''
    if (!f || !alive) return
    const key = ++upload
    try {
      const image = await createImageBitmap(f)
      if (!alive || key !== upload || pointer !== null) {
        image.close()
        return
      }
      const s = Math.min(1, 2048 / image.width, 2048 / image.height)
      remember()
      reset()
      fit = true
      setSize(Math.max(1, Math.round(s * image.width)), Math.max(1, Math.round(s * image.height)))
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      image.close()
      name = f.name.replace(/\.[^.]+$/, '')
      help(s < 1 ? 'Imagen ajustada al máximo de 2048 px.' : 'Imagen abierta.')
    } catch {
      if (alive) modal('Paint', 'No se pudo abrir esa imagen. Probá con PNG o JPG.')
    }
  }
  function command(id: string) {
    menu.hidden = true
    if (id === 'cancel') {
      dismiss()
      return
    }
    if (pointer !== null || !cover.hidden) return
    if (preview && id === 'undo') {
      restartShape()
      return
    }
    finishShape()
    switch (id) {
      case 'new':
        remember()
        reset()
        name = 'Dibujo'
        fit = true
        setSize(640, 416)
        break
      case 'open':
        file.click()
        break
      case 'save': {
        const link = document.createElement('a')
        link.download = (name || 'Dibujo') + '.png'
        link.href = canvas.toDataURL('image/png')
        link.click()
        break
      }
      case 'undo':
      case 'redo': {
        const m = (id === 'undo' ? history : future).pop()
        if (m) {
          push(id === 'undo' ? future : history, snapshot())
          reset()
          restore(m)
        }
        break
      }
      case 'all':
        chooseTool('select')
        selection({ x: 0, y: 0, w: canvas.width, h: canvas.height })
        break
      case 'cut':
      case 'copy':
      case 'delete':
        if (!pick) return
        if (id !== 'delete') {
          clipboard = copy(pick)
          help('Selección copiada en Paint.')
        }
        if (id !== 'copy') {
          remember()
          clearPick(pick)
          selection(null)
        }
        break
      case 'paste':
        if (clipboard) {
          remember()
          chooseTool('select')
          ctx.drawImage(clipboard, 0, 0)
          selection({
            x: 0,
            y: 0,
            w: Math.min(canvas.width, clipboard.width),
            h: Math.min(canvas.height, clipboard.height),
          })
          work.scrollTo(0, 0)
        }
        break
      case 'fit':
        fit = true
        layout()
        break
      case 'actual':
        zoomTo(1)
        break
      case 'in':
        zoomTo(zoom * 2)
        break
      case 'out':
        zoomTo(zoom / 2)
        break
      case 'toolbox':
        box.hidden = !box.hidden
        break
      case 'palette':
        palette.hidden = !palette.hidden
        break
      case 'status':
        status.hidden = !status.hidden
        break
      case 'clear':
        remember()
        reset()
        setSize(canvas.width, canvas.height)
        break
      case 'size':
        modal(
          'Atributos',
          `<label>Ancho <input type="number" min="1" max="2048" required name="w" value="${canvas.width}"> px</label><label>Alto <input type="number" min="1" max="2048" required name="h" value="${canvas.height}"> px</label><p>Al reducir el lienzo se recorta el dibujo.</p>`,
          (d) => resize(Number(d.get('w')), Number(d.get('h'))),
        )
        break
      case 'mirror':
      case 'flip':
      case 'rotate':
        transform(id)
        break
      case 'invert': {
        const pixels = snapshot().pixels
        remember()
        for (let i = 0; i < pixels.data.length; i += 4)
          for (let c = 0; c < 3; c++) pixels.data[i + c] = 255 - pixels.data[i + c]
        ctx.putImageData(pixels, 0, 0)
        break
      }
      case 'color':
        palette.hidden = false
        custom.click()
        break
      case 'swap':
        ;[fg, bg] = [bg, fg]
        updateColors()
        break
      case 'help':
        modal(
          'Ayuda de Paint',
          '<p>Elegí una herramienta y dibujá con el mouse o el dedo. El botón derecho usa el color de fondo. Los cuadrados superpuestos intercambian los colores.</p><p>Para mover, marcá un área y arrastrala. Copiar y pegar funcionan dentro de Paint.</p><p>Guardá el PNG antes de cerrar la ventana.</p>',
        )
        break
      case 'about':
        modal(
          'Acerca de Paint',
          '<p>Paint · Escritorio Retro</p><p>Editor local de imágenes y dibujos. Los archivos permanecen en tu dispositivo.</p>',
        )
        break
    }
  }

  function openMenu(b: HTMLElement) {
    const title = b.dataset.pmenu!
    if (!menu.hidden && menu.dataset.current === title) {
      menu.hidden = true
      return
    }
    menu.dataset.current = title
    const state: Record<string, boolean> = {
      palette: !palette.hidden,
      toolbox: !box.hidden,
      status: !status.hidden,
    }
    const disabled: Record<string, boolean> = {
      undo: !preview && !history.length,
      redo: !future.length,
      delete: !pick,
      copy: !pick,
      cut: !pick,
      paste: !clipboard,
    }
    menu.innerHTML = menus[title]
      .map(([cmd, label, key]) =>
        !cmd
          ? '<hr>'
          : `<button data-pcmd="${cmd}" ${disabled[cmd] ? 'disabled' : ''}><span>${state[cmd] ? '✓' : ''}</span>${label}<small>${key || ''}</small></button>`,
      )
      .join('')
    menu.hidden = false
    menu.style.left = Math.max(0, Math.min(b.offsetLeft, app.clientWidth - menu.offsetWidth - 1)) + 'px'
    menu.style.top = b.offsetTop + b.offsetHeight + 'px'
  }
  app.onclick = (e) => {
    const b = (e.target as Element).closest('button')
    if (!b || b.disabled) return
    const { pmenu, pcmd, ptool, pswatch, psize, pzoom, pmode } = b.dataset
    if (pmenu) {
      openMenu(b)
      return
    }
    menu.hidden = true
    if (pcmd) {
      command(pcmd)
      return
    }
    if (pointer !== null) return
    if (ptool) {
      finishShape()
      chooseTool(ptool)
    }
    if (pswatch) {
      fg = pswatch
      updateColors()
    }
    if (psize) {
      if (tool === 'line' || tool === 'curve') width = +psize
      else brushSize = +psize
      toolOptions()
    }
    if (pzoom) zoomTo(+pzoom)
    if (pmode !== undefined) {
      shapeMode = +pmode
      toolOptions()
    }
  }
  app.oncontextmenu = (e) => {
    e.preventDefault()
    const swatch = (e.target as HTMLElement).closest<HTMLElement>('[data-pswatch]')?.dataset.pswatch
    if (swatch) {
      bg = swatch
      updateColors()
    }
  }
  custom.oninput = () => {
    fg = custom.value
    updateColors()
  }
  const hide = (e: PointerEvent) => {
    if (!(e.target as Element).closest('.pnt-menu,[data-pmenu]')) menu.hidden = true
  }
  document.addEventListener('pointerdown', hide, true)
  app.onkeydown = (e) => {
    if (e.key === 'Escape') {
      if (!cover.hidden) dismiss()
      else if (!menu.hidden) menu.hidden = true
      else if (pointer === null) restartShape()
      e.stopPropagation()
      e.preventDefault()
      return
    }
    if (!cover.hidden || pointer !== null) return
    const shortcut: Record<string, string> = {
      s: 'save',
      z: e.shiftKey ? 'redo' : 'undo',
      y: 'redo',
      a: 'all',
      x: 'cut',
      c: 'copy',
      v: 'paste',
      i: 'invert',
      n: 'new',
      o: 'open',
      e: 'size',
    }
    const simple: Record<string, string> = { Delete: 'delete', F1: 'help', '+': 'in', '-': 'out' }
    const cmd = e.ctrlKey || e.metaKey ? shortcut[e.key.toLowerCase()] : simple[e.key]
    if (cmd) {
      e.preventDefault()
      e.stopPropagation()
      command(cmd)
    } else if (e.key === 'Enter' && preview) {
      e.preventDefault()
      finishShape()
    }
  }
  const ro = new ResizeObserver(layout)
  ro.observe(work)
  updateColors()
  chooseTool('pencil')
  setSize(640, 416)
  return () => {
    alive = false
    clearInterval(timer)
    ro.disconnect()
    document.removeEventListener('pointerdown', hide, true)
    history.length = future.length = 0
    clipboard = preview = base = floating = null
    app.remove()
  }
}
