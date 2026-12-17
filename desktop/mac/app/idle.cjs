'use strict'
// The app polls only while automatic presence is in use. Never log or transmit idle duration.
const intervals = new Set([1, 5, 10, 15, 30, 60])
function idlePresence(read, publish, schedule=setInterval, unschedule=clearInterval) {
  let timer=null, limit=0, mode='', last=''
  function stop(){
    if(timer!==null)unschedule(timer)
    timer=null
    mode=last=''
    limit=0
  }
  function sample(){
    if(!mode)return
    let seconds
    try { seconds=read() } catch { return }
    if(!Number.isFinite(seconds)||seconds<0)return
    const target=seconds>=limit?'away':'online'
    if(target===mode){ last='';return }
    if(target===last)return
    last=target
    publish(target)
  }
  function sync(state){
    const {signed,status,idleMinutes,automatic}=state
    if(!signed||!intervals.has(idleMinutes)||
       !(status==='online'||(status==='away'&&automatic===true)))return stop()
    if(mode!==status||limit!==60*idleMinutes)last=''
    mode=status
    limit=60*idleMinutes
    if(timer===null){
      timer=schedule(sample,4000)
      timer.unref?.()
    }
  }
  return {sync,stop}
}
module.exports={idlePresence}
