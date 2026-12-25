import { CheckCheck, CircleCheck, Gift, Trophy } from 'lucide-react'

const statuses = {
  ready: [CircleCheck, 'Teslime hazır'],
  completed: [Trophy, 'Görev tamamlandı'],
  reward: [Gift, 'Ödül bekliyor'],
  claimed: [CheckCheck, 'Ödül alındı'],
} as const

export function QuestStatus({ state }: { state: keyof typeof statuses }) {
  const [Icon, text] = statuses[state]
  return <span className="quest-state" data-quest-state={state}><Icon size={16} aria-hidden="true"/>{text}</span>
}
