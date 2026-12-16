import React, { useState } from 'react'
import { Coins, Heart, ShoppingBag, Sparkles, X } from 'lucide-react'
import { BallType, PokemonInstance } from '../types/battle'
import { InventoryState } from '../types/rpg'
import { calculateCatchChance } from '../utils/battleEngine'
import { PokemonSprite } from './PokemonSprite'

interface BagAndShopModalProps {
  open: boolean
  mode: 'bag' | 'shop' | 'battle-catch'
  inventory: InventoryState
  party: PokemonInstance[]
  wildTarget?: PokemonInstance | null
  onClose: () => void
  onUseHealingItem: (itemKey: 'potion' | 'superPotion' | 'hyperPotion' | 'revive', partyIdx: number) => void
  onThrowBall?: (ball: BallType) => void
  onBuyItem: (itemKey: keyof Omit<InventoryState, 'gold'>, cost: number) => void
}

const SHOP_CATALOG: {
  key: keyof Omit<InventoryState, 'gold'>
  name: string
  cost: number
  desc: string
  category: 'Balls' | 'Healing' | 'Evolution'
}[] = [
  { key: 'pokeball', name: 'Poké Ball', cost: 100, desc: 'Standart top (1.0× yakalama oranı)', category: 'Balls' },
  { key: 'greatball', name: 'Great Ball', cost: 250, desc: 'Yüksek performans (1.6× yakalama oranı)', category: 'Balls' },
  { key: 'ultraball', name: 'Ultra Ball', cost: 500, desc: 'Elit yakalama topu (2.3× yakalama oranı)', category: 'Balls' },
  { key: 'masterball', name: 'Master Ball', cost: 3500, desc: '%100 garantili yakalama!', category: 'Balls' },
  { key: 'potion', name: 'Potion', cost: 120, desc: '1 Pokémon’a 35 HP yeniler', category: 'Healing' },
  { key: 'superPotion', name: 'Super Potion', cost: 300, desc: '1 Pokémon’a 90 HP yeniler', category: 'Healing' },
  { key: 'hyperPotion', name: 'Hyper Potion', cost: 650, desc: '1 Pokémon’a 220 HP yeniler', category: 'Healing' },
  { key: 'revive', name: 'Revive', cost: 600, desc: 'Bayılan Pokémon’u %50 HP ile canlandırır', category: 'Healing' },
  { key: 'skillShard', name: 'Beceri Parçası', cost: 450, desc: 'Bir hamleyi II. veya III. rütbeye yükseltir', category: 'Evolution' },
  { key: 'evoCrystal', name: 'Evrim Kristali', cost: 1200, desc: 'En fazla 5 seviye erken evrim sağlar', category: 'Evolution' },
]

