import { ItemIcon } from './ItemIcon'
import React, { useState } from 'react'
import { X } from 'lucide-react'
import { BallType, PokemonInstance } from '../types/battle'
import { InventoryState } from '../types/rpg'
import { calculateCatchChance } from '../utils/battleEngine'
import { useI18n } from '../i18n'
import { ConfirmAction } from './ConfirmAction'
import { RarityBadge } from './RarityBadge'
import { SHOP_CATALOG, SELL_RATE, healedHp, ballPower, isShopItemUnlocked, potionHealing, sellPrice, type ShopKey } from '../data/shop'
import { effectiveShopCost } from '../utils/trainerProfile'
import { xpNeededForLevel } from '../data/fullPokedexDb'
import { softLevelCapForBadges } from '../utils/progression'
import { applyXpCandy, applyXpCandyBatch, XP_CANDY_KEYS, XP_CANDY_XP, type XpCandyKey } from '../utils/xpCandy'
import { SUMMON_ITEM_META, SUMMON_SHARDS_PER_ORB, canCraftSummonOrb, maxCraftableOrbs } from '../utils/summonShards'
import { PokemonSprite } from './PokemonSprite'
import { SUPPORT_SALES } from '../utils/traceHunt'
import { MarketSupport, TraceHunt, type TraceHuntProps } from './TraceHunt'

interface BagAndShopModalProps {
  traceHunt: TraceHuntProps
  open: boolean
  mode: 'bag' | 'shop' | 'battle-catch'
  inventory: InventoryState
  party: PokemonInstance[]
  wildTarget?: PokemonInstance | null
  badgeCount?: number
  trainerLevel?: number
  shopDiscount?: number
  onInspect: (uid: string) => void
  onClose: () => void
  onUseHealingItem: (itemKey: 'potion' | 'superPotion' | 'hyperPotion' | 'revive', partyIdx: number) => void
  onUseXpCandy: (itemKey: XpCandyKey, partyIdx: number, count?: number) => void
  onThrowBall?: (ball: BallType) => void
  onBuyItem: (itemKey: ShopKey, cost: number, count?: number) => void
  onSellItem?: (itemKey: ShopKey, price: number, count?: number) => void
  onCraftSummonOrb?: (amount?: number) => void
}

