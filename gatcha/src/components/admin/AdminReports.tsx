import { useCallback, useState, type ReactNode } from 'react'
import {
  fetchAdminBattlesDropsBalls, fetchAdminEconomyGacha, fetchAdminPokemonAndSkills, fetchAdminQuestsWorld,
  type AdminBattlesDropsData, type AdminEconomyGachaData, type AdminQuestsWorldData,
} from '../../services/adminService'
import { ItemIcon } from '../ItemIcon'
import { Card, CsvButton, DataTable, Empty, Item, Meter, Metrics, Pokemon, QueryStatus, SearchBox, num, pct, pretty, region, useAdminQuery, useSearch } from './AdminUI'
import { rarityLabel } from './AdminGachaLogsTab'

type Props = { days: number; revision: number; tab: 'pokemon' | 'skills' | 'battles' | 'economy' | 'quests' }
const kindLabels: Record<string,string> = {
  wild: 'Vahşi', boss: 'Salon lideri', trainer: 'Eğitmen', tower: 'Kule', battle: 'Savaş', exploration: 'Keşif',
  explore: 'Keşif', catch: 'Yakalama', field: 'Saha', hunt: 'Av', unknown: 'Bilinmiyor', collect: 'Toplama',
  shop_buy: 'Satın alma', shop_sell: 'Satış', craft_orb: 'Küre birleştirme', admin_gift_claim: 'Hediye teslimi',
}
const kind = (id: string) => kindLabels[id] ?? pretty(id)

function Ranking({ rows }: { rows: [string, ReactNode, number][] }) {
  const max = Math.max(1,...rows.map(r => r[2]))
  if (!rows.length) return <Empty />
  return <div className="adm-ranking">{rows.map(([id, label, value]) =>
    <div key={id}><div className="adm-between">{label}<b>{num(value)}</b></div><Meter value={value} total={max} /></div>)}</div>
}

