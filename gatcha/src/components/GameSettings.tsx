import { useState } from 'react'
import { Check, Moon, Settings, Sun, Volume2, VolumeX, X } from 'lucide-react'
import type { ThemeMode } from '../types/battle'
import { soundEngine, type AudioBus, type AudioVolumes } from '../utils/soundEngine'
import { VFX_QUALITY_LABEL, VFX_QUALITY_ORDER, type VfxQuality } from '../utils/vfxQuality'
import type { SaveSnapshot } from '../utils/saveHistory'

interface GameSettingsProps {
  open: boolean
  onClose: () => void
  themeMode: ThemeMode
  onToggleThemeMode: () => void
  volumes: AudioVolumes
  onChangeVolume: (bus: AudioBus | 'master', value: number) => void
  soundEnabled: boolean
  onToggleSound: () => void
  vfxQuality: VfxQuality
  onCycleVfxQuality: (quality: VfxQuality) => void
  snapshots: SaveSnapshot[]
  onRestoreSnapshot: (id: string) => void
  onExportSave: () => string | null
  onImportSave: (code: string) => string | null
}

const volumeRows = [
  { bus: 'master', label: 'Ana ses' },
  { bus: 'sfx', label: 'Efektler' },
  { bus: 'music', label: 'Müzik' },
] as const

const optionClass = 'flex min-h-10 flex-1 items-center justify-center gap-1 rounded-lg bg-[var(--soft)] text-[var(--ink)] hover:underline aria-pressed:bg-[var(--accent)] aria-pressed:text-[var(--paper)]'

