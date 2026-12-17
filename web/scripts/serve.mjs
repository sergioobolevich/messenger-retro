import http from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { readFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { sqliteD1 } from './sqlite-d1.mjs'
import { xmpp } from '../worker/xmpp.js'
const root = path.resolve(process.env.RETRO_CLIENT || 'dist')
const portOption = process.argv.indexOf('--port')
const port = Number(portOption > 0 ? process.argv[portOption + 1] : process.env.PORT || 4173)
const hostOption = process.argv.indexOf('--host')
const host = hostOption > 0 ? process.argv[hostOption + 1] : '127.0.0.1'
const database = new DatabaseSync(':memory:')
const migrations = new URL('../drizzle/', import.meta.url)
const scripts = (await readdir(migrations)).filter((name) => /^\d+_.*\.sql$/.test(name)).sort()
for (const source of await Promise.all(scripts.map((name) => readFile(new URL(name, migrations), 'utf8'))))
  database.exec(source)
const db = sqliteD1(database)
const mime = {
  '.ttf': 'font/ttf',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.webm': 'video/webm',
  '.json': 'application/json; charset=utf-8',
  '.wsz': 'application/zip',
}
http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://' + req.headers.host)
      if (url.pathname === '/http-bind') {
        const init = { method: req.method, headers: req.headers }
        if (req.method === 'POST') {
          init.body = req
          init.duplex = 'half'
        }
        const response = await xmpp(new Request(url, init), db, 'http://127.0.0.1:' + port)
        res.writeHead(response.status, Object.fromEntries(response.headers))
        res.end(await response.text())
        return
      }
      const file = path.resolve(
        root,
        '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname),
      )
      if (!file.startsWith(root + path.sep) || !(await stat(file)).isFile()) throw Error('not found')
      res.writeHead(200, {
        'Content-Type': mime[path.extname(file)] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      })
      res.end(await readFile(file))
    } catch {
      res.writeHead(404)
      res.end('Not found')
    }
  })
  .listen(port, host, () => console.log('http://' + host + ':' + port))
