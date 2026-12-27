import { ItemIcon } from './ItemIcon'
import { prefersReducedMotion } from '../utils/accessibility'
import React, { useState } from 'react'
import { Check, Info, X } from 'lucide-react'
import { SHOP_NAMES_EN } from '../i18n/enContent'
import './BagAndShopModal.css'
import { BallType, PokemonInstance } from '../types/battle'
import { InventoryState } from '../types/rpg'
import { calculateCatchChance } from '../utils/battleEngine'
import { useI18n } from '../i18n'
import { ConfirmAction } from './ConfirmAction'
import { SHOP_CATALOG, SELL_RATE, healedHp, ballPower, isShopItemUnlocked, potionHealing, sellPrice, type ShopKey } from '../data/shop'
import { effectiveShopCost } from '../utils/trainerProfile'
import { xpNeededForLevel } from '../data/fullPokedexDb'
import { softLevelCapForBadges } from '../utils/progression'
import { applyXpCandy, applyXpCandyBatch, XP_CANDY_KEYS, XP_CANDY_XP, type XpCandyKey } from '../utils/xpCandy'
import { SUMMON_SHARDS_PER_ORB, canCraftSummonOrb } from '../utils/summonShards'
import { PokemonSprite } from './PokemonSprite'
import { SUPPORT_SALES } from '../utils/traceHunt'
import { MarketSupport, TraceHunt, type TraceHuntProps } from './TraceHunt'

