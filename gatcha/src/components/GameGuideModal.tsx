import React, { useMemo, useState } from 'react'
import {
  Award,
  BookOpen,
  Compass,
  Gauge,
  Keyboard,
  Layers,
  RefreshCw,
  Shield,
  Sparkles,
  Star,
  Sun,
  Swords,
  X,
  Zap,
} from 'lucide-react'
import { getTypeEffectiveness, TYPE_STYLES } from '../data/typeChart'
import { WEATHER_DEFS } from '../data/weather'
import { PokemonType, StanceType } from '../types/battle'
import { getElementalReaction, TACTICAL_RELICS } from '../utils/battleEngine'
import { TypeIcon } from './TypeIcons'

interface GameGuideModalProps {
  open: boolean
  onClose: () => void
}

type GuideTab = 'start' | 'battle' | 'types' | 'rpg' | 'controls'

const ALL_TYPES: PokemonType[] = [
  'Normal',
  'Fire',
  'Water',
  'Electric',
  'Grass',
  'Ice',
  'Fighting',
  'Poison',
  'Ground',
  'Flying',
  'Psychic',
  'Bug',
  'Rock',
  'Ghost',
  'Dragon',
  'Dark',
  'Steel',
  'Fairy',
]

const STANCE_DETAILS: Record<
  StanceType,
  {
    name: string
    english: string
    badge: string
    color: string
    atkMod: string
    defMod: string
    speMod: string
    critMod: string
    summary: string
    tip: string
  }
> = {
  assault: {
    name: 'Saldırı Duruşu',
    english: 'Assault',
    badge: 'Agresif Hasar',
    color: 'from-[var(--danger)] to-[var(--warn)]',
    atkMod: '+%20 Fiziksel ve Özel Saldırı',
    defMod: 'Normal Savunma',
    speMod: 'Normal Hız',
    critMod: 'Standart',
    summary: 'Rakibin kalkanı kırıldığında veya tek vuruşta nakavt (KO!) alacakken maksimum yıkım üretir.',
    tip: 'Hamle kartlarında "KO!" rozetini gördüğünde Saldırı duruşuyla kesin bitiriş yap.',
  },
  guard: {
    name: 'Savunma Duruşu',
    english: 'Guard',
    badge: 'Zırh & Direnç',
    color: 'from-[var(--info)] to-[var(--indigo)]',
    atkMod: 'Normal Saldırı',
    defMod: '+%30 Fiziksel ve Özel Savunma',
    speMod: 'Normal Hız',
    critMod: 'Standart',
    summary: 'Her iki savunmayı artırır. Kalkan kırılmadıysa tur sonunda 1 kalkan puanı yeniler.',
    tip: 'Stat güçlendirme (Dragon Dance / Swords Dance) veya iyileşme turlarında Savunma’ya geç.',
  },
  overclock: {
    name: 'Hız Duruşu',
    english: 'Overclock',
    badge: 'Öncelik & Kritik',
    color: 'from-[var(--warn)] to-[var(--success)]',
    atkMod: 'Normal Hasar',
    defMod: 'Normal Savunma',
    speMod: '×1.25 Etkili Speed',
    critMod: '+%12 Kritik Şansı',
    summary: 'Hız yarışında öne geçerek "Önce Sen Vurursun" önceliğini kazanmanı sağlar; kritik şansını artırır.',
    tip: 'Üstteki gösterge "Önce Rakip Vurur" diyorsa Hız duruşuna geçerek sırayı tersine çevirebilirsin!',
  },
}

const RESONANCE_COMBOS: { t1: PokemonType; t2: PokemonType }[] = [
  { t1: 'Water', t2: 'Electric' },
  { t1: 'Fire', t2: 'Dragon' },
  { t1: 'Ice', t2: 'Fighting' },
  { t1: 'Ground', t2: 'Rock' },
  { t1: 'Psychic', t2: 'Ghost' },
  { t1: 'Dragon', t2: 'Dragon' },
  { t1: 'Grass', t2: 'Fire' },
]

