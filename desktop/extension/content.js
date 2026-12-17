// Only appearance flags on <html> and an optional unread count.
// No hooks in the page's JavaScript, no editor events, no message observers.
(() => {
  'use strict'
  const theme = globalThis.MessengerAppearance
  const root = document.documentElement
  let bell, observer, previous=0, last=-Infinity, sequence=0
  const unread = () => Number(/^\s*\((\d+)\+?\)\s*WhatsApp\b/i.exec(document.title)?.[1] || 0)
  function apply(p){
    observer?.disconnect()
    bell?.pause()
    theme.paint(root,p)
    if(!p.enabled || !p.sound || !p.volume)return
    const title = document.querySelector('title')
    if(!title)return
    previous=unread()
    bell=theme.tone(p)
    observer=new MutationObserver(()=>{
      const count=unread(), now=performance.now()
      if(count>previous && now-last>1250){
        last=now
        bell.currentTime=0
        bell.play().catch(()=>{}) // Chrome may require a prior user interaction.
      }
      previous=count
    })
    observer.observe(title,{childList:true,characterData:true,subtree:true})
  }
  theme.watch(p=>{sequence++;apply(p)})
  theme.read().then(p=>{if(!sequence)apply(p)}).catch(()=>{})
})()
