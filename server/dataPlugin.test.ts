// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createApiHandler } from './dataPlugin.ts'

const status = async (headers: Record<string, string>) => {
  const res = { statusCode: 0, setHeader: () => undefined, end: () => undefined }
  const req = { method: 'GET', url: '/storage', headers: { host: 'localhost:5173', ...headers } }
  await createApiHandler(undefined)(req as unknown as IncomingMessage, res as unknown as ServerResponse, () => undefined)
  return res.statusCode
}

describe('who may read', () => {
  it('answers the app and a typed address', async () => {
    for (const headers of [{}, { 'sec-fetch-site': 'same-origin' }, { 'sec-fetch-site': 'none' }, { origin: 'http://localhost:5173' }] as Record<string, string>[]) {
      expect(await status(headers)).toBe(200)
    }
  })

  it('refuses another website or another app on this computer', async () => {
    for (const headers of [{ origin: 'http://localhost:5175' }, { 'sec-fetch-site': 'same-site' }, { 'sec-fetch-site': 'cross-site' }, { origin: 'null' }] as Record<string, string>[]) {
      expect(await status(headers)).toBe(403)
    }
  })
})