function Species({ revision, tab }: Props) {
  const [search, setSearch] = useState('')
  const query = useSearch(search)
  const request = useCallback(() => fetchAdminPokemonAndSkills(query), [query])
  const { data, loading, error } = useAdminQuery(request, revision, query === search.trim())
  const skills = tab === 'skills'
  return <>
    <div className="adm-filters"><SearchBox label={skills ? 'Pokémon veya hamle ara' : 'Pokémon türü ara'} value={search} onChange={setSearch} /></div>
    <QueryStatus error={error} loading={loading && !data} />
    {data && !skills && <>
      {!query && <div className="adm-grid-2">
        <Card title="Başlangıç seçimleri" hint="En çok seçilen 12 Pokémon">
          <Ranking rows={data.starters.slice(0,12).map(r => [r.species_id, <Pokemon id={r.species_id} size={36} />, r.starter_picks])} />
        </Card>
        <Card title="Kayıtlı takımlarda" hint="Güncel kadrolardaki kullanım">
          <DataTable label="Takımlardaki Pokémon" rows={data.livePartyMeta} rowKey={r => r.species_id} pageSize={6} columns={[
            ['Pokémon', r => <Pokemon id={r.species_id} />, r => r.species_id],
            ['Takım', r => num(r.in_parties), r => r.in_parties, 'num'],
            ['Ort. sv.', r => num(r.avg_level), r => r.avg_level, 'num'],
            ['Shiny', r => num(r.shiny_count), r => r.shiny_count, 'num'],
          ]} />
        </Card>
      </div>}
      <Card title="Karşılaşma ve kullanım" hint="Tüm zamanlar · En fazla 60 sonuç" actions={<CsvButton rows={data.pokemon} name="pokemon" />}>
        <DataTable key={query} rows={data.pokemon} label="Pokémon istatistikleri" rowKey={r => r.species_id} columns={[
          ['Pokémon',r => <Pokemon id={r.species_id} />, r => r.species_id],
          ['Başlangıç',r => num(r.starter_picks), r => r.starter_picks,'num'],
          ['Karşılaşma',r => num(r.encountered),r => r.encountered,'num'],
          ['Yakalanan',r => <>{num(r.caught)}<div className="adm-sub">{pct(r.caught,r.encountered)}</div></>,r => r.caught,'num'],
          ['Shiny',r => num(r.shiny_caught) + ' / ' + num(r.shiny_seen),r => r.shiny_caught,'num'],
          ['Savaş',r => <>{num(r.battle_deployed)}<div className="adm-sub">{r.battle_lead} lider</div></>,r => r.battle_deployed,'num'],
          ['Zafer',r => num(r.battle_wins),r => r.battle_wins,'num'],
          ['Çağırma',r => num(r.gacha_pulled),r => r.gacha_pulled,'num'],
          ['Diğer',r => <details><summary>Ayrıntılar</summary>Evrim {r.evolved_into} · Serbest bırakma {r.released} · Yumurta {r.egg_hatched}</details>],
        ]} />
      </Card>
    </>}
    {data && skills && <>
      {!query && <Card title="En çok kullanılan hamleler" hint="Tüm zamanlar · İlk 50" actions={<CsvButton rows={data.topSkills} name="hamleler" />}>
        <DataTable label="Hamleler" rows={data.topSkills} rowKey={r => r.move_id} columns={[
          ['Hamle',r => <strong>{pretty(r.move_id)}</strong>,r => r.move_id],
          ['Kullanım',r => num(r.times_used),r => r.times_used,'num'],
          ['Süper etkili',r => num(r.super_effective),r => r.super_effective,'num'],
          ['Kritik',r => num(r.crits),r => r.crits,'num'],
          ['Zafer',r => num(r.wins_used_in),r => r.wins_used_in,'num'],
          ['Yükseltme',r => num(r.shard_upgrades),r => r.shard_upgrades,'num'],
          ['Tür',r => num(r.species_count),r => r.species_count,'num'],
        ]} />
      </Card>}
      <Card title="Pokémon bazında hamleler" hint="Tüm zamanlar · En fazla 60 sonuç" actions={<CsvButton rows={data.speciesSkills} name="pokemon-hamleleri" />}>
        <DataTable key={query} label="Pokémon ve hamleleri" rows={data.speciesSkills} rowKey={r => r.species_id + ':' + r.move_id} columns={[
          ['Pokémon',r => <Pokemon id={r.species_id} />,r => r.species_id], ['Hamle',r => pretty(r.move_id),r => r.move_id],
          ['Kullanım',r => num(r.times_used),r => r.times_used,'num'], ['Süper etkili',r => num(r.super_effective),r => r.super_effective,'num'],
          ['Kritik',r => num(r.crits),r => r.crits,'num'], ['Yükseltme',r => num(r.shard_upgrades),r => r.shard_upgrades,'num'],
        ]} />
      </Card>
    </>}
  </>
}

