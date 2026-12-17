import { createTableSounds } from './table-sounds.js'

// Campo de gemas ocultas. Reglamento de deducción clásico y gráficos propios.
export function validMineSettings(w: number, h: number, total: number) {
  return [w,h,total].every(Number.isInteger) && w>=9 && w<=30 && h>=9 && h<=24 && total>=10 && total<=w*h-9
}
export function mineBoard(w: number, h: number, total: number, first: number, random = Math.random) {
  const cells = Array<number>(w * h).fill(0)
  const near = (i: number) => {
    const n: number[] = []
    for (let y = Math.max(0, Math.floor(i / w) - 1); y <= Math.min(h - 1, Math.floor(i / w) + 1); y++)
      for (let x = Math.max(0, (i % w) - 1); x <= Math.min(w - 1, (i % w) + 1); x++) {
        if (y * w + x !== i) n.push(y * w + x)
      }
    return n
  }
  const safe = new Set([...near(first), first])
  const eligible = cells.map((_, i) => i).filter((i) => !safe.has(i))
  if (total > eligible.length) throw Error('Demasiadas casillas ocultas')
  for (let m = 0; m < total; m++) {
    const j = m + Math.floor(random() * (eligible.length - m))
    const i = eligible[j]
    eligible[j] = eligible[m]
    eligible[m] = i
    cells[i] = -1
  }
  cells.forEach((v, i) => {
    if (v !== -1) cells[i] = near(i).filter((j) => cells[j] < 0).length
  })
  return { cells, near }
}
// Alterna las marcas como en el Buscaminas de Windows XP.
// Con la opción Marcas activa: sin marca → bandera → interrogación → sin marca.
export type MineMark = 'none' | 'flag' | 'question'
export function nextMineMark(mark: MineMark, questions = true): MineMark {
  return mark === 'none' ? 'flag' : mark === 'flag' && questions ? 'question' : 'none'
}

function mineFace(mood: 'idle' | 'pressed' | 'lost' | 'won') {
  const eye = mood === 'lost'
    ? '<path d="M7 9l3 3m0-3-3 3m7-3 3 3m0-3-3 3" stroke="#17100b" stroke-width="1.6"/>'
    : mood === 'won'
      ? '<path d="M6 9h5v3H6zm8 0h5v3h-5z" fill="#101010"/><path d="M11 10h3" stroke="#101010" stroke-width="2"/>'
      : '<circle cx="9" cy="11" r="1.1" fill="#19120c"/><circle cx="16" cy="11" r="1.1" fill="#19120c"/>'
  const mouth = mood === 'pressed'
    ? '<ellipse cx="12.5" cy="17" rx="2.1" ry="2.8" fill="#221709"/>'
    : mood === 'lost'
      ? '<path d="M8 18q4-4 8 0" stroke="#17100b" stroke-width="1.4" fill="none"/>'
      : '<path d="M7 15q5 8 11 0" stroke="#20140b" stroke-width="1.5" fill="none"/>'
  return `<svg viewBox="0 0 25 25" role="img" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><circle cx="12.5" cy="12.5" r="10" fill="#fff600" stroke="#111" stroke-width="1.4"/>${eye}${mouth}</svg>`
}

