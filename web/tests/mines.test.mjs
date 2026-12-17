import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mineBoard, nextMineMark, validMineSettings } from '../public/js/mines.js'

for (const [width, height, count] of [
  [9, 9, 10],
  [16, 16, 40],
  [30, 16, 99],
]) {
  test('Buscaminas ' + width + '×' + height + ' · primera casilla despejada y pistas consistentes', () => {
    let seed = 46
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (const first of [
      0,
      width - 1,
      width * (height - 1),
      width * height - 1,
      Math.floor(height / 2) * width + Math.floor(width / 2),
    ]) {
      const { cells, near } = mineBoard(width, height, count, first, random)
      assert.equal(cells.filter((v) => v < 0).length, count)
      assert.equal(cells[first], 0)
      for (const [i, v] of cells.entries()) {
        const x = i % width,
          y = Math.floor(i / width)
        const neighbours = near(i)
        assert.equal(
          neighbours.length,
          (x === 0 || x === width - 1 ? 2 : 3) * (y === 0 || y === height - 1 ? 2 : 3) - 1,
        )
        assert.equal(new Set(neighbours).size, neighbours.length)
        assert.ok(
          neighbours.every(
            (n) =>
              n >= 0 &&
              n < cells.length &&
              n !== i &&
              Math.abs((n % width) - x) <= 1 &&
              Math.abs(Math.floor(n / width) - y) <= 1,
          ),
        )
        if (v >= 0) assert.equal(v, neighbours.filter((n) => cells[n] === -1).length)
      }
    }
  })
}
test('Buscaminas · rechaza campos que no permiten un inicio seguro', () => {
  assert.throws(() => mineBoard(3, 3, 1, 4), /Demasiadas/)
})

test('Buscaminas XP permite alternar bandera, interrogación y vacío', () => {
  assert.equal(nextMineMark('none'), 'flag')
  assert.equal(nextMineMark('flag'), 'question')
  assert.equal(nextMineMark('question'), 'none')
  assert.equal(nextMineMark('flag', false), 'none')
  assert.equal(nextMineMark('none', false), 'flag')
})

test('Campo personalizado mantiene espacio seguro y dimensiones XP',()=>{assert.equal(validMineSettings(30,24,711),true);assert.equal(validMineSettings(9,9,73),false);assert.equal(validMineSettings(9,9,72),true);for(const a of [[8,9,10],[9,25,10],[31,9,10],[9,9,9],[NaN,9,10],[9.5,9,10]])assert.equal(validMineSettings(...a),false)})
