import { uiText } from './i18n.js'
import { listenXpVolume } from './volume.js'
import { nextMissionMask, pinballNudge, pinballRecords } from './pinball-rules.js'
export function mountPinball(pane: HTMLElement): () => void {
  const W = 444,
    H = 624,
    R = 7.6,
    tau = Math.PI * 2
  const key = 'orbita2000:'
  const read = (k: string) => {
    try {
      return localStorage.getItem(key + k)
    } catch {
      return null
    }
  }
  const save = (k: string, v: number) => {
    try {
      localStorage.setItem(key + k, String(v))
    } catch {}
  }
  let records:number[]=[]
  try {records=pinballRecords(JSON.parse(read('records')||'[]'))}catch{}
  const recordGame=(score:number)=>{records=pinballRecords(records,score);try{localStorage.setItem(key+'records',JSON.stringify(records))}catch{}}
  const controller = new AbortController(),
    opt = { signal: controller.signal }
  pane.classList.add('orbita')
  const menuButton = (act: string, txt: string, icon = '') =>
    `<button type="button" aria-label="${txt}" title="${txt}" data-pb="${act}"><svg aria-hidden="true" viewBox="0 0 20 20">${icon}</svg><span>${txt}</span></button>`
  pane.innerHTML = `<nav class="pb-xp-menu" aria-label="Menú de Pinball">
    <div><button type="button" data-pb-xp-menu="game" aria-expanded="false"><u>J</u>uego</button><div data-pb-xp-pop="game" role="menu" hidden>
      <button data-pb-xp="new">Nueva partida <span>F2</span></button>
      <button data-pb-xp="pause">Pausa / continuar <span>F3</span></button><hr>
      <button data-pb-xp="records">Mejores puntuaciones</button>
    </div></div>
    <div><button type="button" data-pb-xp-menu="options" aria-expanded="false"><u>O</u>pciones</button><div data-pb-xp-pop="options" role="menu" hidden>
      <button data-pb-xp="sound">Sonidos</button>
      <button data-pb-xp="fullscreen">Pantalla completa <span>F4</span></button>
      <button data-pb-xp="controls">Controles</button>
    </div></div>
    <div><button type="button" data-pb-xp-menu="help" aria-expanded="false"><u>A</u>yuda</button><div data-pb-xp-pop="help" role="menu" hidden>
      <button data-pb-xp="help">Cómo jugar</button>
      <button data-pb-xp="about">Acerca de Órbita 2000</button>
    </div></div>
  </nav>
  <div class="pb-case">
  <canvas class="pb-board" width="888" height="1248" aria-label="Órbita 2000. Flechas para mover las paletas y espacio para lanzar."></canvas>
  <div class="pb-led">
  <div class="pb-emblem">ÓRBITA<b>2000</b></div>
  <div class="pb-meter pb-points">Puntos<output></output></div>
  <div class="pb-meter pb-ball">Bola<output></output></div>
  <div class="pb-meter pb-best">Récord<output></output></div>
  <div class="pb-mission"><b>OBJETIVO</b><output aria-live="off">Activá los 3 objetivos</output><small>Rango: Cadete</small></div>
  <div class="pb-instructions">
    <div><b>Cómo jugar</b>Mantené espacio y soltá para lanzar.</div>
    <div><b>Z / · Paletas</b>También funcionan ← → y los controles táctiles.</div>
    <div><b>Objetivos</b>Golpeá los 3 objetivos violetas para subir de rango.</div>
    <div><b>Bonificación</b>Encendé las estrellas para duplicar puntos.</div>
  </div>
  <div class="pb-menu">${menuButton('pause', 'Pausa')}${menuButton('sound', 'Sonido')}${menuButton('new', 'Reiniciar', '<path d="M3 9a7 7 0 1 1 2 6M3 3v6h6"/>')}</div></div>
  <div class="pb-controls">
    <button type="button" data-pb="nudge-left" title="Sacudir mesa a la izquierda (X)">X · Golpe</button>
    <button type="button" data-pb="left"><kbd>Z</kbd> Izquierda</button>
    <button type="button" data-pb="charge"><span>Lanzar</span> <kbd>Espacio</kbd></button>
    <button type="button" data-pb="right">Derecha <kbd>/</kbd></button>
    <button type="button" data-pb="nudge-right" title="Sacudir mesa a la derecha (.)">Golpe · .</button>
  </div></div>
  <dialog class="pb-xp-dialog"><h2></h2><p></p><button type="button" data-pb-xp="ok">Aceptar</button></dialog>`
  const el = <T extends HTMLElement = HTMLElement>(s: string) => pane.querySelector<T>(s)!
  const button = (n: string) => el<HTMLButtonElement>(`[data-pb="${n}"]`)
  const canvas = el<HTMLCanvasElement>('canvas'),
    bg = document.createElement('canvas')
  bg.width = canvas.width
  bg.height = canvas.height
  const screen = canvas.getContext('2d')!,
    base = bg.getContext('2d')!
  screen.scale(2, 2)
  base.scale(2, 2)
  let ctx = base
  type Point = [number, number]
  type Ink = string | CanvasGradient
  const walls: { a: Point; b: Point; r: number; bounce: number; kick: number }[] = []
  const ball = { x: 406, y: 522, vx: 0, vy: 0 }
  const paddles = [
    { x: 109, dir: 1, theta: 0.43, omega: 0 },
    { x: 287, dir: -1, theta: 0.43, omega: 0 },
  ]
  const bumpers = [
    [136, 162, 24],
    [260, 162, 24],
    [198, 243, 26],
    [54, 344, 15],
    [342, 344, 15],
  ].map(([x, y, r]) => ({ x, y, r, lit: 0 }))
  // Tres objetivos pequeños en la izquierda, inspirados en las misiones del pinball de XP.
  // Esta mesa y sus misiones son originales; no utiliza recursos de Space Cadet.
  const missionTargets = [
    [118, 282], [137, 305], [118, 329],
  ].map(([x, y], index) => ({ x, y, index, lit: 0 }))
  const ranks = ['Cadete', 'Piloto', 'Teniente', 'Comandante', 'Almirante']
  const stars = [
    [91, 112],
    [198, 103],
    [305, 112],
  ].map(([x, y]) => ({ x, y, on: false }))
  const lights = [
    { x: 37, y: 208, lit: 0 },
    { x: 359, y: 208, lit: 0 },
  ]
  const sparks: { x: number; y: number; vx: number; vy: number; time: number; color: string }[] = []
  const scores: { x: number; y: number; v: number; time: number }[] = []
  const trail: Point[] = []
  const held = new Map<string, string>()
  let state: 'launch' | 'play' | 'lost' | 'over' = 'launch'
  let current = 1,
    total = 0,
    best = Math.max(0, Number(read('best')) || 0),
    charge = 0,
    lost = 0,
    elapsed = 0,
    boost = 0,
    missionMask = 0,
    rank = 0,
    tiltMeter = 0,
    tilted = false,
    lastNudge = -10,
    skillShot = false,
    launchElapsed = 0
  let active = false,
    paused = false,
    sound = read('mute') !== '1',
    hit = 0,
    lastBounce = 0,
    slow = 0
  let audio: AudioContext | undefined, output: GainNode | undefined
  let releaseLevel: (() => void) | undefined
  const digits = (n: number) => String(n).padStart(8, '0')
  const label = el('.pb-controls span')
  const meters = () => {
    el('.pb-points output').textContent = digits(total)
    el('.pb-ball output').textContent = current + '/3'
    el('.pb-best output').textContent = digits(best)
    el('.pb-mission output').textContent = tilted ? 'TILT · paletas bloqueadas' :
      missionMask ? `Objetivos: ${[0, 1, 2].filter(i => !!(missionMask & (1 << i))).length}/3` : 'Activá los 3 objetivos'
    el('.pb-mission small').textContent = 'Rango: ' + ranks[rank]
  }
  function wake() {
    if (!sound) return
    try {
      if (!audio) {
        audio = new AudioContext()
        const master = audio.createGain()
        master.connect(audio.destination)
        output = master
        releaseLevel = listenXpVolume(level => { master.gain.value = level })
      }
      if (audio.state === 'suspended') void audio.resume().catch(() => {})
    } catch {}
  }
  function tone(hz: number, to: number, len = 0.09, kind: OscillatorType = 'sine', vol = 0.085, delay = 0) {
    if (!audio || !output || !sound || audio.state !== 'running') return
    const o = audio.createOscillator(),
      gain = audio.createGain(),
      at = audio.currentTime + delay
    o.type = kind
    o.frequency.setValueAtTime(hz, at)
    o.frequency.exponentialRampToValueAtTime(to, at + len)
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.linearRampToValueAtTime(vol, at + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + len)
    o.connect(gain).connect(output)
    o.start(at)
    o.stop(at + len + 0.01)
  }
  function disk(x: number, y: number, r: number, fill: Ink, edge?: Ink, width = 1) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    ctx.fillStyle = fill
    ctx.fill()
    if (edge) {
      ctx.lineWidth = width
      ctx.strokeStyle = edge
      ctx.stroke()
    }
  }
  function line(pts: Point[], ink: Ink, width = 1, solid = false) {
    ctx.beginPath()
    ctx.moveTo(...pts[0])
    for (const p of pts.slice(1)) ctx.lineTo(...p)
    if (solid) {
      ctx.closePath()
      ctx.fillStyle = ink
      ctx.fill()
    } else {
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.strokeStyle = ink
      ctx.lineWidth = width
      ctx.stroke()
    }
  }
  function grad(x: number, y: number, x2: number, y2: number, ...inks: string[]) {
    const fill = ctx.createLinearGradient(x, y, x2, y2)
    inks.forEach((color, i) => fill.addColorStop(i / (inks.length - 1), color))
    return fill
  }
  function glow(x: number, y: number, r: number, tint: string) {
    const spot = ctx.createRadialGradient(x, y, 0, x, y, r)
    spot.addColorStop(0, tint)
    spot.addColorStop(1, 'transparent')
    disk(x, y, r, spot)
  }
  function print(
    t: string,
    x: number,
    y: number,
    size: number,
    color: Ink,
    style = 'Arial',
    slant = false,
  ) {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `${slant ? 'italic ' : ''}900 ${size}px ${style}, sans-serif`
    ctx.fillStyle = color
    ctx.fillText(uiText(t), x, y)
  }
  function star(x: number, y: number, r: number, color: string) {
    const pts: Point[] = []
    for (let i = 0; i < 10; i++) {
      const a = (tau * i) / 10 - Math.PI / 2,
        d = i % 2 === 0 ? r : r * 0.48
      pts.push([x + d * Math.cos(a), y + d * Math.sin(a)])
    }
    line(pts, color, 1, true)
  }
  function arc(x: number, y: number, r: number, start: number): Point[] {
    return Array.from({ length: 25 }, (_, i) => {
      const a = start + (Math.PI * 0.5 * i) / 24
      return [x + r * Math.cos(a), y + r * Math.sin(a)]
    })
  }
  function rivet(x: number, y: number, r = 4) {
    disk(x, y + 1, r + 1, '#010816')
    disk(x, y, r, grad(x - r, y - r, x + r, y + r, '#fff', '#749ab7', '#28486a', '#d6f5ff'))
    line(
      [
        [x - 1.4, y - 1],
        [x + 1.4, y + 1],
      ],
      '#102036',
      1,
    )
  }
  function rail(pts: Point[], r: number, light = '#70ebff', bounce = 0.55, kick = 0) {
    for (let i = 1; i < pts.length; i++) walls.push({ a: pts[i - 1], b: pts[i], r, bounce, kick })
    ctx.save()
    ctx.shadowColor = '#000b'
    ctx.shadowBlur = 7
    ctx.shadowOffsetY = 6
    line(pts, '#020a19', r * 2 + 3)
    ctx.restore()
    line(pts, '#7f97b1', r * 2 + 0.6)
    line(pts, '#172949', r * 2 - 1.8)
    line(pts, light, r * 0.58)
    ctx.save()
    ctx.translate(-1, -1)
    line(pts, '#e8ffff', 0.8)
    ctx.restore()
    rivet(...pts[0], r * 0.87)
    rivet(...pts[pts.length - 1], r * 0.87)
  }
  function drawBase() {
    ctx.fillStyle = grad(0, 0, 0, H, '#040722', '#082a51', '#0f1540', '#071323', '#050b20')
    ctx.fillRect(0, 0, W, H)
    glow(58, 230, 210, '#0667a8ab')
    glow(371, 289, 250, '#4e2892b0')
    let seed = 1467
    const rnd = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    for (let i = 0; i < 1100; i++) {
      const x = rnd() * W,
        y = rnd() * H,
        r = rnd() ** 4 * 1.16 + 0.12
      disk(x, y, r, i % 4 ? '#ffffff88' : '#7adfff')
      if (r > 1.22) {
        line(
          [
            [x - 3, y],
            [x + 3, y],
          ],
          '#d8f5ff',
          0.4,
        )
        line(
          [
            [x, y - 3],
            [x, y + 3],
          ],
          '#d8f5ff',
          0.4,
        )
      }
    }
    for (let x = -430; x < 870; x += 50)
      line(
        [
          [198, 364],
          [x, 624],
        ],
        '#449cf34a',
        0.85,
      )
    for (let i = 0; i < 13; i++)
      line(
        [
          [0, 365 + i * i * 1.78],
          [396, 365 + i * i * 1.78],
        ],
        '#517bee50',
        0.8,
      )
    for (let j = 0; j < 3; j++) {
      ctx.beginPath()
      ctx.ellipse(198, 329, 157 - j * 6, 54 - j * 4, -0.34, 0, tau)
      ctx.strokeStyle = j === 0 ? '#fc8b3c' : '#4adbff8c'
      ctx.lineWidth = j === 0 ? 2 : 1
      ctx.stroke()
    }
    glow(198, 331, 99, '#fe834077')
    disk(
      198,
      331,
      57,
      grad(166, 279, 229, 391, '#ffda72', '#fc7d28', '#ab2854', '#542348', '#1e124a'),
      '#ffedb1',
    )
    ctx.save()
    ctx.beginPath()
    ctx.arc(198, 331, 56.5, 0, tau)
    ctx.clip()
    for (let i = 0; i < 80; i++)
      line(
        [
          [118, 290 + i * 1.6],
          [272, 242 + i * 1.6],
        ],
        i % 2 ? '#ffdf9044' : '#8b223755',
        rnd() * 3,
      )
    ctx.restore()
    ctx.save()
    ctx.translate(198, 330)
    ctx.rotate(-0.093)
    for (let i = 6; i > 0; i--) print('ÓRBITA', 0, i, 45, i === 6 ? '#020617' : '#00548c', 'Arial', true)
    print('ÓRBITA', 0, 0, 45, grad(0, -22, 0, 15, '#fff', '#befbff', '#73edff', '#eaffff'), 'Arial', true)
    line(
      [
        [-62, 23],
        [60, 23],
        [53, 43],
        [-69, 43],
      ],
      '#051435',
      1,
      true,
    )
    print('2  0  0  0', -3, 34, 19, '#ffc464', 'Arial', true)
    ctx.restore()
    const craft: Point[] = [
      [198, 404],
      [210, 439],
      [239, 468],
      [209, 460],
      [206, 470],
      [190, 470],
      [187, 460],
      [157, 468],
      [186, 439],
    ]
    glow(198, 471, 38, '#00d8ffba')
    line(
      [
        [191, 469],
        [198, 497],
        [205, 469],
      ],
      '#83edff',
      1,
      true,
    )
    line(craft, '#081328', 5)
    line(craft, grad(157, 440, 239, 440, '#8fbeea', '#ddebee', '#4465a4', '#bbebfc', '#5477aa'), 1, true)
    line(
      [
        [198, 412],
        [205, 445],
        [198, 466],
        [191, 445],
      ],
      '#153365',
      1,
      true,
    )
    line(
      [
        [198, 424],
        [202, 440],
        [194, 440],
      ],
      '#7ffaff',
      1,
      true,
    )
    for (const side of [-1, 1])
      line(
        [
          [198 + side * 14, 445],
          [198 + side * 28, 460],
          [198 + side * 10, 456],
        ],
        '#ff742f',
        1,
        true,
      )
    ctx.fillStyle = grad(383, 0, 431, 0, '#061325', '#192849', '#071325')
    ctx.fillRect(383, 150, 48, 463)
    ctx.fillStyle = '#050d1b'
    ctx.fillRect(0, 578, 380, 46)
    for (const side of [0, 1]) {
      const f = (x: number) => (side ? 396 - x : x)
      const map = (pts: Point[]) => pts.map(([x, y]) => [f(x), y] as Point)
      line(
        map([
          [0, 438],
          [17, 445],
          [109, 518],
          [143, 585],
          [0, 585],
        ]),
        grad(0, 470, 0, 585, '#204376', '#0a1a3f'),
        1,
        true,
      )
      for (let i = 0; i < 5; i++) {
        const x = 30 + i * 12
        line(
          map([
            [x, 511 + i * 9],
            [x + 6, 515 + i * 9],
            [x, 543 + i * 6],
            [x - 6, 539 + i * 6],
          ]),
          '#ef7622',
          1,
          true,
        )
      }
      rail(
        map([
          [17, 148],
          [17, 446],
          [105, 515],
        ]),
        5,
        '#5be6f8',
        0.36,
      )
      rail(
        map([
          [75, 107],
          [59, 133],
          [55, 170],
          [60, 250],
        ]),
        4.4,
        '#ff922b',
        0.54,
      )
      rail(
        map([
          [99, 262],
          [75, 301],
        ]),
        4.5,
        '#76ebf8',
        0.8,
        180,
      )
      const tri = map([
        [66, 397],
        [67, 451],
        [124, 481],
        [66, 397],
      ])
      line(tri, grad(0, 407, 0, 487, '#ffb637', '#de4430', '#ac174b'), 1, true)
      rail(tri, 4.2, '#ff9a33', 0.65)
      walls[walls.length - 1].kick = 215
      line(
        map([
          [75, 423],
          [75, 445],
          [99, 459],
        ]),
        '#ffe869',
        2,
      )
      rail(
        map([
          [48, 389],
          [48, 430],
        ]),
        3.8,
        '#d7f8ff',
        0.42,
      )
      for (let i = 0; i < 3; i++) {
        const y = 170 + i * 28
        line(
          map([
            [30, y - 5],
            [38, y + 3],
            [46, y - 5],
          ]),
          '#6efafe',
          2.5,
        )
      }
      for (let y = 170; y < 433; y += 26) disk(f(7), y, 2.4, '#52eaff')
    }
    rail(
      [...arc(150, 148, 133, Math.PI), ...arc(297, 148, 133, Math.PI * 1.5), [430, 609]],
      5.2,
      '#fff1bc',
      0.14,
    )
    rail(
      [
        [379, 147],
        [379, 581],
      ],
      5,
      '#eca645',
      0.35,
    )
    rail(
      [
        [17, 265],
        [28, 290],
        [17, 311],
      ],
      3.4,
      '#fbb248',
      0.69,
      145,
    )
    rail(
      [
        [379, 265],
        [368, 290],
        [379, 311],
      ],
      3.4,
      '#fbb248',
      0.69,
      145,
    )
    for (const x of [139, 257])
      rail(
        [
          [x, 63],
          [x, 110],
        ],
        4,
      )
    rail(
      [
        [198, 44],
        [198, 70],
      ],
      3.7,
      '#ff8d34',
    )
    ctx.setLineDash([4, 4])
    line(
      [
        [385, 152],
        [423, 152],
      ],
      '#b1faff',
      1.7,
    )
    ctx.setLineDash([])
    for (let i = 0; i < 4; i++) {
      const y = 257 + i * 28
      line(
        [
          [397, y + 7],
          [406, y],
          [415, y + 7],
        ],
        '#689fce',
        2,
      )
    }
    ctx.save()
    ctx.translate(406, 415)
    ctx.rotate(-Math.PI / 2)
    print('L A N Z A M I E N T O', 0, 0, 10, '#95b4d4')
    ctx.restore()
    ctx.fillStyle = grad(0, 580, 0, 620, '#1a3453', '#080f23', '#0c223b')
    ctx.fillRect(21, 584, 353, 33)
    line(
      [
        [21, 584],
        [373, 584],
      ],
      '#537eb6',
    )
    for (let i = 0; i < 6; i++) {
      line(
        [
          [38 + i * 9, 592],
          [31 + i * 9, 609],
        ],
        '#000b',
        3.6,
      )
      line(
        [
          [351 - i * 9, 592],
          [358 - i * 9, 609],
        ],
        '#000b',
        3.6,
      )
    }
  }

  function render() {
    ctx.drawImage(bg, 0, 0, W, H)
    const ready = state === 'launch'
    for (const target of missionTargets) {
      const on = !!(missionMask & (1 << target.index))
      if (target.lit > 0) glow(target.x, target.y, 25, '#d588ff91')
      disk(target.x, target.y, 10.5, '#100a2b', on ? '#ffd46e' : '#ab74f0', 2)
      line([[target.x - 6, target.y], [target.x, target.y - 8], [target.x + 6, target.y], [target.x, target.y + 8]], on ? '#fff2a3' : '#dd91ff', 1, true)
    }
    for (const s of stars) {
      if (s.on) glow(s.x, s.y, 27, '#ffc14bba')
      disk(s.x, s.y, 14, '#010b22', s.on ? '#fff295' : '#478caf', 2)
      star(s.x, s.y, 10, s.on ? '#fff676' : '#edb75d')
    }
    for (const p of lights) if (p.lit > 0) glow(p.x, p.y, 40, '#74ffff')
    for (let i = 0; i < 17; i++)
      disk(
        64 + i * 16.7,
        92 - Math.sin((i / 16) * Math.PI) * 61,
        2.2,
        boost > 0 || Math.floor(elapsed * 8) % 17 === i ? '#ffffbd' : '#2eaccb',
      )
    for (const { x, y, r, lit } of bumpers) {
      const big = r > 20,
        hot = lit > 0,
        main = big ? '#ff7528' : '#53eeff'
      disk(x, y + 6, r + 4, '#010514a0')
      if (hot) glow(x, y, r * 2.6, main)
      disk(x, y, r + 1, grad(x, y - r, x, y + r, '#e9fdff', '#487799', '#0b1734', '#86b4cc'), '#0c1c2a', 2)
      disk(x, y, r - 3, '#10274c', '#010716', 2)
      disk(
        x,
        y,
        r - 6,
        grad(x, y - r, x, y + r, '#fffbd6', main, hot ? '#fff291' : big ? '#9f1c0a' : '#152385'),
        hot ? '#fff' : '#081324',
        1.7,
      )
      for (let j = 0; j < (big ? 10 : 6); j++) {
        const a = (j * tau) / (big ? 10 : 6) + elapsed * 0.45
        disk(x + Math.cos(a) * (r - 2), y + Math.sin(a) * (r - 2), 1.05, hot ? '#fff' : main)
      }
      if (big) {
        disk(x, y, 12.5, hot ? '#ffd248' : '#581832', '#ffd77b')
        print(boost ? '500' : '250', x, y + 0.7, 10.5, hot ? '#7b2511' : '#fff5bc')
      } else star(x, y, 7, '#fff')
      ctx.beginPath()
      ctx.arc(x, y, r - 8, -2.5, -0.9)
      ctx.strokeStyle = '#ffffffb8'
      ctx.lineWidth = 1.8
      ctx.stroke()
    }
    const sy = 534 + (ready ? charge * 27 : 0)
    for (let i = 0; i < 9; i++) {
      const y = sy + ((602 - sy) * i) / 9
      line(
        [
          [393, y],
          [419, y + 5],
        ],
        '#061122',
        5,
      )
      line(
        [
          [393, y],
          [419, y + 5],
        ],
        '#9bb2c9',
        3,
      )
      line(
        [
          [394, y - 1],
          [404, y + 1],
        ],
        '#e3f5ff',
        1.2,
      )
    }
    line(
      [
        [394, sy],
        [418, sy],
      ],
      '#081528',
      11,
    )
    line(
      [
        [394, sy],
        [418, sy],
      ],
      '#ed5530',
      7,
    )
    line(
      [
        [395, sy - 2],
        [417, sy - 2],
      ],
      '#fff780',
      1,
    )
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i < charge * 10 ? (i > 7 ? '#ff5f32' : '#96fa57') : '#234272'
      ctx.fillRect(387, 492 - i * 14, 6, 9)
    }
    if (ready)
      line(
        [
          [399, 496],
          [407, 486],
          [415, 496],
        ],
        '#8dfeff',
        2.6,
      )
    for (const p of paddles) {
      ctx.save()
      ctx.translate(p.x, 518)
      ctx.scale(p.dir, 1)
      ctx.rotate(p.theta)
      const shape = (dy: number, ink: Ink, r: number) => {
        ctx.fillStyle = ink
        ctx.beginPath()
        ctx.arc(0, dy, r + 3, Math.PI / 2, Math.PI * 1.5)
        ctx.arc(76, dy, r, -Math.PI / 2, Math.PI / 2)
        ctx.closePath()
        ctx.fill()
      }
      shape(5, '#030512aa', 9)
      shape(0, '#071126', 9)
      shape(0, '#ff6920', 7.5)
      shape(-1, grad(0, -6, 0, 6, '#ffffff', '#bee9fd', '#7487bb'), 5.2)
      line(
        [
          [15, -2],
          [65, -2],
        ],
        '#ec681f',
        1.6,
      )
      rivet(0, 0, 6)
      ctx.restore()
    }
    const msg =
      tilted ? 'TILT' : state === 'over'
        ? 'FIN DE PARTIDA'
        : state === 'lost'
          ? 'BOLA PERDIDA'
          : ready
            ? charge
              ? 'SOLTÁ PARA LANZAR'
              : 'MANTENÉ ESPACIO'
            : boost > 0
              ? '×2   ·   ' + Math.ceil(boost) + ' S'
              : hit > 0
                ? '¡IMPACTO!'
                : 'ÓRBITA  2000'
    print(msg, 198, 600, ready ? 13.5 : 15, boost > 0 ? '#ffbd42' : '#7df9fc', 'monospace')
    if (state === 'play' || ready) {
      for (let i = 0; i < trail.length; i++) disk(...trail[i], (R * i) / 10, `rgba(94,228,255,${0.03 * i})`)
      const x = ball.x,
        y = ball.y
      disk(x + 2, y + 4, R + 1.3, '#010318ae')
      const chrome = ctx.createRadialGradient(x - 3, y - 3, 0.1, x, y, R)
      ;['#fff', '#deffff', '#6492ae', '#f9ffff', '#304567', '#050918', '#c3efff'].forEach((c, i) =>
        chrome.addColorStop(i / 6, c),
      )
      disk(x, y, R, chrome, '#d3ffff', 0.65)
      disk(x - 2.3, y - 3.4, 1.95, '#fff')
    }
    for (const s of sparks) {
      ctx.globalAlpha = Math.min(1, s.time * 6)
      line(
        [
          [s.x, s.y],
          [s.x + s.vx * 0.028, s.y + s.vy * 0.028],
        ],
        s.color,
        1.65,
      )
    }
    for (const s of scores) {
      ctx.globalAlpha = Math.min(1, s.time * 6)
      print('+' + s.v, s.x, s.y + 1.7, 15, '#021123')
      print('+' + s.v, s.x, s.y, 15, '#fff998')
    }
    ctx.globalAlpha = 1
    if (paused || state === 'over' || state === 'lost') {
      ctx.fillStyle = '#02091fbd'
      ctx.fillRect(0, 0, W, H)
      ctx.fillStyle = '#0b1a36'
      ctx.fillRect(48, 246, 348, 118)
      ctx.strokeStyle = '#7decff'
      ctx.lineWidth = 2
      ctx.strokeRect(48, 246, 348, 118)
      print(
        paused ? 'PAUSA' : state === 'lost' ? 'BOLA PERDIDA' : 'FIN DE PARTIDA',
        W / 2,
        272,
        23,
        '#fff',
        'Arial',
        true,
      )
      print(digits(total) + ' PTS', W / 2, 307, 22, '#ffb638', 'monospace')
      print(
        paused
          ? 'Tocá Pausa o pulsá P para seguir'
          : state === 'lost'
            ? 'Preparando la próxima bola…'
            : 'Tocá el tablero o pulsá espacio',
        W / 2,
        342,
        13,
        '#8defef',
      )
    }
  }
  function reward(points: number, x: number, y: number, color = '#ffe4a4') {
    const v = boost > 0 ? points * 2 : points
    total += v
    if (total > best) {
      best = total
      save('best', best)
    }
    meters()
    scores.push({ x: Math.min(357, Math.max(44, x)), y: y - 20, v, time: 0.65 })
    for (let i = 0; i < 11; i++) {
      const a = (i * tau) / 11,
        s = 60 + Math.random() * 130
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        time: 0.14 + Math.random() * 0.17,
        color,
      })
    }
  }
  function resetBall() {
    state = 'launch'
    charge = 0
    lost = 0
    slow = 0
    tiltMeter = 0
    tilted = false
    Object.assign(ball, { x: 406, y: 522, vx: 0, vy: 0 })
    label.textContent = 'Lanzar'
    clearInput()
    for (const p of paddles) {
      p.omega = 0
      p.theta = 0.43
    }
    trail.length = 0
    meters()
  }
  function restart() {
    paused = false
    current = 1
    total = 0
    boost = 0
    hit = 0
    missionMask = rank = 0
    tiltMeter = 0
    tilted = false
    skillShot = false
    launchElapsed = 0
    lastNudge = -10
    missionTargets.forEach(target => target.lit = 0)
    stars.forEach((s) => (s.on = false))
    sparks.length = scores.length = 0
    resetBall()
    syncMenu()
    tone(275, 950, 0.17)
  }
  function shoot() {
    if (state !== 'launch' || paused) return
    state = 'play'
    ball.y = 522
    ball.vx = -2 + Math.random() * 4
    ball.vy = -945 - 385 * charge
    charge = 0
    launchElapsed = 0
    skillShot = false
    label.textContent = 'En juego'
    tone(100, 530, 0.22, 'triangle', 0.13)
    tone(71, 39, 0.12, 'sine', 0.11)
  }
  // Impulso normal relativo al movimiento de la superficie, incluidas las paletas.
  function collide(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    r: number,
    bounce: number,
    kick = 0,
    omega = 0,
  ) {
    const dx = bx - ax,
      dy = by - ay,
      len2 = dx * dx + dy * dy
    const t = len2 ? Math.min(1, Math.max(0, ((ball.x - ax) * dx + (ball.y - ay) * dy) / len2)) : 0
    const px = ax + dx * t,
      py = ay + dy * t
    const sx = ball.x - px,
      sy = ball.y - py,
      dist2 = sx * sx + sy * sy
    if (dist2 >= (r + R) * (r + R)) return 0
    const d = Math.sqrt(dist2) || 0.00001,
      nx = sx / d,
      ny = sy / d,
      push = r + R - d + 0.015
    ball.x += nx * push
    ball.y += ny * push
    const speed = -((ball.vx + omega * (py - ay)) * nx + (ball.vy - omega * (px - ax)) * ny)
    if (speed <= 0) return 0
    const impulse = (1 + bounce) * speed + kick
    ball.vx += nx * impulse
    ball.vy += ny * impulse
    return speed
  }
  let frameCounter = 0
  function step(dt: number) {
    elapsed += dt
    hit = Math.max(0, hit - dt)
    boost = Math.max(0, boost - dt)
    tiltMeter = Math.max(0, tiltMeter - dt * 0.30)
    for (const target of missionTargets) target.lit = Math.max(0, target.lit - dt)
    for (const b of bumpers) b.lit = Math.max(0, b.lit - dt)
    for (const p of lights) p.lit = Math.max(0, p.lit - dt)
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i]
      p.time -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy += 215 * dt
      if (p.time <= 0) sparks.splice(i, 1)
    }
    for (let i = scores.length - 1; i >= 0; i--) {
      const p = scores[i]
      p.time -= dt
      p.y -= 55 * dt
      if (p.time <= 0) scores.splice(i, 1)
    }
    const down = Array.from(held.values())
    for (const p of paddles) {
      const on = !tilted && down.includes(p.dir === 1 ? 'left' : 'right')
      const diff = (on ? -0.56 : 0.43) - p.theta
      p.omega = Math.sign(diff) * Math.min(Math.abs(diff) / dt, on ? 14.8 : 10)
      p.theta += p.omega * dt
    }
    if (state === 'launch') {
      if (down.includes('charge')) charge = Math.min(1, charge + dt * 1.16)
      ball.y = 522 + charge * 27
      return
    }
    if (state === 'lost') {
      lost -= dt
      if (lost <= 0) {
        current++
        resetBall()
      }
      return
    }
    if (state !== 'play') return
    launchElapsed += dt
    const previousY = ball.y
    ball.vx *= 1 - 0.065 * dt
    ball.vy = ball.vy * (1 - 0.065 * dt) + 755 * dt
    ball.x += ball.vx * dt
    ball.y += ball.vy * dt
    if (++frameCounter % 4 === 0) {
      trail.push([ball.x, ball.y])
      if (trail.length > 8) trail.shift()
    }
    if (ball.x > 381 && previousY < 152 && ball.y >= 152) {
      if (!skillShot && launchElapsed < 2.7) {
        skillShot = true
        reward(750, 338, 152, '#ffdc74')
        tone(660, 1160, 0.14)
      }
      ball.y = 149
      ball.vy = -Math.abs(ball.vy) * 0.58 - 130
      ball.vx = -195
    }
    for (const w of walls) {
      const k = collide(...w.a, ...w.b, w.r, w.bounce, w.kick)
      if (k > 90 && elapsed - lastBounce > 0.075) {
        lastBounce = elapsed
        tone(w.kick ? 370 : 148, w.kick ? 665 : 68, 0.046, 'triangle', Math.min(0.087, k * 0.00016))
        if (w.kick && k > 135) reward(50, ball.x, ball.y, '#51eaff')
      }
    }
    if (!tilted) for (const p of paddles) {
      const speed = collide(
        p.x,
        518,
        p.x + 76 * p.dir * Math.cos(p.theta),
        518 + 76 * Math.sin(p.theta),
        7.8,
        0.29,
        0,
        p.omega * p.dir,
      )
      if (speed > 100 && p.omega < 0) tone(236, 98, 0.07, 'triangle')
    }
    for (const bumper of bumpers) {
      const { x, y, r } = bumper
      const speed = collide(x, y, x, y, r, 0.69, bumper.lit ? 0 : 399)
      if (speed > 0 && !bumper.lit) {
        bumper.lit = 0.16
        hit = 0.43
        const big = r > 20
        reward(big ? 250 : 100, x, y, big ? '#ff923e' : '#6efbff')
        tone(big ? 526 : 630, big ? 1030 : 1360, 0.112, 'triangle', 0.09)
        tone(1190, 768, 0.08, 'sine', 0.045, 0.052)
      }
    }
    for (const target of missionTargets) {
      if (target.lit > 0 || Math.hypot(target.x - ball.x, target.y - ball.y) > 18) continue
      target.lit = 0.55
      const next = nextMissionMask(missionMask, target.index)
      if (next.mask !== missionMask) {
        missionMask = next.mask
        reward(1000, target.x, target.y, '#d79eff')
        tone(580, 930, 0.10)
        if (next.completed) {
          rank = Math.min(rank + 1, ranks.length - 1)
          missionMask = 0
          reward(10000 * Math.max(1, rank), target.x, target.y, '#ffdb78')
          for (let i = 0; i < 3; i++) tone(590 + i * 190, 890 + i * 195, 0.19, 'triangle', 0.12, 0.11 * i)
        }
        meters()
      }
    }
    for (const s of stars) {
      if (!s.on && boost === 0 && Math.hypot(s.x - ball.x, s.y - ball.y) < 18) {
        s.on = true
        reward(300, s.x, s.y)
        tone(770, 1450, 0.14)
        if (stars.every((t) => t.on)) {
          boost = 15
          stars.forEach((t) => (t.on = false))
          for (let i = 0; i < 4; i++) tone(470 + i * 155, 590 + i * 178, 0.16, 'triangle', 0.12, 0.12 * i)
        }
      }
    }
    for (const p of lights)
      if (!p.lit && Math.abs(p.x - ball.x) < 24 && Math.abs(p.y - ball.y) < 8) {
        p.lit = 0.7
        reward(100, p.x, p.y, '#4effff')
        tone(338, 860, 0.13)
      }
    const speed = Math.hypot(ball.vx, ball.vy)
    if (speed > 1350) {
      ball.vx *= 1350 / speed
      ball.vy *= 1350 / speed
    }
    slow = speed < 35 ? slow + dt : 0
    if (slow > 0.95) {
      ball.vy = -269
      ball.vx = ball.x < 198 ? 145 : -145
      slow = 0
    }
    if (ball.y > 576 || ball.x < -15 || ball.x > W + 15 || ball.y < -15) {
      state = current >= 3 ? 'over' : 'lost'
      lost = 1.25
      boost = 0
      missionMask = 0
      label.textContent = state === 'over' ? 'Otra partida' : 'Esperá…'
      clearInput()
      tone(390, 79, 0.58, 'triangle', 0.15)
      if (state === 'over') {recordGame(total);tone(194, 51, 0.71, 'sine', 0.12, 0.3)}
    }
  }

  function syncMenu() {
    for (const [name, text, pressed] of [
      ['pause', paused ? 'Continuar' : 'Pausa', paused],
      ['sound', sound ? 'Silenciar sonidos' : 'Activar sonidos', !sound],
    ] as const) {
      const b = button(name)
      b.title = text + (name === 'pause' ? ' (P)' : '')
      b.setAttribute('aria-label', text)
      b.setAttribute('aria-pressed', String(pressed))
      b.querySelector('span')!.textContent = name === 'sound' ? (sound ? 'Sonido' : 'Silencio') : text
      b.querySelector('svg')!.innerHTML =
        name === 'sound'
          ? sound
            ? '<path d="M2 8h4l5-4v12l-5-4H2zM14 7q3 3 0 6M16 4q6 6 0 12"/>'
            : '<path d="M2 8h4l5-4v12l-5-4H2zM14 8l5 5m0-5-5 5"/>'
          : paused
            ? '<path d="M6 4l10 6-10 6z"/>'
            : '<path d="M7 4v12M13 4v12"/>'
    }
  }
  let currentMenu = ''
  const menuPopups = () => {
    for (const b of pane.querySelectorAll<HTMLElement>('[data-pb-xp-menu]')) b.setAttribute('aria-expanded', String(b.dataset.pbXpMenu === currentMenu))
    for (const b of pane.querySelectorAll<HTMLElement>('[data-pb-xp-pop]')) b.hidden = b.dataset.pbXpPop !== currentMenu
  }
  function dialog(title: string, message: string) {
    currentMenu = ''
    menuPopups()
    const modal = el<HTMLDialogElement>('.pb-xp-dialog')
    modal.querySelector('h2')!.textContent = title
    modal.querySelector('p')!.textContent = message
    if (!modal.open) modal.showModal()
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement === pane) await document.exitFullscreen()
      else await pane.requestFullscreen()
    } catch { dialog('Pantalla completa', 'Tu navegador no permite pantalla completa en esta ventana.') }
  }
  pane.addEventListener('click', e => {
    const target = e.target as HTMLElement
    const menu = target.closest<HTMLElement>('[data-pb-xp-menu]')
    if (menu) { currentMenu = currentMenu === menu.dataset.pbXpMenu ? '' : menu.dataset.pbXpMenu || ''; menuPopups(); return }
    const b = target.closest<HTMLElement>('[data-pb-xp]')
    const act = b?.dataset.pbXp
    if (!act) { if (currentMenu) { currentMenu = ''; menuPopups() }; return }
    currentMenu = ''
    menuPopups()
    if (act === 'new') { wake(); restart() }
    else if (act === 'pause') pause()
    else if (act === 'sound') button('sound').click()
    else if (act === 'fullscreen') void fullscreen()
    else if (act === 'records') dialog('Mejores puntuaciones', records.length ? records.map((n,i)=>`${i+1}. ${digits(n)}`).join('\n') : 'Todavía no hay partidas completas.')
    else if (act === 'controls') dialog('Controles clásicos', 'Espacio: mantené y soltá para lanzar. Z y /: paletas. X y .: golpe lateral. ↑: golpe inferior. Tres golpes seguidos producen TILT y bloquean las paletas hasta perder la bola. F2: nueva partida. F3: pausa. F4: pantalla completa. F8: controles.')
    else if (act === 'help') dialog('Pinball · Órbita 2000', 'Mantené Espacio y soltá para lanzar. Evitá perder las tres bolas. Golpeá los tres objetivos violetas para completar misiones, conseguir bonificaciones y ascender de rango. Encendé las estrellas para duplicar puntos durante 15 segundos.')
    else if (act === 'about') dialog('Órbita 2000', 'Mesa original inspirada en los juegos de pinball incluidos con Windows XP. No contiene gráficos ni sonidos de 3D Pinball: Space Cadet.')
    else if (act === 'ok') el<HTMLDialogElement>('.pb-xp-dialog').close()
  }, opt)
  const isActive = () =>
    !!pane.closest('.win')?.classList.contains('active') &&
    !document.hidden &&
    !document.querySelector('dialog[open]')
  function clearInput() {
    held.clear()
    charge = 0
    for (const b of pane.querySelectorAll('.pb-down')) b.classList.remove('pb-down')
  }
  function pause() {
    if (state === 'over') return
    paused = !paused
    clearInput()
    syncMenu()
  }
  function press(key: string, action: string) {
    if (held.has(key) || paused || state === 'lost') return
    wake()
    if (state === 'over') restart()
    held.set(key, action)
    button(action).classList.add('pb-down')
    if (action !== 'charge') tone(165, 60, 0.07, 'triangle', 0.1)
  }
  function nudge(direction: 'left' | 'right' | 'up') {
    if (paused || state !== 'play' || tilted) return
    const decision = pinballNudge(tiltMeter, elapsed - lastNudge)
    if (!decision.allowed) return
    lastNudge = elapsed
    tiltMeter = decision.meter
    if (decision.tilt) {
      tilted = true
      clearInput()
      meters()
      tone(175, 66, 0.50, 'triangle', 0.18)
      return
    }
    // Golpes laterales limitados; no permiten jugar sin las paletas.
    ball.vx += direction === 'left' ? -90 : direction === 'right' ? 90 : 0
    ball.vy += direction === 'up' ? -100 : -32
    tone(100, 56, 0.07, 'triangle', 0.055)
  }
  function release(key: string, fire = true) {
    const a = held.get(key)
    if (!a) return
    held.delete(key)
    if (Array.from(held.values()).includes(a)) return
    button(a).classList.remove('pb-down')
    if (a === 'charge') {
      if (fire && isActive()) shoot()
      else charge = 0
    }
  }
  button('new').addEventListener(
    'click',
    () => {
      wake()
      restart()
    },
    opt,
  )
  button('pause').addEventListener('click', pause, opt)
  button('sound').addEventListener(
    'click',
    () => {
      sound = !sound
      save('mute', sound ? 0 : 1)
      syncMenu()
      if (sound) {
        wake()
        tone(540, 810, 0.11)
      } else void audio?.suspend().catch(() => {})
    },
    opt,
  )
  const controls: Record<string, string> = {
    ArrowLeft: 'left',
    ArrowRight: 'right',
    Space: 'charge',
    KeyZ: 'left',
    Slash: 'right',
  }
  const bumps: Record<string, 'left' | 'right' | 'up'> = {
    KeyX: 'left', Period: 'right', ArrowUp: 'up',
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (
        !isActive() ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return
      if (!controls[e.code] && !bumps[e.code] && !['KeyP', 'F2', 'F3', 'F4', 'F8'].includes(e.code)) return
      e.preventDefault()
      if (!e.repeat) {
        if (e.code === 'KeyP' || e.code === 'F3') pause()
        else if (e.code === 'F2') { wake(); restart() }
        else if (e.code === 'F4') void fullscreen()
        else if (e.code === 'F8') dialog('Controles', 'Espacio: lanzar. Z y /: paletas. X, . y ↑: golpes de mesa; 3 golpes seguidos activan TILT. F2: partida nueva. F3: pausa. F4: pantalla completa.')
        else if (bumps[e.code]) nudge(bumps[e.code])
        else press(e.code, controls[e.code])
      }
    },
    opt,
  )
  window.addEventListener('keyup', (e) => release(e.code), opt)
  window.addEventListener('blur', clearInput, opt)
  button('nudge-left').addEventListener('click', () => nudge('left'), opt)
  button('nudge-right').addEventListener('click', () => nudge('right'), opt)
  for (const node of [button('left'), button('charge'), button('right'), canvas] as HTMLElement[]) {
    node.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button !== 0) return
        e.preventDefault()
        const box = node.getBoundingClientRect()
        const action =
          node.dataset.pb ||
          (state === 'launch' || state === 'over'
            ? 'charge'
            : e.clientX < box.left + box.width / 2
              ? 'left'
              : 'right')
        node.setPointerCapture(e.pointerId)
        press('pointer' + e.pointerId, action)
      },
      opt,
    )
    node.addEventListener('pointerup', (e) => release('pointer' + e.pointerId), opt)
    node.addEventListener('pointercancel', (e) => release('pointer' + e.pointerId, false), opt)
    node.addEventListener('lostpointercapture', (e) => release('pointer' + e.pointerId, false), opt)
  }
  const fixed = 1 / 240
  let frame = 0,
    last = performance.now(),
    acc = 0
  function tick(t: number) {
    const running = isActive()
    const dt = Math.min(0.055, (t - last) / 1000)
    last = t
    if (!running && active) clearInput()
    if (running) {
      if (!paused) {
        acc += Math.max(0, dt)
        while (acc >= fixed) {
          step(fixed)
          acc -= fixed
        }
      }
      render()
    }
    active = running
    frame = requestAnimationFrame(tick)
  }
  drawBase()
  ctx = screen
  syncMenu()
  resetBall()
  render()
  frame = requestAnimationFrame(tick)
  return () => {
    cancelAnimationFrame(frame)
    controller.abort()
    releaseLevel?.()
    if (audio) void audio.close().catch(() => {})
    if (document.fullscreenElement === pane) void document.exitFullscreen().catch(() => {})
    pane.classList.remove('orbita')
    pane.replaceChildren()
  }
}