const medicine = ['potion', 'superPotion', 'hyperPotion', 'revive'] as const
type Consumable = typeof medicine[number] | XpCandyKey
const isCandy = (key: Consumable): key is XpCandyKey => XP_CANDY_KEYS.some(k => k === key)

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
  const { t, lang, formatNumber } = useI18n()
  const [tab, setTab] = useState<'bag' | 'shop' | 'sell' | 'traces'>(mode === 'shop' ? 'shop' : 'bag')
  const [selected, setSelected] = useState<Consumable>('potion')
  const [pendingSell, setPendingSell] = useState<{ key: ShopKey; count: number } | null>(null)

  const list = React.useRef<HTMLDivElement>(null)
  const pendingUse = React.useRef<{ mon: PokemonInstance; item: Consumable; stock: number; row: HTMLElement } | null>(null)
  React.useLayoutEffect(() => {
    const used = pendingUse.current
    pendingUse.current = null
    if (!open || !used || !used.row.isConnected || inventory[used.item] >= used.stock || prefersReducedMotion()) return
    const after = party.find(mon => mon.uid === used.mon.uid)
    if (!after || (after.currentHp === used.mon.currentHp && after.level === used.mon.level && after.xp === used.mon.xp)) return
    const color = isCandy(used.item) ? '#549efb' : '#29c585'
    used.row.animate([
      { boxShadow: `0 0 0 2px ${color}, inset 0 0 20px ${color}70` },
      { boxShadow: `0 0 0 6px ${color}00, inset 0 0 0 ${color}00` },
    ], { duration: 540, easing: 'ease-out' })
  }, [open, party, inventory])
  const offsets = React.useRef({ bag: 0, shop: 0, sell: 0, traces: 0 })
  const switchTab = (key: typeof tab) => {
    offsets.current[tab] = list.current?.scrollTop ?? 0
    setTab(key)
  }
  React.useLayoutEffect(() => {
    offsets.current = { bag: 0, shop: 0, sell: 0, traces: 0 }
    setTab(mode === 'shop' ? 'shop' : 'bag')
    setPendingSell(null)
    if (open) {
      const revive = inventory.revive > 0 && party.some(m => m.fainted)
      setSelected(revive ? 'revive' : medicine.find(k => inventory[k] > 0) ?? 'potion')
      setLastBallTarget(undefined)
    }
    if (list.current) list.current.scrollTop = 0
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, open])
  React.useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = offsets.current[tab]
  }, [tab])

  if (!open) return null

  const inBattle = mode === 'battle-catch'
  const itemName = (key: ShopKey) => lang === 'en' ? SHOP_NAMES_EN[key].name : SHOP_CATALOG.find(c => c.key === key)!.name
  const softCap = softLevelCapForBadges(badgeCount)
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
            <span><ItemIcon item="gold" /> {formatNumber(inventory.gold)} G</span>
          </>}
          <button aria-label={t('common.close')} onClick={onClose}><X size={18}/></button>
        </header>
        <div ref={list} className="min-h-0 flex-1 p-3 sm:p-4 overflow-y-auto space-y-4 battle-scroll">
          {tab === 'bag' ? (
            <>
              {wildTarget && lastBallTarget === wildTarget.uid && onThrowBall && inventory.masterball === 1 &&
                <ConfirmAction title={t('bag.lastMaster')} action={t('bag.throw')}
                  cancel={() => setLastBallTarget(undefined)}
                  confirm={() => { setLastBallTarget(undefined); onThrowBall('masterball') }}>
                  {wildTarget.shiny && '★ Shiny '}{wildTarget.name} · Lv.{wildTarget.level} · {t('bag.certain')}
                </ConfirmAction>}
              {/* Wild Catch Section */}
              {mode === 'battle-catch' && wildTarget && onThrowBall && (
                <div className="rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-line)] p-2 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-extrabold uppercase text-[var(--accent)]">
                        {t('bag.catch')} · {wildTarget.shiny && '✦ Shiny '}{wildTarget.name} · Lv.{wildTarget.level}
                      </div>
                      <div className="text-[11px] text-[var(--muted)]">
                        {t('bag.catchHint')}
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
                          <div className="text-[11px] font-extrabold text-[var(--accent)]">{qty ? (lang === 'tr' ? '%' + chance : chance + '%') + ' ' + t('bag.catch') : t('bag.empty')}</div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="kit" data-battle-kit={inBattle}>
                {inBattle && <p className="kit-warning">{t('bag.oneTurn')}</p>}
                <div className="kit-pockets">
                  {(inBattle ? [medicine] : [medicine, XP_CANDY_KEYS]).map(keys => (
                    <section key={keys[0]}>
                      <h4>{t(keys === medicine ? 'bag.medicine' : 'bag.candy')}</h4>
                      <div className="kit-items" style={{ gridTemplateColumns: `repeat(${keys.length}, minmax(0,1fr))` }}>
                        {keys.map(k => {
                          const effect = isCandy(k) ? k === 'xpCandyL' ? t('bag.level') : `+${XP_CANDY_XP[k]} XP`
                            : k === 'revive' ? t('bag.revive') : `+${potionHealing[k]} HP`
                          return <button key={k} type="button" className="kit-item" aria-pressed={selected === k}
                            data-xp-candy={isCandy(k) ? k : undefined} data-consumable={k} data-empty={!inventory[k]}
                            disabled={inBattle && !inventory[k]} onClick={() => setSelected(k)}>
                            <ItemIcon item={k} /><span>×{inventory[k]}</span>
                            <b>{itemName(k)}</b><small>{effect}</small>
                          </button>
                        })}
                      </div>
                    </section>
                  ))}
                </div>
                <section className="kit-party" data-targets-for={selected}>
                  <h4 aria-live="polite">
                    <ItemIcon item={selected} />{itemName(selected)}
                    <span>{inventory[selected] ? t('bag.choice') : t('bag.empty')}</span>
                  </h4>
                  <div className="kit-targets">
                    {party.map((mon, idx) => {
                      const candy = isCandy(selected)
                      const xp = mon.xp ?? 0
                      const need = mon.nextLevelXp || xpNeededForLevel(mon.level)
                      const preview = candy ? applyXpCandy(mon, selected, softCap) : null
                      const after = candy ? mon.currentHp : healedHp(mon, selected)
                      const usable = inventory[selected] > 0 && (candy ? !!preview : after > mon.currentHp)
                      const multi = candy && usable && inventory[selected] >= 2
                        ? applyXpCandyBatch(mon, selected, Math.min(5, inventory[selected]), softCap) : null
                      const amount = candy ? xp : mon.currentHp
                      const max = candy ? need : mon.maxHp
                      const future = !usable ? amount : preview ? (preview.levelsGained ? need : preview.pokemon.xp ?? 0) : after
                      const percent = (n: number) => `${max ? Math.min(100, 100 * n / max) : 100}%`
                      const reason = !inventory[selected] ? t('bag.empty') : candy
                        ? softCap < 100 ? t('bag.levelCap', { level: softCap }) : t('bag.maxLevel')
                        : mon.fainted ? t('bag.needRevive') : selected === 'revive' ? t('bag.notFainted') : t('bag.hpFull')
                      const apply = (button: HTMLButtonElement, count = 1) => {
                        if (!usable) return
                        pendingUse.current = { mon, item: selected, stock: inventory[selected], row: button.parentElement! }
                        if (candy) onUseXpCandy(selected, idx, count)
                        else onUseHealingItem(selected, idx)
                      }
                      return <div key={mon.uid} className="kit-member" data-ready={usable}>
                        <button type="button" className="kit-use" onClick={e => apply(e.currentTarget)} disabled={!usable}
                          data-heal-target={candy ? undefined : idx} data-candy-target={candy ? idx : undefined}>
                          <PokemonSprite speciesId={mon.speciesId} shiny={mon.shiny} name={mon.name} side="icon"
                            fillTarget={0.82} fainted={mon.fainted} className="w-12 h-12 shrink-0" />
                          <span className="kit-details">
                            <span className="kit-name"><b>{mon.shiny && '✦ '}{mon.name}</b>Lv.{mon.level}</span>
                            <span className="kit-meter" data-xp={candy} aria-hidden="true">
                              <i style={{ width: percent(future) }} /><i style={{ width: percent(amount) }} />
                            </span>
                            <span className="kit-gain">
                              {!usable ? <>{amount}/{max} · {reason}</> : preview
                                ? <>+{formatNumber(preview.gainedXp)} XP {preview.levelsGained
                                  ? `→ Lv.${preview.pokemon.level}`
                                  : `· ${xp} → ${preview.pokemon.xp}/${need}`}</>
                                : <>{mon.currentHp} → {after}/{mon.maxHp} · +{after - mon.currentHp} HP</>}
                            </span>
                          </span>
                          {usable && !multi && <Check size={15} aria-hidden="true" />}
                        </button>
                        {multi && multi.used >= 2 && candy &&
                          <button type="button" data-candy-multi={idx} className="kit-multi"
                            aria-label={t('bag.batch', { count: multi.used, level: multi.pokemon.level })}
                            onClick={e => apply(e.currentTarget, multi.used)}>
                            ×{multi.used}<small>→ Lv.{multi.pokemon.level}</small>
                          </button>}
                        {!inBattle && <button type="button" className="kit-info" aria-label={t('bag.inspect', { name: mon.name })}
                          onClick={() => onInspect(mon.uid)}><Info size={17} /></button>}
                      </div>
                    })}
                  </div>
                </section>
                {!inBattle && <>
                  <section>
                    <h4>{t('bag.balls')}</h4>
                    <div className="kit-storage">
                      {balls.map(({ key, label }) => <div key={key} data-empty={!inventory[key]}>
                        <ItemIcon item={key} /><span>×{inventory[key]}</span><b>{label}</b>
                        <small>{key === 'masterball' ? t('bag.certain') : t('bag.catchRate', { rate: formatNumber(ballPower[key]) })}</small>
                      </div>)}
                    </div>
                  </section>
                  <section>
                    <h4>{t('bag.progress')}</h4>
                    <div className="kit-storage">
                      {(['skillShard', 'evoCrystal', 'summonShard', 'summonOrb'] as const).map(key =>
                        <div key={key} data-bag-item={key} data-empty={!inventory[key]}>
                          <ItemIcon item={key} /><span>×{inventory[key]}</span>
                          <b>{key === 'summonShard' ? t('bag.shard') : key === 'summonOrb' ? t('bag.orb') : itemName(key)}</b>
                          <small>{key === 'skillShard' ? t('bag.skill') : key === 'evoCrystal' ? t('bag.evolve')
                            : key === 'summonShard' ? t('bag.shardsForOrb', { count: SUMMON_SHARDS_PER_ORB }) : t('bag.orbHint')}</small>
                          {key === 'summonShard' && onCraftSummonOrb && canCraftSummonOrb(inventory.summonShard) &&
                            <button type="button" data-bag-craft-orb onClick={() => onCraftSummonOrb(1)}>{t('bag.makeOrb')}</button>}
                        </div>)}
                    </div>
                  </section>
                </>}
              </div>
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
