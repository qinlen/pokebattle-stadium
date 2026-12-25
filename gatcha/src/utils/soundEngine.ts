import type { MapTileType } from '../types/rpg'
import { CAPTURE_MS } from '../types/vfx'
export type AudioBus = 'sfx' | 'music' | 'ambience'
export type MusicTrack = 'map' | 'battle' | 'boss'
export type AudioVolumes = { master: number; sfx: number; music: number; ambience: number }

const STORAGE_KEY = 'pokebattle.audio.v1'
const CROSSFADE_SECONDS = 4
const DEFAULT_VOLUMES: AudioVolumes = { master: 0.85, sfx: 1, music: 0.5, ambience: 0.5 }

const clamp01 = (value: number) => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0))
const midiToFreq = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

interface TrackSpec {
  bpm: number
  chords: number[][]
  arp: number[]
  padWave: OscillatorType
  arpWave: OscillatorType
  cutoff: number
  padLevel: number
  arpLevel: number
  bass: boolean
}

const TRACKS: Record<MusicTrack, TrackSpec> = {
  map: {
    bpm: 84,
    chords: [
      [60, 64, 67],
      [55, 59, 62],
      [57, 60, 64],
      [53, 57, 60],
    ],
    arp: [0, 1, 2, 1, 0, 2, 1, 2, 0, 1, 2, 1, 2, 1, 0, 1],
    padWave: 'triangle',
    arpWave: 'sine',
    cutoff: 1800,
    padLevel: 0.09,
    arpLevel: 0.07,
    bass: false,
  },
  battle: {
    bpm: 132,
    chords: [
      [57, 60, 64],
      [53, 57, 60],
      [60, 64, 67],
      [55, 59, 62],
    ],
    arp: [0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 2, 1, 2],
    padWave: 'sawtooth',
    arpWave: 'triangle',
    cutoff: 1200,
    padLevel: 0.07,
    arpLevel: 0.08,
    bass: true,
  },
  boss: {
    bpm: 148,
    chords: [
      [52, 55, 59],
      [55, 59, 62],
      [53, 57, 60],
      [51, 55, 59],
    ],
    arp: [0, 2, 1, 2, 0, 1, 2, 0, 2, 1, 0, 2, 1, 2, 1, 0],
    padWave: 'sawtooth',
    arpWave: 'square',
    cutoff: 1450,
    padLevel: 0.065,
    arpLevel: 0.06,
    bass: true,
  },
}

const BIOME_TRANSPOSE: Record<string, number> = {
  'verdant-meadow': 0,
  'azure-coast': 2,
  'obsidian-mines': -3,
  'crimson-caldera': -5,
  'aether-ruins': 4,
  'apex-sanctum': 5,
}

export type AmbienceKind = 'wind' | 'wave' | 'cave'

export interface TypeVoice {
  wave: OscillatorType
  cutoff: number
  sweep: 'up' | 'down' | 'flat'
  base: number
}

/** 18 tür için osilatör tipi, filtre kesimi ve süpürme yönü. */
export const TYPE_VOICE: Record<string, TypeVoice> = {
  Normal: { wave: 'triangle', cutoff: 2600, sweep: 'flat', base: 330 },
  Fire: { wave: 'sawtooth', cutoff: 3200, sweep: 'down', base: 392 },
  Water: { wave: 'sine', cutoff: 1500, sweep: 'up', base: 262 },
  Ice: { wave: 'sine', cutoff: 5200, sweep: 'up', base: 587 },
  Grass: { wave: 'triangle', cutoff: 2000, sweep: 'up', base: 294 },
  Electric: { wave: 'square', cutoff: 6400, sweep: 'up', base: 660 },
  Fighting: { wave: 'square', cutoff: 1800, sweep: 'down', base: 196 },
  Rock: { wave: 'sawtooth', cutoff: 900, sweep: 'down', base: 110 },
  Ground: { wave: 'sawtooth', cutoff: 700, sweep: 'down', base: 98 },
  Psychic: { wave: 'sine', cutoff: 4200, sweep: 'up', base: 523 },
  Ghost: { wave: 'triangle', cutoff: 1200, sweep: 'down', base: 175 },
  Fairy: { wave: 'sine', cutoff: 5600, sweep: 'up', base: 784 },
  Dark: { wave: 'square', cutoff: 1000, sweep: 'down', base: 147 },
  Bug: { wave: 'square', cutoff: 3000, sweep: 'up', base: 349 },
  Flying: { wave: 'triangle', cutoff: 4800, sweep: 'up', base: 440 },
  Dragon: { wave: 'sawtooth', cutoff: 2400, sweep: 'down', base: 220 },
  Poison: { wave: 'square', cutoff: 1600, sweep: 'down', base: 233 },
  Steel: { wave: 'triangle', cutoff: 3800, sweep: 'flat', base: 494 },
}

