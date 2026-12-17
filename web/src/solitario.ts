import { createTableSounds } from './table-sounds.js'

/** Solitario de las Sierras. Reglas de Klondike, cartas e interfaz propias.
 * Cada carta es el entero palo * 13 + rango - 1. El último elemento
 * de una pila es la carta superior. Los índices ocultos son los iniciales.
 */
type SolGame = { piles: number[][]; hidden: number[]; score: number; draw: 1 | 3; turns: number }
type SolPick = { pile: number; pos: number }
const solWaste = 11,
  solStock = 12
const solSuit = (card: number) => Math.floor(card / 13)
const solRank = (card: number) => (card % 13) + 1
const solRanks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const solSuits = ['picas', 'corazones', 'tréboles', 'diamantes']
const solName = (card: number) => solRanks[card % 13] + ' de ' + solSuits[solSuit(card)]
const solTop = (s: SolGame, pile: number): SolPick => ({ pile, pos: s.piles[pile].length - 1 })
const solFits = (upper: number, lower: number) =>
  solSuit(upper) % 2 !== solSuit(lower) % 2 && solRank(upper) === solRank(lower) - 1

export function solDeal(draw: 1 | 3 = 1, random: () => number = Math.random): SolGame {
  const deck = Array.from({ length: 52 }, (_, i) => i)
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  const piles: number[][] = Array.from({ length: 13 }, () => [])
  const hidden = Array.from({ length: 7 }, (_, i) => i)
  for (let row = 0; row < 7; row++) for (let col = row; col < 7; col++) piles[col].push(deck.pop()!)
  piles[solStock] = deck
  return { piles, hidden, score: 0, turns: 0, draw }
}

export function solDraw(s: SolGame): boolean {
  const stock = s.piles[solStock],
    waste = s.piles[solWaste]
  if (stock.length) {
    for (let j = 0; j < s.draw && stock.length; j++) waste.push(stock.pop()!)
  } else {
    if (!waste.length) return false
    while (waste.length) stock.push(waste.pop()!)
    s.score -= 10
  }
  s.turns++
  return true
}

function solValid(s: SolGame, from: SolPick) {
  const { pile, pos } = from,
    p = s.piles[pile]
  if (!p || pile >= solStock || !Number.isInteger(pos) || pos < 0 || pos >= p.length) return false
  if (pile >= 7) return pos === p.length - 1
  if (pos < s.hidden[pile]) return false
  for (let k = pos + 1; k < p.length; k++) if (!solFits(p[k], p[k - 1])) return false
  return true
}
export function solCan(s: SolGame, from: SolPick, to: number): boolean {
  if (!Number.isInteger(to) || to < 0 || to >= solWaste || to === from.pile || !solValid(s, from))
    return false
  const src = s.piles[from.pile],
    target = s.piles[to],
    card = src[from.pos]
  if (to >= 7)
    return from.pos === src.length - 1 && solSuit(card) === to - 7 && solRank(card) === target.length + 1
  return target.length ? solFits(card, target[target.length - 1]) : solRank(card) === 13
}
export function solMove(s: SolGame, from: SolPick, to: number) {
  if (!solCan(s, from, to)) return false
  const { pile, pos } = from,
    src = s.piles[pile]
  s.piles[to].push(...src.splice(pos))
  if (to >= 7) s.score += 10
  else if (pile === solWaste) s.score += 5
  else if (pile >= 7) s.score -= 15
  if (pile < 7 && src.length > 0 && src.length === s.hidden[pile]) {
    s.hidden[pile]--
    s.score += 5
  }
  s.turns++
  return true
}
export const solWon = (s: SolGame) => s.piles.slice(7, 11).every((p) => p.length === 13)

function solHints(s: SolGame) {
  const moves: { from: SolPick; to: number; priority: number }[] = []
  for (const pile of [0, 1, 2, 3, 4, 5, 6, solWaste, 7, 8, 9, 10]) {
    const end = s.piles[pile].length - 1
    for (let pos = pile < 7 ? s.hidden[pile] : end; pos >= 0 && pos <= end; pos++) {
      const from = { pile, pos }
      for (let to = 0; to <= 10; to++) {
        if (!solCan(s, from, to)) continue
        if (pile < 7 && pos === 0 && to < 7 && !s.piles[to].length) continue
        const priority =
          to >= 7
            ? 5
            : pile < 7 && pos === s.hidden[pile] && pos > 0
              ? 4
              : pile === solWaste
                ? 3
                : pile < 7
                  ? 2
                  : 1
        moves.push({ from, to, priority })
      }
    }
  }
  return moves.sort((a, b) => b.priority - a.priority)
}

