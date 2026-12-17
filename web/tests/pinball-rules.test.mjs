import test from 'node:test'
import assert from 'node:assert/strict'
import { pinballNudge, nextMissionMask, pinballRecords } from '../public/js/pinball-rules.js'

test('Órbita 2000: tres golpes dentro de la ventana activan TILT', () => {
  const a = pinballNudge(0, 1)
  assert.deepEqual(a, { allowed:true, meter:1, tilt:false })
  assert.deepEqual(pinballNudge(a.meter, 0.02), { allowed:false, meter:1, tilt:false })
  const b = pinballNudge(a.meter, 0.6)
  assert.equal(pinballNudge(b.meter, 0.6).tilt, true)
  assert.equal(pinballNudge(0, 10).tilt, false)
})
test('Órbita 2000: objetivos distintos, sin completar prematuramente', () => {
  let m = 0
  for (const i of [1, 1, 0]) {
    const r = nextMissionMask(m,i)
    assert.equal(r.completed,false)
    m=r.mask
  }
  assert.deepEqual(nextMissionMask(m,2), { mask:7, completed:true })
  assert.throws(() => nextMissionMask(5,3), RangeError)
})

test('Tabla de cinco puntuaciones limita y ordena datos inválidos',()=>{assert.deepEqual(pinballRecords([20,0,-1,'999',10,30,40,50,60,Infinity],35),[60,50,40,35,30]);assert.deepEqual(pinballRecords(null),[]);assert.deepEqual(pinballRecords([20],20),[20,20])})
