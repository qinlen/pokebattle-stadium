import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { PokemonInstance } from '../types/battle'
import { useMenuLayer } from '../hooks/useMenuLayer'
import { speciesTier, type SummonResult } from '../utils/gachaPool'
import { rarityStyle } from '../utils/gacha'
import { prefersReducedMotion } from '../utils/accessibility'
import { ivQuality } from '../utils/pokemonStats'
import { soundEngine } from '../utils/soundEngine'
import { PokemonSprite } from './PokemonSprite'
import { ItemIcon } from './ItemIcon'
import { ease, lightTools, noise, prepareArt, setStage, tau, unit, type Artwork } from './ceremonyArt'
import { drawSkyLights, LIGHTS_MS } from './summonLights'
import { drawPrism, drawPrismBurst, type CrystalVariant } from './SummonFocus'
import { drawAltar, drawSanctuary } from './summonAltar'
import { prepareEntrance, drawShinyHalo, drawSpirals } from './summonEntrance'
import { drawAmbient } from './summonAmbient'
import { drawGather, drawLegendaryAfterglow, drawRevealBurst } from './summonBurst'
import surgeSrc from '../assets/maps/summon-surge.webp'
import shrineScene from '../assets/maps/summon-shrine.webp'
import './SummonReveal.css'

const effects = {
  Common:    { light: '#bdeaff', glow: '#4484dc', rank: 1 },
  Uncommon:  { light: '#79ffcb', glow: '#0bb598', rank: 2 },
  Rare:      { light: '#69dcff', glow: '#285aff', rank: 3 },
  Epic:      { light: '#e4a5ff', glow: '#9734ff', rank: 4 },
  Legendary: { light: '#ffeb92', glow: '#ff851c', rank: 5 },
}
const REVEAL_MS = 5800
const SUMMON_MS = 8000

