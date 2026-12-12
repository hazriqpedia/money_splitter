import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import type { Project } from '../src/types.ts'

/**
 * Optional on-disk storage. Same idea as main-quest: the data folder is chosen per machine by an
 * environment variable or a git-ignored `.env` line, and is normally a folder inside the iCloud-synced
 * data folder, outside every repo. When nothing is configured the app keeps using `localStorage`.
 */

const VARIABLE = 'MONEY_SPLITTER_DATA'

const expandHome = (value: string) =>
  value === '~' ? homedir() : value.startsWith('~/') ? join(homedir(), value.slice(2)) : value

/**
 * `MONEY_SPLITTER_DATA` from the environment, else from a `MONEY_SPLITTER_DATA=/some/folder` line in the
 * repo's `.env`. The variable being set, even to nothing, wins over the file (so a test can switch the
 * file off). Returns undefined when the feature is off.
 */
export function configuredDataFolder(env: NodeJS.ProcessEnv, repo: string): string | undefined {
  if (env[VARIABLE] !== undefined) {
    return env[VARIABLE] ? resolve(repo, expandHome(env[VARIABLE])) : undefined
  }
  const file = join(repo, '.env')
  if (!existsSync(file)) return undefined
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const found = new RegExp(`^\\s*(?:export\\s+)?${VARIABLE}\\s*=\\s*(.*?)\\s*$`).exec(line)
    if (!found) continue
    const raw = found[1]!
    const quoted = /^(["'])(.*?)\1/.exec(raw)
    const value = quoted ? quoted[2]! : raw.replace(/\s+#.*$/, '')
    return value ? resolve(repo, expandHome(value)) : undefined
  }
  return undefined
}

/**
 * Fails when the folder is missing and so is its parent. A missing parent usually means iCloud has not
 * delivered the synced folder yet, and creating a fresh empty tree there would hide the real data.
 */
export function assertUsable(folder: string): void {
  if (!existsSync(folder) && !existsSync(dirname(folder))) {
    throw new Error(
      `${VARIABLE} points at ${folder}, but its parent folder ${dirname(folder)} does not exist. ` +
        `If it is a synced folder, wait for it to download; otherwise fix the path.`,
    )
  }
}

const ID = /^[A-Za-z0-9_-]{1,100}$/
export const isValidId = (id: string) => ID.test(id)

/** The same minimum the Import button accepts. */
export function isProject(value: unknown): value is Project {
  if (typeof value !== 'object' || value === null) return false
  const p = value as Record<string, unknown>
  return (
    typeof p.id === 'string' &&
    isValidId(p.id) &&
    typeof p.name === 'string' &&
    Array.isArray(p.friends) &&
    Array.isArray(p.receipts)
  )
}

const projectsDir = (folder: string) => join(folder, 'projects')
const projectFile = (folder: string, id: string) => join(projectsDir(folder), `${id}.json`)

export function readProjects(folder: string): { projects: Project[]; skipped: string[] } {
  const dir = projectsDir(folder)
  if (!existsSync(dir)) return { projects: [], skipped: [] }
  const projects: Project[] = []
  const skipped: string[] = []
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.json')).sort()) {
    try {
      const value: unknown = JSON.parse(readFileSync(join(dir, name), 'utf8'))
      if (isProject(value) && `${value.id}.json` === name) projects.push(value)
      else skipped.push(name)
    } catch {
      skipped.push(name)
    }
  }
  return { projects, skipped }
}

/** Atomic overwrite: write a `.tmp` next to it, then rename. */
export function writeProject(folder: string, project: Project): void {
  assertUsable(folder)
  if (!isValidId(project.id)) throw new Error('Invalid project id')
  mkdirSync(folder, { recursive: true })
  mkdirSync(projectsDir(folder), { recursive: true })
  const file = projectFile(folder, project.id)
  writeFileSync(`${file}.tmp`, `${JSON.stringify(project, null, 2)}\n`)
  renameSync(`${file}.tmp`, file)
}

export function deleteProject(folder: string, id: string): void {
  if (!isValidId(id)) throw new Error('Invalid project id')
  rmSync(projectFile(folder, id), { force: true })
}
