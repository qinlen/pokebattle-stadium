import { useLayoutEffect, useRef } from 'react'
import { Flame, ShieldAlert, Swords, X } from 'lucide-react'
import { useMenuLayer } from '../hooks/useMenuLayer'
import { WORLD_REGIONS } from '../data/worldMaps'
import { WATCH_ROUNDS, watchModifier, watchModifierInfo, watchReward, type WatchState } from '../utils/watch'

export function WatchModal({ watch, onStart, onClose }: {
  watch: WatchState
  onStart: () => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useMenuLayer(true, onClose, '[data-watch-modal]')
  useLayoutEffect(() => {
    const panel = dialog.current!
    panel.showModal()
    return () => panel.close()
  }, [])

  const current = watch.round
  const reward = watchReward(Math.min(WATCH_ROUNDS - 1, current))

  return (
    <dialog ref={dialog} data-watch-modal aria-labelledby="watch-title"
      onCancel={event => { event.preventDefault(); onClose() }}
      className="m-auto w-[min(32rem,94vw)] max-h-[92dvh] overflow-auto rounded-3xl border border-[var(--rule)] bg-[var(--paper)] p-5 text-[var(--ink)] shadow-2xl backdrop:bg-slate-950/70">
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Flame className="shrink-0 text-orange-500" size={32} aria-hidden />
          <div>
            <p className="text-xs font-bold text-[var(--muted)]">Yolculuk sonrası meydan okuma</p>
            <h2 id="watch-title" className="text-xl font-extrabold">Fener Nöbeti</h2>
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Fener Nöbeti'ni kapat"
          className="rounded-full border border-[var(--rule)] p-2 text-[var(--muted)]">
          <X size={16} aria-hidden />
        </button>
      </header>

      <p className="mt-3 text-sm leading-relaxed">
        Altı bölge lideri sırayla karşına çıkar. Her turda önceden görünen bir kural geçerlidir.
        Yenilgi seriyi bitirir; en iyi serin kaydedilir.
      </p>

      <div className="mt-3 flex items-center justify-between rounded-2xl border border-[var(--rule)] px-3 py-2 text-sm font-bold">
        <span>En iyi seri</span>
        <span data-watch-best className="tabular-nums">{watch.best} / {WATCH_ROUNDS}</span>
      </div>

      <ol className="my-4 space-y-2">
        {WORLD_REGIONS.map((region, index) => {
          const leader = region.npcs.find(npc => npc.role === 'boss')
          const modifier = watchModifierInfo(watchModifier(index))
          const done = index < current
          const active = index === current
          return (
            <li key={region.id} data-watch-round={index} data-watch-state={done ? 'done' : active ? 'current' : 'waiting'}
              className={`rounded-2xl border p-3 ${active ? 'border-orange-400 bg-orange-50/60' : 'border-[var(--rule)]'} ${done ? 'opacity-60' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-extrabold">
                  {index + 1}. {region.name}
                </span>
                <span className="text-[11px] font-bold text-[var(--muted)]">
                  {done ? 'Tamamlandı' : active ? 'Sıradaki' : 'Bekliyor'}
                </span>
              </div>
              <p className="mt-1 text-xs font-semibold text-[var(--muted)]">
                {leader ? leader.name : 'Lider'} · <b>{modifier.label}</b> — {modifier.description}
              </p>
            </li>
          )
        })}
      </ol>

      <p className="mb-3 flex items-center gap-2 text-xs font-bold text-[var(--muted)]">
        <ShieldAlert size={14} aria-hidden />
        Sıradaki tur ödülü: {reward.gold} altın{reward.skillShard ? ` · ${reward.skillShard} Beceri Parçası` : ''}{reward.evoCrystal ? ` · ${reward.evoCrystal} Evrim Kristali` : ''}
      </p>

      <button type="button" data-watch-start onClick={onStart}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--ink)] py-3 font-extrabold text-[var(--paper)]">
        <Swords size={18} aria-hidden />
        {current === 0 ? 'Nöbete başla' : `Sıradaki tura devam et (${current + 1}/${WATCH_ROUNDS})`}
      </button>
    </dialog>
  )
}