function drawField(canvas: HTMLCanvasElement, art: Artwork, scene: HTMLImageElement, source: 'gold' | 'crystal' | 'shrine', fx: typeof effects.Common, reduced: boolean, reveal: () => void, batch: boolean, shiny: boolean, skipRef: { current: boolean }, variant: CrystalVariant) {
  const context = canvas.getContext('2d')
  if (!context) { reveal(); return }
  const c = context
  const { light, glow, rank } = fx
  const shrine = source === 'shrine'
  const crystal = source === 'crystal'
  const speed = shrine ? 1 : batch ? 1.95 : 1.55 - rank * .09
  const entrance = prepareEntrance(art,rank,glow,light)
  const surge = rank === 5 ? new Image() : null
  if (surge) surge.src = surgeSrc
  let started = performance.now()
  let frame = 0, shown = false, landed = false, charging = false
  const { star, bloom } = lightTools(c)
  function render(now: number) {
    if (skipRef.current) {
      skipRef.current = false
      // Atla: açılış animasyonunu mevcut Pokémon gösterilecek şekilde ileri sar.
      started = now - (REVEAL_MS + 700) / speed
    }
    const rawElapsed = reduced ? SUMMON_MS : Math.max(0, now - started) * speed
    const elapsed = Math.min(SUMMON_MS, rawElapsed)
    const t = Math.max(0, elapsed - LIGHTS_MS)
    const charge = unit(t / (REVEAL_MS - LIGHTS_MS))
    const age = (elapsed - REVEAL_MS) / 1000
    const ambientAge = (rawElapsed - REVEAL_MS) / 1000
    const seconds = rawElapsed / 1000
    const rising = Math.max(0, rawElapsed - LIGHTS_MS) / 1000
    const flash = Math.exp(-Math.abs(age) * (age < 0 ? 21 : 11))
    const crystalFlash = crystal ? Math.exp(-Math.abs(age) * (age < 0 ? 12 : 7)) : 0
    if (!landed && elapsed >= LIGHTS_MS && t < 300) {
      landed = true
      soundEngine.playResonance()
    }
    if (!charging && age >= -.98 && age < 0) {
      charging = true
      soundEngine.playAwakening()
    }
    if (!shown && age >= 0) { shown = true; reveal() }
    const spread = setStage(canvas, c, 440)
    if (!reduced && (rank === 5 || !shrine)) {
      const push = (.056*ease(t/2600) + .06*ease((age+.23)/.23) - .116*ease(age/.64)) * (.5 + rank*.1) * (crystal ? 1.35 : 1)
      const recoil = age < 0 ? 0 : (crystal ? 9.5 : 4.1)*Math.exp(-age*(crystal ? 6.5 : 9))
      // Kristal: şarj boyunca büyüyen gerginlik titremesi, açılışta sert sarsıntı.
      const rumble = crystal && age < 0 ? 3.8*charge*charge : 0
      c.translate(recoil*Math.sin(age*79) + rumble*Math.sin(seconds*67), recoil*Math.sin(age*96) + rumble*Math.sin(seconds*83))
      if (crystal && age >= 0) c.rotate(recoil*.0018*Math.sin(age*71))
      c.scale(1+push,1+push)
    }
    const pillar = drawSanctuary(c, scene, spread)
    c.save()
    c.globalCompositeOperation = 'lighter'
    const build = ease((age+1.65)/1.45)*(1-ease(age/.35))
    if (rank === 5) {
      c.globalCompositeOperation = 'source-over'
      c.fillStyle = '#001a32'
      c.globalAlpha = build*.46
      c.fillRect(-spread,-400,2*spread,800)
      c.globalCompositeOperation = 'lighter'
    }
    const intensity = .12 + .12 * charge + .16 * flash + .1 * crystalFlash
    bloom(0, 14, 245, 235, glow, intensity)
    if (crystal) {
      // Kristal: geniş menekşe-camgöbeği hale ve dönen prizmatik ışık huzmeleri.
      bloom(0, 14, 335, 315, '#7b4dff', .12 + .1 * charge + .14 * flash + .14 * crystalFlash)
      bloom(0, 30, 255, 255, '#4fd8ff', .07 + .08 * charge + .1 * flash + .12 * crystalFlash)
      bloom(0, 20, 520, 430, '#f1e8ff', crystalFlash * .22)
      c.save()
      c.translate(0, 20)
      c.rotate(seconds * .22)
      for (let i = 0; i < 12; i++) {
        const a = i * tau / 12
        const len = 300 + 70 * Math.sin(i * 1.7 + seconds * 1.3)
        const ray = c.createLinearGradient(Math.cos(a) * 30, Math.sin(a) * 30, Math.cos(a) * len, Math.sin(a) * len)
        ray.addColorStop(0, i % 2 ? '#d9b8ff' : '#8fe6ff')
        ray.addColorStop(1, '#00000000')
        c.strokeStyle = ray
        c.globalAlpha = (.1 + .1 * charge + .16 * flash + .18 * crystalFlash) * (.6 + .4 * Math.sin(i * 2.1 + seconds * 2))
        c.lineWidth = i % 3 ? 2 : 4
        c.beginPath()
        c.moveTo(Math.cos(a) * 30, Math.sin(a) * 30)
        c.lineTo(Math.cos(a) * len, Math.sin(a) * len)
        c.stroke()
      }
      c.restore()
    }
    // Karanlık fonda farklı derinliklerde ışık tozu ve duman katmanları.
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4 + seconds * .045
      bloom(Math.cos(a) * (147 + i * 7), Math.sin(a) * 86 - 35, 76 + i * 4, 23 + i * 2, i % 3 ? glow : light, .034 + .026 * charge)
    }
    c.fillStyle = light
    for (let i = 0; i < 128; i++) {
      const px = (noise(i) * 2 - 1) * spread
      const py = 110 - (noise(i + 140) * 390 + seconds * (4 + i % 11)) % 390
      c.globalAlpha = (.3 + .25 * Math.sin(i + seconds * 2)) * unit((110 - py) / 42)
      if (i % 13 === 0) star(px, py, 2.8)
      else c.fillRect(px, py, .6 + i % 3 * .4, 1.3)
    }
    if (crystal) {
      // Kristal: yükselen ek ışık tozu, parıldayan kristal kırıntıları.
      for (let i = 0; i < 96; i++) {
        const px = (noise(i + 300) * 2 - 1) * spread
        const py = 110 - (noise(i + 440) * 390 + seconds * (8 + i % 17)) % 390
        const twinkle = .5 + .5 * Math.sin(i * 1.9 + seconds * 3.4)
        c.globalAlpha = (.2 + .55 * twinkle) * unit((110 - py) / 42)
        c.fillStyle = i % 4 === 0 ? '#9fe9ff' : i % 3 === 0 ? '#ffffff' : '#d7a8ff'
        if (i % 11 === 0) {
          c.save()
          c.translate(px, py)
          c.rotate(seconds * 1.1 + i)
          const s = 2.4 + 2.2 * twinkle
          c.beginPath()
          c.moveTo(0, -s); c.lineTo(s * .55, 0); c.lineTo(0, s); c.lineTo(-s * .55, 0); c.closePath()
          c.fill()
          c.restore()
        } else star(px, py, 1.6 + 1.8 * twinkle)
      }
    }
    bloom(0, 102, 282, 37, glow, .3 + .38 * flash)
    if (age < 0) {
      bloom(0, 68, 120, 86, glow, .19 + .28 * charge)
      for (let i = 0; i < 16 + rank * 8; i++) {
        const p = (noise(i) + seconds * (.41 + noise(i + 7) * .45)) % 1
        const a = i * 2.4 + p * 1.85
        const r = 66 + 225 * (1 - p) ** 2
        const px = r * Math.cos(a)
        const py = 24 + r * Math.sin(a) * .85
        c.globalAlpha = unit((103 - py) / 32) * Math.sin(p * Math.PI) * charge
        c.strokeStyle = light
        c.lineWidth = i % 4 ? .9 : 1.7
        c.beginPath()
        c.moveTo(px, py)
        c.lineTo(px + Math.cos(a - .6) * (3 + charge * 14), py + Math.sin(a - .6) * (3 + charge * 14))
        c.stroke()
      }
      if (crystal) {
        // Kristal: merkeze doğru dönen kristal parçaları.
        for (let i = 0; i < 14; i++) {
          const p = (noise(i + 70) + seconds * (.5 + noise(i + 90) * .5)) % 1
          const a = i * tau / 14 + seconds * .7
          const r = 210 * (1 - p) + 26
          const x = Math.cos(a) * r, y = 30 + Math.sin(a) * r * .8
          c.save()
          c.translate(x, y)
          c.rotate(a + seconds * 2.4)
          c.scale(.7 + .5 * Math.sin(seconds * 3 + i), 1)
          c.globalAlpha = charge * Math.sin(p * Math.PI) * .9
          c.fillStyle = i % 2 ? '#8fe6ff' : '#d7a8ff'
          c.beginPath()
          c.moveTo(0, -8); c.lineTo(4.5, 0); c.lineTo(0, 8); c.lineTo(-4.5, 0); c.closePath()
          c.fill()
          c.restore()
        }
      }
      if (rank >= 4 || crystal) drawGather(c, seconds, charge, rank, crystal, light)
    } else {
      const burst = Math.exp(-age * 3.8)
      bloom(0, 3, 115, 146, light, .1 + .18 * burst)
      drawRevealBurst(c, age, rank, crystal, shiny, light, glow, spread)
      if (rank === 3) {
        for (let i = 0; i < rank * 3; i++) {
          const px = (noise(i + 5) - .5) * 330
          bloom(px, -70 + 35 * Math.sin(i + seconds), 3 + i % 4 * 4, 240, light, (.08 + .48 * burst) * (rank - 2) / 3)
        }
      }
      for (let i = 0; i < 30 + rank * 14; i++) {
        const a = i * 2.39996
        const p = unit(age / (.64 + noise(i + 81) * 1.68))
        if (p === 1) continue
        const r = (94 + noise(i + 15) * 280) * (1 - (1 - p) ** 3)
        const px = Math.cos(a) * r
        const py = Math.sin(a) * r * .77 + 180 * p * p - 70 * p
        if (py > 119) continue
        c.globalAlpha = (1 - p) * unit((119 - py) / 28)
        c.strokeStyle = i % 4 ? light : '#ffffff'
        c.lineWidth = .7 + i % 3 * .58
        c.beginPath()
        c.moveTo(px, py)
        c.lineTo(px - Math.cos(a) * 34 * burst, py - Math.sin(a) * 25 * burst - 6 * p)
        c.stroke()
        if (i % 6 === 0) star(px, py, 4 * (1 - p))
      }
      if (crystal) {
        // Kristal: patlamayla savrulan kristal parçaları ve ikinci ışık halkası.
        for (let i = 0; i < 30; i++) {
          const a = i * 2.39996 + .6
          const p = unit(age / (.7 + noise(i + 120) * 1.5))
          if (p === 1) continue
          const r = (70 + noise(i + 60) * 250) * (1 - (1 - p) ** 3)
          const x = Math.cos(a) * r
          const y = Math.sin(a) * r * .72 + 150 * p * p - 50 * p
          if (y > 119) continue
          c.save()
          c.translate(x, y)
          c.rotate(a + p * 3.2)
          c.scale(.5 + .5 * Math.abs(Math.sin(p * 7 + i)), 1)
          c.globalAlpha = (1 - p) * unit((119 - y) / 26) * .95
          c.fillStyle = i % 3 ? '#8fe6ff' : '#d7a8ff'
          c.beginPath()
          c.moveTo(0, -10); c.lineTo(5.5, 0); c.lineTo(0, 10); c.lineTo(-5.5, 0); c.closePath()
          c.fill()
          c.fillStyle = '#ffffffcc'
          c.beginPath()
          c.moveTo(0, -10); c.lineTo(5.5, 0); c.lineTo(0, 2); c.closePath()
          c.fill()
          c.restore()
        }
        const ring = unit(age / .9)
        if (ring < 1) {
          const radius = 40 + 300 * (1 - (1 - ring) ** 3)
          c.globalAlpha = (1 - ring) * .85
          c.strokeStyle = '#b9a2ff'
          c.lineWidth = 1.5 + (1 - ring) * 3
          c.beginPath()
          c.ellipse(0, 97, radius, radius * .16, 0, 0, tau)
          c.stroke()
        }
      }
      if (rank >= 4) {
        for (let i = 0; i < rank * 2; i++) {
          const a = i * 2.4 + seconds * .06
          const px = Math.cos(a) * (112 + noise(i) * 79)
          const py = Math.sin(a) * 104 - 9
          const brightness = .55 + .44 * Math.sin(seconds * 3.5 + i)
          bloom(px, py, 14, 14, glow, brightness)
          c.globalAlpha = brightness
          star(px, py, 7 * brightness)
        }
      }
    }
    if (rank === 4 && age > -1.16) {
      // Önce çatlak ilerler, ardından iki kenar ayrılıp kristalleri dışarı fırlatır.
      const crack = unit((age + 1.16) / .76)
      const split = 1 - (1 - unit((age + .05) / .55)) ** 3
      const width = 9 * crack + 112 * split
      c.save()
      c.rotate(.23)
      c.globalCompositeOperation = 'source-over'
      const edge = (side: number, i: number) => {
        const v = (i - 16) / 16
        const jag = (noise(i + 30) - .5) * 24
        c.lineTo(jag + side * width * (1 - v * v) * (.85 + .26 * noise(i)), (v * 167 - 25) * crack)
      }
      c.beginPath()
      for (let i = 0; i <= 32; i++) edge(1, i)
      for (let i = 32; i >= 0; i--) edge(-1, i)
      c.closePath()
      c.globalAlpha = crack * .48 * (1-ease(age/.78))
      c.fillStyle = '#100825'
      c.fill()
      c.lineJoin = 'round'
      for (const [stroke, color] of [[17, '#8620ff40'], [7, '#bc49ff90'], [2, '#fff2ff']] as const) {
        c.strokeStyle = color
        c.lineWidth = stroke
        c.stroke()
      }
      c.globalCompositeOperation = 'lighter'
      bloom(0, 0, width * 1.6, 197, '#953aff', .76 * (1 - ease((age - .2) / 1.3)))
      for (const side of [-1, 1]) {
        for (let j = 0; j < 5; j++) {
          const start = (j - 2) * 63
          c.beginPath()
          c.moveTo(side * width * .8, start)
          for (let i = 1; i <= 9; i++) {
            const seed = j * 24 + i + Math.floor(seconds * 9) * 13
            c.lineTo(side * (width * .8 + i * 13), start + (noise(seed) - .5) * 32 + (j - 2) * i * 2)
          }
          c.strokeStyle = j % 2 ? '#82dfff' : light
          c.lineWidth = 1.25
          c.globalAlpha = crack * (.5 + .46 * Math.sin(seconds * 14 + j * 4)) * (1 - unit(age / 1.3))
          c.stroke()
        }
      }
      c.restore()
      c.save()
      c.globalCompositeOperation = 'source-over'
      for (let i = 0; i < 26; i++) {
        const angle = i * 2.4 + seconds * .09
        const r = 73 + split * (49 + 119 * noise(i)) + 24 * Math.sin(i + seconds * 2)
        c.save()
        c.translate(Math.cos(angle) * r, Math.sin(angle) * r * .64 - 14)
        c.rotate(angle + 1.2 + split * 2.5)
        c.scale(.34 + .66 * Math.abs(Math.sin(i + seconds * 1.6)), .45 + noise(i + 9))
        c.globalAlpha = crack * .91 * (1-ease((age-.25)/1.2))
        c.fillStyle = i % 3 ? '#8625ca' : '#4361dd'
        c.strokeStyle = i % 3 ? '#f6afff' : '#95faff'
        c.lineWidth = 1
        c.beginPath()
        c.moveTo(0, -20); c.lineTo(7, 2); c.lineTo(0, 15); c.lineTo(-6, 3); c.closePath()
        c.fill(); c.stroke()
        c.fillStyle = '#ffffffbc'
        c.beginPath()
        c.moveTo(0, -20); c.lineTo(7, 2); c.lineTo(0, 6); c.fill()
        c.restore()
      }
      c.restore()
    }
    c.restore()
    drawSkyLights(c, seconds, spread, rank, light, glow, crystal)
    if (!shrine && elapsed < LIGHTS_MS + 1580) {
      const power = ease(elapsed / LIGHTS_MS)
      const split = (elapsed - LIGHTS_MS + 80) / 1000
      if (split < .44) {
        c.save()
        c.translate(0, 17 * power - 7)
        drawPrism(c, seconds, variant, power, ease(split / .44))
        c.restore()
      }
      drawPrismBurst(c,split,light,glow,rank,variant)
    }
    if (elapsed >= LIGHTS_MS) {
      drawAltar(c, rising, age, charge, source === 'gold', light, glow, pillar, surge, crystal, rank)
      drawSpirals(c, rising, age, rank, light, false, crystal)
      if (shiny) drawShinyHalo(c, age, seconds)
      drawAmbient(c, seconds, age, rank, crystal, light, glow, false)
      entrance(c, age, seconds)
      drawAmbient(c, seconds, age, rank, crystal, light, glow, true)
      drawSpirals(c, rising, age, rank, light, true, crystal)
    }
    if (rank === 5) drawLegendaryAfterglow(c, ambientAge)
    if (!reduced || elapsed < SUMMON_MS) frame = requestAnimationFrame(render)
  }
  frame = requestAnimationFrame(render)
  return () => cancelAnimationFrame(frame)
}

