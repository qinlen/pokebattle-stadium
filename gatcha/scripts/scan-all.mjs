import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const out = resolve(root, 'artifacts/scan')
mkdirSync(out, { recursive: true })
const withCheck = !process.argv.includes('--no-check')
const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'

const steps = []
function run(name, command, args, env = {}) {
  const started = Date.now()
  const result = spawnSync(command, args, {
    cwd: root,
    env: { ...process.env, ...env },
    encoding: 'utf8',
    shell: process.platform === 'win32',
  })
  const step = {
    name,
    status: result.status,
    ok: result.status === 0,
    ms: Date.now() - started,
    tail: (result.stdout ?? '').trim().split('\n').slice(-3).join('\n'),
  }
  steps.push(step)
  console.log(`${step.ok ? 'PASS' : 'FAIL'} ${name} (${step.ms} ms)`)
  if (!step.ok) console.log(step.tail)
  return step
}

async function devServerUp() {
  try {
    const response = await fetch(base, { signal: AbortSignal.timeout(4000) })
    return response.ok
  } catch {
    return false
  }
}

const up = await devServerUp()
if (!up) {
  console.error(`Dev sunucusu yok: ${base} · önce "npm run dev" çalıştırın.`)
  process.exit(2)
}

if (withCheck) run('typecheck+lint+test', 'npm', ['run', 'check'])
run('plan4 types', 'node', ['scripts/plan4-mirror-shiny-check.mjs'], { SECTIONS: 'types' })
run('plan5 entry', 'node', ['scripts/plan5-entry-check.mjs'])
run('plan5 shield', 'node', ['scripts/plan5-shield-check.mjs'])

function readJson(path) {
  const full = resolve(root, path)
  if (!existsSync(full)) return null
  try {
    return JSON.parse(readFileSync(full, 'utf8'))
  } catch {
    return null
  }
}

const plan4 = readJson('artifacts/plan4/plan4-mirror-shiny-results.json')
const plan5 = readJson('artifacts/plan5/plan5-results.json')
const shield = readJson('artifacts/plan5/plan5-shield-results.json')
const sections = {
  plan4Types: plan4?.types?.ok ?? false,
  plan5Entry: plan5?.entry?.ok ?? false,
  plan5Arena: plan5?.arena?.ok ?? false,
  plan5Shop: plan5?.shop?.ok ?? false,
  plan5PcBox: plan5?.pcBox?.ok ?? false,
  plan5Avatar: plan5?.avatar?.ok ?? false,
  plan5Shield: shield?.ok ?? false,
}

const ok = steps.every((step) => step.ok) && Object.values(sections).every(Boolean)
const report = { ok, base, withCheck, steps, sections }
writeFileSync(resolve(out, 'scan-results.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify({ ok, sections }, null, 2))
process.exit(ok ? 0 : 1)
