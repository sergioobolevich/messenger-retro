import test from 'node:test'
import assert from 'node:assert/strict'
import { tools75, createCallButtonGuard } from '../public/js/historical-75.js'

test('MSN 7.5: menú real separado de herramientas de prueba', () => {
  const menu = tools75({ signed:true, onTop:false })
  const keys = menu.map(x=>x[0]).filter(Boolean)
  assert.deepEqual(keys, ['alwaysTop','myEmoticons','wallManager','avatar','myWinks',
    'alertsHistory','msnDirect','audioVideoSetup','webcamSettings','billingInfo','options'])
  assert.ok(!keys.includes('simulate'))
  assert.match(tools75({signed:true,onTop:true})[0][1], /^✓/)
  assert.deepEqual(tools75({signed:false,onTop:false}).filter(x=>x[0]).map(x=>x[0]), ['alwaysTop','options'])
})
test('MSN 7.5: protección ante doble pulsación Voz/Vídeo por chat', () => {
  const calls=createCallButtonGuard()
  assert.equal(calls.accept('A','camera',0),true)
  assert.equal(calls.accept('A','camera',220),false)
  assert.equal(calls.accept('B','camera',220),true)
  assert.equal(calls.accept('A','voice',220),true)
  assert.equal(calls.accept('A','camera',561),true)
})