export const BagAndShopModal: React.FC<BagAndShopModalProps> = ({
  traceHunt,
  open,
  mode,
  inventory,
  party,
  wildTarget,
  badgeCount = 0,
  trainerLevel = 1,
  shopDiscount = 0,
  onInspect,
  onClose,
  onUseHealingItem,
  onUseXpCandy,
  onThrowBall,
  onBuyItem,
  onSellItem,
  onCraftSummonOrb,
}) => {
  const [lastBallTarget, setLastBallTarget] = useState<string>()
  const { t } = useI18n()
  const [tab, setTab] = useState<'bag' | 'shop' | 'sell' | 'traces'>(mode === 'shop' ? 'shop' : 'bag')
  const [selectedHealItem, setSelectedHealItem] = useState<'potion' | 'superPotion' | 'hyperPotion' | 'revive'>('potion')
  const [selectedCandy, setSelectedCandy] = useState<XpCandyKey>('xpCandyS')
  const [pendingSell, setPendingSell] = useState<{ key: ShopKey; count: number } | null>(null)

  const list = React.useRef<HTMLDivElement>(null)
  const offsets = React.useRef({ bag: 0, shop: 0, sell: 0, traces: 0 })
  const switchTab = (key: typeof tab) => {
    offsets.current[tab] = list.current?.scrollTop ?? 0
    setTab(key)
  }
  React.useLayoutEffect(() => {
    offsets.current = { bag: 0, shop: 0, sell: 0, traces: 0 }
    setTab(mode === 'shop' ? 'shop' : 'bag')
    setPendingSell(null)
    if (open && mode !== 'shop') {
      const hasFainted = party.some(m => m.fainted || m.currentHp <= 0)
      if (hasFainted && inventory.revive > 0) setSelectedHealItem('revive')
      else {
        const firstHeal = (['potion', 'superPotion', 'hyperPotion', 'revive'] as const).find(k => inventory[k] > 0)
        if (firstHeal) setSelectedHealItem(firstHeal)
      }
    }
    if (list.current) list.current.scrollTop = 0
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, open])
  React.useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = offsets.current[tab]
  }, [tab])

  if (!open) return null

  const sellable = SHOP_CATALOG.filter(item => inventory[item.key] > 0)
  const pendingSellEntry = pendingSell ? SHOP_CATALOG.find(item => item.key === pendingSell.key) : undefined
  const pendingSellPrice = pendingSell ? sellPrice(pendingSell.key) : null
  const pendingSellValid = !!pendingSell && !!pendingSellEntry && pendingSellPrice !== null && inventory[pendingSell.key] >= pendingSell.count
  const progress = traceHunt.stock.sales % SUPPORT_SALES
  const newSupport = pendingSell && pendingSellPrice ? Math.floor((progress + pendingSell.count * pendingSellPrice) / SUPPORT_SALES) : 0

  const balls: { key: BallType; label: string }[] = [
    { key: 'pokeball', label: 'Poké Ball' },
    { key: 'greatball', label: 'Great Ball' },
    { key: 'ultraball', label: 'Ultra Ball' },
    { key: 'masterball', label: 'Master Ball' },
  ]

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'battle-catch' ? t('battle.battleBag') : t('bag.title')}
      className="fixed inset-0 z-50 bg-[var(--scrim)] backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-3xl bg-[var(--paper)] text-[var(--ink)] border border-[var(--rule)] shadow-[var(--shadow-2)] overflow-hidden flex flex-col inventory-window"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="inventory-head">
          {mode === 'battle-catch' ? <h3>{t('battle.battleBag')}</h3> : <>
            {(['bag', 'shop', 'sell', 'traces'] as const).map(key => (
              <button key={key} aria-pressed={tab === key} data-inventory-tab={key}
                onClick={() => switchTab(key)}>{{ bag: t('bag.tabBag'), shop: t('bag.tabShop'), sell: t('bag.tabSell'), traces: t('bag.tabTraces') }[key]}</button>
            ))}
            <span><ItemIcon item="gold" /> {inventory.gold} G</span>
          </>}
          <button aria-label={t('common.close')} onClick={onClose}><X size={18}/></button>
        </header>
        <div ref={list} className="min-h-0 flex-1 p-3 sm:p-4 overflow-y-auto space-y-4 battle-scroll">
          {tab === 'bag' ? (
            <>
              {mode !== 'battle-catch' && <section>
                <h4 className="text-xs font-extrabold mb-2">Toplar</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {balls.map(({key, label}) => <div key={key} className="bag-slot">
                    <ItemIcon item={key} /><span>×{inventory[key]}</span>
                    <b>{label}</b>
                    <small>{key === 'masterball' ? 'Kesin yakalama' : `Yakalama ×${ballPower[key]}`}</small>
                  </div>)}
                </div>
              </section>}
              {wildTarget && lastBallTarget === wildTarget.uid && onThrowBall && inventory.masterball === 1 &&
                <ConfirmAction title="Son Master Ball kullanılsın mı?" action="Topu at"
                  cancel={() => setLastBallTarget(undefined)}
                  confirm={() => { setLastBallTarget(undefined); onThrowBall('masterball') }}>
                  {wildTarget.shiny && '★ Shiny '}{wildTarget.name} · Lv.{wildTarget.level} · %100 yakalama
                </ConfirmAction>}
              {/* Wild Catch Section */}
              {mode === 'battle-catch' && wildTarget && onThrowBall && (
                <div className="rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-line)] p-2 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-extrabold uppercase text-[var(--accent)]">
                        Yakalama · {wildTarget.shiny && '✦ Shiny '}{wildTarget.name} · Lv.{wildTarget.level}
                      </div>
                      <div className="text-[11px] text-[var(--muted)]">
                        Kaçarsa rakip oynar. Kırık kalkan +25 yüzde puanı verir. Master Ball dışında üst sınır %98.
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
                          onClick={() => b.key === 'masterball' && qty === 1 ? setLastBallTarget(wildTarget.uid) : onThrowBall(b.key)}
                          className={`rounded-xl p-2 border text-left transition-colors ${
                            qty > 0
                              ? 'bg-[var(--paper)] border-[var(--rule)] hover:border-[var(--accent-line)] shadow-[var(--shadow-1)]'
                              : 'bg-[var(--elev-2)] border-[var(--rule)] text-[var(--muted)] cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <ItemIcon item={b.key} />
                            <span className="font-mono text-xs font-bold text-[var(--muted)]">×{qty}</span>
                          </div>
                          <div className="mt-1.5 font-extrabold text-xs text-[var(--ink)]">{b.label}</div>
                          <div className="text-[11px] font-extrabold text-[var(--accent)]">{qty ? '%' + chance + ' Yakalama' : 'Tükendi'}</div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Inventory Summary */}
              <div>
                <h4 className="text-xs font-extrabold uppercase text-[var(--muted)] mb-2">
                  İyileştirme
                </h4>
                {mode === 'battle-catch' && <p className="mb-2 text-[11px] font-bold text-[var(--warn)]">
                  Eşya kullanmak bir tur harcar. Rakip karşılık verir.
                </p>}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['potion', 'superPotion', 'hyperPotion', 'revive'] as const).map((k) => {
                    const meta = SHOP_CATALOG.find((c) => c.key === k)!
                    const active = selectedHealItem === k
                    return (
                      <button
                        key={k}
                        type="button"
                        aria-pressed={active}
                        disabled={mode === 'battle-catch' && !inventory[k]}
                        onClick={() => setSelectedHealItem(k)}
                        className="bag-slot"
                      >
                        <ItemIcon item={k} /><span>×{inventory[k]}</span>
                        <b>{meta.name}</b>
                        <small>{k === 'revive' ? 'Canlandır · %50 HP' : `+${potionHealing[k]} HP`}</small>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Apply Selected Healing Item to Party */}
              <div>
                <h4 className="text-xs font-extrabold uppercase text-[var(--muted)] mb-2">
                  {SHOP_CATALOG.find(c => c.key === selectedHealItem)?.name} · Hedef seç
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {party.map((mon, idx) => {
                    const after = healedHp(mon, selectedHealItem)
                    const needsHeal = after > mon.currentHp
                    const canUse = inventory[selectedHealItem] > 0 && needsHeal
                    return (
                      <button
                        key={mon.uid}
                        type="button"
                        disabled={!canUse}
                        data-heal-target={idx}
                        onClick={() => canUse && onUseHealingItem(selectedHealItem, idx)}
                        className={`flex items-center gap-3 p-2.5 rounded-2xl border text-left transition-all ${
                          canUse
                            ? 'bg-[var(--paper)] border-[var(--success-line)] hover:bg-[var(--success-soft)] cursor-pointer'
                            : 'bg-[var(--soft)] border-[var(--rule)] cursor-not-allowed'
                        }`}
                      >
                        <PokemonSprite speciesId={mon.speciesId} shiny={mon.shiny} name={mon.name} side="icon" fillTarget={0.82} fainted={mon.fainted} className="w-14 h-14 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold text-xs text-[var(--ink)]">{mon.name}</span>
                            <span className="text-[10px] font-bold text-[var(--muted)]">Lv.{mon.level}</span>
                          </div>
                          <RarityBadge mon={mon} quality />
                          <div className="mt-1 h-1.5 rounded-full bg-[var(--elev-2)] overflow-hidden">
                            <div
                              className="h-full bg-[var(--success)]"
                              style={{ width: `${Math.round((mon.currentHp / mon.maxHp) * 100)}%` }}
                            />
                          </div>
                          <div className="mt-0.5 text-[10px] font-mono text-[var(--muted)] flex items-center justify-between">
                            <span>{mon.currentHp}/{mon.maxHp} {canUse
                              ? `→ ${after}/${mon.maxHp} · +${after - mon.currentHp} HP`
                              : !inventory[selectedHealItem] ? '· Stok yok' : mon.fainted ? '· Revive gerekli' : selectedHealItem === 'revive' ? '· Baygın değil' : '· HP tam'}</span>
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
              {mode !== 'battle-catch' && <div>
                <h4 className="text-xs font-extrabold uppercase text-[var(--muted)] mb-2">XP Şekerleri</h4>
                <div className="grid grid-cols-3 gap-2">
                  {XP_CANDY_KEYS.map((k) => {
                    const meta = SHOP_CATALOG.find((c) => c.key === k)!
                    return (
                      <button key={k} type="button" aria-pressed={selectedCandy === k} data-xp-candy={k}
                        onClick={() => setSelectedCandy(k)} className="bag-slot">
                        <ItemIcon item={k} /><span>×{inventory[k]}</span>
                        <b>{meta.name}</b>
                        <small>{k === 'xpCandyL' ? '+1 seviye' : `+${XP_CANDY_XP[k].toLocaleString('tr-TR')} XP`}</small>
                      </button>
                    )
                  })}
                </div>
              </div>}
              {mode !== 'battle-catch' && <div>
                <h4 className="text-xs font-extrabold uppercase text-[var(--muted)] mb-2">
                  {SHOP_CATALOG.find(c => c.key === selectedCandy)?.name} · Hedef seç
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {party.map((mon, idx) => {
                    const softCap = softLevelCapForBadges(badgeCount)
                    const atBadgeCap = mon.level >= softCap && softCap < 100
                    const preview = applyXpCandy(mon, selectedCandy, softCap)
                    const canUse = inventory[selectedCandy] > 0 && !!preview
                    const multiCount = Math.min(5, inventory[selectedCandy])
                    const batchPreview = canUse && multiCount >= 2 ? applyXpCandyBatch(mon, selectedCandy, multiCount, softCap) : null
                    const need = mon.nextLevelXp || xpNeededForLevel(mon.level)
                    const pct = need ? Math.min(100, Math.round(((mon.xp ?? 0) / need) * 100)) : 100
                    return (
                      <div
                        key={mon.uid}
                        className={`flex items-center gap-2 p-2.5 rounded-2xl border text-left transition-all ${
                          canUse
                            ? 'bg-[var(--paper)] border-[var(--accent-line)]'
                            : 'bg-[var(--soft)] border-[var(--rule)] opacity-75'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={!canUse}
                          data-candy-target={idx}
                          onClick={() => canUse && onUseXpCandy(selectedCandy, idx, 1)}
                          className={`flex items-center gap-3 flex-1 min-w-0 text-left ${canUse ? 'cursor-pointer hover:opacity-90' : 'cursor-not-allowed'}`}
                        >
                          <PokemonSprite speciesId={mon.speciesId} shiny={mon.shiny} name={mon.name} side="icon" fillTarget={0.82} fainted={mon.fainted} className="w-14 h-14 shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="font-extrabold text-xs text-[var(--ink)]">{mon.name}</span>
                              <span className="text-[10px] font-bold text-[var(--muted)]">Lv.{mon.level}</span>
                            </div>
                            <RarityBadge mon={mon} quality />
                            <div className="mt-1 h-1.5 rounded-full bg-[var(--elev-2)] overflow-hidden">
                              <div className="h-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
                            </div>
                            <div className="mt-0.5 text-[10px] font-mono text-[var(--muted)]">
                              {canUse && preview
                                ? `+${preview.gainedXp.toLocaleString('tr-TR')} XP · Lv.${mon.level} → Lv.${preview.pokemon.level}`
                                : atBadgeCap ? `· Rozet eşiği (Lv.${softCap})` : !inventory[selectedCandy] ? '· Stok yok' : '· Lv.100 · kullanılamaz'}
                            </div>
                          </div>
                        </button>
                        {batchPreview && batchPreview.used >= 2 && (
                          <button
                            type="button"
                            data-candy-multi={idx}
                            title={`×${batchPreview.used} kullan → Lv.${batchPreview.pokemon.level}`}
                            onClick={() => onUseXpCandy(selectedCandy, idx, batchPreview.used)}
                            className="shrink-0 min-h-10 px-2 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-line)] text-[var(--accent)] text-[11px] font-extrabold hover:brightness-95 cursor-pointer"
                          >
                            ×{batchPreview.used}
                            <span className="block text-[9px] font-mono">→{batchPreview.pokemon.level}</span>
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>}
              {mode !== 'battle-catch' && <section>
                <h4 className="mb-2">Gelişim</h4>
                <div className="grid grid-cols-2 gap-2">
                  {SHOP_CATALOG.filter(item => item.key === 'skillShard' || item.key === 'evoCrystal').map(item =>
                    <div className="bag-slot" key={item.key}>
                      <ItemIcon item={item.key} /><span>×{inventory[item.key]}</span>
                      <b>{item.name}</b>
                      <small>{item.key === 'skillShard' ? 'Hamle ve yetenek' : 'Erken evrim veya çağırma'}</small>
                    </div>
                  )}
                  <div className="bag-slot" data-bag-item="summonShard">
                    <ItemIcon item="summonShard" /><span>×{inventory.summonShard}</span>
                    <b>{SUMMON_ITEM_META.summonShard.name}</b>
                    <small>{inventory.summonShard}/{SUMMON_SHARDS_PER_ORB} küre için</small>
                    {onCraftSummonOrb && canCraftSummonOrb(inventory.summonShard) && (
                      <button
                        type="button"
                        data-bag-craft-orb
                        onClick={() => onCraftSummonOrb(1)}
                        className="mt-1 rounded-lg px-2 py-1 text-[11px] font-extrabold bg-[var(--accent)] text-white cursor-pointer"
                      >
                        Birleştir → +1 Küre
                      </button>
                    )}
                  </div>
                  <div className="bag-slot" data-bag-item="summonOrb">
                    <ItemIcon item="summonOrb" /><span>×{inventory.summonOrb}</span>
                    <b>{SUMMON_ITEM_META.summonOrb.name}</b>
                    <small>{maxCraftableOrbs(inventory.summonShard) > 0 ? 'Özel çağırmaya hazır' : 'Sunakta özel çağırma'}</small>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 mt-1">
                  {party.map(m => <button key={m.uid} onClick={() => onInspect(m.uid)} className="min-h-11 rounded-xl bg-[var(--soft)] px-2 text-xs font-bold">{m.name} · İncele<br /><RarityBadge mon={m} quality /></button>)}
                </div>
              </section>}
            </>
          ) : tab === 'shop' ? (
            <div className="space-y-4">
              {shopDiscount > 0 && (
                <div data-shop-discount className="rounded-xl border border-[var(--accent-line)] bg-[var(--accent-soft)] px-3 py-2 text-xs font-extrabold text-[var(--accent)]">
                  Eğitmen Lisansı indirimi aktif: -%{Math.round(shopDiscount * 100)} (Lv.{trainerLevel})
                </div>
              )}
              {(['Balls','Healing','Evolution'] as const).map(category => <section key={category}>
                <h4 className="text-xs font-extrabold mb-2">{{Balls:'Toplar', Healing:'İyileştirme', Evolution:'Gelişim'}[category]}</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SHOP_CATALOG.filter(item => item.category === category).map((item) => {
                    const unlocked = isShopItemUnlocked(item.key, badgeCount)
                    const unitCost = effectiveShopCost(item.cost, trainerLevel)
                    const canAfford = unlocked && inventory.gold >= unitCost
                    return (
                      <div
                        key={item.key}
                        data-shop-locked={!unlocked ? 'true' : undefined}
                        className={`rounded-xl border border-[var(--rule)] p-2 flex items-center justify-between gap-2 bg-[var(--soft)] ${unlocked ? '' : 'opacity-75'}`}
                      >
                        <ItemIcon item={item.key} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2">
                            <span className="font-extrabold text-sm text-[var(--ink)]">{item.name}</span>
                            <span className="text-[10px] font-mono font-bold text-[var(--muted)]">
                              {unlocked ? `Mevcut: ${inventory[item.key]}` : `🔒 ${item.minBadges} Rozet`}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--muted)] mt-0.5">
                            {unlocked ? item.desc : `${item.minBadges} rozet kazanınca açılır · ${item.desc}`}
                          </p>
                        </div>
                        <div className="flex flex-col gap-1 shrink-0 w-24">
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onBuyItem(item.key, unitCost, 1)}
                            className={`w-full min-h-10 py-1 rounded-xl font-extrabold text-xs transition-colors ${
                              canAfford
                                ? 'bg-[var(--cta-from)] hover:bg-[var(--cta-to)] text-[var(--cta-ink)] shadow-[var(--shadow-1)]'
                                : 'bg-[var(--elev-2)] text-[var(--ink)] cursor-not-allowed opacity-100'
                            }`}
                          >
                            {unlocked ? `Al · ${unitCost} G` : 'Kilitli'}
                            <span className="block text-[9.5px]">
                              {!unlocked ? `${item.minBadges} Rozetle açılır` : canAfford ? `Kalan ${inventory.gold - unitCost}` : `${unitCost - inventory.gold} eksik`}
                            </span>
                          </button>
                          <div className="flex gap-1">
                            {[5, 10].map((qty) => {
                              const total = unitCost * qty
                              const ok = unlocked && inventory.gold >= total
                              return (
                                <button
                                  key={qty}
                                  type="button"
                                  data-buy-count={qty}
                                  data-buy-item={item.key}
                                  disabled={!ok}
                                  title={unlocked ? `${qty} adet al · ${total} altın` : `${item.minBadges} rozetle açılır`}
                                  onClick={() => onBuyItem(item.key, unitCost, qty)}
                                  className={`flex-1 py-0.5 rounded-lg text-[10px] font-extrabold border transition-colors ${
                                    ok
                                      ? 'bg-[var(--paper)] border-[var(--rule)] text-[var(--ink)] hover:border-[var(--accent-line)] cursor-pointer'
                                      : 'bg-[var(--elev-2)] border-transparent text-[var(--muted)] opacity-55 cursor-not-allowed'
                                  }`}
                                >
                                  ×{qty}
                                </button>
                              )
                            })}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>)}
            </div>
          ) : tab === 'traces' ? <TraceHunt {...traceHunt} /> : (
            <div className="space-y-4">
              <MarketSupport sales={traceHunt.stock.sales} onOpen={() => switchTab('traces')} />
              <p className="text-[11px] font-bold text-[var(--muted)]">
                Çantandaki eşyaları market fiyatının %{Math.round(SELL_RATE * 100)}'ine satabilirsin. Master Ball satılmaz.
              </p>
              {sellable.length === 0 ? (
                <p className="rounded-xl border border-[var(--rule)] bg-[var(--soft)] p-4 text-center text-xs font-bold text-[var(--muted)]">
                  Satılabilecek eşya yok.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {sellable.map((item) => {
                    const qty = inventory[item.key]
                    const price = sellPrice(item.key)!
                    return (
                      <div key={item.key} data-sell-row={item.key}
                        className="rounded-xl border border-[var(--rule)] p-2 flex items-center justify-between gap-2 bg-[var(--soft)]">
                        <ItemIcon item={item.key} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2">
                            <span className="font-extrabold text-sm text-[var(--ink)]">{item.name}</span>
                            <span className="text-[10px] font-mono font-bold text-[var(--muted)]">Mevcut: {qty}</span>
                          </div>
                          <p className="text-[11px] text-[var(--muted)] mt-0.5">Birim satış: {price} altın</p>
                        </div>
                        <div className="flex flex-col gap-1 shrink-0">
                          <button type="button" data-sell-item={item.key} data-sell-count="1"
                            onClick={() => setPendingSell({ key: item.key, count: 1 })}
                            className="w-24 min-h-9 py-1 rounded-xl font-extrabold text-xs bg-[var(--soft)] border border-[var(--rule)] hover:border-[var(--accent-line)] text-[var(--ink)]">
                            Sat · {price}
                          </button>
                          {qty > 1 && <button type="button" data-sell-item={item.key} data-sell-count={qty}
                            onClick={() => setPendingSell({ key: item.key, count: qty })}
                            className="w-24 min-h-9 py-1 rounded-xl font-extrabold text-[11px] bg-[var(--cta-from)] hover:bg-[var(--cta-to)] text-[var(--cta-ink)]">
                            Tümü · {price * qty}
                          </button>}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
        {pendingSell && pendingSellValid && pendingSellEntry && pendingSellPrice !== null && (
          <ConfirmAction title="Bu eşya satılsın mı?" action="Sat"
            cancel={() => setPendingSell(null)} confirm={() => {
              const { key, count } = pendingSell
              setPendingSell(null)
              onSellItem?.(key, pendingSellPrice, count)
            }}>
            <div className="flex items-center justify-center gap-2">
              <ItemIcon item={pendingSell.key} />
              <strong>{pendingSell.count}× {pendingSellEntry.name}</strong>
            </div>
            {inventory[pendingSell.key] > 1 && <div className="flex items-center justify-center gap-3 font-bold">
              <button type="button" aria-label="Satış adedini azalt" className="size-11 rounded-xl bg-[var(--soft)] disabled:opacity-40"
                disabled={pendingSell.count <= 1} onClick={() => setPendingSell({ ...pendingSell, count: pendingSell.count - 1 })}>−</button>
              <span className="tabular-nums">{pendingSell.count} / {inventory[pendingSell.key]}</span>
              <button type="button" aria-label="Satış adedini artır" className="size-11 rounded-xl bg-[var(--soft)] disabled:opacity-40"
                disabled={pendingSell.count >= inventory[pendingSell.key]} onClick={() => setPendingSell({ ...pendingSell, count: pendingSell.count + 1 })}>+</button>
            </div>}
            <p>Karşılığında <b>{pendingSellPrice * pendingSell.count} altın</b> alacaksın.</p>
            <p>Çantada {inventory[pendingSell.key] - pendingSell.count} adet kalacak.</p>
            <p className="text-xs font-bold text-[var(--accent)]" aria-live="polite">
              {newSupport ? `+${newSupport} market desteği · En az Seyrek hedef açar`
                : `Market desteğine ${SUPPORT_SALES - progress - pendingSell.count * pendingSellPrice} altınlık satış kalacak`}
            </p>
          </ConfirmAction>
        )}
      </div>
    </div>
  )
}
