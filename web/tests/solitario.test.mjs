import { test } from 'node:test'
import assert from 'node:assert/strict'
import { solDeal, solMove, solDraw, solCan, solFinish, solWon } from '../public/js/solitario.js'

const blank = () => ({
  piles: Array.from({ length: 13 }, () => []),
  hidden: Array(7).fill(0),
  draw: 1,
  turns: 0,
  score: 0,
})
const allCards = Array.from({ length: 52 }, (_, id) => id)
const top = (s, pile) => ({ pile, pos: s.piles[pile].length - 1 })

test('El reparto usa las 52 cartas una sola vez y deja siete columnas y 24 cartas en el mazo', () => {
  const s = solDeal()
  assert.deepEqual(
    s.piles.flat().sort((a, b) => a - b),
    allCards,
  )
  assert.deepEqual(
    s.piles.map((p) => p.length),
    [1, 2, 3, 4, 5, 6, 7, 0, 0, 0, 0, 0, 24],
  )
  assert.deepEqual(s.hidden, [0, 1, 2, 3, 4, 5, 6])
  assert.equal(s.draw, 1)
  assert.equal(solWon(s), false)
})

test('El robo de a tres respeta el orden, permite jugar solo la última y recicla el descarte', () => {
  const s = blank()
  s.draw = 3
  s.piles[12] = [3, 2, 1, 0]
  assert.equal(solDraw(s), true)
  assert.deepEqual(s.piles[11], [0, 1, 2])
  assert.equal(solCan(s, { pile: 11, pos: 0 }, 7), false)
  solDraw(s)
  assert.deepEqual(s.piles[11], [0, 1, 2, 3])
  solDraw(s)
  assert.deepEqual(s.piles[12], [3, 2, 1, 0])
  assert.deepEqual(s.piles[11], [])
  assert.equal(s.score, -10)
  assert.equal(s.turns, 3)
})

test('Una secuencia alterna se mueve entera, descubre una carta y jamás mueve una oculta', () => {
  const s = blank()
  s.piles[0] = [3, 17, 29, 15] // oculta, cinco rojo, cuatro negro, tres rojo
  s.hidden[0] = 1
  s.piles[1] = [5]
  s.piles[2] = [18]
  const saved = structuredClone(s)
  assert.equal(solMove(s, { pile: 0, pos: 0 }, 1), false)
  assert.equal(solMove(s, { pile: 0, pos: 1 }, 2), false)
  assert.equal(solMove(s, { pile: 0, pos: 1 }, 3), false)
  assert.deepEqual(s, saved)
  assert.equal(solMove(s, { pile: 0, pos: 1 }, 1), true)
  assert.deepEqual(s.piles[1], [5, 17, 29, 15])
  assert.equal(s.hidden[0], 0)
  assert.equal(s.score, 5)
})

test('Las columnas vacías aceptan reyes y las bases suben desde el as sin mezclar palos', () => {
  const s = blank()
  s.piles[12] = [1, 0, 12]
  solDraw(s)
  assert.equal(solMove(s, top(s, 11), 0), true)
  assert.equal(s.score, 5)
  solDraw(s)
  assert.equal(solMove(s, top(s, 11), 8), false)
  assert.equal(solMove(s, top(s, 11), 7), true)
  solDraw(s)
  assert.equal(solMove(s, top(s, 11), 7), true)
  assert.equal(s.score, 25)
  assert.deepEqual(s.piles[7], [0, 1])
  s.piles[1] = [15]
  assert.equal(solMove(s, top(s, 7), 1), true)
  assert.equal(s.score, 10)
})

test('La finalización automática solo ejecuta jugadas legales y permite deshacer la victoria', () => {
  const s = blank()
  for (let i = 0; i < 4; i++) {
    const suit = allCards.slice(i * 13, i * 13 + 13)
    s.piles[i + 7] = suit.slice(0, 11)
    s.piles[i] = suit.slice(11).reverse()
  }
  const before = structuredClone(s)
  const result = solFinish(s)
  assert.ok(result)
  assert.equal(solWon(result), true)
  assert.equal(result.score, 80)
  assert.equal(result.turns, 8)
  assert.deepEqual(s, before)
  s.piles[0].reverse()
  assert.equal(solFinish(s), null)
  assert.equal(solWon(s), false)
})

test('No se pierden cartas al encadenar robos y movimientos en los dos modos', () => {
  for (const draw of [1, 3]) {
    let seed = 42
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const s = solDeal(draw, random)
    for (let turn = 0; turn < 125; turn++) {
      const choices = []
      for (let pile = 0; pile < 12; pile++) {
        for (let pos = 0; pos < s.piles[pile].length; pos++) {
          for (let to = 0; to < 11; to++) {
            if (solCan(s, { pile, pos }, to)) choices.push([{ pile, pos }, to])
          }
        }
      }
      if (choices.length && random() > 0.3) solMove(s, ...choices[Math.floor(random() * choices.length)])
      else solDraw(s)
      assert.deepEqual(
        s.piles.flat().sort((a, b) => a - b),
        allCards,
      )
      assert.ok(s.hidden.every((n, i) => n >= 0 && (n === 0 || n < s.piles[i].length)))
      assert.ok(s.piles.slice(7, 11).every((stack, i) => stack.every((id, j) => id === 13 * i + j)))
    }
  }
})
