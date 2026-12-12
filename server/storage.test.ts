// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  assertUsable,
  configuredDataFolder,
  deleteProject,
  isProject,
  readProjects,
  writeProject,
} from './storage.ts'
import type { Project } from '../src/types.ts'

const project = (id: string, name = 'Invented Trip'): Project => ({
  id, name, date: '2026-01-01T00:00:00.000Z', friends: [{ id: 'f1', name: 'Ann' }], receipts: [],
})

let dir: string
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'splitter-test-')) })
afterEach(() => { rmSync(dir, { recursive: true, force: true }) })

describe('configuredDataFolder', () => {
  it('is off when nothing is set', () => {
    expect(configuredDataFolder({}, dir)).toBeUndefined()
  })

  it('reads the environment variable and expands ~', () => {
    expect(configuredDataFolder({ MONEY_SPLITTER_DATA: '~/x/y' }, dir)).toBe(join(homedir(), 'x/y'))
  })

  it('reads a line from .env, with quotes and a trailing comment', () => {
    writeFileSync(join(dir, '.env'), 'OTHER=1\nMONEY_SPLITTER_DATA="~/Notes/splitter"  # mine\n')
    expect(configuredDataFolder({}, dir)).toBe(join(homedir(), 'Notes/splitter'))
  })

  it('lets the variable, even empty, win over .env', () => {
    writeFileSync(join(dir, '.env'), 'MONEY_SPLITTER_DATA=/somewhere\n')
    expect(configuredDataFolder({ MONEY_SPLITTER_DATA: '' }, dir)).toBeUndefined()
    expect(configuredDataFolder({ MONEY_SPLITTER_DATA: '/other' }, dir)).toBe('/other')
  })
})

describe('assertUsable', () => {
  it('accepts a folder whose parent exists, even if the folder does not yet', () => {
    expect(() => assertUsable(join(dir, 'new'))).not.toThrow()
  })

  it('refuses when the parent is missing too', () => {
    expect(() => assertUsable(join(dir, 'missing', 'new'))).toThrow(/parent folder/)
  })
})

describe('project files', () => {
  it('writes, reads back, and overwrites one file per project', () => {
    const folder = join(dir, 'data')
    writeProject(folder, project('p1'))
    writeProject(folder, project('p2'))
    writeProject(folder, project('p1', 'Renamed'))
    expect(readdirSync(join(folder, 'projects')).sort()).toEqual(['p1.json', 'p2.json'])
    expect(readProjects(folder).projects.map(p => p.name)).toEqual(['Renamed', 'Invented Trip'])
    expect(readFileSync(join(folder, 'projects', 'p1.json'), 'utf8')).toMatch(/\n$/)
  })

  it('leaves no .tmp file behind', () => {
    writeProject(join(dir, 'data'), project('p1'))
    expect(readdirSync(join(dir, 'data', 'projects')).some(n => n.endsWith('.tmp'))).toBe(false)
  })

  it('does not create a folder tree when the parent is missing', () => {
    const folder = join(dir, 'missing', 'data')
    expect(() => writeProject(folder, project('p1'))).toThrow()
    expect(existsSync(join(dir, 'missing'))).toBe(false)
  })

  it('rejects ids that could escape the folder', () => {
    const folder = join(dir, 'data')
    expect(() => writeProject(folder, project('../evil'))).toThrow()
    expect(() => deleteProject(folder, '../evil')).toThrow()
  })

  it('skips unreadable and mismatched files instead of failing', () => {
    const folder = join(dir, 'data')
    writeProject(folder, project('ok'))
    const projects = join(folder, 'projects')
    writeFileSync(join(projects, 'broken.json'), '{ nope')
    writeFileSync(join(projects, 'wrong.json'), JSON.stringify(project('other')))
    mkdirSync(join(projects, 'sub'))
    const { projects: found, skipped } = readProjects(folder)
    expect(found.map(p => p.id)).toEqual(['ok'])
    expect(skipped.sort()).toEqual(['broken.json', 'wrong.json'])
  })

  it('deletes a project file, and is fine when it is already gone', () => {
    const folder = join(dir, 'data')
    writeProject(folder, project('p1'))
    deleteProject(folder, 'p1')
    deleteProject(folder, 'p1')
    expect(readProjects(folder).projects).toEqual([])
  })
})

describe('isProject', () => {
  it('needs id, name, friends and receipts', () => {
    expect(isProject(project('a'))).toBe(true)
    expect(isProject({ id: 'a', name: 'x', friends: [] })).toBe(false)
    expect(isProject(null)).toBe(false)
  })
})
