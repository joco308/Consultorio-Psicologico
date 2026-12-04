import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import app from '../dist/rsc/index.js'

const root = resolve('dist/client')
const port = Number(process.env.PORT || 3000)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT no es válido.')

const types = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

createServer(async (req, res) => {
  try {
    const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim()
    const host = forwardedHost || req.headers.host || `127.0.0.1:${port}`
    const url = new URL(req.url || '/', `http://${host}`)
    if (req.method === 'GET' || req.method === 'HEAD') {
      const pathname = decodeURIComponent(url.pathname)
      const file = resolve(root, `.${pathname}`)
      if (file.startsWith(root + sep)) {
        const info = await stat(file).catch(() => null)
        if (info?.isFile()) {
          res.setHeader('Content-Type', types[extname(file).toLowerCase()] || 'application/octet-stream')
          res.setHeader('X-Content-Type-Options', 'nosniff')
          res.setHeader('Cache-Control', pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600')
          res.setHeader('Content-Length', info.size)
          if (req.method === 'HEAD') return res.end()
          await pipeline(createReadStream(file), res)
          return
        }
      }
      if (pathname.startsWith('/assets/')) {
        res.writeHead(404, { 'Cache-Control': 'no-store' })
        return res.end('No encontrado.')
      }
    }

    // Las Server Actions solo aceptan solicitudes del mismo origen.
    if (req.method === 'POST') {
      const origin = req.headers.origin
      const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim()
      const protocol = forwardedProto === 'https' ? 'https' : 'http'
      if (!origin || origin !== `${protocol}://${host}`) {
        res.writeHead(403, { 'Cache-Control': 'no-store' })
        return res.end('Solicitud no autorizada.')
      }
    }

    const headers = new Headers()
    for (const [name, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) value.forEach((item) => headers.append(name, item))
      else if (value !== undefined) headers.set(name, value)
    }
    const request = new Request(url, {
      method: req.method,
      headers,
      ...(req.method !== 'GET' && req.method !== 'HEAD'
        ? { body: Readable.toWeb(req), duplex: 'half' }
        : {}),
    })
    const response = await app.fetch(request)
    res.statusCode = response.status
    response.headers.forEach((value, name) => res.setHeader(name, value))
    res.setHeader('Cache-Control', 'private, no-store')
    if (!response.body || req.method === 'HEAD') return res.end()
    await pipeline(Readable.fromWeb(response.body), res)
  } catch {
    if (!res.headersSent) res.writeHead(500, { 'Cache-Control': 'no-store' })
    res.end('No se pudo procesar la solicitud.')
  }
}).listen(port, '0.0.0.0', () => {
  console.log(`Servidor iniciado en el puerto ${port}.`)
})