function Battles({ data, days }: { data: AdminBattlesDropsData; days: number }) {
  const mini = data.minigames
  return <>
    <Card title="Poké Topları" hint="Tüm zamanlar · Başarılı yakalama / atış">
      {!data.balls.length ? <Empty /> : <div className="adm-balls">{data.balls.map(b =>
        <div key={b.item_key}>
          <Item id={b.item_key} /><strong>{pct(b.catch_success,b.thrown)}</strong>
          <Meter value={b.catch_success} total={b.thrown} />
          <p className="adm-sub">{num(b.catch_success)} / {num(b.thrown)} · {num(b.bought)} satın alındı</p>
        </div>)}</div>}
    </Card>
    <Card title="Savaş sonuçları" hint="Tüm zamanlar · Bölge ve rakip türüne göre" actions={<CsvButton rows={data.battles} name="savaslar" />}>
      <DataTable label="Bölgelere göre sonuçlar" rows={data.battles} rowKey={r => r.battle_kind + r.region_id} columns={[
        ['Bölge', r => <><strong>{region(r.region_id)}</strong><div className="adm-sub">{kind(r.battle_kind)}</div></>, r => r.region_id],
        ['Savaş',r => num(r.total),r => r.total,'num'], ['Zafer',r => num(r.wins) + ' · ' + pct(r.wins,r.total),r => r.wins,'num'],
        ['Yenilgi',r => num(r.losses),r => r.losses,'num'], ['Kaçış',r => num(r.flees),r => r.flees,'num'],
        ['Yakalama',r => num(r.catches),r => r.catches,'num'],
        ['Mekanikler',r => <details><summary>{num(r.total_turns)} tur</summary>Mega {r.mega_uses} · Yankı {r.bond_uses} · Zemin {r.terrain_triggers}</details>],
      ]} />
    </Card>
    <Card title="Rakip zorlukları" hint="Tüm zamanlar · Oyuncunun kazanma oranı">
      <DataTable label="Rakipler" rows={data.opponents} rowKey={r => r.battle_kind + r.region_id + r.opponent_id} columns={[
        ['Rakip',r => pretty(r.opponent_id),r => r.opponent_id], ['Tür',r => kind(r.battle_kind),r => r.battle_kind],
        ['Bölge',r => region(r.region_id),r => r.region_id], ['Savaş',r => num(r.total),r => r.total,'num'],
        ['Zafer oranı', r => pct(r.wins,r.total),r => r.wins / Math.max(r.total,1),'num'],
        ['Yenilgi', r => num(r.losses),r => r.losses,'num'],
      ]} />
    </Card>
    <Card title="Eşya hareketleri" hint="Tüm zamanlar" actions={<CsvButton rows={data.items} name="esya-hareketleri" />}>
      <DataTable label="Eşya hareketleri" rows={data.items} rowKey={r => r.item_key} columns={[
        ['Eşya',r => <Item id={r.item_key} />,r => r.item_key],
        ['Vahşi',r => num(r.dropped_wild),r => r.dropped_wild,'num'],
        ['Eğitmen / Lider',r => r.dropped_trainer + ' / ' + r.dropped_boss,undefined,'num'],
        ['Ceza',r => num(r.dropped_penalty),r => r.dropped_penalty,'num'],
        ['Saha',r => num(r.field_looted),r => r.field_looted,'num'],
        ['Alış / Satış',r => r.bought + ' / ' + r.sold,undefined,'num'],
        ['Kullanım',r => num(r.used_in_bag + r.used_in_battle),r => r.used_in_bag + r.used_in_battle,'num'],
      ]} />
    </Card>
    {mini && <Card title="Kamp, balıkçılık ve yumurta" hint={'Son ' + days + ' gün'}>
      <Metrics rows={[
        ['Çatlayan yumurta',mini.eggsHatched], ['Kamp öğünü',mini.campRecipes.reduce((n,r) => n + r.cnt,0)],
        ['Balıkçılık',Object.values(mini.fishingGrades).reduce((a,b) => a+b,0)],
      ]} />
    </Card>}
  </>
}

function Economy({ data, days }: { data: AdminEconomyGachaData; days: number }) {
  const { gachaSummary: g, wealth: w } = data
  const rare = Object.entries(data.rarityDist)
  return <>
    <Card title="Oyuncu varlıkları" hint="Tüm kayıt yuvalarının güncel bakiyesi">
      <Metrics rows={[
        ['Dolaşımdaki altın', w.totalGoldCirculating, <ItemIcon item="gold" />], ['Ortalama altın',w.avgGold], ['En yüksek altın',w.maxGold],
        ['Evrim kristali',w.totalEvoCrystals,<ItemIcon item="evoCrystal" />], ['Çağırma küresi',w.totalSummonOrbs,<ItemIcon item="summonOrb" />],
        ['Usta Top',w.totalMasterballs,<ItemIcon item="masterball" />],
      ]} />
    </Card>
    <Card title="Çağırma harcamaları" hint={'Son ' + days + ' gün'}>
      <Metrics rows={[
        ['Toplam çağırma',g.totalPulls], ['İşlem',g.totalTransactions], ['10’lu paket',g.tenPullPacks],
        ['Harcanan altın',g.goldSpent], ['Shiny',num(g.shinyPulls)], ['Ortalama IV',g.totalPulls && g.avgIvPct != null ? '%' + num(g.avgIvPct) : '—'],
      ]} />
      <div className="adm-grid-2">
        <Ranking rows={[['daily','Günlük ücretsiz',g.dailyPulls], ['gold','Altın',g.goldPulls], ['crystal','Kristal',g.crystalPulls], ['orb','Küre',g.orbPulls]]} />
        <Ranking rows={rare.map(([id,dist]) => [id,rarityLabel(id) + ' · ' + num(dist.shiny) + ' Shiny',dist.count])} />
      </div>
    </Card>
    <div className="adm-grid-2">
      <Card title="En sık çıkan Pokémon" hint={'Son ' + days + ' gün'}>
        <DataTable label="En sık çıkan Pokémon" rows={data.topPulled ?? []} rowKey={r => r.species_id + r.rarity} pageSize={6} columns={[
          ['Pokémon', r => <Pokemon id={r.species_id} />,r => r.species_id], ['Nadirlik',r => rarityLabel(r.rarity)],
          ['Adet',r => num(r.cnt),r => r.cnt,'num'], ['Shiny',r => num(r.shiny_cnt),r => r.shiny_cnt,'num'],
        ]} />
      </Card>
      <Card title="Sabitlenen türler" hint={'Son ' + days + ' gün'}>
        <Ranking rows={data.pinnedDist.map(r => [r.pinned_type,pretty(r.pinned_type),r.cnt])} />
      </Card>
    </div>
    <Card title="Ekonomi defteri" hint={'Son ' + days + ' gün'} actions={<CsvButton rows={data.shopLedger} name="ekonomi" />}>
      <DataTable label="Ekonomi defteri" rows={data.shopLedger} rowKey={r => r.action + r.item_key} columns={[
        ['İşlem',r => kind(r.action),r => r.action], ['Eşya',r => r.item_key === '-' ? '—' : <Item id={r.item_key} />, r => r.item_key],
        ['İşlem sayısı',r => num(r.tx_count),r => r.tx_count,'num'], ['Adet',r => num(r.qty_total),r => r.qty_total,'num'],
        ['Net altın',r => num(r.net_gold),r => r.net_gold,'num'],
      ]} />
    </Card>
  </>
}

