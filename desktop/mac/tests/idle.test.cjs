'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {idlePresence}=require('../app/idle.cjs')
function harness(){
  const sent=[]
  let seconds=0, timer=null, reads=0
  const control=idlePresence(()=>{reads++; if(seconds instanceof Error)throw seconds;return seconds},
    state=>sent.push(state),fn=>{assert.equal(timer,null);timer=fn;return fn},fn=>{assert.equal(timer,fn);timer=null})
  return {
    sync:(s={})=>control.sync({signed:true,status:'online',idleMinutes:5,...s}),
    sample(n){seconds=n;timer?.()},
    stop:control.stop,sent,get reads(){return reads},get active(){return timer!==null}
  }
}
test('Ausente y regreso sólo una vez al cruzar el umbral configurado',()=>{
  const t=harness()
  t.sync()
  for(const n of [0,299,300,310,380])t.sample(n)
  assert.deepEqual(t.sent,['away'])
  t.sync({status:'away',automatic:true})
  for(const n of [500,300,0,1])t.sample(n)
  assert.deepEqual(t.sent,['away','online'])
  t.sync({idleMinutes:1});t.sample(59);t.sample(60)
  assert.deepEqual(t.sent,['away','online','away'])
  t.stop()
  assert.equal(t.active,false)
})
test('Nunca consulta la inactividad sin sesión, sin activar o con un estado manual',()=>{
  const t=harness()
  for(const s of [{signed:false},{idleMinutes:0},{idleMinutes:NaN},{idleMinutes:'5'},{idleMinutes:-1},
    ...['busy','away','brb','phone','lunch','invisible','offline'].map(status=>({status}))]){
    t.sync()
    t.sync(s)
    t.sample(610)
    assert.equal(t.active,false)
  }
  assert.equal(t.reads,0);assert.deepEqual(t.sent,[])
})
test('Si el sistema operativo no ofrece información de actividad se conserva el estado',()=>{
  const t=harness()
  t.sync({status:'away',automatic:true})
  for(const n of [new Error('no disponible'),-1,NaN,undefined])t.sample(n)
  assert.deepEqual(t.sent,[])
  t.sample(1);assert.deepEqual(t.sent,['online'])
})