// Completa exclusivamente jugadas legales. El intento se descarta entero si se traba.
export function solFinish(game: SolGame): SolGame | null {
  if (
    game.hidden.some(Boolean) ||
    game.piles[solStock].length ||
    game.piles[solWaste].length > 1 ||
    solWon(game)
  )
    return null
  const s = structuredClone(game)
  while (!solWon(s)) {
    const m = solHints(s).find((move) => move.to >= 7)
    if (!m || !solMove(s, m.from, m.to)) return null
  }
  return s
}

const solIcons = [
  'M0-9C-2-6-9-2-8 3C-7 7-3 7-1 4L-3 9H3L1 4C3 7 7 7 8 3C9-2 2-6 0-9Z',
  'M0 9C-3 5-9 1-9-4C-9-9-3-10 0-6C3-10 9-9 9-4C9 1 3 5 0 9Z',
  'M-2-1A4.5 4.5 0 1 1 2-1A4.5 4.5 0 1 1 1 4L3 9H-3L-1 4A4.5 4.5 0 1 1-2-1Z',
  'M0-10L7 0L0 10L-7 0Z',
]
const solPips = [
  [],
  [[40, 56]],
  [
    [40, 29],
    [40, 83],
  ],
  [
    [40, 29],
    [40, 56],
    [40, 83],
  ],
  [
    [23, 29],
    [57, 29],
    [23, 83],
    [57, 83],
  ],
  [
    [23, 29],
    [57, 29],
    [40, 56],
    [23, 83],
    [57, 83],
  ],
  [
    [23, 29],
    [57, 29],
    [23, 56],
    [57, 56],
    [23, 83],
    [57, 83],
  ],
  [
    [23, 29],
    [57, 29],
    [40, 42],
    [23, 56],
    [57, 56],
    [23, 83],
    [57, 83],
  ],
  [
    [23, 29],
    [57, 29],
    [40, 42],
    [23, 56],
    [57, 56],
    [40, 70],
    [23, 83],
    [57, 83],
  ],
  [
    [23, 26],
    [57, 26],
    [23, 46],
    [57, 46],
    [40, 56],
    [23, 66],
    [57, 66],
    [23, 86],
    [57, 86],
  ],
  [
    [23, 26],
    [57, 26],
    [40, 36],
    [23, 46],
    [57, 46],
    [23, 66],
    [57, 66],
    [40, 76],
    [23, 86],
    [57, 86],
  ],
]
const solPip = (suit: number, x: number, y: number, size: number, flip = false) =>
  `<path d="${solIcons[suit]}" transform="translate(${x} ${y}) scale(${flip ? -size : size})"/>`