function Quests({ data }: { data: AdminQuestsWorldData }) {
  const p = data.participation
  return <>
    <Card title="Görev katılımı" hint="Güncel kayıtlar">
      <Metrics rows={[
        ['Toplam yuva',p.totalSlots], ['Görev tamamlayan yuva',p.slotsWithCompletedQuests],
        ['Katılım',pct(p.slotsWithCompletedQuests,p.totalSlots)], ['Yuva başına görev',p.avgCompletedPerSlot],
        ['Tamamlanan görev',p.totalCompletedAcrossSaves],
      ]} />
    </Card>
    <div className="adm-grid-2">
      <Card title="Görev türleri" hint="Tüm zamanlar">
        <DataTable label="Görev türleri" rows={data.archetypes} rowKey={r => r.archetype} columns={[
          ['Tür',r => kind(r.archetype),r => r.archetype],
          ['Kabul',r => num(r.accepted),r => r.accepted,'num'],
          ['Tamamlanan',r => num(r.completed),r => r.completed,'num'],
          ['Ret',r => num(r.declined),r => r.declined,'num'],
        ]} />
      </Card>
      <Card title="Bölge dağılımı" hint="Kayıt yuvalarının son konumları">
        <Ranking rows={data.regions.map(r => [r.region_id, region(r.region_id), r.active_slots])} />
      </Card>
    </div>
    <Card title="Görev ayrıntıları" hint="Tüm zamanlar · İlk 60" actions={<CsvButton rows={data.quests} name="gorevler" />}>
      <DataTable label="Görevler" rows={data.quests} rowKey={r => r.quest_id + r.archetype} columns={[
        ['Görev',r => r.quest_id,r => r.quest_id], ['Tür',r => kind(r.archetype),r => r.archetype],
        ['Kabul',r => num(r.accepted),r => r.accepted,'num'], ['Tamamlanan',r => num(r.completed),r => r.completed,'num'],
        ['Ret',r => num(r.declined),r => r.declined,'num'],
      ]} />
    </Card>
  </>
}

function WorldReports({ tab, days, revision }: Props) {
  const request = useCallback(async () => {
    if (tab === 'quests') return fetchAdminQuestsWorld()
    return tab === 'battles' ? fetchAdminBattlesDropsBalls(days) : fetchAdminEconomyGacha(days)
  }, [tab,days])
  const { data, loading, error } = useAdminQuery(request, revision)
  if (!data) return <QueryStatus loading={loading} error={error} />
  if ('participation' in data) return <Quests data={data} />
  if ('wealth' in data) return <Economy days={days} data={data} />
  return <Battles days={days} data={data} />
}

export function AdminReports(props: Props) {
  return props.tab === 'pokemon' || props.tab === 'skills' ? <Species {...props} /> : <WorldReports {...props} />
}
