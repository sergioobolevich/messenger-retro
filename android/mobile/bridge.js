// Puerto privado del documento local. El código del chat no recibe un objeto Java.
(() => {
  'use strict'
  let channel, pending, saving=false
  window.addEventListener('message',e=>{
    if (channel || e.data!=='retro:android:1' || e.ports.length!==1) return
    if (location.origin!==window.msnDeploymentOrigin)return
    channel=e.ports[0]
    send({event:'language',value:document.documentElement.dataset.uiLanguage==='es'?'es':'en'})
    channel.onmessage = e=>{if(pending)pending(e.data)}
  })
  const send=data=>channel?.postMessage(JSON.stringify(data))
  document.addEventListener('msn-ui-language',event=>send({event:'language',value:event.detail}))
  window.msnDevice = (event,value)=>send({event,value})
  async function chunk(data) {
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{pending=null;reject(Error('timeout'))},6000)
      pending=result=>{clearTimeout(timer);pending=null;result==='ok'?resolve():reject(Error('error'))}
      send(data)
    })
  }
  window.msnSave = async link=>{
    if(saving)return
    if(!channel) {link.click();return}
    if(!link.href.startsWith('blob:'+location.origin+'/'))return
    saving=true
    try {
      const res=await fetch(link.href)
      const blob=await res.blob()
      if(!res.ok||!blob.size||blob.size>8388608)throw Error('size')
      const mime=blob.type.split(';')[0].trim().toLowerCase()
      if(!['image/jpeg','image/png','audio/wav','text/plain'].includes(mime))throw Error('type')
      const ext=mime==='image/jpeg'?'jpg':mime==='image/png'?'png':mime==='audio/wav'?'wav':'txt'
      const name=(link.download.replace(/\.[^.]+$/,'').replace(/[^a-zA-Z0-9_ -]/g,'_').slice(0,62)||'Messenger')+'.'+ext
      await chunk({event:'begin',mime,name,size:blob.size})
      for(let offset=0;offset<blob.size;offset+=24576){
        const bytes=new Uint8Array(await blob.slice(offset,offset+24576).arrayBuffer())
        await chunk({event:'chunk',data:btoa(String.fromCharCode(...bytes))})
      }
      await chunk({event:'save'})
    } catch {
      send({event:'error'})
    } finally {saving=false}
  }
})()

