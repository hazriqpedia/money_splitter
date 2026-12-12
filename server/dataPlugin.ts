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
  res.end(JSON.stringify(body))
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