function solFace(card: number) {
  const rank = solRank(card),
    s = solSuit(card),
    red = s % 2
  let center = ''
  if (rank <= 10)
    center = solPips[rank]
      .map(([x, y]) =>
        solPip(s, x, y, rank === 1 ? 2.06 : rank <= 3 ? 1.17 : rank >= 9 ? 0.84 : 0.92, y > 56),
      )
      .join('')
  else {
    // Retratos geométricos a dos tintas. Los personajes comparten un marco y un escudo.
    const hat =
      rank === 11
        ? 'M25 35Q22 19 47 26L59 33L50 34L46 31L28 36Z'
        : rank === 12
          ? 'M26 34L32 24L39 28L48 22L54 35Z'
          : 'M25 25L34 29L40 21L46 29L55 25L52 37H28Z'
    const coat = red ? '#18579b' : '#a7203b'
    center = `<rect x="13" y="19" width="54" height="74" rx="2" fill="#fff3c7" stroke="currentColor" stroke-width="1.3"/>
      <path d="M15 87V25L65 87V25Z" fill="#eed99f"/>
      <g stroke="#222335" stroke-linejoin="round" stroke-width="1.35">
      <path d="M17 89V74Q18 64 35 61H46Q62 64 63 74V89Z" fill="${coat}"/>
      <path d="M19 66L47 89H57L26 62ZM60 66L34 89H25L54 62Z" fill="#f7bf3f"/>
      <path d="M24 64Q16 30 39 29Q60 28 55 66L47 61L38 67Z" fill="${rank === 12 ? '#bc5821' : '#373858'}"/>
      <path d="M30 36H50L51 44L55 50H50V55Q48 60 40 61Q26 57 30 36Z" fill="#ffdeab"/>
      <path d="M33 42H37M43 42H47M35 45V47M45 45V47M37 53Q40 55 44 53" fill="none"/>
      ${rank === 13 ? '<path d="M29 48L36 55L41 54L49 52L47 61L40 68L30 59Z" fill="#645049"/>' : ''}
      <path d="${hat}" fill="${rank === 11 ? coat : '#f9c652'}"/>
      <path d="M27 34L53 32L52 37H28Z" fill="#fac74d"/>
      <path d="M40 29L44 33L40 37L36 33Z" fill="${coat}"/>
      <circle cx="40" cy="76" r="10" fill="#fffef6"/>
      </g>${solPip(s, 40, 76, 0.72)}`
  }
  const corner = `<text x="${rank === 10 ? '10' : '8.4'}" y="14.5" font-size="15.5" font-family="Arial,sans-serif" font-weight="bold" text-anchor="middle" letter-spacing="-1">${solRanks[rank - 1]}</text>${solPip(s, rank === 10 ? 26 : 20, 9, 0.66)}`
  return `<svg aria-hidden="true" viewBox="0 0 80 112" color="${red ? '#bd142b' : '#101525'}" fill="currentColor"><g class="sol-corner">${corner}</g>${center}<g transform="rotate(180 40 56)"><g class="sol-corner">${corner}</g></g></svg>`
}

// Dorso original. Un sol de ocho puntas sobre dos cordones de sierras.
const solBack = `<span class="sol-inlay"><svg aria-hidden="true" viewBox="0 0 80 112">
  <g fill="none" stroke="#fff3bd" stroke-width="1.3">
    <path d="M5 17L17 5H63L75 17V95L63 107H17L5 95Z"/>
    <path d="M6 8L13 15L6 22M6 90L13 97L6 104M74 8L67 15L74 22M74 90L67 97L74 104"/>
    <path d="M40 9L69 56L40 103L11 56Z" stroke-width="2"/>
    <circle cx="40" cy="56" r="23" fill="var(--sol-deep)" stroke-width="2"/>
  </g>
  <path fill="#ffcb68" d="M40 34L43 41L51 38L48 46L56 50L48 53L51 61L43 58L40 65L37 58L29 61L32 53L24 50L32 46L29 38L37 41Z"/>
  <circle cx="40" cy="49.5" r="6.6" fill="#ffedab" stroke="#ae5a28"/>
  <path d="M19 58L29 48L45 63L55 53L62 59L55 68H25Z" fill="#9bcbe0" stroke="var(--sol-deep)" stroke-width="1.4"/>
  <path d="M22 66L35 54L48 65L54 61L59 67L51 74H30Z" fill="#fff2c0" stroke="var(--sol-deep)" stroke-width="1.4"/>
  <path d="M40 17L44 24L40 31L36 24ZM40 81L44 88L40 95L36 88Z" fill="#ffe3a4"/>
</svg></span>`

