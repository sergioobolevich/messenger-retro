'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
let loader
async function imports(){return loader??=import('../app/ui/js/historical-75.js')}
function commands(items){return items.filter(([c])=>c).map(([c])=>c)}
test('Herramientas de MSN 7.5 conserva el orden documentado en 2005',async()=>{
  const {tools75}=await imports()
  assert.deepEqual(commands(tools75({signed:true,onTop:false})),[
    'alwaysTop','myEmoticons','wallManager','avatar','myWinks','alertsHistory','msnDirect',
    'audioVideoSetup','webcamSettings','billingInfo','options'])
})
test('La casilla Siempre visible refleja el estado sin alterar los demás comandos',async()=>{
  const {tools75}=await imports()
  const before=tools75({signed:true,onTop:false}),after=tools75({signed:true,onTop:true})
  assert.equal(before[0][1],'Siempre visible')
  assert.equal(after[0][1],'✓  Siempre visible')
  assert.deepEqual(commands(before),commands(after))
})
test('Sin sesión no muestra imagen, fondos, guiños, alertas ni ajustes de dispositivos',async()=>{
  const {tools75}=await imports()
  assert.deepEqual(commands(tools75({signed:false,onTop:false})),['alwaysTop','options'])
})
test('Las simulaciones sólo se ofrecen en Ayuda, no en el menú histórico',async()=>{
  const {tools75,developerTools}=await imports()
  assert.ok(!commands(tools75({signed:true,onTop:false})).some(x=>['simulate','buzz','connected'].includes(x)))
  assert.deepEqual(commands(developerTools({signed:true,showPresenceDemo:true})),['simulate','buzz','connected'])
  assert.deepEqual(commands(developerTools({signed:true,showPresenceDemo:false})),['simulate','buzz'])
  assert.deepEqual(developerTools({signed:false,showPresenceDemo:true}),[])
})

test('Doble clic en Voz o Vídeo de MSN 7.5 no vuelve a accionar la llamada',async()=>{
  const {createCallButtonGuard}=await imports()
  const guard=createCallButtonGuard(560)
  assert.equal(guard.accept('chat-A','camera',1000),true)
  assert.equal(guard.accept('chat-A','camera',1010),false)
  assert.equal(guard.accept('chat-A','camera',1290),false)
  assert.equal(guard.accept('chat-B','camera',1300),true)
  assert.equal(guard.accept('chat-A','voice',1310),true)
  assert.equal(guard.accept('chat-A','camera',1560),true)
  assert.equal(guard.accept('chat-A','camera',1590),false)
  guard.forget('chat-A')
  assert.equal(guard.accept('chat-A','camera',1595),true)
  guard.reset()
  assert.equal(guard.accept('chat-A','camera',1596),true)
})
test('El bloqueo de doble clic sólo se aplica a Voz/Vídeo, no a otros comandos',async()=>{
  const {createCallButtonGuard}=await imports()
  const guard=createCallButtonGuard()
  assert.equal(guard.accept('chat-A','send',500),true)
  assert.equal(guard.accept('chat-A','send',500),true)
  assert.equal(guard.accept('', 'camera',500),false)
  assert.equal(guard.accept('chat-A','camera',NaN),false)
  assert.equal(guard.accept('chat-A','camera',500),true)
  assert.equal(guard.accept('chat-A','camera',499),true) // cambio de reloj de sistema
})

test('El botón Agregar contacto se mueve arriba exactamente desde MSN 7.5',async()=>{
  const {msnAddContactPlacement}=await import('../app/ui/js/editions.js')
  for(let index=0;index<10;index++)assert.equal(msnAddContactPlacement(index),'bottom')
  for(let index=10;index<17;index++)assert.equal(msnAddContactPlacement(index),'top')
})
