import { useMemo, useState } from 'react'
import { Check, Compass, Footprints, MoonStar, Store, Sun } from 'lucide-react'
import { chanceLabel, tierLabel } from '../data/encounters'
import { findPokedexTemplate } from '../data/fullPokedexDb'
import { typeNames } from '../data/typeChart'
import type { PokedexDiscoveryStatus, WorldRegion } from '../types/rpg'
import type { EncounterPeriod } from '../utils/dayNight'
import { HIGHLIGHT_LABEL } from '../utils/individuality'
import { rarityStyle } from '../utils/gacha'
import { speciesTier } from '../utils/gachaPool'
import { extraIvChance, SUPPORT_SALES, type TraceGift, type TraceStock } from '../utils/traceHunt'
import { TRACE_TIERS, traceBoost, traceRates, traceTargets } from '../utils/traceTargets'
import { PokemonSprite } from './PokemonSprite'
import { chanceText } from './RarityBadge'
import { TypeIcon } from './TypeIcons'

export interface TraceHuntProps {
  stock: TraceStock
  seed: number
  region: WorldRegion
  period: EncounterPeriod
  pokedex: Record<string, PokedexDiscoveryStatus>
  onStart: (speciesId: string, giftIndex: number, supported: boolean) => string | undefined
}

export function MarketSupport({ sales, onOpen }: { sales: number; onOpen?: () => void }) {
  const count = Math.floor(sales / SUPPORT_SALES)
  const progress = sales % SUPPORT_SALES
  return <section className="rounded-2xl bg-[var(--soft)] p-3 text-xs space-y-2" aria-live="polite">
    <div className="flex flex-wrap items-center gap-1.5">
      <Store size={16} /><h4>Market desteği</h4>
      <b className="text-[var(--accent)]" data-support={count}>×{count}</b>
      <span className="ml-auto tabular-nums font-bold">Sonraki · {progress} / {SUPPORT_SALES} altın</span>
    </div>
    <div className="h-1.5 rounded-full overflow-hidden bg-[var(--rule)]">
      <div className="h-full bg-[var(--accent)]" style={{ width: progress / SUPPORT_SALES * 100 + '%' }} />
    </div>
    <div className="flex items-center gap-2">
      <p className="text-[var(--muted)] flex-1">Her {SUPPORT_SALES} altınlık satışta en az Seyrek bir hedef açılır. Altın sende kalır.</p>
      {onOpen && <button type="button" onClick={onOpen}
        className="flex items-center gap-1 rounded-xl bg-[var(--paper)] px-3 min-h-11 font-bold text-[var(--accent)]">
        <Compass size={16} /> İzler
      </button>}
    </div>
  </section>
}

function TraceOdds({ gift }: { gift?: TraceGift }) {
  const normal = traceRates(false, gift)
  const market = traceRates(true, gift)
  const boost = traceBoost(gift)
  const percent = (rate: number) => '%' + rate.toLocaleString('tr-TR', { maximumFractionDigits: 4 })
  return <details className="rounded-xl border border-[var(--rule)] px-3">
    <summary className="cursor-pointer py-3 font-bold">
      Hedef olasılıkları · {boost ? `Kademe atlama ${chanceLabel(boost)}` : 'Temel oranlar'}
    </summary>
    <table className="w-full text-right tabular-nums" data-trace-odds>
      <thead><tr><th className="text-left">Nadirlik</th><th>Normal iz</th><th>Destekli iz</th></tr></thead>
      <tbody>{TRACE_TIERS.map((tier, i) => <tr key={tier} className="border-t border-[var(--rule)]">
        <th className="py-1.5 text-left">{tierLabel[tier]}</th>
        <td>{percent(normal[i])}</td><td>{percent(market[i])}</td>
      </tr>)}</tbody>
    </table>
    <p className="py-2 text-[var(--muted)]">
      {gift && 'Nadirlik ve IV bonusu oranlara dahil. '}Her kartta önce kademe, sonra çağırmadaki ağırlıklarla tür seçilir. Görülme oranı, kademe olasılığı ile türün o kademedeki payının çarpımıdır.
    </p>
  </details>
}

