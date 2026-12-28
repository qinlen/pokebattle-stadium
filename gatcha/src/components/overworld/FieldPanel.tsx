import { useEventRates } from '../../services/useLiveBulletin'
import { PokemonSprite } from '../PokemonSprite'
import { Altar } from '../AdventureArt'
import { useState } from 'react'
import { HeartPulse, LockKeyhole, PawPrint, Search, Sparkles } from 'lucide-react'
import { encountersFor, shrine, SHRINE_CALL_CHANCE, SHRINE_SHINY_ODDS, tierLabel } from '../../data/encounters'
import { stories } from '../../data/fieldStories'
import type { WorldRegion } from '../../types/rpg'
import type { EncounterPeriod } from '../../utils/dayNight'
import { MARK_LABEL, MARK_STEP_PERCENT, markRemainingMs, type WorldMark } from '../../utils/worldMarks'
import { charged, chargeOf, type Journal, type ShrineResult } from '../../utils/adventure'
import { ShrineProgress } from './JournalPanel'
import { Panel } from './DialogueBox'
import type { Interaction } from './interactions'
import type { GridPoint } from './pathfinding'
import { CampKitchen } from './CampKitchen'
import campPotImg from '../../assets/ui/camp-pot.png'
import { recipeById, type ActiveCampBuff, type BerryPouch, type CampBuffId } from '../../utils/campCooking'
import { calculateShinyOddsBreakdown, formatShinyOddsSummary } from '../../utils/eventBonuses'
import type { MysteryEgg } from '../../utils/eggIncubator'

export type FieldDetail =
  | { kind: 'mark'; mark: WorldMark }
  | { kind: 'clue'; npcId: string }
  | { kind: 'shrine' | 'heal' | 'portal' }

interface Props {
  detail: FieldDetail
  region: WorldRegion
  player: GridPoint
  period: EncounterPeriod
  now: number
  activeIce: boolean
  usable: boolean
  balls: number
  lockedGate: string
  journal: Journal
  onCall: () => ShrineResult
  onClose: () => void
  onGo: (point: GridPoint) => void
  targets: Interaction[]
  berries?: BerryPouch
  campBuff?: ActiveCampBuff | null
  shinyCharm?: boolean
  onCookCampRecipe?: (recipeId: CampBuffId) => boolean
  gold?: number
  eggs?: MysteryEgg[]
  eggsHatched?: number
  onAdoptEgg?: () => boolean
  onHatchEgg?: (eggId: string) => void
}

