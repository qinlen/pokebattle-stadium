import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://localhost:4173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/audio')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required'],
})
const page = await browser.newPage({ viewport: { width: 596, height: 849 }, deviceScaleFactor: 1 })

await page.addInitScript(() => {
  const w = window
  w.__osc = 0
  const OriginalContext = w.AudioContext
  w.AudioContext = class extends OriginalContext {
    constructor(...args) {
      super(...args)
      w.__audioCtx = this
    }
  }
  const originalStart = OscillatorNode.prototype.start
  OscillatorNode.prototype.start = function (...args) {
    w.__osc += 1
    return originalStart.apply(this, args)
  }
  const originalConnect = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (destination, ...rest) {
    const result = originalConnect.call(this, destination, ...rest)
    if (destination instanceof AudioDestinationNode) {
      const ctx = destination.context
      if (!ctx.__tap) {
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 512
        ctx.__tap = analyser
        originalConnect.call(this, analyser)
      } else {
        originalConnect.call(this, ctx.__tap)
      }
    }
    return result
  }
})

const errors = []
page.on('pageerror', (error) => errors.push(error.message))

const rms = () =>
  page.evaluate(() => {
    const ctx = window.__audioCtx
    if (!ctx || !ctx.__tap) return null
    const data = new Float32Array(ctx.__tap.fftSize)
    ctx.__tap.getFloatTimeDomainData(data)
    let sum = 0
    let peak = 0
    for (let i = 0; i < data.length; i += 1) {
      sum += data[i] * data[i]
      peak = Math.max(peak, Math.abs(data[i]))
    }
    return { rms: Math.sqrt(sum / data.length), peak }
  })

const oscCount = () => page.evaluate(() => window.__osc ?? 0)

await page.goto(base, { waitUntil: 'networkidle' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await page.getByRole('button', { name: /Serbest Savaş Arenasına Geç/ }).click()
await page.waitForSelector('.battle-stage', { timeout: 20000 })

const before = await oscCount()
await page.waitForTimeout(3200)
const after = await oscCount()
let peakLevel = { rms: 0, peak: 0 }
for (let i = 0; i < 12; i += 1) {
  const sample = await rms()
  if (sample && sample.peak > peakLevel.peak) peakLevel = sample
  await page.waitForTimeout(120)
}
const levelPlaying = peakLevel
await page.screenshot({ path: resolve(out, 'battle-music.png') })

const panelButton = page.getByRole('button', { name: 'Ses seviyeleri' })
await panelButton.click()
await page.waitForSelector('.nav-volume-panel', { timeout: 5000 })
const sliders = page.locator('.nav-volume-panel input[type=range]')
const sliderCount = await sliders.count()
const initialValues = await sliders.evaluateAll((nodes) => nodes.map((n) => n.value))
await page.screenshot({ path: resolve(out, 'volume-panel.png') })

await sliders.nth(2).fill('0')
await page.waitForTimeout(400)
const afterMusicZero = await rms()
const storedAfterZero = await page.evaluate(() => localStorage.getItem('pokebattle.audio.v1'))

await sliders.nth(2).fill('70')
await page.waitForTimeout(300)
const storedAfterSeventy = await page.evaluate(() => localStorage.getItem('pokebattle.audio.v1'))

await page.reload({ waitUntil: 'networkidle' })
await page.getByRole('button', { name: /Serbest Savaş Arenasına Geç/ }).click()
await page.waitForSelector('.battle-stage', { timeout: 20000 })
await page.getByRole('button', { name: 'Ses seviyeleri' }).click()
await page.waitForSelector('.nav-volume-panel', { timeout: 5000 })
const reloadedValues = await page.locator('.nav-volume-panel input[type=range]').evaluateAll((nodes) =>
  nodes.map((n) => n.value))

await page.getByTitle('Sesi Kapat').click()
await page.waitForTimeout(500)
const levelMuted = await rms()
const storedMuted = await page.evaluate(() => localStorage.getItem('pokebattle.audio.v1'))

await page.reload({ waitUntil: 'networkidle' })
await page.getByRole('button', { name: /Serbest Savaş Arenasına Geç/ }).click()
await page.waitForSelector('.battle-stage', { timeout: 20000 })
const muteIconAfterReload = await page.getByTitle('Sesi Aç').count()
const soundIconAfterReload = await page.getByTitle('Sesi Kapat').count()

await page.reload({ waitUntil: 'networkidle' })
const startButton = page.getByRole('button', { name: /ile Maceraya Başla/ })
if (await startButton.count()) await startButton.click()
await page.waitForSelector('.world-layout', { timeout: 20000 })
await page.waitForTimeout(800)
const mapBefore = await oscCount()
await page.waitForTimeout(2600)
const mapAfter = await oscCount()

console.log(JSON.stringify({
  music: {
    oscillatorsBefore: before,
    oscillatorsAfter: after,
    scheduledInWindow: after - before,
    rms: levelPlaying.rms,
    peak: levelPlaying.peak,
  },
  sliders: { count: sliderCount, initialValues },
  musicZero: { rms: afterMusicZero?.rms ?? null, stored: storedAfterZero },
  musicSeventy: { stored: storedAfterSeventy },
  reload: { sliderValues: reloadedValues },
  mute: { rms: levelMuted?.rms ?? null, stored: storedMuted, muteIconAfterReload, soundIconAfterReload },
  mapMusic: { scheduledInWindow: mapAfter - mapBefore },
  errors,
}, null, 2))

await browser.close()