export function mountSolitaire(pane: HTMLElement): () => void {
  const sounds = createTableSounds()
  const ctrl = new AbortController(),
    signal = ctrl.signal
  const root = document.createElement('div')
  root.className = 'sol-root'
  root.tabIndex = -1
  pane.replaceChildren(root)
  const q = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!
  const button = (act: string, text: string, extra = '') =>
    `<button type="button" data-sol-act="${act}" ${extra}>${text}</button>`
  const options = (items: string[][]) =>
    items.map(([a, n, k]) => button(a, n + (k ? '<span>' + k + '</span>' : ''))).join('')
  root.innerHTML = `<div class="sol-bar">
   <div>${button('menu', '<u>J</u>uego', 'aria-expanded="false"')}
    <div class="sol-menu" data-sol-menu="menu" hidden>
     ${options([
       ['new', 'Nueva partida', 'F2'],
       ['restart', 'Reiniciar reparto'],
       ['undo', 'Deshacer', 'Ctrl+Z'],
       ['hint', 'Pista', 'H'],
     ])}
     <hr>${button('draw1', 'Robar una carta') + button('draw3', 'Robar tres cartas')}
     <hr>${button('pause', 'Pausar', 'title="Pausar la partida"')}
    </div></div>
   <div>${button('backs', '<u>D</u>orso', 'aria-expanded="false"')}
    <div class="sol-menu" data-sol-menu="backs" hidden>${['Azul', 'Bordó', 'Violeta'].map((n, i) => button('back' + i, `<i class="sol-swatch sol-palette-${i}"></i>${n}`)).join('')}</div></div>
   <div>${button('assist', '<u>A</u>yuda', 'aria-expanded="false"')}
    <div class="sol-menu" data-sol-menu="assist" hidden>${button('help', 'Cómo jugar  F1') + button('about', 'Acerca de Solitario')}</div></div>
   ${button('undo', 'Deshacer', 'title="Deshacer (Ctrl+Z)"') + button('hint', 'Pista', 'title="Ver una pista (H)"')}
   ${button('finish', 'Finalizar', 'class="sol-finish" hidden')}
 </div>
 <div class="sol-table" tabindex="0" role="group" aria-label="Tablero de Solitario"></div>
 <div class="sol-status"><span class="sol-info" role="status"></span><span class="sol-score"></span><span class="sol-time"></span></div>
 <div class="sol-cover" hidden></div>`
  const board = q('.sol-table'),
    cover = q('.sol-cover')
  const clock = q('.sol-time'),
    info = q('.sol-info')
  const loadSolOption=(key:string,fallback:number)=>{try{const v=localStorage.getItem('retro-solitaire:'+key);return v===null?fallback:Number(v)}catch{return fallback}}
  const storeSolOption=(key:string,value:number)=>{try{localStorage.setItem('retro-solitaire:'+key,String(value))}catch{}}
  let initial = solDeal(loadSolOption('draw',1)===3?3:1),
    s = structuredClone(initial),
    history: SolGame[] = []
  let selected: SolPick | null = null,
    highlight = -1,
    hintIndex = 0,
    finish: SolGame | null = null
  let started = false,
    elapsed = 0,
    lastTime = performance.now(),
    menu = '',
    modal = '',
    back = 0
  let lastTap: { id: string; time: number } | null = null
  let drag: { from: SolPick; x: number; y: number; pointer: number; ghost: HTMLElement | null } | null =
    null
  const suits = solSuits.map(
    (_, i) =>
      `<svg aria-hidden="true" viewBox="0 0 80 112" fill="currentColor">${solPip(i, 40, 56, 1.7)}</svg>`,
  )
  const fronts = Array.from({ length: 52 }, (_, i) => solFace(i))
  const all = (selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector))
  const scoreText = () => `Puntos ${s.score}`
  const stockText = () => `Mazo ${s.piles[solStock].length} · ${s.draw === 1 ? 'de a una' : 'de a tres'}`
  const readPick = (el: Element): SolPick => ({
    pile: Number(el.getAttribute('data-sol-pile')),
    pos: Number(el.getAttribute('data-sol-pos') ?? -1),
  })
  const rootAt = (target: EventTarget | null) =>
    target instanceof Element ? target.closest<HTMLElement>('[data-sol-pile]') : null
  const pickup = (p: SolPick) => q(`[data-sol-pile="${p.pile}"][data-sol-pos="${p.pos}"]`)
  function displayTime() {
    const seconds = Math.floor(elapsed / 1000)
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
  }
  function tick() {
    const now = performance.now()
    if (started && !modal && !solWon(s) && root.offsetWidth > 0 && !document.hidden)
      elapsed += now - lastTime
    lastTime = now
    const text = 'Tiempo ' + displayTime()
    if (clock.textContent !== text) clock.textContent = text
  }
  const interval = window.setInterval(tick, 400)
  function status(message = '') {
    info.textContent = message || stockText()
    info.title = info.textContent
    q('.sol-score').textContent = scoreText()
    tick()
  }
  function card(css: string, label: string, pile: number, pos: number, html: string, x: number, y: number) {
    return `<button type="button" class="sol-card ${css}" style="left:${x}px;top:${y}px" aria-label="${label}" title="${label}" data-sol-pile="${pile}" data-sol-pos="${pos}">${html}</button>`
  }
  function paint() {
    const w = board.clientWidth,
      h = board.clientHeight
    if (w < 50 || h < 50) return
    const cw = Math.floor(Math.min(127, (w - 10) / 7.85, h * 0.186))
    const ch = Math.round(cw * 1.4),
      gap = Math.round(Math.min((w - 7 * cw - 8) / 6, cw * 0.24))
    const left = Math.round((w - (7 * cw + 6 * gap)) / 2)
    const col = (i: number) => left + i * (cw + gap)
    const top = Math.max(6, Math.round(ch * 0.115)),
      row = ch + 2 * top + Math.min(8, Math.round(h * 0.015))
    board.style.setProperty('--sol-w', cw + 'px')
    board.style.setProperty('--sol-h', ch + 'px')
    const stock = s.piles[solStock],
      waste = s.piles[solWaste]
    const face = (i: number, pos: number, x: number, y: number, cl = '') => {
      const id = s.piles[i][pos]
      return card(
        'sol-front ' + cl,
        solName(id) + (i < 7 ? ' · columna ' + (i + 1) : i === solWaste ? ' · descarte' : ' · base'),
        i,
        pos,
        fronts[id],
        x,
        y,
      )
    }
    let html = card(
      stock.length ? 'sol-back sol-stock' : 'sol-slot sol-reset',
      stock.length
        ? 'Robar ' + (s.draw === 1 ? 'una carta' : 'tres cartas')
        : waste.length
          ? 'Volver a armar el mazo'
          : 'Mazo vacío',
      solStock,
      stock.length - 1,
      stock.length ? solBack : waste.length ? '↻' : '×',
      col(0),
      top,
    )
    if (!waste.length) html += card('sol-slot', 'Descarte vacío', solWaste, -1, '', col(1), top)
    const start = Math.max(0, waste.length - s.draw)
    for (let k = start; k < waste.length; k++)
      html += face(
        solWaste,
        k,
        col(1) + Math.round(cw * 0.25 * (k - start)),
        top,
        k === waste.length - 1 ? '' : 'sol-under',
      )
    for (let j = 0; j < 4; j++) {
      const i = j + 7,
        p = s.piles[i]
      html += p.length
        ? face(i, p.length - 1, col(3 + j), top)
        : card('sol-slot sol-base', 'Base de ' + solSuits[j], i, -1, suits[j], col(3 + j), top)
    }
    for (let i = 0; i < 7; i++) {
      const p = s.piles[i],
        down = s.hidden[i],
        exposed = p.length - down - 1
      if (!p.length) {
        html += card(
          'sol-slot sol-empty',
          'Columna ' + (i + 1) + ' vacía, admite un rey',
          i,
          -1,
          'K',
          col(i),
          row,
        )
        continue
      }
      const maxHeight = h - row - ch - 7
      const downGap = Math.max(
        3,
        Math.min(
          Math.max(12, Math.round(cw * 0.165)),
          Math.floor(maxHeight / (down + 2 * Math.max(0, exposed) || 1)),
        ),
      )
      const faceGap = Math.max(
        5,
        Math.min(
          Math.max(19, Math.round(cw * 0.31)),
          Math.floor((maxHeight - down * downGap) / Math.max(1, exposed)),
        ),
      )
      let y = row
      for (let j = 0; j < p.length; j++) {
        if (j < down) {
          html += card('sol-back sol-under', 'Boca abajo · columna ' + (i + 1), i, j, solBack, col(i), y)
          y += downGap
        } else {
          html += face(i, j, col(i), y)
          y += faceGap
        }
      }
    }
    board.innerHTML = html
    for (const el of all('.sol-under')) el.tabIndex = -1
    mark()
  }
  function mark() {
    all('.sol-selected,.sol-target,.sol-hinted').forEach((el) =>
      el.classList.remove('sol-selected', 'sol-target', 'sol-hinted'),
    )
    if (selected) {
      const from = selected
      all('.sol-card').forEach((el) => {
        const loc = readPick(el)
        if (loc.pile === from.pile && loc.pos >= from.pos) el.classList.add('sol-selected')
        if (loc.pos === s.piles[loc.pile].length - 1 && solCan(s, from, loc.pile))
          el.classList.add('sol-target')
      })
    }
    if (highlight >= 0) pickup(solTop(s, highlight))?.classList.add('sol-hinted')
  }
  function select(from: SolPick | null, msg = '', to = -1) {
    selected = from
    highlight = to
    mark()
    status(msg)
  }
  function refresh() {
    closeDrag()
    selected = null
    lastTap = null
    hintIndex = 0
    highlight = -1
    finish = solFinish(s)
    q('.sol-finish').hidden = !finish
    all('[data-sol-act=undo]').forEach((b) => ((b as HTMLButtonElement).disabled = !history.length))
    for (const d of [1, 3]) q('[data-sol-act=draw' + d + ']').classList.toggle('sol-checked', s.draw === d)
    paint()
    status()
  }
  function commit(change: (state: SolGame) => boolean) {
    if (solWon(s) || modal) return false
    const next = structuredClone(s)
    if (!change(next)) return false
    if (history.length >= 300) history.shift()
    history.push(s)
    s = next
    tick()
    started = true
    refresh()
    if (solWon(s)) {
      show('won')
      sounds.play('win')
    } else sounds.play(change === solDraw ? 'deal' : 'place')
    return true
  }
  function hint() {
    const choices = solHints(s)
    const canDraw = s.piles[solStock].length || s.piles[solWaste].length
    const pick = choices[hintIndex++ % Math.max(1, choices.length + (canDraw ? 1 : 0))]
    if (pick) {
      const { from, to } = pick,
        name = solName(s.piles[from.pile][from.pos])
      select(from, name + ' → ' + (to >= 7 ? 'base' : 'col. ' + (to + 1)), to)
    } else if (canDraw)
      select(null, s.piles[solStock].length ? 'Robá del mazo' : 'Reciclá el descarte', solStock)
    else select(null, 'Sin jugadas. Probá deshacer.')
  }
  function tap(el: HTMLElement) {
    const from = readPick(el)
    if (from.pile === solStock) {
      if (!commit(solDraw)) select(null, 'Mazo vacío')
      return
    }
    const previous = selected
    if (previous && from.pile !== previous.pile && commit((g) => solMove(g, previous, from.pile))) return
    if (!solValid(s, from)) {
      select(null, from.pile < 7 && from.pos < 0 ? 'Solo admite un rey' : 'Elegí una carta visible')
      return
    }
    const now = performance.now(),
      id = from.pile + '/' + from.pos
    if (lastTap?.id === id && now - lastTap.time < 475) {
      lastTap = null
      const to = 7 + solSuit(s.piles[from.pile][from.pos])
      if (!commit((g) => solMove(g, from, to))) select(null, 'Todavía no va a la base')
      return
    }
    lastTap = { id, time: now }
    if (previous?.pile === from.pile && previous.pos === from.pos) select(null)
    else select(from, solName(s.piles[from.pile][from.pos]))
  }
  function newGame(restart = false, draw = s.draw) {
    hide()
    if (!restart) initial = solDeal(draw)
    s = structuredClone(initial)
    s.draw = draw
    storeSolOption('draw',draw)
    started = false
    elapsed = 0
    history = []
    refresh()
    sounds.play('deal')
  }
  function closeMenu() {
    all('[data-sol-menu]').forEach((el) => (el.hidden = true))
    all('[aria-expanded]').forEach((el) => el.setAttribute('aria-expanded', 'false'))
    menu = ''
  }
  function hide() {
    lastTime = performance.now()
    cover.hidden = true
    cover.innerHTML = ''
    modal = ''
    board.inert = false
    q('.sol-bar').inert = false
    board.focus({ preventScroll: true })
  }
  function show(type: string) {
    closeMenu()
    tick()
    modal = type
    const won = type === 'won',
      pause = type === 'pause'
    const title = won ? '¡Ganaste!' : pause ? 'Partida en pausa' : type === 'about' ? 'Acerca de Solitario' : 'Cómo jugar'
    const help = `<p>Completá las cuatro bases de arriba, del as al rey y por palo.</p>
   <p>En las siete columnas, armá escaleras descendentes alternando rojo y negro. Solo un rey puede ocupar una columna vacía.</p>
   <p>Arrastrá las cartas o tocá una y después su destino. Un doble clic la envía a su base si corresponde.</p>
   <p>Tocá el mazo para robar. Cuando se vacíe, tocá la flecha para reciclar el descarte.</p>
   <p><b>Puntaje</b> · +10 a la base, +5 al destapar o pasar del descarte a una columna, −15 al sacar de la base y −10 por reciclar.</p>`
    // Cascada de cartas inspirada en la célebre celebración del Solitario clásico.
    const confetti = won
      ? Array.from({ length: 28 }, (_, i) =>
          `<span class="sol-victory-card" aria-hidden="true" style="--index:${i};--start:${(i * 73) % 95}%;--turn:${(i * 53) % 280 - 140}deg;animation-delay:${(i % 12) * .105}s">${['♠', '♥', '♣', '♦'][i % 4]}<small>${solRanks[i % 13]}</small></span>`,
        ).join('')
      : ''
    const stats = `<p>${scoreText()} · Tiempo ${displayTime()} · ${s.turns} jugadas</p>`
    const about = `<p>Klondike recreado para el escritorio Windows XP de Modern Times MSN.</p><p>Reparto clásico, siete columnas, cuatro bases y mazo de una o tres cartas. Diseños e imágenes de cartas originales de este proyecto.</p>`
    board.inert = true
    q('.sol-bar').inert = true
    cover.innerHTML = `${confetti}<div class="sol-popup" role="dialog" aria-modal="true" aria-label="${title}"><b class="sol-label">${title}</b>
    <div class="sol-copy">${won || pause ? stats : type === 'about' ? about : help}</div>
    <div class="sol-actions">${won ? button('new', 'Otra partida') + button('resume', 'Ver mesa') : button('resume', pause ? 'Continuar' : 'Aceptar')}</div></div>`
    cover.hidden = false
    q('.sol-actions button').focus({ preventScroll: true })
  }
  function palette(which: number) {
    root.classList.remove('sol-palette-' + back)
    back = [0,1,2].includes(which)?which:0
    which=back
    storeSolOption('back',back)
    root.classList.add('sol-palette-' + which)
    for (let i = 0; i < 3; i++)
      q('[data-sol-act=back' + i + ']').classList.toggle('sol-checked', i === back)
  }
  function action(act: string) {
    const prevMenu = menu
    closeMenu()
    if (act === 'menu' || act === 'backs' || act === 'assist') {
      if (act !== prevMenu) {
        q('[data-sol-menu=' + act + ']').hidden = false
        q('[data-sol-act=' + act + ']').setAttribute('aria-expanded', 'true')
        menu = act
      }
      return
    }
    if (act === 'resume') hide()
    else if (act === 'new' || act === 'restart') newGame(act === 'restart')
    else if (act === 'draw1' || act === 'draw3') {
      if (s.draw !== Number(act.at(-1))) newGame(true, act === 'draw1' ? 1 : 3)
    } else if (act.startsWith('back')) palette(Number(act.at(-1)))
    else if (act === 'undo') {
      const prev = history.pop()
      if (prev) {
        s = prev
        refresh()
        sounds.play('place')
      }
    } else if (act === 'pause' || act === 'help' || act === 'about') show(act)
    else if (act === 'hint') hint()
    else if (act === 'finish' && finish)
      commit((st) => {
        Object.assign(st, finish)
        return true
      })
  }

  function closeDrag() {
    drag?.ghost?.remove()
    if (drag && board.hasPointerCapture(drag.pointer)) board.releasePointerCapture(drag.pointer)
    drag = null
    board.classList.remove('sol-dragging')
  }
  let suppressClick = false
  function dropAt(e: PointerEvent) {
    const dest = rootAt(document.elementFromPoint(e.clientX, e.clientY))
    if (dest && board.contains(dest)) return readPick(dest).pile
    // Dejar caer cartas debajo de la última carta visible también cuenta.
    const first = q('.sol-card[data-sol-pile="0"]'),
      rect = first.getBoundingClientRect()
    if (e.clientY < rect.top || e.clientY > board.getBoundingClientRect().bottom) return -1
    const dx = q('.sol-card[data-sol-pile="1"]').getBoundingClientRect().left - rect.left
    const target = Math.round((e.clientX - rect.left - rect.width / 2) / dx)
    return target >= 0 && target < 7 ? target : -1
  }
  board.addEventListener(
    'pointerdown',
    (e) => {
      suppressClick = false
      const el = rootAt(e.target)
      if (!el || !e.isPrimary || e.button !== 0 || solWon(s)) return
      closeMenu()
      const from = readPick(el)
      if (!solValid(s, from)) return
      drag = { from, x: e.clientX, y: e.clientY, pointer: e.pointerId, ghost: null }
    },
    { signal },
  )
  document.addEventListener(
    'pointermove',
    (e) => {
      if (!drag || drag.pointer !== e.pointerId) return
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y
      if (!drag.ghost) {
        if (Math.hypot(dx, dy) < 6) return
        const from = drag.from
        board.setPointerCapture(e.pointerId)
        select(from, solName(s.piles[from.pile][from.pos]))
        const ghost = document.createElement('div')
        ghost.className = 'sol-float'
        ghost.setAttribute('aria-hidden', 'true')
        for (const el of all('.sol-selected')) {
          const clone = el.cloneNode(true) as HTMLButtonElement
          clone.classList.remove('sol-selected')
          clone.removeAttribute('data-sol-pile')
          clone.tabIndex = -1
          ghost.append(clone)
        }
        board.append(ghost)
        board.classList.add('sol-dragging')
        drag.ghost = ghost
      }
      drag.ghost.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'
      const target = dropAt(e)
      all('.sol-hinted').forEach((el) => el.classList.remove('sol-hinted'))
      if (solCan(s, drag.from, target)) pickup(solTop(s, target))?.classList.add('sol-hinted')
    },
    { signal },
  )
  document.addEventListener(
    'pointerup',
    (e) => {
      if (!drag || drag.pointer !== e.pointerId) return
      const { from, ghost } = drag
      if (!ghost) {
        closeDrag()
        return
      }
      const dest = dropAt(e)
      suppressClick = true
      closeDrag()
      if (!commit((st) => solMove(st, from, dest))) select(null, 'Movimiento no permitido')
    },
    { signal },
  )
  document.addEventListener(
    'pointercancel',
    () => {
      if (drag) {
        closeDrag()
        select(null)
      }
    },
    { signal },
  )
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (menu && !(e.target instanceof Node && q('.sol-bar').contains(e.target))) closeMenu()
    },
    { signal },
  )
  root.addEventListener(
    'click',
    (e) => {
      const el = e.target instanceof Element ? e.target : null
      const cmd = el?.closest<HTMLElement>('[data-sol-act]')?.dataset.solAct
      if (cmd) {
        action(cmd)
        return
      }
      closeMenu()
      if (modal || solWon(s) || (suppressClick && e.detail)) return
      const from = rootAt(el)
      if (from) tap(from)
      else select(null)
    },
    { signal },
  )
  document.addEventListener(
    'keydown',
    (e) => {
      const w = pane.closest('.win')
      if (
        (w && !w.classList.contains('active')) ||
        root.offsetWidth === 0 ||
        document.querySelector('dialog[open]')
      )
        return
      if (e.altKey || e.metaKey) return
      const key = e.key.toLowerCase()
      if (key === 'escape') {
        if (modal) hide()
        else {
          closeDrag()
          closeMenu()
          select(null)
        }
      } else if (modal) return
      else if (key === 'f2') action('new')
      else if (key === 'f1') action('help')
      else if (e.ctrlKey && key === 'z') action('undo')
      else if (!e.ctrlKey && key === 'h') action('hint')
      else return
      e.preventDefault()
      e.stopPropagation()
    },
    { capture: true, signal },
  )
  const watch = new ResizeObserver(() => {
    closeDrag()
    paint()
  })
  watch.observe(board)
  palette(loadSolOption('back',0))
  refresh()
  return () => {
    ctrl.abort()
    sounds.dispose()
    closeDrag()
    window.clearInterval(interval)
    watch.disconnect()
    root.remove()
  }
}