export function FieldPanel({ journal, detail, region, player, period, now, activeIce, usable, balls, lockedGate, onCall, onClose, onGo, targets, berries, campBuff, shinyCharm = false, onCookCampRecipe, gold, eggs, eggsHatched, onAdoptEgg, onHatchEgg }: Props) {
  const { shiny } = useEventRates()
  const shrineShiny = calculateShinyOddsBreakdown({
    baseDenominator: SHRINE_SHINY_ODDS,
    modifiers: [
      { id: 'event', label: 'Etkinlik', multiplier: shiny },
      { id: 'camp', label: 'Kamp', multiplier: campBuff ? (recipeById(campBuff.recipeId)?.shinyMultiplier ?? 1) : 1 },
      { id: 'charm', label: 'Shiny Tılsımı', multiplier: shinyCharm ? 2 : 1 },
    ],
  })
  const [outcome, setOutcome] = useState<ShrineResult>()
  const unlocked = charged(chargeOf(journal, region.id))
  const camp = targets.find(t => t.kind === 'heal')
  const shop = targets.find(t => t.kind === 'shop')
  const leader = region.npcs.find(n => n.role === 'boss')
  const go = (point: GridPoint | undefined, label: string) => point &&
    <button type="button" onClick={() => onGo(point)}>{label}</button>
  const call = () => {
    const result = onCall()
    if (result === 'answered') onClose()
    else setOutcome(result)
  }
  const content = () => {
    switch (detail.kind) {
      case 'shrine': {
        const rare = encountersFor(region, period).filter(e => e.tier === 'Legendary' && e.shrine > 0)
        return {
          title: 'Nadir sunak', Icon: Sparkles,
          text: !usable ? 'Takımında savaşabilecek kimse kalmamış. Önce kampa uğra.'
            : outcome === 'saveError' ? 'Kayıt yapılamadı. Hakkın harcanmadı.'
            : outcome === 'silent' ? 'Çağrın yankılandı ama hiçbir Pokémon gelmedi. Hakkın kullanıldı. Yeni bir çağrı için yeniden keşfe çık.'
            : outcome === 'blocked' ? 'Şu an çağrı yapılamıyor.'
            : 'Yanıt alma şansın %' + SHRINE_CALL_CHANCE * 100 + '. Yanıt gelmese bile bir hak harcanır.',
          extra: <>
            <ShrineProgress journal={journal} region={region}/>
            <p className="route-caption">Yanıt gelirse karşılaşacağın Pokémon’un nadirliği</p>
            <div className="shrine-odds">{(['Uncommon','Rare','Epic','Legendary'] as const).map(tier =>
              <span key={tier}>{tierLabel[tier]} <b>%{shrine[tier]}</b></span>)}</div>
            <p className="route-caption">{formatShinyOddsSummary(shrineShiny, 'tr')}. Sunak Pokémon’larında yüksek IV bonusu daha sık gelir.</p>
            {!!rare.length && <p>{period === 'night' ? 'Bu gece' : 'Gündüz'} sunakta görülebilir</p>}
            {!!rare.length && <div className="shrine-guests">{rare.map(({mon}) =>
              <span key={mon.speciesId}><PokemonSprite speciesId={mon.speciesId} name={mon.name} side="front" className="size-14" />{mon.name}</span>
            )}</div>}
            {!balls && <strong>Topun kalmadı. Karşına çıkanı yakalayamazsın.</strong>}
          </>,
          actions: <>
            {usable ? <button type="button" className="field-primary disabled:opacity-60" disabled={!unlocked} onClick={call}>
              {unlocked ? 'Pokémon çağır · 1 hak' : 'Çağrı kilitli'}
            </button> : go(camp, 'Kampa git')}
            {!balls && go(shop, 'PokéMart’a git')}
          </>,
        }
      }
      case 'clue': {
        const npc = region.npcs.find(n => n.id === detail.npcId)
        const story = stories[detail.npcId]
        return { title: story.name, Icon: Search, text: story.discovery,
          extra: <p className="route-caption">İpucu bulundu · {npc?.name} ile konuş.</p>,
          actions: go(npc, 'Bulduğumu anlatmaya git') }
      }
      case 'portal':
        return { title: 'Geçit kilitli', Icon: LockKeyhole, text: lockedGate,
          actions: go(leader, 'Liderle konuşmaya git') }
      case 'heal':
        return { title: 'Şifa kampı & Mutfak', Icon: HeartPulse, text: 'Takımın dinlendi. Can, hamle hakları ve tek kullanımlık eşyalar yenilendi. Topladığın meyvelerle yemek pişirebilir veya kuluçkaya yumurta bırakabilirsin.',
          extra: berries && onCookCampRecipe ? (
            <CampKitchen
              berries={berries}
              activeBuff={campBuff ?? null}
              onCook={onCookCampRecipe}
              regionId={region.id}
              period={period}
              gold={gold}
              eggs={eggs}
              eggsHatched={eggsHatched}
              onAdoptEgg={onAdoptEgg}
              onHatchEgg={onHatchEgg}
            />
          ) : undefined,
          actions: go(shop, 'PokéMart’a git') }
      case 'mark': {
        const { mark } = detail
        const seconds = Math.ceil(markRemainingMs(mark, now) / 1000)
        const tile = region.tiles[mark.y]?.[mark.x]
        const special = ['heal','shop','portal','shrine'].includes(tile)
        const here = player.x === mark.x && player.y === mark.y
        return { title: 'Savaş izi · ' + MARK_LABEL[mark.kind], Icon: PawPrint,
          text: !seconds ? 'İz silindi. Bu karenin geçici etkisi sona erdi.'
            : special ? 'Vahşi savaştaki hamlelerin burada iz bırakmış. Bu noktada mekânın kendi etkileşimi öncelikli.'
            : `Vahşi savaştaki hamlelerin bu izi bıraktı. ${here ? 'Bir adım uzaklaşıp bu kareye geri döndüğünde' : 'Bu kareye bastığında'} karşılaşma şansın %${MARK_STEP_PERCENT}. İz hangi türün geleceğini değiştirmez.`,
          extra: seconds > 0 && <>
            {activeIce && (mark.kind === 'ice' || mark.kind === 'mist') && <p>Buzla kaplı su karelerinden de geçebilirsin.</p>}
            <strong>İzin silinmesine {seconds} sn kaldı.</strong>
          </>,
          actions: !here && seconds > 0 && go(mark, special ? 'Bu noktaya git' : 'İze yürü') }
      }
    }
  }
  const { title, Icon, text, extra, actions } = content()
  return (
    <Panel title={title} onClose={onClose} data-field={detail.kind}>
      <div className="dialogue-avatar">
        {detail.kind === 'shrine' ? <Altar size="100%" />
          : detail.kind === 'heal' ? <img src={campPotImg} alt="Kamp Ateşi Tenceresi" className="w-full h-full object-contain p-1" />
          : <Icon size={32} />}
      </div>
      <div className="dialogue-body">
        <div className="dialogue-head"><strong><Icon size={17} /> {title}</strong><span>{region.name}</span></div>
        <p className="dialogue-quote" role="status">{text}</p>
        {extra}
        <div className="dialogue-topics">{actions}<button type="button" onClick={onClose}>Haritaya dön</button></div>
      </div>
    </Panel>
  )
}
