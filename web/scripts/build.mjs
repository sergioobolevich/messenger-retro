import { cp, mkdir, rm, readFile, writeFile, readdir } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const read = (name) => readFile(name, 'utf8')
await Promise.all(['public/js', 'dist'].map((p) => rm(p, { recursive: true, force: true })))
await mkdir('public/js')
const photos = JSON.parse(await read('fotos-sources.json'))
await writeFile(
  'src/credits.ts',
  '// Generado desde fotos-sources.json\nexport const credits=' + JSON.stringify(photos, null, 2) + '\n',
)
const [songs, skins] = await Promise.all(
  ['music-sources.json', 'skins-sources.json'].map(async (p) => JSON.parse(await read(p))),
)
const writeArray = (id, list) => 'export const ' + id + ' = ' + JSON.stringify(list, null, 2) + '\n'
await writeFile(
  'src/radio.ts',
  '// Generado por scripts/build.mjs\n' +
    writeArray('radioTracks', songs) +
    writeArray(
      'radioSkins',
      Object.entries(skins).map(([file, info]) => ({ file, ...info })),
    ),
)
const modules = await Promise.all(
  [
    'emoticons',
    'model',
    'volume',
    'table-sounds',
    'links',
    'game-screen',
    'vice',
    'strategy',
    'age',
    'redalert',
    'sealed',
    'xmpp',
    'rooms',
    'media-safe',
    'local-peer',
    'local-call',
    'peer',
    'exchange',
    'cs-menu',
    'dos',
    'catalog',
    'credits',
    'mercado',
    'fotolog',
    'inicio',
    'radio',
    'player',
    'wmp',
    'mines',
    'paint',
    'pinball-rules',
    'pinball',
    'solitario',
    'notepad',
    'bienvenida',
    'iconos',
    'contextual',
    'dialup',
    'historical-75',
    'i18n',
    'editions',
    'firma',
    'walls',
    'composer',
    'live-layout',
    'msn-tray',
    'wink-player',
    'app',
  ].map(async (name) => {
    const js = stripTypeScriptTypes(await read('src/' + name + '.ts')).trimEnd().split('\n').map(line => line.trimEnd()).join('\n') + '\n'
    await writeFile('public/js/' + name + '.js', js)
    return js.replace(/^import\s+\{[^}]*\}\s+from\s+['"][^'"]+['"];?/gm, '').replace(/^export /gm, '')
  }),
)
await cp('public', 'dist', { recursive: true })
await cp('index.html', 'dist/index.html')
// El mismo código se distribuye también como un archivo independiente de file://.
const mime = {
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.png': 'image/png',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.webm': 'video/webm',
  '.json': 'application/json',
  '.wsz': 'application/zip',
  '.ttf': 'font/ttf',
}
const data = {}
const cssFiles = new Set()
for (const name of (await readdir('public/assets', { recursive: true })).sort()) {
  const key = name.replaceAll('\\', '/'),
    type = mime[extname(key)]
  if (type && key !== 'desktop/msn-logo.png')
    data[key] = 'data:' + type + ';base64,' + (await readFile('public/assets/' + name)).toString('base64')
}
const embed = (name) => {
  if (!data[name]) throw Error('Falta ' + name)
  return data[name]
}
const webampSrc = JSON.stringify(await read('public/vendor/webamp.min.js')).replaceAll('<', '\\u003c')
let html = await read('index.html')
for (const sheet of [
  'xp',
  'style',
  'fotolog',
  'inicio',
  'player',
  'wmp',
  'paint',
  'pinball',
  'solitario',
  'notepad',
  'carga',
  'google',
  'iconos',
  'contextual',
  'inicio-xp',
  'dialup',
  'dos',
  'cs-menu',
  'age',
  'redalert',
  'messenger',
  'classic14',
  'live14',
  'versions',
  'wallpaper',
  'behavior',
  'composer',
  'live-layout',
  'msn-tray',
  'winks',
  'mercado',
  'bienvenida14',
]) {
  const css = (await read('public/' + sheet + '.css')).replace(
    /url\(['"]?\.\/assets\/([^'")]+)['"]?\)/g,
    (_, p) => {
      cssFiles.add(p)
      return 'url(' + embed(p) + ')'
    },
  )
  html = html.replace(
    '<link rel="stylesheet" href="./' + sheet + '.css" />',
    () => '<style>' + css + '</style>',
  )
}
for (const key of cssFiles) if (key !== 'desktop/bliss.jpg' && !key.startsWith('ie/') && !key.startsWith('extra/') && !key.startsWith('original/')) delete data[key]
let notice = ''
try {
  notice = (await read('public/assets/extra/LICENSE-Tahoma.txt')).replaceAll('--', '—')
} catch {}
const vendorNotice = (await read('public/vendor/LICENSE-Webamp.txt')).replaceAll('--', '—')
html = html
  .replace('    <meta name="xp-live" content="bosh" />', '')
  .replace('./assets/desktop/windows.png', () => embed('desktop/windows.png'))
  .replace(
    '<script type="module" src="./js/app.js"></script>',
    () =>
      '<script>\n(()=>{\n"use strict";\nwindow.__assets=' +
      JSON.stringify(data) +
      ';window.__webamp=' +
      webampSrc +
      ';\n' +
      modules.join('\n;\n').replace(/<\/script/gi, '<\\/script') +
      '\n})()\n</script>\n<!-- ' +
      notice +
      '\n' +
      vendorNotice +
      ' -->',
  )
await writeFile('Escritorio-Retro-v0.16.html', html)
console.log(
  'Listos dist/ y Escritorio-Retro-v0.16.html. ' +
    (Object.keys(data).length + cssFiles.size) +
    ' recursos integrados.',
)