export function TraceHunt({ stock, seed, region, period, pokedex, onStart }: TraceHuntProps) {
  const [giftIndex, setGiftIndex] = useState(stock.gifts.length ? 0 : -1)
  const [choice, setChoice] = useState('')
  const [error, setError] = useState('')
  const gift = stock.gifts[giftIndex]
  const ivChance = gift ? extraIvChance(gift) : 0
  const supported = stock.sales >= SUPPORT_SALES
  const targets = useMemo(() => traceTargets(region, period, pokedex, gift, supported, seed),
    [region, period, pokedex, gift, supported, seed])
  const selected = targets.find(row => row.mon.speciesId === choice) ?? targets[0]
  const cost = [gift && '1 veda izi', selected?.supported && '1 destek'].filter(Boolean).join(' + ')
  const DayIcon = period === 'day' ? Sun : MoonStar

  return <div className="space-y-3 text-xs">
    <div className="flex flex-wrap items-center gap-1.5 font-bold">
      <Compass className="text-[var(--accent)]" size={21} />
      <h3 className="text-base font-extrabold">İz sür</h3>
      <span className="flex items-center gap-1 ml-auto text-[var(--muted)]"><DayIcon size={15} />{region.name}</span>
    </div>
    <section className="rounded-2xl p-3 space-y-2 bg-[var(--accent-soft)]">
      <h4 className="flex items-center gap-1.5"><Footprints size={16} /> Veda izleri</h4>
      {stock.gifts.length ? <>
        <select className="w-full rounded-xl border border-[var(--accent-line)] px-2 min-h-11 font-bold bg-[var(--paper)]"
          aria-label="Veda izi" value={giftIndex} onChange={e => {
            setGiftIndex(Number(e.target.value))
            setChoice('')
            setError('')
          }}>
          {stock.gifts.map(({ speciesId, stat, count, ivPercent }, index) => (
            <option key={speciesId + stat + ivPercent} value={index}>
              {findPokedexTemplate(speciesId)?.name} · {HIGHLIGHT_LABEL[stat]}{ivPercent !== undefined && ` · IV %${ivPercent}`} ×{count}
            </option>
          ))}
          {supported && <option value={-1}>Yalnız market desteği</option>}
        </select>
        {gift ? <>
          <p><b>{tierLabel[speciesTier(gift.speciesId)]} iz</b> · Hedefin <b className="text-[var(--accent)]">{HIGHLIGHT_LABEL[gift.stat]} IV’si 31/31</b> olacak.{supported && ' İzi saklamak için “Yalnız market desteği”ni seç.'}</p>
          {ivChance > 0 && <p><b>İkinci IV çekilişi {chanceText(ivChance)}</b> · Toplam IV’si yüksek olan sonuç kalır.</p>}
        </>
          : <p>Veda izlerin saklanır. Hedefin IV değerleri normal şekilde belirlenir.</p>}
      </> : <p>PC’den serbest bıraktığın Pokémon’un en güçlü özelliği hedefte 31/31 olur. Toplam IV’si yükseldikçe ikinci IV çekilişi şansın artar.</p>}
    </section>
    <MarketSupport sales={stock.sales} />
    <TraceOdds gift={gift} />
    {selected && <>
      <div className="grid gap-2 sm:grid-flow-col sm:auto-cols-fr" role="group" aria-label="İz hedefleri">
        {targets.map(({ mon, tier, supported: fromMarket, share, chance }) => {
          const active = selected.mon.speciesId === mon.speciesId
          const style = rarityStyle(tier)
          return <button type="button" key={mon.speciesId} aria-pressed={active} data-trace-target={mon.speciesId}
            data-trace-source={fromMarket ? 'market' : 'normal'}
            data-trace-tier={tier} onClick={() => { setChoice(mon.speciesId); setError('') }}
            className={`relative flex items-center gap-2 sm:flex-col sm:gap-1 p-2 rounded-2xl border-2 text-left min-w-0
              ${active ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--rule)] hover:border-[var(--accent-line)]'}`}>
            <PokemonSprite speciesId={mon.speciesId} dexNumber={mon.dexNumber} name={mon.name} still side="front" className="size-14 sm:size-20" />
            <span className="flex flex-col gap-1 sm:items-center">
              <b className="text-sm">{mon.name}{fromMarket && <span className="ml-1 inline-flex items-center gap-0.5 text-[10px] text-[var(--warn)]"><Store size={12} />Destekli</span>}</b>
              <span className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                {mon.types.map(t => <span className="flex gap-1 items-center" key={t}><TypeIcon colored type={t} className="size-3.5" />{typeNames[t]}</span>)}
              </span>
              <span className="text-[11px] text-[var(--muted)]">
                <b className="rounded-md px-1.5 py-0.5" style={{ color: style.color, background: style.bg }}>{tierLabel[tier]}</b>
                {pokedex[mon.speciesId] !== 'caught' ? ' · Yeni' : ' · Yakalandı'}
              </span>
              <span className="text-[11px] text-[var(--muted)]">Kademe içi pay {chanceLabel(share * 100)}</span>
              <b className="text-[11px] text-[var(--accent)]">Görülme {chanceLabel(chance)}</b>
            </span>
            {active && <Check size={17} strokeWidth={3} className="absolute right-2 top-2 text-[var(--accent)]" />}
          </button>
        })}
      </div>
      <button type="button" data-start-trace className="w-full min-h-12 rounded-xl bg-[var(--cta-from)] hover:bg-[var(--cta-to)] text-[var(--cta-ink)] font-bold"
        onClick={() => setError(onStart(selected.mon.speciesId, giftIndex, selected.supported) ?? '')}>
        <b className="block text-sm">İzi takip et · {selected.mon.name}</b>{cost}
      </button>
      {error && <p role="alert" className="text-center font-bold text-[var(--warn)]">{error}</p>}
      <p className="text-center text-[var(--muted)]">Haritadaki numaraları sırayla izle. Hakkın karşılaşma başladığında harcanır. Yakalamak için top gerekir.</p>
    </>}
  </div>
}