const AMBIENCE_SPEC: Record<AmbienceKind, { filter: number; q: number; level: number; lfo: number }> = {
  wind: { filter: 620, q: 0.7, level: 0.05, lfo: 0.13 },
  wave: { filter: 340, q: 0.9, level: 0.06, lfo: 0.09 },
  cave: { filter: 180, q: 1.4, level: 0.045, lfo: 0.05 },
}

export const AMBIENCE_DUCK_DB = -12

interface ToneOptions {
  freq: number
  type: OscillatorType
  start: number
  dur: number
  level: number
  bus?: AudioBus
  target?: AudioNode
  sweepTo?: number
  attack?: number
  filter?: number
}

interface NoiseOptions {
  start: number
  dur: number
  level: number
  filter?: number
  bus?: AudioBus
  target?: AudioNode
}

export class SoundEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private analyser: AnalyserNode | null = null
  private buses: Partial<Record<AudioBus, GainNode>> = {}
  private levels = new Float32Array(512)
  private volumes: AudioVolumes = { ...DEFAULT_VOLUMES }
  private _enabled = true
  private _reducedSound = false
  private _startMuted = false
  private ambience: { source: AudioBufferSourceNode; gain: GainNode; lfo: OscillatorNode } | null = null
  private ambienceKind: AmbienceKind | null = null
  private ambienceDucked = false
  private track: MusicTrack | null = null
  private trackRegion = 'verdant-meadow'
  private trackGain: GainNode | null = null
  private trackTimer: number | null = null
  private trackStep = 0
  private trackNextTime = 0
  private visibilityBound = false

  constructor() {
    this.load()
    if (this._startMuted) this._enabled = false
    this.bindVisibility()
  }

  public get enabled() {
    return this._enabled
  }

  public set enabled(next: boolean) {
    this._enabled = next
    this.applyVolumes()
    this.persist()
  }

  public get currentTrack(): MusicTrack | null {
    return this.track
  }

  public get reducedSound() {
    return this._reducedSound
  }

  public set reducedSound(next: boolean) {
    this._reducedSound = next
    this.applyVolumes()
    this.persist()
  }

  public get startMuted() {
    return this._startMuted
  }

  public set startMuted(next: boolean) {
    this._startMuted = next
    this.persist()
  }

  public get currentAmbience(): AmbienceKind | null {
    return this.ambienceKind
  }

  public get ambienceDuckDb(): number {
    return this.ambienceDucked ? AMBIENCE_DUCK_DB : 0
  }

  public getVolumes(): AudioVolumes {
    return { ...this.volumes }
  }

  public setVolume(bus: AudioBus | 'master', value: number) {
    this.volumes[bus] = clamp01(value)
    this.applyVolumes()
    this.persist()
  }

  public getLevel(): number {
    if (!this.analyser) return 0
    this.analyser.getFloatTimeDomainData(this.levels)
    let sum = 0
    for (let i = 0; i < this.levels.length; i += 1) sum += this.levels[i] * this.levels[i]
    return Math.sqrt(sum / this.levels.length)
  }

  private load() {
    if (typeof localStorage === 'undefined') return
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as Partial<AudioVolumes> & { muted?: boolean; reducedSound?: boolean; startMuted?: boolean }
      for (const bus of ['master', 'sfx', 'music', 'ambience'] as const) {
        const value = parsed[bus]
        if (typeof value === 'number') this.volumes[bus] = clamp01(value)
      }
      if (typeof parsed.muted === 'boolean') this._enabled = !parsed.muted
      if (typeof parsed.reducedSound === 'boolean') this._reducedSound = parsed.reducedSound
      if (typeof parsed.startMuted === 'boolean') this._startMuted = parsed.startMuted
    } catch {
      this.volumes = { ...DEFAULT_VOLUMES }
    }
  }

  private persist() {
    if (typeof localStorage === 'undefined') return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        ...this.volumes,
        muted: !this._enabled,
        reducedSound: this._reducedSound,
        startMuted: this._startMuted,
      }))
    } catch {
      /* depolama kapalıysa tercih yalnızca bu oturumda geçerli */
    }
  }

  private bindVisibility() {
    if (this.visibilityBound || typeof document === 'undefined') return
    this.visibilityBound = true
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return
      if (document.hidden) {
        this.ctx.suspend().catch(() => {})
      } else if (this._enabled) {
        this.ctx.resume().catch(() => {})
      }
    })
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      const ctx = new Ctor()
      const master = ctx.createGain()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 512
      master.connect(analyser)
      analyser.connect(ctx.destination)
      const buses: Partial<Record<AudioBus, GainNode>> = {}
      for (const name of ['sfx', 'music', 'ambience'] as const) {
        const gain = ctx.createGain()
        gain.connect(master)
        buses[name] = gain
      }
      this.ctx = ctx
      this.master = master
      this.analyser = analyser
      this.buses = buses
      this.applyVolumes()
    }
    if (this.ctx.state === 'suspended' && !(typeof document !== 'undefined' && document.hidden)) {
      this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  private applyVolumes() {
    const ctx = this.ctx
    if (!ctx) return
    const now = ctx.currentTime
    this.master?.gain.setTargetAtTime(this._enabled ? this.volumes.master : 0, now, 0.02)
    const duck = this.ambienceDucked ? 10 ** (AMBIENCE_DUCK_DB / 20) : 1
    const scale: Record<AudioBus, number> = {
      sfx: this._reducedSound ? 0.5 : 1,
      music: this._reducedSound ? 0.7 : 1,
      ambience: this._reducedSound ? 0 : duck,
    }
    for (const name of ['sfx', 'music', 'ambience'] as const) {
      this.buses[name]?.gain.setTargetAtTime(this.volumes[name] * scale[name], now, 0.02)
    }
    if (this.ambience) {
      const spec = AMBIENCE_SPEC[this.ambienceKind ?? 'wind']
      this.ambience.gain.gain.setTargetAtTime(spec.level, now, 0.05)
    }
  }

  private tone({ freq, type, start, dur, level, bus = 'sfx', target, sweepTo, attack = 0.005, filter }: ToneOptions) {
    const ctx = this.ctx
    if (!ctx) return
    const destination = target ?? this.buses[bus]
    if (!destination) return
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, start)
    if (sweepTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, sweepTo), start + dur)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), start + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
    osc.connect(gain)
    if (filter) {
      const lowpass = ctx.createBiquadFilter()
      lowpass.type = 'lowpass'
      lowpass.frequency.setValueAtTime(filter, start)
      gain.connect(lowpass)
      lowpass.connect(destination)
    } else {
      gain.connect(destination)
    }
    osc.start(start)
    osc.stop(start + dur + 0.02)
  }

  private noise({ start, dur, level, filter = 2400, bus = 'sfx', target }: NoiseOptions) {
    const ctx = this.ctx
    if (!ctx) return
    const destination = target ?? this.buses[bus]
    if (!destination) return
    const frames = Math.max(1, Math.floor(ctx.sampleRate * dur))
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames)
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const bandpass = ctx.createBiquadFilter()
    bandpass.type = 'bandpass'
    bandpass.frequency.setValueAtTime(filter, start)
    bandpass.Q.value = 1.2
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(level, start)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
    source.connect(bandpass)
    bandpass.connect(gain)
    gain.connect(destination)
    source.start(start)
    source.stop(start + dur)
  }

  public playFootstep(tile: MapTileType, stepMs: number) {
    if (!this._enabled || !this.ctx || this.ctx.state !== 'running') return
    const start = this.ctx.currentTime + stepMs * .00066
    const grass = tile === 'grass'
    const hard = tile === 'stairs' || tile === 'crystal'
    this.noise({ start, dur: grass ? .16 : .09, filter: grass ? 3200 : hard ? 1250 : 670, level: .078 })
    if (grass) this.noise({ start: start + .04, dur: .15, filter: 1800, level: .055 })
    if (tile === 'bridge') this.tone({ type: 'sine', freq: 174, sweepTo: 90, start, dur: .112, level: .045 })
  }

  public playClick() {
    const ctx = this.ensureContext()
    if (!ctx || !this._enabled) return
    const now = ctx.currentTime
    this.tone({ freq: 520, sweepTo: 760, type: 'sine', start: now, dur: 0.06, level: 0.06 })
  }

  public playHover() {
    const ctx = this.ensureContext()
    if (!ctx || !this._enabled) return
    const now = ctx.currentTime
    this.tone({ freq: 880, type: 'sine', start: now, dur: 0.035, level: 0.022 })
  }

  public playSendOut() {
    const ctx = this.ensureContext()
    if (!ctx || !this._enabled) return
    const now = ctx.currentTime
    ;[440, 554.37, 659.25, 880].forEach((freq, i) => {
      this.tone({ freq, type: 'triangle', start: now + i * 0.045, dur: 0.14, level: 0.08 })
    })
  }

  public playMove(moveType: string, isStatus: boolean) {
    const ctx = this.ensureContext()
    if (!ctx || !this._enabled) return
    const now = ctx.currentTime

    if (isStatus) {
      ;[392, 493.88, 587.33, 783.99].forEach((freq, i) => {
        this.tone({ freq, type: 'sine', start: now + i * 0.07, dur: 0.18, level: 0.08 })
      })
      return
    }

    if (moveType === 'Ground' || moveType === 'Rock') {
      this.tone({ freq: 110, sweepTo: 42, type: 'sawtooth', start: now, dur: 0.33, level: 0.14 })
      return
    }

    const voice = TYPE_VOICE[moveType] ?? TYPE_VOICE.Normal
    const sweepTo = voice.sweep === 'up' ? voice.base * 1.9 : voice.sweep === 'down' ? voice.base * 0.55 : undefined
    this.tone({
      freq: voice.base,
      sweepTo,
      type: voice.wave,
      start: now,
      dur: 0.26,
      level: 0.11,
      filter: voice.cutoff,
    })
  }

  public playEncounter() {
    const ctx = this.ensureContext()
    if (!ctx || !this._enabled) return
    const now = ctx.currentTime
    this.tone({ freq: 180, sweepTo: 720, type: 'sawtooth', start: now, dur: 0.32, level: 0.12, filter: 2600 })
    this.tone({ freq: 90, type: 'square', start: now + 0.04, dur: 0.28, level: 0.08, filter: 900 })
    this.noise({ start: now + 0.02, dur: 0.34, level: 0.05, filter: 3200 })
  }

  public startAmbience(kind: AmbienceKind) {
    const ctx = this.ensureContext()
    if (!ctx) return
    if (this.ambienceKind === kind && this.ambience) return
    this.stopAmbience()
    const bus = this.buses.ambience
    if (!bus) return
    const spec = AMBIENCE_SPEC[kind]
    const seconds = 4
    const frames = Math.floor(ctx.sampleRate * seconds)
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let last = 0
    for (let i = 0; i < frames; i += 1) {
      last = last * 0.92 + (Math.random() * 2 - 1) * 0.08
      data[i] = last
    }
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const bandpass = ctx.createBiquadFilter()
    bandpass.type = 'bandpass'
    bandpass.frequency.value = spec.filter
    bandpass.Q.value = spec.q
    const gain = ctx.createGain()
    gain.gain.value = spec.level
    const lfo = ctx.createOscillator()
    const lfoGain = ctx.createGain()
    lfo.frequency.value = spec.lfo
    lfoGain.gain.value = spec.filter * 0.35
    lfo.connect(lfoGain)
    lfoGain.connect(bandpass.frequency)
    source.connect(bandpass)
    bandpass.connect(gain)
    gain.connect(bus)
    source.start()
    lfo.start()
    this.ambience = { source, gain, lfo }
    this.ambienceKind = kind
    this.applyVolumes()
  }

  public stopAmbience() {
    const node = this.ambience
    this.ambience = null
    this.ambienceKind = null
    if (!node) return
    try {
      node.source.stop()
      node.lfo.stop()
      node.source.disconnect()
      node.lfo.disconnect()
      node.gain.disconnect()
    } catch {
      /* düğüm zaten bırakıldı */
    }
  }

  public setAmbienceDuck(ducked: boolean) {
    if (this.ambienceDucked === ducked) return
    this.ambienceDucked = ducked
    this.applyVolumes()
  }

  public playHit(effectiveness: number) {
    const ctx = this.ensureContext()
    if (!ctx || !this._enabled) return
    const now = ctx.currentTime
    if (effectiveness >= 2) {
      this.tone({ freq: 260, sweepTo: 90, type: 'square', start: now, dur: 0.23, level: 0.14 })
    } else if (effectiveness < 1) {
      this.tone({ freq: 150, sweepTo: 85, type: 'sine', start: now, dur: 0.14, level: 0.07 })
    } else {
      this.tone({ freq: 210, sweepTo: 75, type: 'triangle', start: now, dur: 0.18, level: 0.11 })
    }
  }

  public playResonance() {
    const ctx = this.ensureContext()
    if (!ctx || !this._enabled) return
    const now = ctx.currentTime
    ;[523.25, 659.25, 783.99].forEach((freq, index) => {
      this.tone({ freq, type: 'triangle', start: now + index * 0.05, dur: 0.2, level: 0.09, attack: 0.02 })
    })
  }

  public playVictory() {
    const ctx = this.ensureContext()
    if (!ctx || !this._enabled) return
    const now = ctx.currentTime
    ;[523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      this.tone({ freq, type: 'triangle', start: now + i * 0.1, dur: 0.35, level: 0.12 })
    })
  }

  public playFaint() {
    const ctx = this.ensureContext()
    if (!ctx || !this._enabled) return
    const now = ctx.currentTime
    this.tone({ freq: 320, sweepTo: 70, type: 'sawtooth', start: now, dur: 0.5, level: 0.1, filter: 1400 })
  }

  public playLevelUp() {
    const ctx = this.ensureContext()
    if (!ctx || !this._enabled) return
    const now = ctx.currentTime
    ;[523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      this.tone({ freq, type: 'triangle', start: now + i * 0.075, dur: 0.22, level: 0.1 })
    })
  }

  public playBallThrow() {
    const ctx = this.ensureContext()
    if (!ctx || !this._enabled) return
    const now = ctx.currentTime
    this.noise({ start: now, dur: .45, level: .05, filter: 1800 })
    this.tone({ freq: 450, sweepTo: 1400, type: 'sine', start: now + CAPTURE_MS.contact / 1000, dur: .66, level: .09, attack: .14 })
    for (const ms of [CAPTURE_MS.contact, CAPTURE_MS.close, ...CAPTURE_MS.shakes]) {
      const start = now + ms / 1000
      const shake = ms >= CAPTURE_MS.shakes[0]
      this.tone({ freq: shake ? 780 : 300, sweepTo: shake ? 390 : 85, type: 'triangle', start, dur: .15, level: .13 })
      this.noise({ start, dur: .055, level: .04, filter: 2900 })
    }
  }

  public playCatch() {
    const ctx = this.ensureContext()
    if (!ctx || !this._enabled) return
    const now = ctx.currentTime
    this.tone({ freq: 1200, type: 'triangle', start: now, dur: .07, level: .1 })
    ;[659.25, 783.99, 987.77, 1318.5].forEach((freq, i) => {
      this.tone({ freq, type: 'triangle', start: now + .08 + i * .09, dur: .32, level: .1 })
    })
  }

  public playEvolution() {
    const ctx = this.ensureContext()
    if (!ctx || !this._enabled) return
    const now = ctx.currentTime
    ;[392, 523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      this.tone({ freq, type: 'triangle', start: now + i * 0.12, dur: 0.3, level: 0.1 })
    })
    this.noise({ start: now + 0.35, dur: 0.9, level: 0.05, filter: 3200 })
  }

  public playSummon(rank: number) {
    const ctx = this.ensureContext()
    if (!ctx || !this._enabled) return
    const now = ctx.currentTime
    this.tone({ freq: 98, sweepTo: 147, type: 'sine', start: now, dur: 1.2, level: .065, attack: .15 })
    const notes = [392, 587.33, 783.99, 987.77, 1174.66, 1567.98, 1975.53]
    notes.slice(0, 2 + rank).forEach((freq, i) => {
      const start = now + .06 + i * .14
      this.tone({ freq, type: 'sine', start, dur: .86, level: .05, attack: .009 })
      this.tone({ freq: freq * 2.01, type: 'sine', start, dur: .3, level: .012 })
    })
  }

  public playShiny() {
    const ctx = this.ensureContext()
    if (!ctx || !this._enabled) return
    const now = ctx.currentTime
    ;[1046.5, 1318.5, 1567.98].forEach((freq, i) => {
      this.tone({ freq, type: 'sine', start: now + i * 0.06, dur: 0.28, level: 0.07, attack: 0.01 })
    })
    this.noise({ start: now + 0.02, dur: 0.34, level: 0.03, filter: 5200 })
  }

  public playAwakening() {    const ctx = this.ensureContext()
    if (!ctx || !this._enabled) return
    const now = ctx.currentTime
    this.tone({ freq: 80, sweepTo: 900, type: 'sawtooth', start: now, dur: 0.7, level: 0.12, filter: 2200 })
    this.tone({ freq: 110, type: 'sine', start: now + 0.55, dur: 1.1, level: 0.14, attack: 0.02 })
    this.tone({ freq: 164.81, type: 'triangle', start: now + 0.55, dur: 0.9, level: 0.08, attack: 0.02 })
    this.noise({ start: now + 0.5, dur: 0.7, level: 0.06, filter: 1800 })
  }

  public startMusic(track: MusicTrack, regionId?: string) {
    const ctx = this.ensureContext()
    if (!ctx) return
    const nextRegion = regionId ?? this.trackRegion
    if (this.track === track && this.trackRegion === nextRegion) return
    this.trackRegion = nextRegion
    const previous = this.trackGain
    const now = ctx.currentTime
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(1, now + CROSSFADE_SECONDS)
    const musicBus = this.buses.music
    if (!musicBus) return
    gain.connect(musicBus)
    this.trackGain = gain
    this.track = track
    this.trackStep = 0
    this.trackNextTime = now + 0.15
    if (previous) {
      previous.gain.cancelScheduledValues(now)
      previous.gain.setValueAtTime(previous.gain.value, now)
      previous.gain.linearRampToValueAtTime(0.0001, now + CROSSFADE_SECONDS)
      window.setTimeout(() => {
        try {
          previous.disconnect()
        } catch {
          /* düğüm zaten bırakıldı */
        }
      }, CROSSFADE_SECONDS * 1000 + 200)
    }
    if (this.trackTimer === null) {
      this.trackTimer = window.setInterval(() => this.scheduleMusic(), 120)
    }
    this.scheduleMusic()
  }

  public stopMusic() {
    if (this.trackTimer !== null) {
      window.clearInterval(this.trackTimer)
      this.trackTimer = null
    }
    const ctx = this.ctx
    const gain = this.trackGain
    this.track = null
    this.trackGain = null
    if (!ctx || !gain) return
    const now = ctx.currentTime
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(gain.gain.value, now)
    gain.gain.linearRampToValueAtTime(0.0001, now + CROSSFADE_SECONDS)
    window.setTimeout(() => {
      try {
        gain.disconnect()
      } catch {
        /* düğüm zaten bırakıldı */
      }
    }, CROSSFADE_SECONDS * 1000 + 200)
  }

  private scheduleMusic() {
    const ctx = this.ctx
    const target = this.trackGain
    if (!ctx || !target || !this.track) return
    const spec = TRACKS[this.track]
    const shift = BIOME_TRANSPOSE[this.trackRegion] ?? 0
    const stepDuration = 60 / spec.bpm / 2
    const horizon = ctx.currentTime + 0.7
    while (this.trackNextTime < horizon) {
      const step = this.trackStep
      const chord = spec.chords[Math.floor(step / 16) % spec.chords.length]
      const inBar = step % 16
      const start = this.trackNextTime
      if (inBar === 0) {
        chord.forEach((midi, index) => {
          this.tone({
            freq: midiToFreq(midi + shift),
            type: spec.padWave,
            start: start + index * 0.02,
            dur: stepDuration * 15.6,
            level: spec.padLevel,
            attack: 0.9,
            filter: spec.cutoff,
            target,
          })
        })
        if (spec.bass) {
          this.tone({
            freq: midiToFreq(chord[0] - 12 + shift),
            type: 'sine',
            start,
            dur: stepDuration * 3.4,
            level: 0.09,
            attack: 0.02,
            target,
          })
        }
      }
      this.tone({
        freq: midiToFreq(chord[spec.arp[inBar]] + 12 + shift),
        type: spec.arpWave,
        start,
        dur: stepDuration * 0.9,
        level: spec.arpLevel,
        attack: 0.01,
        target,
      })
      if (spec.bass && inBar === 8) {
        this.tone({
          freq: midiToFreq(chord[0] - 12 + shift),
          type: 'sine',
          start,
          dur: stepDuration * 3.4,
          level: 0.08,
          attack: 0.02,
          target,
        })
      }
      this.trackNextTime += stepDuration
      this.trackStep = (step + 1) % 64
    }
  }
}

export const soundEngine = new SoundEngine()
