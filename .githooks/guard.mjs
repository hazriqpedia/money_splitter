/**
 * Stops personal data from entering git. Plain JavaScript so any Node can run it.
 *
 *   node .githooks/guard.mjs staged              pre-commit
 *   node .githooks/guard.mjs message <file>      commit-msg
 *   node .githooks/guard.mjs push                pre-push (ref lines on stdin)
 *   node .githooks/guard.mjs all                 audit: every committable file and all history
 *
 * The private values it looks for are read at run time from the folder named by
 * MONEY_SPLITTER_DATA (environment or .env) and from private-terms.txt in that folder's parent.
 * This file contains none of them, and matches are never printed.
 *
 * Old commits cannot be edited, so a name that matches one of them by chance can be accepted in
 * guard-reviewed-history.txt, beside private-terms.txt and never in the repo: one "<full commit id>
 * <path>:<line>" per line. Only `all` reads it, and it excuses a name match there and nothing else.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
const list = (...args) => git(...args).split('\0').filter(Boolean)
const ROOT = git('rev-parse', '--show-toplevel').trim()
const lines = (file) => (existsSync(file) ? readFileSync(file, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')) : [])

/** Same rule as the app: the variable, else a MONEY_SPLITTER_DATA line in .env. Undefined = browser mode. */
function dataFolder() {
  let value = process.env.MONEY_SPLITTER_DATA
  if (value === undefined && existsSync(join(ROOT, '.env'))) {
    for (const line of readFileSync(join(ROOT, '.env'), 'utf8').split('\n')) {
      const found = /^\s*(?:export\s+)?MONEY_SPLITTER_DATA\s*=\s*(.*?)\s*$/.exec(line)
      if (found) { value = found[1].replace(/^(["'])(.*)\1$/, '$2').replace(/\s+#.*$/, ''); break }
    }
  }
  if (!value) return undefined
  if (value === '~' || value.startsWith('~/')) value = join(homedir(), value.slice(2))
  return resolve(ROOT, value)
}
const DATA = dataFolder()

// ---- 1. Files that must never be committed ----

const BLOCKED_PATHS = [
  [/(^|\/)(data|\.demo|projects)(\/|$)/i, 'data folder'],
  [/\.(csv|tsv|pdf|numbers|xlsx?|zip)$/i, 'export or document'],
  [/(^|\/)\.env(\.[^/]*)?$/i, 'environment file'],
]
// Pictures can show real names and amounts, which no text check can see. A new one is blocked until
// someone has looked at it and added its exact path here.
const REVIEWED_IMAGES = new Set(['docs/screenshot.png', 'src/assets/hero.png'])
const IMAGE = /\.(png|jpe?g|heic|gif|webp)$/i

function pathProblem(path) {
  if (path === '.env.example') return
  if (IMAGE.test(path) && !REVIEWED_IMAGES.has(path)) return 'image not reviewed (screenshots and exports can show real names and amounts)'
  return BLOCKED_PATHS.find(([pattern]) => pattern.test(path))?.[1]
}

// ---- 2. Things that look sensitive wherever they appear ----

const PATTERNS = [
  [/\b\d{6}-\d{2}-\d{4}\b/, 'looks like a Malaysian IC number'],
  [/\b\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{6}\b/, 'looks like a Malaysian IC number written without dashes'],
  [/notion\.(so|site|com)\/\S*[0-9a-f]{32}/i, 'link to a private Notion page'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'],
  [/\b(sk-ant-|ghp_|github_pat_|ntn_|secret_)[A-Za-z0-9_-]{16,}/, 'access token'],
  [/\b[A-Za-z0-9._%+-]+@(?!example\.com\b|anthropic\.com\b)[A-Za-z0-9.-]+\.(com|my|net|org|io)\b(?!:)/, 'email address'],
  // A project saved by the app (JSON export or disk file) has both keys.
  [/"friends"\s*:[\s\S]*"receipts"\s*:|"receipts"\s*:[\s\S]*"friends"\s*:/, 'looks like a saved project (friends and receipts)'],
]

// ---- 3. Your own values, read from your data ----

const NUMBER = /(?<![\w.])(\d{1,3}(,\d{3})+|\d+)(\.\d+)?(?![\w]|\.\d)/g

/** Only distinctive figures: round amounts and years would match ordinary code. */
function distinctive(value) {
  const digits = String(value).replace('.', '').replace(/^0+/, '').replace(/0+$/, '').length
  const isYear = Number.isInteger(value) && value >= 1900 && value <= 2100
  return !isYear && (digits >= 5 || (value >= 1000 && digits >= 4))
}

function jsonFiles(path, files = []) {
  if (!path || !existsSync(path)) return files
  for (const name of readdirSync(path)) {
    const child = join(path, name)
    if (statSync(child).isDirectory()) jsonFiles(child, files)
    else if (name.endsWith('.json')) files.push(child)
  }
  return files
}

/** Names that identify people or outings: friends, project names, receipt names. Item names are everyday words, so they are not terms. */
function collect(project, terms, numbers) {
  const add = (text) => { if (typeof text === 'string' && text.trim().length >= 3) terms.add(text.trim()) }
  add(project.name)
  for (const friend of project.friends ?? []) add(friend?.name)
  for (const receipt of project.receipts ?? []) {
    add(receipt?.name)
    const amounts = [receipt?.expectedTotal, ...(receipt?.items ?? []).flatMap((item) => Object.values(item?.splits ?? {}))]
    for (const amount of amounts) {
      if (typeof amount === 'number' && distinctive(amount)) { numbers.add(amount); numbers.add(Math.round(amount * 100)) }
    }
  }
}

function privateValues() {
  const terms = new Set()
  const numbers = new Set()
  for (const file of jsonFiles(DATA)) {
    try { collect(JSON.parse(readFileSync(file, 'utf8')), terms, numbers) } catch { /* not a project */ }
  }
  if (DATA) for (const term of lines(join(resolve(DATA, '..'), 'private-terms.txt'))) terms.add(term)
  // Public on purpose (the default friend and the author credit), listed one by one.
  const allowed = new Set(lines(join(ROOT, '.githooks', 'allowed-terms.txt')).map((t) => t.toLowerCase()))
  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return {
    numbers,
    terms: [...terms].filter((t) => !allowed.has(t.toLowerCase())).map((t) => new RegExp(`(?<![A-Za-z0-9])${escape(t)}(?![A-Za-z0-9])`, 'i')),
  }
}

const mine = privateValues()
const problems = []
const reviewed = new Set(DATA ? lines(join(resolve(DATA, '..'), 'guard-reviewed-history.txt')) : [])

// A named folder that is missing or empty (iCloud has not delivered it) must stop the commit, not quietly weaken the check.
if (DATA && mine.numbers.size === 0 && mine.terms.length === 0) {
  problems.push('data folder  is named by MONEY_SPLITTER_DATA but missing or empty, so personal values cannot be checked (still syncing?)')
}

function scanText(label, text, { lockfile = false, nameAccepted = () => false } = {}) {
  if (lockfile) return // generated from the registry: version numbers and hashes only
  for (const [pattern, what] of PATTERNS) if (pattern.test(text)) problems.push(`${label}  ${what}`)
  text.split('\n').forEach((line, i) => {
    const at = `${label}:${i + 1}`
    if (mine.terms.some((term) => term.test(line)) && !nameAccepted(i + 1)) problems.push(`${at}  a name from your projects or private-terms.txt`)
    for (const [match] of line.matchAll(NUMBER)) {
      if (mine.numbers.has(Number(match.replaceAll(',', '')))) problems.push(`${at}  a figure that also appears in your projects`)
    }
  })
}

function scanFile(path, read, label = path, nameAccepted) {
  const reason = pathProblem(path)
  if (reason) return void problems.push(`${label}  ${reason}`)
  if (IMAGE.test(path)) return
  scanText(label, read(), { lockfile: path === 'package-lock.json', nameAccepted })
}

/** Dependabot signs its commits with GitHub's public support address. Only that exact line is let through. */
const BOT_SIGN_OFF = /^Signed-off-by: dependabot\[bot\] <support@github\.com>$/gm

/** Every file and message in the given commits, including content later removed. */
function scanCommits(range, accepted = new Set()) {
  for (const sha of git('rev-list', ...range).split('\n').filter(Boolean)) {
    const short = sha.slice(0, 7)
    scanText(`commit ${short} message`, git('log', '-1', '--format=%B', sha).replace(/^Co-Authored-By:.*$/gim, '').replace(BOT_SIGN_OFF, ''))
    for (const path of list('diff-tree', '--root', '--no-commit-id', '-r', '-z', '--name-only', '--diff-filter=ACMRT', sha)) {
      scanFile(path, () => git('show', `${sha}:${path}`), `commit ${short} ${path}`, (line) => accepted.has(`${sha} ${path}:${line}`))
    }
  }
}

const [mode, argument] = process.argv.slice(2)

if (mode === 'staged') {
  for (const path of list('diff', '--cached', '--name-only', '-z', '--diff-filter=ACMRT')) {
    scanFile(path, () => git('show', `:${path}`))
  }
} else if (mode === 'message') {
  const message = readFileSync(argument, 'utf8').replace(/^#.*$/gm, '').replace(/^Co-Authored-By:.*$/gim, '')
  scanText('commit message', message)
} else if (mode === 'push') {
  for (const line of readFileSync(0, 'utf8').split('\n').filter(Boolean)) {
    const [, local, , remote] = line.split(' ')
    if (/^0+$/.test(local)) continue // deleting a branch sends nothing
    scanCommits(/^0+$/.test(remote) ? [local, '--not', '--remotes'] : [local, `^${remote}`])
  }
} else if (mode === 'all') {
  process.chdir(ROOT)
  for (const path of list('ls-files', '-co', '--exclude-standard', '-z')) {
    if (existsSync(path)) scanFile(path, () => readFileSync(path, 'utf8'))
  }
  if (git('rev-list', '--all', '--max-count=1').trim()) scanCommits(['--all'], reviewed)
} else {
  console.error('usage: guard.mjs staged | message <file> | push | all')
  process.exit(2)
}

if (problems.length > 0) {
  console.error('Blocked: this may contain personal data (values are not shown).')
  for (const problem of [...new Set(problems)].slice(0, 40)) console.error(`  ${problem}`)
  console.error('Fix the file. Do not bypass with --no-verify unless you have checked the line yourself.')
  process.exit(1)
}

if (mode === 'all') {
  let hooks = ''
  try { hooks = git('config', 'core.hooksPath').trim() } catch { /* not set */ }
  if (hooks !== '.githooks') console.error('Warning: git is not using .githooks here, so commits and pushes are NOT checked. Run: npm run prepare')
  if (mine.numbers.size === 0 && mine.terms.length === 0) console.error('Warning: no private values were found, so only file types and patterns were checked. Set MONEY_SPLITTER_DATA in .env so your projects can be compared.')
  console.log(`Clean. Checked against ${mine.numbers.size} private figures and ${mine.terms.length} private names.`)
}