export function GameSettings({
  open, onClose, themeMode, onToggleThemeMode, volumes, onChangeVolume,
  soundEnabled, onToggleSound, vfxQuality, onCycleVfxQuality,
  snapshots, onRestoreSnapshot, onExportSave, onImportSave,
}: GameSettingsProps) {
  const [reducedSound, setReducedSound] = useState(() => soundEngine.reducedSound)
  const [startMuted, setStartMuted] = useState(() => soundEngine.startMuted)
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)
  if (!open) return null

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="settings-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--scrim)] p-3 backdrop-blur-sm"
      onClick={event => { if (event.target === event.currentTarget) onClose() }}>
      <div className="w-full max-w-[388px] max-h-full overflow-y-auto rounded-xl border border-[var(--rule)] bg-[var(--paper)] text-sm font-bold text-[var(--ink)] shadow-[var(--shadow-2)]">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[var(--rule)] bg-[var(--paper)] px-4 py-2">
          <h2 id="settings-title" className="flex items-center gap-2 text-lg font-extrabold">
            <Settings size={20} className="text-[var(--accent)]" /> Ayarlar
          </h2>
          <button type="button" data-back aria-label="Kapat" onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-xl hover:bg-[var(--soft)]"><X size={19} /></button>
        </header>
        <div className="space-y-3 px-4 py-3 text-[13px]">
          <fieldset>
            <legend className="mb-2">Arayüz teması</legend>
            <div className="flex gap-2">
              {(['pastel', 'cyber'] as const).map(theme => (
                <button key={theme} type="button" className={optionClass} aria-pressed={themeMode === theme}
                  onClick={() => { if (themeMode !== theme) onToggleThemeMode() }}>
                  {theme === 'pastel' ? <><Sun size={16} /> Pastel</> : <><Moon size={16} /> Cyber</>}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2">Efekt kalitesi</legend>
            <div className="flex gap-2">
              {VFX_QUALITY_ORDER.map(quality => (
                <button key={quality} type="button" className={optionClass} data-vfx-quality={quality}
                  aria-pressed={quality === vfxQuality} onClick={() => onCycleVfxQuality(quality)}>
                  {quality === vfxQuality && <Check size={14} />} {VFX_QUALITY_LABEL[quality]}
                </button>
              ))}
            </div>
          </fieldset>
          <section className="border-t border-[var(--rule)] pt-2" aria-label="Ses seviyeleri">
            <div className="flex items-center justify-between">
              <h3>Ses</h3>
              <button type="button" onClick={onToggleSound} aria-pressed={!soundEnabled}
                className="flex min-h-10 items-center gap-1 text-[var(--accent)] hover:underline">
                {soundEnabled ? <><Volume2 size={17} /> Sesi kapat</> : <><VolumeX size={17} /> Sesi aç</>}
              </button>
            </div>
            {volumeRows.map(({ bus, label }) => (
              <label key={bus} className="grid min-h-9 grid-cols-[4.5rem_1fr_3rem] items-center gap-2 text-[var(--muted)]">
                {label}
                <input type="range" min={0} max={100} step={1} value={Math.round(volumes[bus] * 100)}
                  className="h-8 min-w-0 w-full cursor-pointer accent-[var(--accent)]"
                  aria-label={`${label} seviyesi`} onChange={event => onChangeVolume(bus, Number(event.target.value) / 100)} />
                <span className="text-right tabular-nums text-[var(--ink)]">%{Math.round(volumes[bus] * 100)}</span>
              </label>
            ))}
          </section>
          <div className="border-t border-[var(--rule)] pt-2">
            <label className="flex min-h-10 cursor-pointer items-center gap-3">
              <input type="checkbox" checked={reducedSound} aria-label="Azaltılmış ses"
                className="h-5 w-5 shrink-0 accent-[var(--accent)]" data-a11y-reduced-sound={reducedSound ? 'on' : 'off'}
                onChange={event => {
                  soundEngine.reducedSound = event.target.checked
                  setReducedSound(event.target.checked)
                }} />
              <span>Azaltılmış ses
                <small className="block text-xs font-medium text-[var(--muted)]">Efekt sesi yarıya iner, ortam sesi kapanır.</small>
              </span>
            </label>
            <label className="flex min-h-10 cursor-pointer items-center gap-3">
              <input type="checkbox" checked={startMuted} aria-label="Açılışta sessiz başla"
                className="h-5 w-5 accent-[var(--accent)]" data-a11y-start-muted={startMuted ? 'on' : 'off'}
                onChange={event => {
                  soundEngine.startMuted = event.target.checked
                  setStartMuted(event.target.checked)
                }} />
              Açılışta sessiz başla
            </label>
          </div>
          <details className="border-t border-[var(--rule)]">
            <summary className="cursor-pointer pt-3 pb-1 text-[var(--accent)]">Kayıt yedekleri</summary>
            {snapshots.length === 0 ? (
              <p className="text-xs font-medium text-[var(--muted)]">
                Henüz anlık görüntü yok. Oynadıkça son üç kayıt burada tutulur.
              </p>
            ) : (
              <ul className="mt-1 space-y-1" data-snapshot-count={snapshots.length}>
                {snapshots.map(snapshot => (
                  <li key={snapshot.id} className="flex items-center justify-between gap-2">
                    <span className="tabular-nums text-[var(--muted)]">{snapshot.label}</span>
                    <button type="button" data-restore-snapshot={snapshot.id}
                      onClick={() => onRestoreSnapshot(snapshot.id)}
                      className="min-h-9 rounded-lg bg-[var(--soft)] px-2.5 text-xs font-extrabold text-[var(--ink)] hover:underline">
                      Geri al
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" data-export-save
                onClick={() => {
                  const next = onExportSave()
                  setCode(next ?? '')
                  setCodeError(next ? null : 'Dışa aktarılacak kayıt bulunamadı.')
                }}
                className="min-h-9 rounded-lg bg-[var(--soft)] px-2.5 text-xs font-extrabold text-[var(--ink)] hover:underline">
                Kodu oluştur
              </button>
              <button type="button" data-import-save
                onClick={() => setCodeError(onImportSave(code))}
                className="min-h-9 rounded-lg bg-[var(--soft)] px-2.5 text-xs font-extrabold text-[var(--ink)] hover:underline">
                Kodu yükle
              </button>
            </div>
            <label className="mt-2 block">
              <span className="text-xs font-medium text-[var(--muted)]">Yedek kodu</span>
              <textarea value={code} rows={2} data-save-code
                onChange={event => { setCode(event.target.value); setCodeError(null) }}
                className="mt-1 w-full rounded-lg border border-[var(--rule)] bg-[var(--soft)] p-2 font-mono text-[11px] text-[var(--ink)]" />
            </label>
            {codeError && <p role="alert" className="mt-1 text-xs font-bold text-[var(--danger)]">{codeError}</p>}
          </details>
        </div>
      </div>
    </div>
  )
}