export const GameGuideModal: React.FC<GameGuideModalProps> = ({ open, onClose }) => {
  const [tab, setTab] = useState<GuideTab>('start')

  // Interactive Aegis Shield simulator
  const [simShield, setSimShield] = useState(3)
  const [simBroken, setSimBroken] = useState(false)
  const [simLog, setSimLog] = useState('Aegis Kalkanı tam (3/3). Süper Etkili veya Kritik vuruş dene!')

  // Interactive Stance selector
  const [selectedStance, setSelectedStance] = useState<StanceType>('assault')

  // Interactive Elemental Resonance tester
  const [resComboIdx, setResComboIdx] = useState(0)

  // Interactive Type Calculator
  const [defType1, setDefType1] = useState<PokemonType>('Dragon')
  const [defType2, setDefType2] = useState<PokemonType | null>('Flying')

  // Interactive Wild Catch Probability Estimator
  const [catchHpPct, setCatchHpPct] = useState(25)
  const [catchBallMult, setCatchBallMult] = useState<1 | 1.5 | 2.2 | 99>(1.5)

  const activeReaction = useMemo(() => {
    const combo = RESONANCE_COMBOS[resComboIdx]
    return getElementalReaction(combo.t1, combo.t2)
  }, [resComboIdx])

  const groupedEffectiveness = useMemo(() => {
    const defList: PokemonType[] = defType2 && defType2 !== defType1 ? [defType1, defType2] : [defType1]
    const groups: {
      quad: PokemonType[]
      double: PokemonType[]
      neutral: PokemonType[]
      resist: PokemonType[]
      immune: PokemonType[]
    } = { quad: [], double: [], neutral: [], resist: [], immune: [] }

    for (const atk of ALL_TYPES) {
      const m = getTypeEffectiveness(atk, defList)
      if (m === 0) groups.immune.push(atk)
      else if (m >= 4) groups.quad.push(atk)
      else if (m >= 2) groups.double.push(atk)
      else if (m < 1) groups.resist.push(atk)
      else groups.neutral.push(atk)
    }
    return groups
  }, [defType1, defType2])

  const estimatedCatchChance = useMemo(() => {
    if (catchBallMult >= 99) return 100
    const hpFactor = (100 - catchHpPct * 0.72) / 100
    return Math.min(96, Math.max(8, Math.round(hpFactor * 48 * catchBallMult)))
  }, [catchHpPct, catchBallMult])

  if (!open) return null

  const applyShieldHit = (dmg: number, sourceLabel: string) => {
    if (simBroken) {
      setSimShield(3)
      setSimBroken(false)
      setSimLog('Yeni Pokémon sahaya çıktı: 3/3 Aegis Kalkan yenilendi.')
      return
    }
    const next = Math.max(0, simShield - dmg)
    setSimShield(next)
    if (next === 0) {
      setSimBroken(true)
      setSimLog(`${sourceLabel} kalkanı kırdı. Rakip gelecek turun sonuna kadar %35 fazla hasar alır.`)
    } else {
      setSimLog(`${sourceLabel} (-${dmg} Kalkan) uygulandı. Kalan Kalkan: ${next}/3`)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Oyun ve Savaş Mekanikleri Rehberi"
      className="fixed inset-0 z-50 bg-[var(--scrim)] backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl rounded-3xl bg-[var(--paper)] text-[var(--ink)] border border-[var(--rule)] shadow-[var(--shadow-2)] overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Hero Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#1D243B] via-[#273255] to-[#1A3540] text-[var(--on-dark)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[var(--cta-from)] to-[var(--cta-to)] text-[var(--paper)] flex items-center justify-center shadow-[var(--shadow-2)]">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black tracking-tight">
                  Eğitmen El Kitabı & Savaş Akademisi
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[var(--success-soft)] border border-[var(--success-line)] text-[var(--success)] text-[10px] font-extrabold uppercase tracking-wider">
                  Tactical 2.0 + RPG
                </span>
              </div>
              <p className="text-xs text-[var(--muted)] mt-0.5">
                Aegis Kalkan kırma, Elemental Rezonans komboları, Duruşlar, Tür Matrisi ve Biyom keşfi rehberi
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Rehberi Kapat"
            className="w-8 h-8 rounded-full bg-[var(--elev-1)] hover:bg-[var(--elev-1)] border border-[var(--rule)] text-[var(--paper)] flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-2.5 bg-[var(--soft)] border-b border-[var(--rule)] flex items-center gap-2 overflow-x-auto">
          {[
            { id: 'start' as const, label: 'İlk 5 Dakika', icon: Sparkles },
            { id: 'battle' as const, label: 'Savaş Mekanikleri', icon: Swords },
            { id: 'types' as const, label: 'Tür & Hasar Matrisi', icon: Layers },
            { id: 'rpg' as const, label: 'RPG, Yakalama & Evrim', icon: Compass },
            { id: 'controls' as const, label: 'Kısayollar & Relic’ler', icon: Keyboard },
          ].map((item) => {
            const Icon = item.icon
            const active = tab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all flex-shrink-0 ${
                  active
                    ? 'bg-[var(--ink)] text-[var(--paper)] shadow-[var(--shadow-1)]'
                    : 'bg-[var(--paper)] border border-[var(--rule)] text-[var(--muted)] hover:bg-[var(--elev-2)]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[var(--warn)]' : 'text-[var(--muted)]'}`} />
                {item.label}
              </button>
            )
          })}
        </div>

        {/* Body Content */}
        <div className="p-5 overflow-y-auto space-y-5 battle-scroll bg-gradient-to-b from-[var(--paper)] to-[var(--soft)]">
          {/* TAB 0: FIRST FIVE MINUTES */}
          {tab === 'start' && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-[var(--accent-line)] bg-gradient-to-br from-[var(--accent-soft)] via-[var(--paper)] to-[var(--success-soft)] p-4">
                <h3 className="font-black text-sm text-[var(--ink)]">İlk 5 dakikada dört şey yeter</h3>
                <p className="mt-1 text-[11px] font-semibold text-[var(--muted)]">
                  Bu ekranı okuduktan sonra arenaya dönebilirsin. Ayrıntılar diğer sekmelerde.
                </p>
              </div>
              {[
                {
                  icon: Swords,
                  title: '1. Duruşunu seç',
                  body: 'Saldırı hasarı büyütür, Savunma gelen hasarı azaltır, Hız sırayı öne çeker. Q tuşu duruşu değiştirir.',
                },
                {
                  icon: Shield,
                  title: '2. Kalkanı kır',
                  body: 'Her Pokémon 3 kalkanla başlar. Kalkan kırılınca alınan hasar %35 artar, hız %35 düşer.',
                },
                {
                  icon: Zap,
                  title: '3. Rezonans zincirini kur',
                  body: 'Uyumlu iki türü art arda kullanırsan rezonans tetiklenir: +%20-24 hasar ve ekstra kalkan kırma.',
                },
                {
                  icon: Gauge,
                  title: '4. Sıra şeridini oku',
                  body: 'Arena üstündeki şerit bu tur kimin önce vurduğunu gösterir. Gerçekleşen hamleler işaretlenir.',
                },
              ].map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-3 shadow-2xs"
                  >
                    <div className="w-8 h-8 rounded-xl bg-[var(--ink)] text-[var(--warn)] flex items-center justify-center flex-shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-black text-[var(--ink)]">{item.title}</h4>
                      <p className="mt-0.5 text-[11px] font-semibold leading-relaxed text-[var(--muted)]">{item.body}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* TAB 1: BATTLE MECHANICS */}
          {tab === 'battle' && (
            <div className="space-y-5">
              {/* Interactive Aegis Shield & Stance Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* 1. Aegis Shield Break Simulator */}
                <div className="rounded-2xl border border-[var(--info-line)] bg-gradient-to-br from-[var(--info-soft)] via-[var(--paper)] to-[var(--info-soft)] p-4 shadow-[var(--shadow-1)] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-[var(--info)] text-[var(--paper)] flex items-center justify-center shadow-[var(--shadow-1)]">
                        <Shield className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-black text-sm text-[var(--ink)]">1. Aegis Shield & Kalkan Kırma</h3>
                        <p className="text-[11px] text-[var(--muted)]">Zırhı sıfırla, rakibi sersemlet ve ×1.35 vur!</p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        simBroken ? 'bg-[var(--danger)] text-[var(--paper)] animate-pulse' : 'bg-[var(--info-soft)] text-[var(--info)]'
                      }`}
                    >
                      {simBroken ? 'KIRILDI (×1.35 Hasar)' : `Kalkan ${simShield}/3`}
                    </span>
                  </div>

                  {/* Interactive Pips Stage */}
                  <div className="rounded-xl bg-[var(--ink)] text-[var(--paper)] p-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-bold text-[var(--muted)] uppercase">Canlı Test Hedefi</div>
                      <div className="mt-1 flex items-center gap-1.5">
                        {simBroken ? (
                          <span className="px-2 py-0.5 rounded bg-[var(--danger)] text-[var(--paper)] text-xs font-black tracking-wider">
                            KALKAN KIRILDI! (+%35 Alınan Hasar)
                          </span>
                        ) : (
                          Array.from({ length: 3 }).map((_, i) => (
                            <span
                              key={i}
                              className={`w-4 h-4 rotate-45 rounded-[3px] border-2 transition-all ${
                                i < simShield
                                  ? 'bg-[var(--info)] border-[var(--info-line)] shadow-[0_0_8px_rgba(34,211,238,0.85)]'
                                  : 'bg-[var(--ink)] border-[var(--rule)] opacity-40'
                              }`}
                            />
                          ))
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 justify-end">
                      <button
                        type="button"
                        onClick={() => applyShieldHit(1, 'Nötr vuruş')}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--warn)] hover:bg-[var(--warn)] text-[var(--paper)] font-extrabold text-[11px] transition-colors"
                      >
                        Nötr, güç 80+ (−1)
                      </button>
                      <button
                        type="button"
                        onClick={() => applyShieldHit(2, 'Süper etkili vuruş')}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--danger)] hover:bg-[var(--danger)] text-[var(--paper)] font-extrabold text-[11px] transition-colors"
                      >
                        Süper etkili (−2)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSimShield(3)
                          setSimBroken(false)
                          setSimLog('Aegis Kalkanı sıfırlandı (3/3).')
                        }}
                        className="p-1.5 rounded-lg bg-[var(--ink)] hover:bg-[var(--ink)] text-[var(--muted)]"
                        title="Sıfırla"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="text-[11px] font-semibold text-[var(--info)] bg-[var(--info-soft)] border border-[var(--info-line)] rounded-xl px-3 py-2">
                    {simLog}
                  </div>

                  <ul className="text-xs text-[var(--muted)] space-y-1">
                    <li>• Taban gücü en az 80 olan nötr vuruşlar 1, süper etkili vuruşlar 2 kalkan puanı kırar.</li>
                    <li>• R3 bu vuruşlara 1 puan ekler. Kritik vuruş 1, rezonans türüne göre 1 veya 2 ek puan kırar.</li>
                    <li>• Kalkanı kırılan hedef henüz hamle yapmadıysa o turu kaçırır. Sonraki turun sonuna kadar %35 fazla hasar alır ve hızı %35 azalır.</li>
                  </ul>
                </div>

                {/* 2. Interactive Tactical Stance Selector */}
                <div className="rounded-2xl border border-[var(--indigo-line)] bg-gradient-to-br from-[var(--indigo-soft)] via-[var(--paper)] to-[var(--special-soft)] p-4 shadow-[var(--shadow-1)] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-[var(--indigo)] text-[var(--paper)] flex items-center justify-center shadow-[var(--shadow-1)]">
                        <Gauge className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-black text-sm text-[var(--ink)]">2. Taktiksel Duruşlar (Stance · [Q])</h3>
                        <p className="text-[11px] text-[var(--muted)]">Her tur öncesi tek tıkla veya Q ile değiştir.</p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(['assault', 'guard', 'overclock'] as StanceType[]).map((s) => {
                      const info = STANCE_DETAILS[s]
                      const active = selectedStance === s
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSelectedStance(s)}
                          className={`px-2.5 py-2 rounded-xl border text-left transition-all ${
                            active
                              ? 'bg-[var(--ink)] border-[var(--ink)] text-[var(--paper)] shadow-[var(--shadow-1)]'
                              : 'bg-[var(--paper)] border-[var(--rule)] text-[var(--ink)] hover:bg-[var(--soft)]'
                          }`}
                        >
                          <div className="font-extrabold text-xs">{info.name}</div>
                          <div className={`text-[10px] ${active ? 'text-[var(--warn)]' : 'text-[var(--muted)]'}`}>
                            {info.badge}
                          </div>
                        </button>
                      )
                    })}
                  </div>

                  {(() => {
                    const st = STANCE_DETAILS[selectedStance]
                    return (
                      <div className="rounded-xl bg-[var(--paper)] border border-[var(--rule)] p-3 space-y-2">
                        <div className="grid grid-cols-2 gap-1.5 text-[11px] font-bold">
                          <div className="px-2 py-1 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)]">{st.atkMod}</div>
                          <div className="px-2 py-1 rounded-lg bg-[var(--info-soft)] text-[var(--info)]">{st.defMod}</div>
                          <div className="px-2 py-1 rounded-lg bg-[var(--success-soft)] text-[var(--success)]">{st.speMod}</div>
                          <div className="px-2 py-1 rounded-lg bg-[var(--warn-soft)] text-[var(--warn)]">Kritik: {st.critMod}</div>
                        </div>
                        <p className="text-xs text-[var(--ink)]">{st.summary}</p>
                        <div className="text-[11px] font-semibold text-[var(--indigo)] bg-[var(--indigo-soft)] rounded-lg px-2.5 py-1.5">
                          İpucu: {st.tip}
                        </div>
                      </div>
                    )
                  })()}
                </div>
              </div>

              {/* 3. Elemental Resonance Lab */}
              <div className="rounded-2xl border border-[var(--special-line)] bg-gradient-to-br from-[var(--special-soft)] via-[var(--paper)] to-[var(--warn-soft)] p-4 shadow-[var(--shadow-1)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-[var(--special)] text-[var(--paper)] flex items-center justify-center shadow-[var(--shadow-1)]">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-black text-sm text-[var(--ink)]">
                        3. Elemental Rezonans & Alan Komboları
                      </h3>
                      <p className="text-[11px] text-[var(--muted)]">
                        Her saldırı sahaya element izi bırakır. Uyumlu ikinci elementle vurduğunda Rezonans patlar!
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {RESONANCE_COMBOS.map((combo, idx) => {
                    const active = resComboIdx === idx
                    return (
                      <button
                        key={`${combo.t1}-${combo.t2}`}
                        type="button"
                        onClick={() => setResComboIdx(idx)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-extrabold transition-all ${
                          active
                            ? 'bg-[var(--special)] border-[var(--special-line)] text-[var(--paper)] shadow-[var(--shadow-1)]'
                            : 'bg-[var(--paper)] border-[var(--rule)] text-[var(--ink)] hover:border-[var(--special-line)]'
                        }`}
                      >
                        <TypeIcon type={combo.t1} className="w-3.5 h-3.5" />
                        <span>{combo.t1}</span>
                        <span className="opacity-60">+</span>
                        <TypeIcon type={combo.t2} className="w-3.5 h-3.5" />
                        <span>{combo.t2}</span>
                      </button>
                    )
                  })}
                </div>

                {activeReaction && (
                  <div className="rounded-xl bg-[var(--ink)] text-[var(--paper)] p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--special)]">
                        Tetiklenen Elemental Tepkime
                      </div>
                      <div className="text-base font-black text-[var(--warn)] mt-0.5">
                        {activeReaction.name}
                      </div>
                      <p className="text-xs text-[var(--muted)] mt-0.5">{activeReaction.description}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs font-extrabold">
                      <span className="px-2.5 py-1 rounded-lg bg-[var(--warn)] text-[var(--paper)]">
                        Hasar ×{activeReaction.bonusMultiplier.toFixed(2)}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-[var(--info)] text-[var(--paper)]">
                        +{activeReaction.extraShieldBreak} Kalkan Kırma
                      </span>
                      {activeReaction.statusToApply && (
                        <span className="px-2.5 py-1 rounded-lg bg-[var(--danger)] text-[var(--paper)]">
                          Durum: {activeReaction.statusToApply}
                        </span>
                      )}
                      {activeReaction.drainPercent && (
                        <span className="px-2.5 py-1 rounded-lg bg-[var(--success)] text-[var(--paper)]">
                          %{activeReaction.drainPercent} HP Emilimi
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 4. Overdrive & Weather Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[var(--warn-line)] bg-[var(--warn-soft)] p-4 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-[var(--warn)]" />
                    <h3 className="font-black text-sm text-[var(--ink)]">
                      4. Overdrive Sayacı, Uyanış [E] & Tag-Switch [S]
                    </h3>
                  </div>
                  <div className="space-y-2 text-xs text-[var(--ink)]">
                    <div className="rounded-xl bg-[var(--paper)] border border-[var(--warn-line)] p-2.5">
                      <div className="font-extrabold text-[var(--ink)]">• Overdrive Yükü (●●● 3/3)</div>
                      Her tur sonunda sayacın <strong>+1</strong> dolar. 3/3 olduğunda hamle menüsündeki altın düğme açılır.
                    </div>
                    <div className="rounded-xl bg-[var(--paper)] border border-[var(--warn-line)] p-2.5">
                      <div className="font-extrabold text-[var(--warn)]">• Mega / Apex Uyanış ([E])</div>
                      İlk kullanımda kalkan dolar. Pokémon aynı seviyedeki özel formuna geçer veya beş savaş özelliği birer kademe artar.
                      Zaten uyanmışsa <strong>Overdrive</strong> o turdaki saldırının gücünü %35 artırır.
                    </div>
                    <div className="rounded-xl bg-[var(--paper)] border border-[var(--warn-line)] p-2.5">
                      <div className="font-extrabold text-[var(--accent)]">• Tag-Switch Asist ([S])</div>
                      En az <strong>1/3</strong> yük varken Pokémon değiştirirsen 1 yük harcanır ve sahaya giren Pokémon <strong>+1 Speed</strong> ve <strong>Tam Aegis Kalkanı</strong> kazanır!
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--info-line)] bg-[var(--info-soft)] p-4 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Sun className="w-4 h-4 text-[var(--info)]" />
                    <h3 className="font-black text-sm text-[var(--ink)]">
                      5. Hava Durumu & Alan Etkileri
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 text-xs">
                    {[
                      { icon: WEATHER_DEFS.clear.icon, name: WEATHER_DEFS.clear.label, desc: 'Standart arena koşulları; ekstra tür çarpanı yoktur.' },
                      { icon: WEATHER_DEFS.sun.icon, name: WEATHER_DEFS.sun.label, desc: 'Ateş saldırıları %25 fazla, Su saldırıları %25 az hasar verir.' },
                      { icon: WEATHER_DEFS.rain.icon, name: WEATHER_DEFS.rain.label, desc: 'Su saldırıları %25 fazla, Ateş saldırıları %25 az hasar verir.' },
                      { icon: WEATHER_DEFS.sand.icon, name: WEATHER_DEFS.sand.label, desc: 'Kaya ve Yer saldırıları %15 fazla hasar verir.' },
                      { icon: WEATHER_DEFS.aether.icon, name: WEATHER_DEFS.aether.label, desc: 'Ejderha, Psişik ve Peri saldırıları %20 fazla hasar verir.' },
                    ].map((w) => {
                      const WIcon = w.icon
                      return (
                        <div
                          key={w.name}
                          className="flex items-start gap-2 rounded-xl bg-[var(--paper)] border border-[var(--info-line)] px-3 py-2"
                        >
                          <WIcon className="w-4 h-4 text-[var(--info)] mt-0.5 flex-shrink-0" />
                          <div>
                            <span className="font-extrabold text-[var(--ink)]">{w.name}: </span>
                            <span className="text-[var(--muted)]">{w.desc}</span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  <p className="text-[11px] text-[var(--muted)]">
                    Hava durumu savaş başlarken bölge biyomuna göre belirlenir; yalnız hamle ve yeteneklerle değişebilir.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: TYPE & DAMAGE MATRIX */}
          {tab === 'types' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-4 space-y-3 shadow-[var(--shadow-1)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-black text-sm text-[var(--ink)]">
                      İnteraktif Tür Zayıflık & Direnç Hesaplayıcı
                    </h3>
                    <p className="text-xs text-[var(--muted)]">
                      Rakip Pokémon’un 1. ve (isteğe bağlı) 2. türünü seçerek hangi saldırıların ×4, ×2 veya etkisiz olduğunu gör.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold"
                      style={{ background: TYPE_STYLES[defType1].cardBg, color: TYPE_STYLES[defType1].text }}
                    >
                      <TypeIcon type={defType1} className="w-3.5 h-3.5" /> {defType1}
                    </span>
                    {defType2 && defType2 !== defType1 && (
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold"
                        style={{ background: TYPE_STYLES[defType2].cardBg, color: TYPE_STYLES[defType2].text }}
                      >
                        <TypeIcon type={defType2} className="w-3.5 h-3.5" /> {defType2}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <div className="text-[11px] font-extrabold uppercase text-[var(--muted)] mb-1.5">1. Savunma Türü</div>
                    <div className="flex flex-wrap gap-1">
                      {ALL_TYPES.map((t) => (
                        <button
                          key={`d1-${t}`}
                          type="button"
                          onClick={() => setDefType1(t)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-extrabold border transition-all ${
                            defType1 === t ? 'ring-2 ring-[var(--focus-ring)] scale-105' : 'opacity-80 hover:opacity-100'
                          }`}
                          style={{
                            background: TYPE_STYLES[t].cardBg,
                            borderColor: TYPE_STYLES[t].cardBorder,
                            color: TYPE_STYLES[t].text,
                          }}
                        >
                          <TypeIcon type={t} className="w-3 h-3" /> {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-extrabold uppercase text-[var(--muted)]">2. Savunma Türü (Opsiyonel)</span>
                      <button
                        type="button"
                        onClick={() => setDefType2(null)}
                        className="text-[11px] font-bold text-[var(--accent)] hover:underline"
                      >
                        Tek Tür Yap
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {ALL_TYPES.map((t) => (
                        <button
                          key={`d2-${t}`}
                          type="button"
                          onClick={() => setDefType2(t === defType2 ? null : t)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-extrabold border transition-all ${
                            defType2 === t ? 'ring-2 ring-[var(--focus-ring)] scale-105' : 'opacity-75 hover:opacity-100'
                          }`}
                          style={{
                            background: TYPE_STYLES[t].cardBg,
                            borderColor: TYPE_STYLES[t].cardBorder,
                            color: TYPE_STYLES[t].text,
                          }}
                        >
                          <TypeIcon type={t} className="w-3 h-3" /> {t}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Output Matrix */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2">
                  {[
                    { title: 'Çift Zayıflık (×4) · -2 Kalkan', items: groupedEffectiveness.quad, cls: 'bg-[var(--danger-soft)] border-[var(--danger-line)] text-[var(--danger)]' },
                    { title: 'Zayıflık (×2) · -2 Kalkan', items: groupedEffectiveness.double, cls: 'bg-[var(--warn-soft)] border-[var(--warn-line)] text-[var(--warn)]' },
                    { title: 'Dirençli (×0.5 / ×0.25)', items: groupedEffectiveness.resist, cls: 'bg-[var(--info-soft)] border-[var(--info-line)] text-[var(--info)]' },
                    { title: 'Etkisiz (×0 Bağışıklık)', items: groupedEffectiveness.immune, cls: 'bg-[var(--elev-2)] border-[var(--rule)] text-[var(--ink)]' },
                  ].map((box) => (
                    <div key={box.title} className={`rounded-xl border p-3 ${box.cls}`}>
                      <div className="text-[11px] font-black mb-2">{box.title}</div>
                      {box.items.length === 0 ? (
                        <div className="text-[11px] opacity-60">Yok</div>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {box.items.map((t) => (
                            <span
                              key={t}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold shadow-2xs"
                              style={{ background: TYPE_STYLES[t].cardBg, color: TYPE_STYLES[t].text }}
                            >
                              <TypeIcon type={t} className="w-2.5 h-2.5" /> {t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Damage Formula Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-3.5 space-y-1">
                  <div className="font-black text-[var(--ink)]">STAB Bonusu (×1.50)</div>
                  <p className="text-[var(--muted)]">
                    Pokémon kendi türüyle aynı türde bir saldırı kullandığında (ör. <code className="font-bold">Charmander</code> → <code className="font-bold">Overheat</code>) hasar otomatik olarak <strong>%50 artar</strong>.
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-3.5 space-y-1">
                  <div className="font-black text-[var(--ink)]">Physical vs Special</div>
                  <p className="text-[var(--muted)]">
                    <strong>Physical</strong> hamleler <code className="font-bold">ATK vs DEF</code>, <strong>Special</strong> hamleler <code className="font-bold">SPA vs SPD</code> statlarını kullanır.
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-3.5 space-y-1">
                  <div className="font-black text-[var(--ink)]">Stat Kademeleri & Durumlar</div>
                  <p className="text-[var(--muted)]">
                    <code className="font-bold">Dragon Dance</code> veya <code className="font-bold">Calm Mind</code> statları +6’ya kadar güçlendirir. <strong>BRN (Yanma)</strong> Physical saldırıyı yarıya düşürür, <strong>PAR (Felç)</strong> hızı %50 keser.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: RPG, CATCHING & EVOLUTION */}
          {tab === 'rpg' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Wild Catch Calculator */}
                <div className="rounded-2xl border border-[var(--success-line)] bg-[var(--success-soft)] p-4 space-y-3">
                  <h3 className="font-black text-sm text-[var(--ink)]">
                    Vahşi Pokémon Yakalama & Şans Hesaplayıcı
                  </h3>
                  <p className="text-xs text-[var(--muted)]">
                    Vahşi bir Pokémon’un HP’sini ne kadar düşürürsen yakalama şansı o kadar artar. Savaş içinde <strong>Poké Ball Fırlat [B]</strong> düğmesini kullan!
                  </p>

                  <div className="rounded-xl bg-[var(--paper)] border border-[var(--success-line)] p-3 space-y-3">
                    <div>
                      <div className="flex justify-between text-xs font-bold text-[var(--ink)] mb-1">
                        <span>Hedef Vahşi Pokémon HP’si</span>
                        <span className="font-mono text-[var(--success)]">%{catchHpPct} HP</span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={100}
                        value={catchHpPct}
                        onChange={(e) => setCatchHpPct(Number(e.target.value))}
                        className="w-full accent-[var(--success)]"
                      />
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        { label: 'Poké Ball', mult: 1 as const },
                        { label: 'Great Ball', mult: 1.5 as const },
                        { label: 'Ultra Ball', mult: 2.2 as const },
                        { label: 'Master Ball', mult: 99 as const },
                      ].map((b) => (
                        <button
                          key={b.label}
                          type="button"
                          onClick={() => setCatchBallMult(b.mult)}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-extrabold border transition-all ${
                            catchBallMult === b.mult
                              ? 'bg-[var(--success)] border-[var(--success-line)] text-[var(--paper)]'
                              : 'bg-[var(--soft)] border-[var(--rule)] text-[var(--ink)]'
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-[var(--ink)] text-[var(--paper)] px-3.5 py-2.5">
                      <span className="text-xs font-bold text-[var(--muted)]">Tahmini Yakalama Oranı</span>
                      <span className="text-lg font-black text-[var(--success)]">%{estimatedCatchChance}</span>
                    </div>
                  </div>
                </div>

                {/* Evolution & Beceri Parçaları */}
                <div className="rounded-2xl border border-[var(--warn-line)] bg-[var(--warn-soft)] p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Star className="w-4 h-4 text-[var(--warn)] fill-[var(--warn)]" />
                    <h3 className="font-black text-sm text-[var(--ink)]">
                      Seviye, evrim ve hamle rütbeleri
                    </h3>
                  </div>
                  <div className="space-y-2 text-xs text-[var(--ink)]">
                    <div className="rounded-xl bg-[var(--paper)] border border-[var(--warn-line)] p-2.5">
                      <div className="font-extrabold text-[var(--ink)]">• Pokémon Evrimi</div>
                      XP rakibin türüne ve seviye farkına bağlıdır. Savaşa katılanlar tam, yedekler yarım XP alır. Bayılanlar XP almaz. Yakalama yarım XP verir. Evrim seviyesine ulaşınca Pokémon otomatik evrimleşir. <strong>Evrim Kristali</strong> ile en fazla 5 seviye erken evrimleşebilir.
                    </div>
                    <div className="rounded-xl bg-[var(--paper)] border border-[var(--warn-line)] p-2.5">
                      <div className="font-extrabold text-[var(--warn)]">• Hamle rütbeleri</div>
                      Bir <strong>Beceri Parçası</strong> ile hamlenin rütbesi bir artar ve 2 PP kazanır.
                      Saldırıların gücü R2’de %10, R3’te toplam %20 artar. R3, taktik modda kalkan kıran saldırılara 1 ek puan verir.
                      Başarılı destek hamleleri R2’de azami canın %5’ini, R3’te %10’unu ek olarak yeniler.
                      <div className="mt-1 font-extrabold text-[var(--warn)]">• Güçlendirmeler</div>
                      +1 kademe temel değeri %30, +2 kademe %60, +3 kademe %85, +4 kademe %100 artırır.
                      Eksi kademeler değeri aynı katsayıya böler. Değişiklikler Pokémon sahadan ayrılınca sıfırlanır.
                      Sette yalnızca fiziksel veya yalnızca özel saldırılar varsa saldırıyı güçlendiren destek hamleleri o türe uyarlanır.
                    </div>
                    <div className="rounded-xl bg-[var(--paper)] border border-[var(--warn-line)] p-2.5">
                      <div className="font-extrabold text-[var(--indigo)]">• Yetenek, Eşya ve Hamle Havuzu</div>
                      Aynı inceleme ekranından Pokémon’unun aktif <strong>Ability</strong> ve <strong>Held Item</strong> seçimini değiştirip farklı hamleler öğretebilirsin.
                    </div>
                  </div>
                </div>
              </div>

              {/* 6 Biomes Progression Strip */}
              <div className="rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-4 space-y-2.5">
                <h3 className="font-black text-sm text-[var(--ink)]">
                  6 Bölge Haritası, Tapınaklar ve Rozet Yolu
                </h3>
                <p className="text-xs text-[var(--muted)]">
                  Her bölgenin farklı bir Pokémon havuzu vardır. Bölge panelinde gündüz ve gece karşılaşmalarının normal ve sunak oranlarını inceleyebilirsin. Sunaklarda nadir türlerin şansı artar. Bölge liderini ilk kez yendiğinde rozet, 2 Beceri Parçası ve 1 Evrim Kristali kazanırsın. Rövanşlar %55 XP ve %20 altın verir.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-[11px]">
                  {[
                    { name: 'Verdant Meadow', lv: 'Lv. 3–9', badge: 'Meadow Badge', cls: 'bg-[var(--success-soft)] border-[var(--success-line)] text-[var(--success)]' },
                    { name: 'Azure Coast', lv: 'Lv. 10–18', badge: 'Tidal Badge', cls: 'bg-[var(--info-soft)] border-[var(--info-line)] text-[var(--info)]' },
                    { name: 'Obsidian Mines', lv: 'Lv. 18–26', badge: 'Granite Badge', cls: 'bg-[var(--special-soft)] border-[var(--special-line)] text-[var(--special)]' },
                    { name: 'Crimson Caldera', lv: 'Lv. 26–36', badge: 'Magma Badge', cls: 'bg-[var(--warn-soft)] border-[var(--warn-line)] text-[var(--warn)]' },
                    { name: 'Aether Ruins', lv: 'Lv. 36–46', badge: 'Aether Badge', cls: 'bg-[var(--indigo-soft)] border-[var(--indigo-line)] text-[var(--indigo)]' },
                    { name: 'Apex Sanctum', lv: 'Lv. 48–62', badge: 'Apex Crown', cls: 'bg-[var(--warn-soft)] border-[var(--warn-line)] text-[var(--cta-ink)]' },
                  ].map((r) => (
                    <div key={r.name} className={`rounded-xl border p-2.5 ${r.cls}`}>
                      <div className="font-black">{r.name}</div>
                      <div className="opacity-75 font-mono">{r.lv}</div>
                      <div className="mt-1 font-bold text-[10px]">{r.badge}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CONTROLS, MODES & RELICS */}
          {tab === 'controls' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-4 space-y-2">
                  <h3 className="font-black text-sm text-[var(--ink)] flex items-center gap-1.5">
                    <Compass className="w-4 h-4 text-[var(--success)]" /> Harita Kontrolleri
                  </h3>
                  <div className="space-y-1.5 text-xs">
                    {[
                      ['WASD / Ok Tuşları / Tıkla', 'Karakteri haritada yürüt (tıklanan kareye otomatik yol bulur)'],
                      ['Shift', 'Koşu modunu aç/kapa (daha hızlı hareket)'],
                      ['E', 'Yakındaki Eğitmen, Boss, Kamp Ateşi, PokéMart veya Portal ile etkileşim'],
                      ['B', 'Eğitmen Çantası & PokéMart Mağazasını aç'],
                      ['P', 'Ulusal Pokédex veritabanını aç'],
                      ['H', 'Bu Oyun & Savaş Rehberini aç / kapat'],
                    ].map(([k, v]) => (
                      <div key={k} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--soft)] px-2.5 py-1.5">
                        <span className="font-mono font-extrabold text-[var(--ink)] bg-[var(--paper)] border border-[var(--rule)] px-2 py-0.5 rounded">
                          {k}
                        </span>
                        <span className="text-[var(--muted)] text-right">{v}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--rule)] bg-[var(--paper)] p-4 space-y-2">
                  <h3 className="font-black text-sm text-[var(--ink)] flex items-center gap-1.5">
                    <Swords className="w-4 h-4 text-[var(--danger)]" /> Savaş Kısayolları
                  </h3>
                  <div className="space-y-1.5 text-xs">
                    {[
                      ['1 – 4', 'İlgili slotun hamlesini (veya Değişim modundaysa Pokémon’u) seç'],
                      ['Q', 'Taktiksel Duruş değiştir (Saldırı / Savunma / Hız)'],
                      ['E', 'Overdrive 3/3 olduğunda Mega / Apex Uyanış veya Patlama tetikle'],
                      ['S', 'Pokémon Değiştir menüsünü aç/kapat (Tag-Switch Asist)'],
                      ['B', 'Vahşi savaşta hızlıca Poké Ball çantasını aç'],
                    ].map(([k, v]) => (
                      <div key={k} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--soft)] px-2.5 py-1.5">
                        <span className="font-mono font-extrabold text-[var(--ink)] bg-[var(--paper)] border border-[var(--rule)] px-2 py-0.5 rounded">
                          {k}
                        </span>
                        <span className="text-[var(--muted)] text-right">{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Gauntlet & Relics */}
              <div className="rounded-2xl border border-[var(--warn-line)] bg-gradient-to-br from-[var(--warn-soft)] to-[var(--paper)] p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-[var(--warn)]" />
                  <h3 className="font-black text-sm text-[var(--ink)]">
                    Kapalı: Serbest Arena, Gauntlet Modu & Tactical Relic'ler
                  </h3>
                </div>
                <p className="text-xs text-[var(--muted)]">
                  <strong>Serbest Savaş Arenası kapatıldı.</strong> Tüm savaşlar macera haritasındaki vahşi karşılaşmalardan, eğitmen düellolarından ve bölge patronlarından başlar; Gauntlet ve Tactical Relic akışı da bu girişle birlikte devre dışı. Aşağıdaki Relic'ler yalnız kayıt dosyalarında kalmış eski Gauntlet verisi için listeleniyor:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {TACTICAL_RELICS.map((r) => (
                    <div key={r.id} className="rounded-xl bg-[var(--paper)] border border-[var(--warn-line)] p-3">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-extrabold text-xs text-[var(--ink)]">{r.name}</span>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--warn-soft)] text-[var(--warn)] text-[10px] font-extrabold">
                          {r.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--muted)] mt-1">{r.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[var(--paper)] border-t border-[var(--rule)] flex items-center justify-between gap-2">
          <span className="text-[11px] text-[var(--muted)]">
            İpucu: Oyunun herhangi bir anında <strong>H</strong> veya <strong>?</strong> tuşuna basarak bu rehberi açabilirsin.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[var(--ink)] hover:bg-[var(--ink)] text-[var(--paper)] font-extrabold text-xs transition-colors"
          >
            Anlaşıldı, Maceraya Dön!
          </button>
        </div>
      </div>
    </div>
  )
}