export function mountMines(pane: HTMLElement) {
  const sounds = createTableSounds()
  const levels: [number, number, number, string][] = [
    [9, 9, 10, 'Principiante'],
    [16, 16, 40, 'Intermedio'],
    [30, 16, 99, 'Experto'],
    [16, 16, 40, 'Personalizado…'],
  ]
  let level = 0,
    w = 9,
    h = 9,
    count = 10,
    flags = new Set<number>(),
    questions = new Set<number>(),
    shown = new Set<number>()
  let board: ReturnType<typeof mineBoard> | undefined,
    over = false,
    flagMode = false,
    questionMarks = true,
    started = 0,
    interval = 0,
    seconds = 0,
    held = 0,
    hit = -1,
    menu = ''
  const $ = (s: string) => pane.querySelector<HTMLElement>(s)!
  const num = (n: number) => n < 0 ? '-' + String(Math.abs(n)).padStart(2, '0').slice(-2) : String(n).padStart(3, '0').slice(-3)
  const recordKey = () => 'retro-minas-' + level
  const fixedLevel = () => level < 3
  const rec = () => {
    try { return fixedLevel() ? Number(localStorage.getItem(recordKey())) || 0 : 0 } catch { return 0 }
  }
  function stop() {
    clearInterval(interval)
    clearTimeout(held)
  }
  function toggleMenu(which = '') {
    menu = menu === which ? '' : which
    for (const b of pane.querySelectorAll<HTMLElement>('[data-min-menu]')) {
      const active = b.dataset.minMenu === menu
      b.setAttribute('aria-expanded', String(active))
    }
    for (const popup of pane.querySelectorAll<HTMLElement>('[data-min-popup]')) popup.hidden = popup.dataset.minPopup !== menu
  }
  function status(msg = '') {
    $('.min-count').textContent = num(count - flags.size)
    $('.min-time').textContent = num(seconds)
    $('.min-status').textContent = msg || (rec() ? 'Mejor tiempo: ' + rec() + ' s' : 'Listo')
    $('[data-min=flag]').setAttribute('aria-pressed', String(flagMode))
    $('[data-min=marks]').setAttribute('aria-checked', String(questionMarks))
    for (const l of pane.querySelectorAll<HTMLElement>('[data-min-level]')) {
      l.setAttribute('aria-checked', String(Number(l.dataset.minLevel) === level))
    }
  }
  function draw() {
    const cells = pane.querySelectorAll<HTMLElement>('[data-cell]')
    cells.forEach((button, i) => {
      const v = board?.cells[i] ?? 0,
        open = shown.has(i),
        flag = flags.has(i),
        uncertain = questions.has(i),
        falseFlag = over && flag && v !== -1,
        mine = over && v === -1 && !flag
      button.className = (open ? 'uncovered ' : '') + (hit === i ? 'detonate ' : '') + (falseFlag ? 'wrong-flag ' : '')
      button.dataset.value = String(v)
      button.innerHTML = falseFlag
        ? '<span class="min-cross"><i class="min-star"></i></span>'
        : flag
          ? '<i class="min-flag"></i>'
          : mine
            ? '<i class="min-star"></i>'
            : open && v > 0
              ? String(v)
              : uncertain && !open
                ? '<b class="min-question">?</b>'
                : ''
      button.setAttribute('aria-label', `Fila ${1 + Math.floor(i / w)}, columna ${(i % w) + 1}, ${flag ? 'bandera' : uncertain ? 'interrogación' : open ? v + ' alrededor' : 'cubierta'}`)
    })
    status()
  }
  function end(ok: boolean) {
    stop()
    over = true
    if (ok) {
      board!.cells.forEach((v, i) => { if (v < 0) flags.add(i) })
      if (fixedLevel() && (!rec() || seconds < rec())) {
        try { localStorage.setItem(recordKey(), String(Math.max(1, seconds))) } catch {}
      }
    }
    draw()
    $('.min-face').innerHTML = mineFace(ok ? 'won' : 'lost')
    status(ok ? '¡Ganaste! ' + seconds + ' s' : 'Fin de la partida')
    sounds.play(ok ? 'win' : 'loss')
  }
  function reveal(i: number) {
    if (over || flags.has(i)) return
    questions.delete(i) // Una casilla con ? se puede abrir directamente como en XP.
    if (!board) {
      board = mineBoard(w, h, count, i)
      started = Date.now()
      interval = window.setInterval(() => {
        seconds = Math.min(999, Math.floor((Date.now() - started) / 1000))
        $('.min-time').textContent = num(seconds)
      }, 200)
    }
    const todo = [i]
    if (shown.has(i)) {
      if (board.cells[i] === 0) return
      const n = board.near(i)
      if (n.filter((j) => flags.has(j)).length !== board.cells[i]) return
      todo.push(...n)
    }
    const previous = shown.size
    while (todo.length) {
      const p = todo.pop()!
      if (shown.has(p) || flags.has(p)) continue
      questions.delete(p)
      if (board.cells[p] === -1) {
        hit = p
        end(false)
        return
      }
      shown.add(p)
      if (board.cells[p] === 0) todo.push(...board.near(p))
    }
    if (shown.size === w * h - count) end(true)
    else {
      draw()
      if (shown.size > previous) sounds.play('open')
    }
  }
  function mark(i: number) {
    if (shown.has(i) || over) return
    const old: MineMark = flags.has(i) ? 'flag' : questions.has(i) ? 'question' : 'none'
    const next = nextMineMark(old, questionMarks)
    flags.delete(i)
    questions.delete(i)
    if (next === 'flag') flags.add(i)
    if (next === 'question') questions.add(i)
    draw()
    sounds.play(next === 'flag' ? 'flag' : 'unflag')
  }
  function reset() {
    stop()
    ;[w, h, count] = levels[level]
    over = flagMode = false
    seconds = 0
    hit = -1
    shown.clear()
    flags.clear()
    questions.clear()
    board = undefined
    menu = ''
    pane.innerHTML = `<div class="min-bar" role="menubar">
    <div class="min-menu-wrap"><button type="button" data-min-menu="game" aria-expanded="false" aria-haspopup="true"> <u>J</u>uego</button>
     <div class="min-menu-pop" data-min-popup="game" role="menu" hidden>
      <button data-min="new" role="menuitem">Nuevo <span>F2</span></button><hr>
      ${levels.map((l, i) => `<button role="menuitemradio" aria-checked="${i === level}" data-min-level="${i}">${l[3]}</button>`).join('')}<hr>
      <button data-min="marks" role="menuitemcheckbox" aria-checked="${questionMarks}">Marcas (?)</button>
      <button data-min="records" role="menuitem">Mejores tiempos</button>
     </div></div>
    <div class="min-menu-wrap"><button type="button" data-min-menu="help" aria-expanded="false" aria-haspopup="true"><u>A</u>yuda</button>
     <div class="min-menu-pop" data-min-popup="help" role="menu" hidden><button data-min="help" role="menuitem">Cómo jugar <span>F1</span></button><button data-min="about" role="menuitem">Acerca de Buscaminas</button></div></div>
   </div>
   <div class="min-area"><div class="min-panel"><div class="min-score"><b class="min-count" aria-label="Minas restantes"></b><button class="min-face" data-min="new" aria-label="Nueva partida">${mineFace('idle')}</button><b class="min-time" aria-label="Tiempo transcurrido"></b></div><div class="min-field" role="group" aria-label="Tablero de Buscaminas" style="--width:${w}">${Array.from({ length: w * h }, (_, i) => `<button type="button" data-cell="${i}" tabindex="${i===0?0:-1}"></button>`).join('')}</div></div></div>
   <div class="min-bottom"><button class="xp" data-min="flag" aria-pressed="false"><i class="min-flag"></i> Banderas (táctil)</button><span class="min-status" role="status"></span></div>
   <dialog class="min-info"><b class="min-dialog-title">Buscaminas</b><p class="min-dialog-body">Descubrí las casillas libres. Los números indican minas adyacentes. Clic derecho: bandera, interrogación y casilla vacía. Clic en un número abierto: despejar las casillas vecinas si las banderas coinciden. En pantalla táctil: mantené pulsada una casilla o usá Banderas.</p><button class="xp" data-min="ok">Aceptar</button></dialog>`
    pane.insertAdjacentHTML('beforeend',`<dialog class="min-custom"><form><b>Campo personalizado</b><label>Ancho <input type="number" name="width" min="9" max="30" required value="${levels[3][0]}"></label><label>Alto <input type="number" name="height" min="9" max="24" required value="${levels[3][1]}"></label><label>Minas <input type="number" name="mines" min="10" max="711" required value="${levels[3][2]}"></label><p class="min-custom-error" role="alert"></p><button type="submit" class="xp">Aceptar</button> <button type="button" data-min="cancel-custom" class="xp">Cancelar</button></form></dialog>`)
    const custom=pane.querySelector<HTMLDialogElement>('.min-custom')!
    custom.querySelector('form')!.onsubmit=e=>{
      e.preventDefault()
      const f=new FormData(custom.querySelector('form')!)
      const width=Number(f.get('width')),height=Number(f.get('height')),mines=Number(f.get('mines'))
      if(!validMineSettings(width,height,mines)){
        custom.querySelector('.min-custom-error')!.textContent='Dejá al menos nueve casillas libres y respetá los límites del tablero.'
        return
      }
      levels[3]=[width,height,mines,'Personalizado…'];level=3;custom.close();reset()
    }
    draw()
  }
  const cell = (e: Event) => e.target instanceof Element ? e.target.closest<HTMLElement>('[data-cell]') : null
  let consumed = -1, ox = 0, oy = 0
  const win = pane.closest('.win')
  const active = () => !win || win.classList.contains('active')
  const keyboard = (e: KeyboardEvent) => {
    if (!pane.isConnected || !active() || e.altKey || e.ctrlKey || e.metaKey) return
    if(pane.querySelector('dialog[open]'))return
    const selected=cell(e)
    if(selected){
      const index=Number(selected.dataset.cell)
      const direction:Record<string,number>={ArrowLeft:-1,ArrowRight:1,ArrowUp:-w,ArrowDown:w}
      if(Object.hasOwn(direction,e.key)){
        e.preventDefault()
        const next=Math.max(0,Math.min(w*h-1,index+direction[e.key]))
        selected.tabIndex=-1
        const button=pane.querySelector<HTMLButtonElement>(`[data-cell="${next}"]`)
        if(button){button.tabIndex=0;button.focus()}
        return
      }
      if(e.key.toLowerCase()==='f'){e.preventDefault();mark(index);return}
    }
    if (e.key === 'F2') { e.preventDefault(); reset() }
    if (e.key === 'F1') { e.preventDefault(); showDialog('Ayuda', 'Clic izquierdo para descubrir; clic derecho para marcar. Las marcas de interrogación se pueden desactivar desde Juego.') }
  }
  function showDialog(title: string, body: string) {
    toggleMenu('')
    $('.min-dialog-title').textContent = title
    $('.min-dialog-body').textContent = body
    pane.querySelector<HTMLDialogElement>('dialog')!.showModal()
  }
  window.addEventListener('keydown', keyboard)
  pane.onpointerdown = (e) => {
    consumed = -1
    clearTimeout(held)
    const b = cell(e)
    if (!b) return
    if (e.button === 0 && !shown.has(Number(b.dataset.cell)) && !over) $('.min-face').innerHTML = mineFace('pressed')
    if (e.pointerType === 'mouse') return
    ox = e.clientX
    oy = e.clientY
    held = window.setTimeout(() => {
      consumed = Number(b.dataset.cell)
      mark(consumed)
    }, 530)
  }
  pane.onpointermove = (e) => {
    if (Math.hypot(e.clientX - ox, e.clientY - oy) > 10) clearTimeout(held)
  }
  pane.onpointerup = pane.onpointercancel = () => {
    clearTimeout(held)
    if (!over) $('.min-face').innerHTML = mineFace('idle')
  }
  pane.oncontextmenu = (e) => {
    const b = cell(e)
    if (b) {
      e.preventDefault()
      clearTimeout(held)
      if (consumed !== Number(b.dataset.cell)) mark(Number(b.dataset.cell))
      consumed = Number(b.dataset.cell)
    }
  }
  pane.onclick = (e) => {
    const target = e.target as HTMLElement
    const control = target.closest<HTMLElement>('[data-min]')
    const action = control?.dataset.min
    const levelButton = target.closest<HTMLElement>('[data-min-level]')
    const menuButton = target.closest<HTMLElement>('[data-min-menu]')
    if (menuButton) { toggleMenu(menuButton.dataset.minMenu); return }
    if (levelButton) { const selected=Number(levelButton.dataset.minLevel); if(selected===3){toggleMenu('');pane.querySelector<HTMLDialogElement>('.min-custom')!.showModal()}else{level=selected;reset()} return }
    if (action) {
      toggleMenu('')
      if (action === 'new') reset()
      else if (action === 'help') showDialog('Cómo jugar', 'Destapá todas las casillas sin minas. Marcá las minas con el botón derecho o manteniendo pulsado. El botón central reinicia la partida. F2 también reinicia.')
      else if (action === 'about') showDialog('Buscaminas para XP', 'Recreación de las reglas y la interfaz clásica de Windows XP. Dibujos y sonidos creados para Modern Times MSN.')
      else if (action === 'records') showDialog('Mejores tiempos', levels.slice(0,3).map((l, i) => { let score = '—'; try { score = localStorage.getItem('retro-minas-' + i) || '—' } catch {} return `${l[3]}: ${score === '—' ? score : score + ' segundos'}` }).join(' · '))
      else if (action === 'marks') { questionMarks = !questionMarks; if (!questionMarks) questions.clear(); draw() }
      else if (action === 'flag') { flagMode = !flagMode; status() }
      else if (action === 'ok') pane.querySelector<HTMLDialogElement>('.min-info')!.close()
      else if (action === 'cancel-custom') pane.querySelector<HTMLDialogElement>('.min-custom')!.close()
      return
    }
    const b = cell(e)
    if (!b) { if (menu && !target.closest('[data-min-popup]')) toggleMenu(''); return }
    const i = Number(b.dataset.cell)
    pane.querySelectorAll<HTMLElement>('[data-cell][tabindex="0"]').forEach(el=>el.tabIndex=-1)
    b.tabIndex=0
    if (consumed !== i) flagMode ? mark(i) : reveal(i)
    consumed = -1
  }
  reset()
  return () => {
    stop()
    window.removeEventListener('keydown', keyboard)
    pane.onpointerdown = pane.onpointermove = pane.onpointerup = pane.onpointercancel = pane.oncontextmenu = pane.onclick = null
    sounds.dispose()
  }
}
