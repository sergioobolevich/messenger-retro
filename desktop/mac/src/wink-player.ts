import { listenXpVolume } from './volume.js'

// Archive playback. Coordinates, depths and matrices use the original units
// (20 twips per pixel). Only the shipped vector data and local audio are read.
type WinkMatrix = [number,number,number,number,number,number]
type WinkObject = [number,number,WinkMatrix,number[]|null,number,number,number]
type WinkTrack = WinkObject[][]
type WinkColor = number[]
type WinkStyle = [0,WinkColor] | [-1,number,WinkColor] | [-1,number,number,WinkColor,WinkColor] |
  [16|18,WinkMatrix,[number,WinkColor][]] | [65,number,WinkMatrix]
type WinkPath = (string|number)[]
type WinkShape = [number,[WinkStyle,WinkPath][]]
type WinkScene = {
  rect:number[], fps:number, frames:WinkTrack,
  images:Record<string,[number,string,string?]>, sprites:Record<number,WinkTrack>,
  shapes:Record<number,WinkShape>
}
const winkCache = new Map<string,Promise<{scene:WinkScene,images:Map<number,CanvasImageSource>}>>()
async function winkBitmap(type:string,body:string){
  const img=new Image()
  img.src='data:image/'+type+';base64,'+body
  await img.decode()
  return img
}
async function winkDecode(url:string){
  const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'})
  if(!response.ok)throw Error('No se encontró la animación')
  const scene=await response.json() as WinkScene
  const images=new Map<number,CanvasImageSource>()
  await Promise.all(Object.entries(scene.images).map(async([key,[jpeg,raw,mask]])=>{
    if(!jpeg){images.set(Number(key),await winkBitmap('png',raw));return}
    const [c,a]=await Promise.all([winkBitmap('jpeg',raw),winkBitmap('png',mask!)])
    const canvas=document.createElement('canvas')
    canvas.width=c.width;canvas.height=c.height
    const ctx=canvas.getContext('2d')!
    ctx.drawImage(c,0,0)
    ctx.globalCompositeOperation='destination-in'
    ctx.drawImage(a,0,0)
    images.set(Number(key),canvas)
  }))
  return {scene,images}
}
function readyWink(name:string,file:(p:string)=>string){
  let pending=winkCache.get(name)
  if(!pending){
    pending=winkDecode(file('winks/'+name+'.json'))
    winkCache.set(name,pending)
    pending.catch(()=>winkCache.delete(name))
  }
  return pending
}
const winkPaths=new WeakMap<WinkPath,Path2D>()
function vectorWinkPath(data:WinkPath,ratio:number,morph:boolean){
  const cached=winkPaths.get(data)
  if(cached)return cached
  const path=new Path2D()
  let j=0
  function point(){
    const x=Number(data[j++]),y=Number(data[j++])
    if(!morph)return [x,y] as const
    return [x+(Number(data[j++])-x)*ratio,y+(Number(data[j++])-y)*ratio] as const
  }
  while(j<data.length){
    const op=data[j++]
    if(op==='M')path.moveTo(...point())
    else if(op==='Q')path.quadraticCurveTo(...point(),...point())
    else path.lineTo(...point())
  }
  if(!morph)winkPaths.set(data,path)
  return path
}
function drawWink(ctx:CanvasRenderingContext2D,scene:WinkScene,images:Map<number,CanvasImageSource>,tick:number){
  const [x,right,y,bottom]=scene.rect
  ctx.resetTransform()
  ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height)
  ctx.scale(ctx.canvas.width/(right-x),ctx.canvas.height/(bottom-y))
  ctx.translate(-x,-y)
  ctx.lineJoin=ctx.lineCap='round'
  function layer(track:WinkTrack,time:number){
    const now=time%track.length
    const stack:number[]=[]
    for(const [depth,id,m,transform,raw,end,born] of track[now]){
      while(stack.length&&stack[stack.length-1]<depth){ctx.restore();stack.pop()}
      const shape=scene.shapes[id],sprite=scene.sprites[id]
      const r=raw/65535
      if(end&&shape){
        ctx.save()
        const mask=new Path2D()
        for(const [style,data] of shape[1])if(style[0]!==-1)
          mask.addPath(vectorWinkPath(data,r,!!shape[0]),new DOMMatrix(m))
        ctx.clip(mask)
        stack.push(end)
        continue
      }
      ctx.save()
      ctx.transform(...m)
      const paint=(rgba:number[])=>{
        const v=transform?rgba.map((c,j)=>Math.min(255,Math.max(0,c*transform[j]/256+transform[j+4]))):rgba
        return 'rgba('+v[0]+','+v[1]+','+v[2]+','+v[3]/255+')'
      }
      if(sprite)layer(sprite,now-born)
      else if(shape)for(const [style,data] of shape[1]){
        const p=vectorWinkPath(data,r,!!shape[0])
        if(style[0]===0){
          ctx.fillStyle=paint(style[1]);ctx.fill(p,'evenodd')
        }else if(style[0]===-1){
          const morph=style.length===5
          ctx.lineWidth=morph?style[1]+(style[2]-style[1])*r:style[1]||12
          ctx.strokeStyle=paint(morph?style[3].map((v,k)=>v+(style[4][k]-v)*r):style[2])
          ctx.stroke(p)
        }else if(style[0]===65){
          const img=images.get(style[1])
          if(img){ctx.save();ctx.clip(p,'evenodd');ctx.transform(...style[2]);ctx.drawImage(img,0,0);ctx.restore()}
        }else{
          ctx.save()
          ctx.clip(p,'evenodd')
          ctx.transform(...style[1])
          const g=style[0]===16?ctx.createLinearGradient(-16384,0,16384,0):ctx.createRadialGradient(0,0,0,0,0,16384)
          for(const [offset,rgba] of style[2])g.addColorStop(offset/255,paint(rgba))
          ctx.fillStyle=g;ctx.fillRect(-200000,-200000,400000,400000)
          ctx.restore()
        }
      }
      ctx.restore()
    }
    for(let i=0;i<stack.length;i++)ctx.restore()
  }
  layer(scene.frames,tick)
}
// These movies signal their own end. The control tracks were inspected when
// importing. No actions from the archive are shipped or evaluated.
const winkStops:Record<string,number>={bow:117,dancing_pig:120,frog:104,guitar_smash:55,kiss:30,lightbulb:80,water_balloon:83}
type WinkSession={stop:()=>void,setSound:()=>void}
const winkSessions=new Map<HTMLElement,WinkSession>()
export function stopWink(host:HTMLElement){
  winkSessions.get(host)?.stop()
}
export function refreshWinkSounds(){
  for(const s of winkSessions.values())s.setSound()
}
export function preloadWink(name:string,file:(p:string)=>string){
  if(name!=='farting_boy')void readyWink(name,file).catch(()=>{})
}
export function runWink(host:HTMLElement,name:string,title:string,file:(p:string)=>string,enabled:()=>boolean,preview=false){
  stopWink(host)
  const p=document.createElement('div')
  p.className='winkFX'+(preview?' wink-preview':'')
  p.dataset.wink=name
  p.setAttribute('role','group')
  p.setAttribute('aria-label',title)
  const close=document.createElement('button')
  close.type='button';close.title='Cerrar guiño';close.setAttribute('aria-label',close.title)
  close.dataset.act='skip'
  close.textContent='×'
  p.append(close)
  host.append(p)
  const bonus=name==='farting_boy'
  const media=document.createElement(bonus?'video':'audio') as HTMLVideoElement
  media.playsInline=true
  media.preload='auto'
  media.className='wink-sound'
  media.src=file(bonus?'winks/fart_guy.webm':'wink-audio/'+name+'.mp3')
  p.append(media)
  let frame=0,ended=false,gain=1,failsafe=0
  const size=(surface:HTMLElement,w:number,h:number)=>{
    const a=p.clientWidth,b=p.clientHeight
    const scale=Math.min(a/w,b/h,Math.max(1,Math.min(a/468,b/371))*2)
    surface.style.width=Math.floor(w*scale)+'px';surface.style.height=Math.floor(h*scale)+'px'
  }
  let layout=()=>{}
  const resizer=new ResizeObserver(()=>layout())
  resizer.observe(p)
  const setSound=()=>{
    media.muted=!enabled()||gain===0
    try{media.volume=gain}catch{}
  }
  const release=listenXpVolume(v=>{gain=v;setSound()})
  const observer=new MutationObserver(()=>{if(!p.isConnected)stop()})
  observer.observe(host,{childList:true})
  function stop(){
    if(ended)return
    ended=true
    observer.disconnect()
    resizer.disconnect()
    release()
    window.clearTimeout(failsafe)
    cancelAnimationFrame(frame)
    media.onerror=media.onended=null
    media.pause()
    media.removeAttribute('src')
    media.load()
    p.remove()
    winkSessions.delete(host)
  }
  const fail=()=>{
    if(ended)return
    const msg=document.createElement('span')
    msg.textContent='No se pudo reproducir el guiño.'
    p.append(msg)
    clearTimeout(failsafe)
    failsafe=window.setTimeout(stop,2000)
  }
  winkSessions.set(host,{stop,setSound})
  failsafe=window.setTimeout(stop,25000)
  close.onclick=e=>{e.stopPropagation();stop()}
  if(bonus){
    layout=()=>size(media,336,320)
    layout()
    media.onended=stop;media.onerror=fail
    media.onplaying=()=>{p.dataset.playing='1'}
    void media.play().catch(()=>{media.muted=true;if(!ended)void media.play().catch(fail)})
    return
  }
  void readyWink(name,file).then(({scene,images})=>{
    if(ended||!p.isConnected){stop();return}
    const canvas=document.createElement('canvas')
    canvas.setAttribute('aria-label',title)
    p.append(canvas)
    const [left,right,top,bottom]=scene.rect
    const w=(right-left)/20,h=(bottom-top)/20
    const ctx=canvas.getContext('2d')!
    const count=winkStops[name]||scene.frames.length
    let prior=-1,start=performance.now()
    layout=()=>{
      size(canvas,w,h)
      const dpr=Math.min(window.devicePixelRatio||1,2)
      canvas.width=Math.max(1,Math.round(parseFloat(canvas.style.width)*dpr))
      canvas.height=Math.max(1,Math.round(parseFloat(canvas.style.height)*dpr))
      prior=-1
    }
    layout()
    const step=(time:number)=>{
      if(ended)return
      if(!p.isConnected||host.closest('.minimized')){stop();return}
      const sec=Math.max(0,(time-start)/1000)
      const elapsed=!media.paused&&!media.ended&&media.currentTime>0&&Math.abs(media.currentTime-sec)<.45?media.currentTime:sec
      const tick=Math.floor(elapsed*scene.fps)
      if(tick>=count){stop();return}
      if(tick!==prior){
        drawWink(ctx,scene,images,tick)
        p.dataset.frame=String(tick)
        prior=tick
      }
      frame=requestAnimationFrame(step)
    }
    media.onplaying=()=>{if(prior<2)start=performance.now()-media.currentTime*1000}
    void media.play().catch(()=>{})
    p.dataset.playing='1'
    step(start)
  }).catch(fail)
}
