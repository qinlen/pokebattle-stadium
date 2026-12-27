import { useI18n } from '../i18n'
import type { PokemonInstance, StatusCondition } from '../types/battle'
import './StatusBadge.css'

type Condition = Exclude<StatusCondition, 'none'> | 'seed'

export function StatusBadge({ kind, onInspect }: { kind: Condition; onInspect?: () => void }) {
  const { t } = useI18n()
  const name = t(`condition.${kind}`)
  const label = <><i aria-hidden="true" />{name}</>
  return onInspect
    ? <button type="button" className="status-badge" data-ailment={kind} onClick={onInspect} aria-haspopup="dialog">{label}</button>
    : <span className="status-badge" data-ailment={kind}>{label}</span>
}

export function StatusDetails({ mon }: { mon: PokemonInstance }) {
  const { t } = useI18n()
  if (mon.fainted || (mon.status === 'none' && !mon.seeded)) return null
  const kinds: Condition[] = []
  if (mon.status !== 'none') kinds.push(mon.status)
  if (mon.seeded) kinds.push('seed')
  return <div className="space-y-2" data-status-details>
    {kinds.map(kind => <div key={kind} className="flex items-start gap-2 text-xs leading-5">
      <StatusBadge kind={kind} />
      <p>{t(`condition.info.${kind === 'BRN' && mon.ability.id === 'guts' ? 'guts' : kind}`)}</p>
    </div>)}
  </div>
}