export const BagAndShopModal: React.FC<BagAndShopModalProps> = ({
  open,
  mode,
  inventory,
  party,
  wildTarget,
  onClose,
  onUseHealingItem,
  onThrowBall,
  onBuyItem,
}) => {
  const [tab, setTab] = useState<'bag' | 'shop'>(mode === 'shop' ? 'shop' : 'bag')
  const [selectedHealItem, setSelectedHealItem] = useState<'potion' | 'superPotion' | 'hyperPotion' | 'revive'>('potion')

  React.useEffect(() => {
    setTab(mode === 'shop' ? 'shop' : 'bag')
  }, [mode, open])

  if (!open) return null

  const balls: { key: BallType; label: string; color: string }[] = [
    { key: 'pokeball', label: 'Poké Ball', color: 'from-[var(--danger)] to-[var(--danger)]' },
    { key: 'greatball', label: 'Great Ball', color: 'from-[var(--info)] to-[var(--info)]' },
    { key: 'ultraball', label: 'Ultra Ball', color: 'from-[var(--warn)] to-[var(--warn)]' },
    { key: 'masterball', label: 'Master Ball', color: 'from-[var(--special)] to-[var(--special)]' },
  ]

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Trainer Bag and PokéMart"
      className="fixed inset-0 z-50 bg-[var(--scrim)] backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-3xl bg-[var(--paper)] text-[var(--ink)] border border-[var(--rule)] shadow-[var(--shadow-2)] overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--rule)] bg-gradient-to-r from-[var(--warn-soft)] via-[var(--paper)] to-[var(--accent-soft)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[var(--accent)]" />
            <h3 className="font-extrabold text-lg text-[var(--ink)]">
              {mode === 'battle-catch' ? 'Savaş Çantası & Poké Ball’lar' : 'Eğitmen Çantası & PokéMart'}
            </h3>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--warn-soft)] border border-[var(--warn-line)] text-[var(--warn)] text-xs font-extrabold">
              <Coins className="w-3.5 h-3.5 text-[var(--warn)]" /> {inventory.gold} G
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Bag"
              className="w-8 h-8 rounded-full bg-[var(--paper)] border border-[var(--rule)] text-[var(--muted)] flex items-center justify-center hover:bg-[var(--soft)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        {mode !== 'battle-catch' && (
          <div className="px-5 pt-3 flex items-center gap-2 border-b border-[var(--rule)] pb-2.5">
            <button
              type="button"
              onClick={() => setTab('bag')}
              className={`px-4 py-1.5 rounded-full text-xs font-extrabold ${
                tab === 'bag' ? 'bg-[var(--ink)] text-[var(--paper)]' : 'bg-[var(--elev-2)] text-[var(--muted)]'
              }`}
            >
              Çantam
            </button>
            <button
              type="button"
              onClick={() => setTab('shop')}
              className={`px-4 py-1.5 rounded-full text-xs font-extrabold ${
                tab === 'shop' ? 'bg-[var(--ink)] text-[var(--paper)]' : 'bg-[var(--elev-2)] text-[var(--muted)]'
              }`}
            >
              PokéMart Mağaza
            </button>
          </div>
        )}

        <div className="p-5 overflow-y-auto space-y-5 battle-scroll">
          {tab === 'bag' ? (
            <>
              {/* Wild Catch Section */}
              {mode === 'battle-catch' && wildTarget && onThrowBall && (
                <div className="rounded-2xl bg-gradient-to-r from-[var(--accent-soft)] to-[var(--indigo-soft)] border border-[var(--accent-line)] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-extrabold uppercase text-[var(--accent)]">
                        Vahşi {wildTarget.shiny && '✦ Shiny '}{wildTarget.name} (Lv.{wildTarget.level}) üzerine Poké Ball Fırlat
                      </div>
                      <div className="text-[11px] text-[var(--muted)]">
                        İpucu: Düşük HP, durum etkileri ve <strong>KALKAN KIRMA</strong> (+%25) yakalama şansını artırır!
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {balls.map((b) => {
                      const qty = inventory[b.key]
                      const chance = calculateCatchChance(wildTarget, b.key)
                      return (
                        <button
                          key={b.key}
                          type="button"
                          data-ball={b.key}
                          disabled={qty <= 0}
                          onClick={() => onThrowBall(b.key)}
                          className={`rounded-2xl p-3 border text-left transition-all ${
                            qty > 0
                              ? 'bg-[var(--paper)] border-[var(--rule)] hover:border-[var(--accent-line)] hover:-translate-y-0.5 shadow-[var(--shadow-1)]'
                              : 'bg-[var(--elev-2)] border-[var(--rule)] opacity-45 cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className={`w-4 h-4 rounded-full bg-gradient-to-br ${b.color}`} />
                            <span className="font-mono text-xs font-bold text-[var(--muted)]">×{qty}</span>
                          </div>
                          <div className="mt-1.5 font-extrabold text-xs text-[var(--ink)]">{b.label}</div>
                          <div className="text-[11px] font-extrabold text-[var(--accent)]">%{chance} Yakalama</div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Inventory Summary */}
              <div>
                <h4 className="text-xs font-extrabold uppercase text-[var(--muted)] mb-2">
                  İyileştirme & Evrim Eşyaları
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(['potion', 'superPotion', 'hyperPotion', 'revive'] as const).map((k) => {
                    const meta = SHOP_CATALOG.find((c) => c.key === k)!
                    const active = selectedHealItem === k
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setSelectedHealItem(k)}
                        className={`rounded-xl p-2.5 border text-left transition-all ${
                          active
                            ? 'bg-[var(--danger-soft)] border-[var(--danger-line)] ring-2 ring-[var(--danger-line)]'
                            : 'bg-[var(--soft)] border-[var(--rule)] hover:bg-[var(--elev-2)]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-[var(--ink)]">{meta.name}</span>
                          <span className="font-mono text-xs font-extrabold text-[var(--danger)]">
                            ×{inventory[k]}
                          </span>
                        </div>
                        <div className="text-[10px] text-[var(--muted)] mt-0.5">{meta.desc}</div>
                      </button>
                    )
                  })}
                  <div className="rounded-xl p-2.5 border bg-[var(--special-soft)] border-[var(--special-line)]">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-[var(--special)]">Beceri Parçaları</span>
                      <span className="font-mono text-xs font-extrabold text-[var(--special)]">
                        ×{inventory.skillShard}
                      </span>
                    </div>
                    <div className="text-[10px] text-[var(--special)] mt-0.5">Pokémon İncele’de kullan</div>
                  </div>
                  <div className="rounded-xl p-2.5 border bg-[var(--warn-soft)] border-[var(--warn-line)]">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-[var(--warn)]">Evrim Kristali</span>
                      <span className="font-mono text-xs font-extrabold text-[var(--warn)]">
                        ×{inventory.evoCrystal}
                      </span>
                    </div>
                    <div className="text-[10px] text-[var(--warn)] mt-0.5">Pokémon İncele’de kullan</div>
                  </div>
                </div>
              </div>

              {/* Apply Selected Healing Item to Party */}
              <div>
                <h4 className="text-xs font-extrabold uppercase text-[var(--muted)] mb-2">
                  {SHOP_CATALOG.find((c) => c.key === selectedHealItem)?.name} (×{inventory[selectedHealItem]}) kullanmak için bir Pokémon’a tıkla
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {party.map((mon, idx) => {
                    const needsHeal =
                      selectedHealItem === 'revive'
                        ? mon.fainted
                        : !mon.fainted && mon.currentHp < mon.maxHp
                    const canUse = inventory[selectedHealItem] > 0 && needsHeal
                    return (
                      <button
                        key={mon.uid}
                        type="button"
                        disabled={!canUse}
                        onClick={() => canUse && onUseHealingItem(selectedHealItem, idx)}
                        className={`flex items-center gap-3 p-2.5 rounded-2xl border text-left transition-all ${
                          canUse
                            ? 'bg-[var(--paper)] border-[var(--success-line)] hover:bg-[var(--success-soft)] cursor-pointer'
                            : 'bg-[var(--soft)] border-[var(--rule)] opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <PokemonSprite speciesId={mon.speciesId} shiny={mon.shiny} name={mon.name} side="icon" fainted={mon.fainted} className="w-10 h-10" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-xs text-[var(--ink)]">{mon.name}</span>
                            <span className="text-[10px] font-bold text-[var(--muted)]">Lv.{mon.level}</span>
                          </div>
                          <div className="mt-1 h-1.5 rounded-full bg-[var(--elev-2)] overflow-hidden">
                            <div
                              className="h-full bg-[var(--success)]"
                              style={{ width: `${Math.round((mon.currentHp / mon.maxHp) * 100)}%` }}
                            />
                          </div>
                          <div className="mt-0.5 text-[10px] font-mono text-[var(--muted)] flex items-center justify-between">
                            <span>{mon.currentHp}/{mon.maxHp} HP</span>
                            {canUse && (
                              <span className="text-[var(--success)] font-bold inline-flex items-center gap-0.5">
                                <Heart className="w-3 h-3" /> Heal
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SHOP_CATALOG.map((item) => {
                const canAfford = inventory.gold >= item.cost
                return (
                  <div
                    key={item.key}
                    className="rounded-2xl border border-[var(--rule)] p-3 flex items-center justify-between gap-3 bg-[var(--soft)]"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-[var(--ink)]">{item.name}</span>
                        <span className="text-[10px] font-mono font-bold text-[var(--muted)]">
                          Mevcut: {inventory[item.key]}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--muted)] mt-0.5">{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyItem(item.key, item.cost)}
                      className={`px-3 py-1.5 rounded-xl font-extrabold text-xs flex-shrink-0 transition-all ${
                        canAfford
                          ? 'bg-[var(--ink)] hover:bg-[var(--ink)] text-[var(--warn)] shadow-[var(--shadow-1)]'
                          : 'bg-[var(--elev-2)] text-[var(--muted)] cursor-not-allowed'
                      }`}
                    >
                      {item.cost} G
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-[var(--soft)] border-t border-[var(--rule)] flex items-center justify-between text-xs text-[var(--muted)]">
          <span className="inline-flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-[var(--warn)]" /> NPC Eğitmenleri ve Bölge Boss’larını yenerek Altın kazan!
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-[var(--paper)] border border-[var(--rule)] font-bold text-[var(--ink)] hover:bg-[var(--elev-2)]"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  )
}