export function SummonSummary({ results, trial, onInspect, onDone }: {
  results: SummonResult[]
  trial: boolean
  onInspect: (uid: string) => void
  onDone: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const shinyCount = results.filter(result => result.mon.shiny).length
  useMenuLayer(true, onDone, '[data-summon-summary]')
  useLayoutEffect(() => {
    const panel = dialog.current!
    panel.showModal()
    return () => panel.close()
  }, [])
  return <dialog ref={dialog} data-summon-summary aria-label="10’lu çağırma sonuçları"
    className="summon-scroll m-auto w-[min(96vw,1050px)] max-w-none max-h-[96dvh] rounded-3xl border border-[var(--rule)] bg-[var(--paper)] p-3 sm:p-6 text-[var(--ink)] backdrop:bg-slate-950/85"
    onCancel={onDone} onClick={e => e.stopPropagation()}>
    <div className="flex flex-wrap items-center justify-between gap-2 mb-3 sm:mb-5">
      <div>
        <h3 className="font-black text-base sm:text-xl">10’lu çağırma
          {shinyCount > 0 && <span className="summon-shiny"><ItemIcon item="shiny" />{shinyCount} Shiny</span>}
        </h3>
        <p className="text-xs text-[var(--muted)]">{trial ? 'Deneme · Pokémon’lar kaydedilmedi.' : 'Koleksiyonuna eklendi. İncelemek için bir Pokémon seç.'}</p>
      </div>
      <button data-back type="button" className="min-h-11 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] px-4 text-sm font-bold" onClick={onDone}>Tamam</button>
    </div>
    <ol className="grid grid-cols-2 md:grid-cols-5 gap-2 sm:gap-3">
      {results.map(({ mon, guaranteed, placedInParty }, index) => {
        const tier = speciesTier(mon.speciesId)
        const style = rarityStyle(tier)
        return <li key={index} data-result={mon.speciesId} data-shiny-result={mon.shiny || undefined} className="relative min-w-0 rounded-2xl border bg-[var(--soft)] py-1 px-1 md:p-3 text-center"
          style={{ animationDelay: index * 55 + 'ms', borderColor: style.border, backgroundImage: 'radial-gradient(ellipse at 50% 35%, ' + style.border + '4a, transparent 75%)' }}>
          <div className="flex items-center justify-center gap-1">
            <span className="text-[10px] text-[var(--muted)]">#{index + 1}</span>
            <span className="rounded-md px-1.5 py-0.5 text-[10px] font-bold" style={{ background: style.bg, color: style.color }}>{style.label}{guaranteed && ' · Garanti'}</span>
          </div>
          <PokemonSprite speciesId={mon.speciesId} shiny={mon.shiny} name={mon.name} dexNumber={mon.dexNumber} side="front" still
            className="mx-auto size-[clamp(2rem,5.5dvh,4rem)] md:size-[clamp(4rem,14dvh,9rem)]" />
          <p className="font-extrabold text-xs md:text-base [overflow-wrap:anywhere]">{mon.shiny && <span className="summon-shiny">Shiny </span>}{mon.name}</p>
          <p className="text-[11px] md:text-sm tabular-nums">Lv.{mon.level} · <b>IV %{ivQuality(mon.ivs).percent}</b></p>
          {!trial && <p className="text-[10px] md:text-xs text-[var(--muted)]">{placedInParty ? 'Takımda' : 'PC kutusunda'}</p>}
          {!trial && <button type="button" aria-label={(mon.shiny ? 'Shiny ' : '') + mon.name + ' · İncele'} className="absolute inset-0 rounded-2xl hover:bg-white/10" onClick={() => onInspect(mon.uid)} />}
        </li>
      })}
    </ol>
  </dialog>
}

export function SummonReveal({ mon, onDone, trial, position, onSkip, source, variant }: {
  mon: PokemonInstance
  onDone: () => void
  trial?: boolean
  source: 'gold' | 'crystal' | 'shrine'
  variant?: CrystalVariant
  position?: number
  onSkip?: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [fallback, setFallback] = useState(false)
  const shrine = source === 'shrine'
  const tier = speciesTier(mon.speciesId)
  const fx = effects[tier]
  const [opened, setOpened] = useState(false)
  const skipRef = useRef(false)
  const batch = Boolean(onSkip)
  const quality = ivQuality(mon.ivs)
  useMenuLayer(true, onSkip ?? onDone, '[data-summon-reveal]')
  useLayoutEffect(() => {
    const panel = dialog.current!
    panel.showModal()
    const reduced = prefersReducedMotion()
    let active = true
    let stop: (() => void) | undefined
    const reveal = () => {
      setOpened(true)
      if (fx.rank === 5 && !reduced) soundEngine.playHit(1)
      if (fx.rank === 5 || mon.shiny) soundEngine.playShiny()
      else if (fx.rank === 4) soundEngine.playResonance()
      else soundEngine.playSendOut()
    }
    const scene = new Image()
    scene.src = shrineScene
    Promise.all([prepareArt(mon), scene.decode()]).then(([art]) => {
      if (!active) return
      if (!canvas.current?.getContext('2d')) throw new Error('Canvas')
      if (!shrine && !reduced) soundEngine.playSummon(fx.rank)
      stop = drawField(canvas.current, art, scene, source, fx, reduced, reveal, batch, !!mon.shiny && !shrine, skipRef, variant ?? (source === 'crystal' ? 'violet' : 'gold'))
    }).catch(() => {
      if (!active) return
      setFallback(true)
      reveal()
    })
    return () => { active = false; stop?.(); panel.close() }
  }, [fx, mon, source, shrine, batch, variant])
  useLayoutEffect(() => {
    if (!shrine || !opened) return
    const timer = window.setTimeout(onDone, prefersReducedMotion() ? 1650 : SUMMON_MS - REVEAL_MS)
    return () => window.clearTimeout(timer)
  }, [shrine, opened, onDone])
  return (
    <dialog ref={dialog} data-summon-reveal={tier} data-opened={opened} data-source={source} data-shiny-result={mon.shiny && !shrine || undefined}
      className="summon-stage" aria-label="Çağırma sonucu"
      style={{ '--light': fx.light, '--glow': fx.glow } as CSSProperties}
      onCancel={onSkip ?? onDone} onClick={e => e.stopPropagation()}>
      <canvas ref={canvas} aria-hidden="true" />
      {fallback && <div className="summon-creature" aria-hidden="true">
        <PokemonSprite speciesId={mon.speciesId} dexNumber={mon.dexNumber} shiny={mon.shiny} name={mon.name} side="front" className="w-full h-full" />
      </div>}
      {opened && <div className="summon-caption" role="status">
        <strong>{!shrine && mon.shiny && <span className="summon-shiny"><ItemIcon item="shiny" />Shiny</span>}
          {shrine ? 'Nadir sunak · ' : trial && 'Deneme · '}{rarityStyle(tier).label}</strong>
        <h3>{shrine && mon.shiny && '✦ Shiny '}{mon.name}</h3>
        <p>Lv.{mon.level}{!shrine && <> · IV %{quality.percent} · {quality.label}</>}</p>
      </div>}
      <button data-back type="button" onClick={() => { if (!opened && !shrine) skipRef.current = true; else onDone() }}>
        {!opened ? 'Atla' : shrine ? 'Savaşa geç' : !onSkip ? 'Devam et' : position === 10 ? 'Tümünü gör' : 'Sıradaki'}
      </button>
      {onSkip && <>
        <b className="absolute left-5 top-5 tabular-nums">{position} / 10</b>
        <button className="skip-batch" type="button" onClick={onSkip}>Tümünü atla</button>
      </>}
    </dialog>
  )
}
