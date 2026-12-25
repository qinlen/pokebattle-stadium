import { useState } from 'react'
import { Droplets, Flame, Leaf, PawPrint, Tent, Zap } from 'lucide-react'
import type { PartnerMission, PartnerPath } from '../../data/partnerRoutes'
import { paths } from '../../data/partnerRoutes'
import type { PokemonInstance } from '../../types/battle'
import type { Journal, JournalCommand } from '../../utils/adventure'
import { bond, siteSolved } from '../../utils/partner'
import { Panel } from './DialogueBox'

export function PartnerIcon({ route, open }: { route: PartnerPath; open?: boolean }) {
  const Icon = open ? Tent : { Fire: Flame, Water: Droplets, Grass: Leaf, Electric: Zap, Normal: PawPrint }[route]
  return <Icon size={18}/>
}

export function PartnerSite({ mission, journal, party, onJournal, onClose, onReport }: {
  mission: PartnerMission; journal: Journal; party: PokemonInstance[]
  onJournal: (command: JournalCommand) => boolean; onClose: () => void; onReport: () => void
}) {
  const [notice, setNotice] = useState('')
  const b = bond(journal)!
  const partner = party.find(m => m.uid === b.uid)
  const locked = !partner ? b.name + ' PC kutusunda. İlk yoldaşını takımına alarak buraya dön.'
    : partner.fainted || partner.currentHp <= 0 ? b.name + ' dinlenmeli. Önce şifa kampına uğra.' : ''
  const solved = siteSolved(journal, mission)
  const solve = (answer: string) => {
    if (answer !== mission.right) {
      setNotice(b.name + ' başını sallıyor. İpucuna bir daha bakıp diğer yolu dene.')
      return
    }
    setNotice(onJournal({ type: 'solve', answer }) ? '' : 'Keşif kaydedilemedi. Tekrar dene.')
  }
  return <Panel title={mission.title} data-field="partner" onClose={onClose}>
    <div className="dialogue-avatar"><PartnerIcon route={mission.route} open={solved}/></div>
    <div className="dialogue-body">
      <div className="dialogue-head"><strong>{mission.title}</strong><span>{paths[mission.route].name}</span></div>
      <p className="dialogue-quote">{locked || (solved
        ? b.name + ' ile şifa kampına kestirme bir yol açtınız. Bu noktadan istediğiniz zaman dönebilirsiniz.'
        : mission.clue)}</p>
      {!locked && !solved && b.rank > 0 && <details className="route-caption">
        <summary className="cursor-pointer">{b.name} ne öneriyor?</summary><p>{mission.right}</p>
      </details>}
      {notice && <p role="status" className="route-caption">{notice}</p>}
      <div className="dialogue-topics">
        {!locked && !solved && mission.answers.map(answer =>
          <button type="button" key={answer} onClick={() => solve(answer)}>{answer}</button>)}
        {!locked && solved && <button type="button" data-shortcut onClick={() => {
          if (onJournal({ type: 'shortcut' })) onClose()
          else setNotice('Şu an yola çıkamıyorsunuz.')
        }}>Kestirmeden kampa dön</button>}
        {solved && !journal.entries[mission.id].finished && <button onClick={onReport}>Eğitmene git</button>}
        <button type="button" onClick={onClose}>Haritaya dön</button>
      </div>
    </div>
  </Panel>
}
