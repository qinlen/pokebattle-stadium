import React, { useMemo } from 'react'
import { Lock } from 'lucide-react'
import { PokemonSprite } from './PokemonSprite'
import {
  AVATAR_UNLOCK_TIERS,
  STARTER_AVATAR_IDS,
  avatarCandidates,
  avatarUnlockThreshold,
  isAvatarUnlocked,
  nextAvatarThreshold,
} from '../utils/avatarUnlock'

interface AvatarGridProps {
  caughtCount: number
  selectedId: string
  onPick: (speciesId: string) => void
  className?: string
}

/** Kilitli avatarlar için sıradaki yakalama eşiğine kadar ilerleme çubuğu. */
const AvatarProgress: React.FC<{ caughtCount: number }> = ({ caughtCount }) => {
  const next = nextAvatarThreshold(caughtCount)
  const percent = next === null ? 100 : Math.max(0, Math.min(100, Math.round((caughtCount / next) * 100)))
  const lastTier = AVATAR_UNLOCK_TIERS[AVATAR_UNLOCK_TIERS.length - 1]
  return (
    <div
      className="rounded-xl border border-[var(--rule)] bg-[var(--soft)] px-3 py-2"
      data-avatar-progress={percent}
      data-avatar-progress-next={next ?? ''}
      data-avatar-progress-caught={caughtCount}
      title={next === null ? 'Tüm avatarlar açık' : `Sıradaki avatar eşiği: ${next} tür`}
    >
      <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold text-[var(--muted)]">
        <span>Avatar ilerlemesi</span>
        <span className="tabular-nums">
          {next === null ? `${caughtCount} tür · tümü açık` : `${caughtCount} / ${next} tür`}
        </span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--elev-2)]">
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-500"
          style={{ width: `${percent}%` }}
          data-avatar-progress-bar="true"
        />
      </div>
      <div className="mt-1 flex items-center justify-between text-[9px] font-bold text-[var(--muted)]">
        <span>0</span>
        <span>{next ?? lastTier} tür</span>
      </div>
    </div>
  )
}

/** Avatar seçimi tek kaynaktan gelir: giriş ekranı ve harita seçicisi aynı ızgarayı kullanır. */
export const AvatarGrid: React.FC<AvatarGridProps> = ({
  caughtCount,
  selectedId,
  onPick,
  className = 'grid grid-cols-6 sm:grid-cols-8 md:grid-cols-12 gap-2',
}) => {
  const avatarPool = useMemo(() => {
    const all = avatarCandidates()
    const starters = STARTER_AVATAR_IDS
      .map((id) => all.find((mon) => mon.speciesId === id))
      .filter((mon): mon is NonNullable<typeof mon> => Boolean(mon))
    const rest = all
      .filter((mon) => !STARTER_AVATAR_IDS.includes(mon.speciesId))
      .slice(0, Math.max(0, 48 - starters.length))
    return [...starters, ...rest]
  }, [])

  return (
    <div className="space-y-2.5">
      <AvatarProgress caughtCount={caughtCount} />
      <div className={className} data-avatar-grid={avatarPool.length}>
      {avatarPool.map((mon) => {
        const unlocked = isAvatarUnlocked(mon.speciesId, caughtCount)
        const isPicked = selectedId === mon.speciesId
        return (
          <button
            key={mon.speciesId}
            type="button"
            disabled={!unlocked}
            data-avatar={mon.speciesId}
            data-avatar-locked={unlocked ? 'false' : 'true'}
            aria-pressed={isPicked}
            aria-label={`${mon.name} avatarı${unlocked ? '' : ' · kilitli'}`}
            title={unlocked ? mon.name : `${mon.name} · ${avatarUnlockThreshold(mon.speciesId)} tür yakalanınca açılır`}
            onClick={() => onPick(mon.speciesId)}
            className={`relative aspect-square overflow-hidden rounded-xl border-2 grid place-items-center transition-all ${
              isPicked
                ? 'border-[var(--accent-line)] bg-[var(--accent-soft)] ring-2 ring-[var(--accent-line)]'
                : unlocked
                ? 'border-[var(--rule)] bg-[var(--paper)] hover:border-[var(--accent-line)]'
                : 'border-[var(--rule)] bg-[var(--elev-2)] opacity-45 cursor-not-allowed'
            }`}
          >
            <PokemonSprite
              speciesId={mon.speciesId}
              name={mon.name}
              side="icon"
              fillTarget={0.8}
              className={`w-full h-full ${unlocked ? '' : 'grayscale'}`}
            />
            {!unlocked && <Lock className="absolute bottom-0.5 right-0.5 w-3 h-3 text-[var(--muted)]" />}
          </button>
        )
      })}
      </div>
    </div>
  )
}
