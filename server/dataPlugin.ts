import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import {
  assertUsable,
  configuredDataFolder,
  deleteProject,
  isProject,
  isValidId,
  readProjects,
  writeProject,
} from './storage.ts'

const MAX_BODY = 5 * 1024 * 1024

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.end(JSON.stringify(body))
}

/** Another website, or another app on this computer, may not read through the browser either. */
function readAllowed(req: IncomingMessage): boolean {
  const site = req.headers['sec-fetch-site']
  if (site !== undefined && site !== 'same-origin' && site !== 'none') return false
  const origin = req.headers.origin
  return origin === undefined || origin === `http://${req.headers.host}` || origin === `https://${req.headers.host}`
}

/** Same-host Origin and a JSON body, so another website cannot write through the browser. */
function writeAllowed(req: IncomingMessage): boolean {
  const origin = req.headers.origin
  if (!origin) return false
  try {
    if (new URL(origin).host !== req.headers.host) return false
  } catch {
    return false
  }
  if (req.method === 'DELETE') return true
  return (req.headers['content-type'] ?? '').startsWith('application/json')
}

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(new Error('Body too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch (error) {
        reject(error)
      }
    })
    req.on('error', reject)
  })
}

export function createApiHandler(folder: string | undefined) {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const path = (req.url ?? '').split('?')[0]!
    if (path !== '/storage' && path !== '/projects' && !path.startsWith('/projects/')) return next()

    try {
      if (!readAllowed(req)) return send(res, 403, { error: 'Only the app itself can use this' })
      if (path === '/storage' && req.method === 'GET') {
        return send(res, 200, { enabled: folder !== undefined })
      }
      if (!folder) return send(res, 404, { error: 'Disk storage is not configured' })

      if (path === '/projects' && req.method === 'GET') {
        const { projects, skipped } = readProjects(folder)
        if (skipped.length) console.warn(`[money-splitter] skipped unreadable files: ${skipped.join(', ')}`)
        return send(res, 200, { projects, skipped })
      }

      const id = path.startsWith('/projects/') ? decodeURIComponent(path.slice('/projects/'.length)) : ''
      if (!isValidId(id)) return send(res, 400, { error: 'Invalid project id' })

      if (req.method === 'PUT' || req.method === 'DELETE') {
        if (!writeAllowed(req)) return send(res, 403, { error: 'Write refused' })
        if (req.method === 'DELETE') {
          deleteProject(folder, id)
          return send(res, 200, { ok: true })
        }
        const body = await readBody(req)
        if (!isProject(body) || body.id !== id) return send(res, 400, { error: 'Not a valid project' })
        writeProject(folder, body)
        return send(res, 200, { ok: true })
      }
      return send(res, 405, { error: 'Method not allowed' })
    } catch (error) {
      console.error('[money-splitter]', error)
      return send(res, 500, { error: (error as Error).message })
    }
  }
}

/**
 * Serves `/api/storage` and `/api/projects` from the dev and preview servers when `MONEY_SPLITTER_DATA`
 * is set. Without it the endpoints report `enabled: false` and the app keeps using `localStorage`.
 * Off under Vitest so a test run never touches the real data folder.
 */
export function dataPlugin(): Plugin {
  let folder: string | undefined
  return {
    name: 'money-splitter-data',
    configResolved(config) {
      if (process.env.VITEST) return
      folder = configuredDataFolder(process.env, config.root)
      if (folder) assertUsable(folder)
    },
    configureServer(server) {
      server.middlewares.use('/api', (req, res, next) => createApiHandler(folder)(req, res, next))
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api', (req, res, next) => createApiHandler(folder)(req, res, next))
    },
  }
}

export const dataFolderFor = (root: string) =>
  process.env.VITEST ? undefined : configuredDataFolder(process.env, root)

/**
 * What a page may load and send to: this server only, so nothing injected into it can call out.
 * Inline scripts and styles stay allowed, as the dev server's reloading needs them.
 */
export const SECURITY_HEADERS = {
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self' data: blob: ws://localhost:*",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
}

/** Stops the app being started where others on the network could reach it (`--host`). */
export function localOnly(): Plugin {
  return {
    name: 'local-only',
    configResolved(config) {
      for (const host of [config.server.host, config.preview.host]) {
        if (host && !['localhost', '127.0.0.1', '::1'].includes(String(host))) {
          throw new Error('This app holds private figures and runs on this computer only. Start it without --host.')
        }
      }
    },
  }
}
