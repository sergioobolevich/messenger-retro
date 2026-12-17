'use strict'
const path = require('node:path')

const PAGE = 'retro://client/notice.html'
const WIDTH = 222, HEIGHT = 124, EDGE = 6, GAP = 6, LIMIT = 4
const DISPLAY_MS = 5500, EXIT_MS = 250
const clean = (s, length) => typeof s === 'string'
  ? s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').slice(0, length) : ''

// Keep the conversation ID in the main process. A notice can only open its own conversation.
function displayData(info) {
  const edition = typeof info.edition === 'string' && /^(?:msn|win|live)\d{2}$/.test(info.edition)
    ? info.edition : info.brand === 'Windows Live Messenger' ? 'live85' : 'msn75'
  return {
    name:clean(info.name, 80), text:clean(info.text, 240), arrival:info.arrival === true,
    brand:clean(info.brand, 42) || 'MSN Messenger', edition,
    ...(typeof info.photo==='string'&&info.photo.length<=13000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(info.photo)?{photo:info.photo}:{}),
    avatar:Number.isInteger(info.avatar) && info.avatar >= 0 && info.avatar <= 13 ? info.avatar : null
  }
}

function createToasts({BrowserWindow, screen, ipcMain, onAction}) {
  const notices = new Map()
  let disposed = false
  function remove(item) {
    if (!notices.delete(item.sender)) return
    clearTimeout(item.timer)
    if (!item.win.isDestroyed()) item.win.destroy()
  }
  function close(id) {
    for (const item of notices.values()) if (id === undefined || id === item.id) remove(item)
  }
  function arm(item) {
    clearTimeout(item.timer)
    if (item.paused) return
    item.timer = setTimeout(() => {
      item.exiting = true
      if (item.sender.isDestroyed()) return remove(item)
      item.sender.send('notice:leave')
      item.timer = setTimeout(() => remove(item), EXIT_MS)
    }, DISPLAY_MS)
  }
  function action(event, command) {
    const item = notices.get(event.sender)
    if (!item || item.exiting || !item.loaded || !event.senderFrame ||
        event.senderFrame !== item.sender.mainFrame || event.senderFrame.url !== PAGE) return
    switch (command) {
      case 'painted':
        if (!item.shown) {
          item.shown = true
          item.win.showInactive()
          arm(item)
        }
        break
      case 'pause':
      case 'resume':
        if (!item.shown) return
        item.paused = command === 'pause'
        arm(item)
        break
      case 'open':
      case 'options':
      case 'dismiss':
        remove(item)
        if (command !== 'dismiss') onAction(command, command === 'open' ? item.id : 'main')
        break
    }
  }
  const capacity = area => Math.max(1, Math.floor((area.height - 2 * EDGE + GAP) / (HEIGHT + GAP)))
  function bounds(area, slot) {
    return {
      x:area.x + Math.max(0, area.width - WIDTH - EDGE),
      y:area.y + Math.max(0, area.height - HEIGHT - EDGE - slot * (HEIGHT + GAP)),
      width:Math.min(area.width, WIDTH), height:Math.min(area.height, HEIGHT)
    }
  }
  function onDisplaysChanged() {
    const displays = screen.getAllDisplays()
    for (const item of notices.values()) {
      const area = displays.find(d => d.id === item.display)?.workArea
      if (!area || item.slot >= capacity(area)) remove(item)
      else item.win.setBounds(bounds(area, item.slot))
    }
  }
  function show(info) {
    if (disposed || !info || typeof info.id !== 'string' || !info.id || info.id.length > 512) return
    const data = displayData(info)
    for (const item of notices.values()) {
      if (item.id !== info.id) continue
      if (item.exiting || item.win.isDestroyed() || item.sender.isDestroyed()) {
        remove(item)
        break
      }
      // A presence update should never replace a pending message from that person.
      if (data.arrival && !item.data.arrival) return
      item.data = data
      if (item.loaded) item.sender.send('notice:data', data)
      if (item.shown) arm(item)
      return
    }
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    const area = display.workArea
    // Keep the other targets stationary, especially when the pointer is over one.
    const onDisplay = [...notices.values()].filter(item => item.display === display.id)
    const full = onDisplay.length >= capacity(area)
    if (full || notices.size >= LIMIT) {
      const available = (full ? onDisplay : [...notices.values()]).filter(item => !item.paused)
      // A burst of sign-ins must never push a pending message off the desktop.
      const victim = available.find(item => item.exiting) ||
        available.find(item => item.data.arrival) || (!data.arrival && available[0])
      if (!victim) return
      remove(victim)
    }
    let slot = 0
    while (onDisplay.some(item => notices.has(item.sender) && item.slot === slot)) slot++
    const win = new BrowserWindow({
      ...bounds(area, slot), title:'Messenger Retro', show:false, focusable:false,
      frame:false, transparent:true, backgroundColor:'#00000000', roundedCorners:false,
      alwaysOnTop:true, skipTaskbar:true, hiddenInMissionControl:true, acceptFirstMouse:true,
      resizable:false, movable:false, minimizable:false, maximizable:false, fullscreenable:false,
      ...(process.platform === 'darwin' ? {type:'panel'} : {}),
      webPreferences:{
        preload:path.join(__dirname,'notice-preload.cjs'), sandbox:true,
        contextIsolation:true, nodeIntegration:false, webviewTag:false, webSecurity:true,
        backgroundThrottling:false, devTools:false, spellcheck:false
      }
    })
    const sender = win.webContents
    const item = {id:info.id, win, sender, slot, display:display.id, data}
    notices.set(sender, item)
    item.timer = setTimeout(() => remove(item), 10000)
    win.once('closed', () => remove(item))
    sender.once('render-process-gone', () => remove(item))
    sender.on('will-navigate', event => event.preventDefault())
    sender.on('will-attach-webview', event => event.preventDefault())
    sender.setWindowOpenHandler(() => ({action:'deny'}))
    win.setAlwaysOnTop(true, 'floating')
    if (process.platform === 'darwin') {
      win.setVisibleOnAllWorkspaces(true, {visibleOnFullScreen:false, skipTransformProcessType:true})
    }
    win.loadURL(PAGE).then(() => {
      if (!notices.has(sender) || sender.isDestroyed()) return
      item.loaded = true
      sender.send('notice:data', item.data)
    }).catch(() => remove(item))
  }
  ipcMain.on('notice:command', action)
  screen.on('display-removed', onDisplaysChanged)
  screen.on('display-metrics-changed', onDisplaysChanged)
  function dispose() {
    disposed = true
    close()
    ipcMain.removeListener('notice:command', action)
    screen.removeListener('display-removed', onDisplaysChanged)
    screen.removeListener('display-metrics-changed', onDisplaysChanged)
  }
  return {show, close, dispose}
}
module.exports = {createToasts}
