import { MoveIcon } from './MoveIcon'
import { SHOP_CATALOG } from '../data/shop'
import { EvolutionArt } from './AdventureArt'
import { ItemIcon } from './ItemIcon'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, Compass, HelpCircle, Loader2, User } from 'lucide-react'
import { FULL_POKEDEX, createPokemonAtLevel, findPokedexTemplate } from '../data/fullPokedexDb'
import { TYPE_STYLES } from '../data/typeChart'
import { PokemonSprite } from './PokemonSprite'
import { AvatarGrid } from './AvatarGrid'
import { TypeIcon } from './TypeIcons'
import { paths, routeOf } from '../data/partnerRoutes'
import { STARTER_BY_GEN, isAvatarUnlocked, nextAvatarThreshold } from '../utils/avatarUnlock'
import {
  normalizeTrainerName,
  TRAINER_NAME_MAX,
  TRAINER_NAME_MIN,
  trainerNameKey,
  validateTrainerName,
  type TrainerNameError,
} from '../utils/trainerName'
import type { InventoryState } from '../types/rpg'
import { useI18n } from '../i18n'

interface StarterLabModalProps {
  inventory: InventoryState
  open: boolean
  /** Yakalanan tür sayısı; avatar kilidini açar. */
  caughtCount?: number
  defaultTrainerName?: string
  takenTrainerNames?: readonly string[]
  onCheckTrainerName?: (name: string) => Promise<boolean>
  onSelectStarter: (speciesId: string, trainerName: string, avatarSpeciesId: string) => Promise<string | undefined>
  onOpenGuide?: () => void
}

const NAME_ERROR_KEYS = {
  empty: 'starter.trainerNameErrEmpty',
  too_short: 'starter.trainerNameErrShort',
  too_long: 'starter.trainerNameErrLong',
  invalid_chars: 'starter.trainerNameErrChars',
  duplicate: 'starter.trainerNameErrDuplicate',
} as const satisfies Record<TrainerNameError, string>

export const StarterLabModal: React.FC<StarterLabModalProps> = ({
  inventory,
  open,
  caughtCount = 0,
  defaultTrainerName = '',
  takenTrainerNames = [],
  onCheckTrainerName,
  onSelectStarter,
  onOpenGuide,
}) => {
  const { t, typeName, lang } = useI18n()
  const partnerDetails = useRef<HTMLDetailsElement>(null)
  const nameCardRef = useRef<HTMLElement>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)
  const [trainerName, setTrainerName] = useState(defaultTrainerName)
  const [nameTouched, setNameTouched] = useState(false)
  const [checkingName, setCheckingName] = useState(false)
  const [verifiedKey, setVerifiedKey] = useState<string | null>(null)
  const [remoteTakenKey, setRemoteTakenKey] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string>()
  const [genIdx, setGenIdx] = useState(0)
  const [pickedId, setPickedId] = useState('charmander')
  const [customAvatar, setAvatarId] = useState<string>()
  const avatarId = customAvatar ?? pickedId

  const trimmedName = normalizeTrainerName(trainerName)
  const currentKey = trainerNameKey(trimmedName)
  const syncNameError = validateTrainerName(trainerName, takenTrainerNames)
  const nameError: TrainerNameError | null =
    syncNameError ?? (remoteTakenKey !== null && remoteTakenKey === currentKey ? 'duplicate' : null)
  const showNameError = Boolean(
    nameError &&
      (nameError === 'invalid_chars' || nameError === 'too_long' || nameError === 'duplicate' || nameTouched),
  )

  useEffect(() => {
    if (!open || !onCheckTrainerName || syncNameError !== null || !currentKey) {
      setCheckingName(false)
      return
    }
    if (verifiedKey === currentKey || remoteTakenKey === currentKey) {
      setCheckingName(false)
      return
    }
    let active = true
    const reqKey = currentKey
    const reqName = trimmedName
    setCheckingName(true)
    const timer = window.setTimeout(() => {
      void onCheckTrainerName(reqName)
        .then((available) => {
          if (!active) return
          if (available) {
            setVerifiedKey(reqKey)
            setRemoteTakenKey((prev) => (prev === reqKey ? null : prev))
          } else {
            setRemoteTakenKey(reqKey)
            setVerifiedKey((prev) => (prev === reqKey ? null : prev))
          }
        })
        .finally(() => {
          if (active) setCheckingName(false)
        })
    }, 280)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [open, onCheckTrainerName, syncNameError, currentKey, trimmedName, verifiedKey, remoteTakenKey])

  const chosenGen = STARTER_BY_GEN.findIndex(g => g.ids.includes(pickedId)) + 1
  const group = STARTER_BY_GEN[genIdx]
  const starterCards = useMemo(
    () =>
      group.ids
        .map((id) => FULL_POKEDEX.find((p) => p.speciesId === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [group],
  )

  const selectedTemplate = useMemo(() => createPokemonAtLevel(pickedId, 5, { isPlayerOwned: true }), [pickedId])
  const path = paths[routeOf(pickedId)]

  if (!open) return null

  return (
    <div className="starter-scene h-dvh w-full flex items-center justify-center p-1.5 sm:p-4">
      <div className="starter-shell w-full max-w-4xl max-h-full flex flex-col rounded-3xl bg-[var(--paper)] text-[var(--ink)] border border-[var(--rule)] shadow-[var(--shadow-2)] overflow-hidden">
        <div className="min-h-0 overflow-y-auto">
        <div className="starter-head">
          <h1>{t('starter.title')}</h1>
          <select aria-label={t('starter.generation')} value={genIdx} onChange={e => {
            const next = Number(e.target.value)
            setGenIdx(next)
            setPickedId(STARTER_BY_GEN[next].ids[0])
          }}>
            {STARTER_BY_GEN.map((g,i) => <option key={g.gen} value={i}>{i + 1} · {g.gen.split('(')[1].slice(0, -1)}</option>)}
          </select>
          {onOpenGuide && <button type="button" onClick={onOpenGuide} aria-label={t('starter.guide')} className="starter-guide">
            <HelpCircle size={18}/> <span>{t('starter.guide')}</span>
          </button>}
        </div>

        <div className="starter-content">
          <div className="starter-grid" data-count={starterCards.length}>
            {starterCards.map((mon) => {
              const isSelected = pickedId === mon.speciesId
              return (
                <button
                  key={mon.speciesId}
                  type="button"
                  aria-pressed={isSelected}
                  data-starter={mon.speciesId}
                  onClick={() => setPickedId(mon.speciesId)}
                  className={`rounded-2xl min-w-0 p-1 sm:p-3 border-2 focus-visible:outline-2 focus-visible:outline-offset-2 text-center transition-colors flex flex-col items-center ${
                    isSelected
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-line)] ring-2 ring-inset ring-[var(--accent-line)]'
                      : 'bg-[var(--paper)] border-[var(--rule)] hover:border-[var(--accent-line)]'
                  }`}
                >
                  <span className="starter-number">#{String(mon.dexNumber).padStart(4, '0')}</span>
                  <div className="starter-art my-1 w-16 h-14 sm:h-20 flex items-center justify-center">
                    <PokemonSprite
                      speciesId={mon.speciesId}
                      name={mon.name}
                      side="front"
                      className="w-16 h-16"
                    />
                  </div>
                  <div className="starter-name font-extrabold text-sm text-[var(--ink)]">{mon.name}</div>
                  <div className="starter-types">
                    {mon.types.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold"
                        style={{ background: TYPE_STYLES[t].cardBg, color: TYPE_STYLES[t].text }}
                      >
                        <TypeIcon type={t} className="w-2.5 h-2.5" />
                        {typeName(t)}
                      </span>
                    ))}
                  </div>
                </button>
              )
            })}
          </div>

          <div className="starter-profile">
            <section
              ref={nameCardRef}
              aria-labelledby="starter-trainer-name-label"
              className={`rounded-2xl border-2 p-3 space-y-2 transition-colors ${
                showNameError
                  ? 'bg-[var(--danger-soft)] border-[var(--danger)]'
                  : nameError === null
                    ? 'bg-[var(--soft)] border-[var(--success-line)]'
                    : 'bg-[var(--soft)] border-[var(--rule)]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-[var(--accent)]" />
                  <label id="starter-trainer-name-label" htmlFor="starter-trainer-name" className="text-sm font-black text-[var(--ink)]">
                    {t('starter.trainerNameTitle')}
                  </label>
                  <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent)]">
                    {t('starter.requiredTag')}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold tabular-nums text-[var(--muted)]">
                  {checkingName && <Loader2 size={13} className="animate-spin text-[var(--accent)]" />}
                  {!checkingName && nameError === null && <CheckCircle2 size={14} className="text-[var(--success)]" />}
                  {trimmedName.length}/{TRAINER_NAME_MAX}
                </span>
              </div>
              <input
                ref={nameInputRef}
                id="starter-trainer-name"
                data-trainer-name-input
                type="text"
                required
                minLength={TRAINER_NAME_MIN}
                maxLength={TRAINER_NAME_MAX}
                autoComplete="nickname"
                aria-invalid={showNameError}
                aria-describedby="starter-trainer-name-help"
                value={trainerName}
                onChange={(e) => setTrainerName(e.target.value)}
                onBlur={() => setNameTouched(true)}
                className={`w-full rounded-xl border bg-[var(--paper)] px-3 py-2 text-sm font-extrabold text-[var(--ink)] outline-none ${
                  showNameError ? 'border-[var(--danger)] focus:border-[var(--danger)]' : 'border-[var(--rule)] focus:border-[var(--accent)]'
                }`}
                placeholder={t('starter.trainerNamePlaceholder')}
              />
              {showNameError && nameError ? (
                <p
                  id="starter-trainer-name-help"
                  role="alert"
                  data-trainer-name-error={nameError}
                  className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--danger)]"
                >
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{t(NAME_ERROR_KEYS[nameError])}</span>
                </p>
              ) : checkingName ? (
                <p id="starter-trainer-name-help" className="text-[11px] font-semibold text-[var(--muted)]">
                  {t('starter.trainerNameChecking')}
                </p>
              ) : (
                <p id="starter-trainer-name-help" className="text-[11px] font-semibold text-[var(--muted)]">
                  {t('starter.trainerNameHint')}
                </p>
              )}
            </section>
            <div className="starter-options">
              <details data-avatar-details>
                <summary><User size={18} />{t('starter.avatarSummary', { name: findPokedexTemplate(avatarId)?.name ?? '' })}</summary>
                <div className="rounded-2xl bg-[var(--soft)] border border-[var(--rule)] p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-black text-[var(--ink)]">{t('starter.avatarTitle')}</h2>
                    <span className="text-[11px] font-bold text-[var(--muted)]" data-avatar-caught={caughtCount}
                      data-avatar-next={nextAvatarThreshold(caughtCount) ?? ''}>
                      {t('starter.caughtAvatars', {
                        count: caughtCount,
                        next: nextAvatarThreshold(caughtCount) === null
                          ? t('starter.allAvatarsOpen')
                          : t('starter.nextAvatarAt', { threshold: nextAvatarThreshold(caughtCount) ?? 0 }),
                      })}
                    </span>
                  </div>
                  <AvatarGrid caughtCount={caughtCount} selectedId={avatarId} onPick={setAvatarId} />
                </div>
              </details>
              <details>
                <summary><ItemIcon item="bag" className="size-5" />{t('starter.bagSummary')}</summary>
                <div className="starting-items">
                  <b><ItemIcon item="gold" /> {inventory.gold} {t('common.gold')}</b>
                  {(['pokeball','greatball','potion','superPotion','revive','skillShard'] as const).map(key =>
                    <span key={key}><ItemIcon item={key} /> {inventory[key]}× {SHOP_CATALOG.find(entry => entry.key === key)?.name}</span>)}
                </div>
              </details>
            </div>
          </div>

          <section className="starter-facts" data-partner={pickedId}>
            <aside className="starter-path" data-partner-path={routeOf(pickedId)}>
              <h2>{selectedTemplate.name} · Lv.5</h2>
              <span><strong>{path.name}</strong> · {lang === 'en' ? 'Talk to Scout Leo' : 'Scout Leo ile konuş'}</span>
            </aside>
            <div className="starter-skills">
              <div><b>{t('starter.quests')}</b><p>{path.skill}</p></div>
              <div><b>{t('starter.ability', { name: selectedTemplate.ability.name })}</b><p>{selectedTemplate.ability.description}</p></div>
            </div>
            <details ref={partnerDetails} className="starter-moves">
              <summary>{lang === 'en' ? 'Moves and evolution' : 'Hamleler ve evrim'}</summary>
              <dl>
                {selectedTemplate.moves.map(move => <div key={move.id} data-starter-move={move.id}>
                  <dt><MoveIcon move={move} size={26} />{move.name}</dt><dd>{move.description}</dd>
                </div>)}
                {!!selectedTemplate.evos?.length && <div><dt>{t('starter.evolution')} {selectedTemplate.evoLevel && `· Lv.${selectedTemplate.evoLevel}`}</dt>
                  <dd><EvolutionArt showLine ids={selectedTemplate.evos} /></dd></div>}
              </dl>
            </details>
          </section>
        </div>
        </div>
        {submitError && <p role="alert" className="px-4 py-2 text-xs font-bold text-[var(--danger)]">{submitError}</p>}
        <footer className="shrink-0 border-t border-[var(--rule)] p-2 sm:p-4 flex items-center gap-2">
          <button type="button" className="min-w-11 shrink-0 flex flex-col items-center text-[11px] font-bold"
            onClick={() => {
              if (!partnerDetails.current) return
              partnerDetails.current.open = true
              partnerDetails.current.querySelector('summary')?.focus()
              partnerDetails.current.scrollIntoView({ block: 'nearest' })
            }}
            aria-label={lang === 'en' ? 'Inspect ' + selectedTemplate.name : selectedTemplate.name + ' hamlelerini incele'}>
            <PokemonSprite speciesId={pickedId} name={selectedTemplate.name} side="icon" className="w-9 h-9" />
            {t('starter.inspect')}
          </button>
          <div className="starter-choice" aria-live="polite"><strong>{selectedTemplate.name}</strong><small>{t('starter.genLabel', { gen: chosenGen, name: nameError === null ? trimmedName : t('starter.enterNameShort') })}</small></div>
          <button aria-label={lang === 'en' ? 'Start with ' + selectedTemplate.name : selectedTemplate.name + ' ile Maceraya Başla'}
            type="button"
            disabled={submitting}
            data-start-ready={nameError === null && !checkingName ? 'true' : 'false'}
            aria-disabled={nameError !== null || checkingName || submitting}
            onClick={async () => {
              if (submitting) return
              setSubmitError(undefined)
              const err = validateTrainerName(trainerName, takenTrainerNames)
              if (err || (remoteTakenKey !== null && remoteTakenKey === currentKey)) {
                setNameTouched(true)
                nameCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
                nameInputRef.current?.focus()
                return
              }
              if (onCheckTrainerName && verifiedKey !== currentKey) {
                setSubmitting(true)
                setCheckingName(true)
                try {
                  const available = await onCheckTrainerName(trimmedName)
                  if (!available) {
                    setRemoteTakenKey(currentKey)
                    setVerifiedKey((prev) => (prev === currentKey ? null : prev))
                    setNameTouched(true)
                    nameCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
                    nameInputRef.current?.focus()
                    return
                  }
                  setVerifiedKey(currentKey)
                  setRemoteTakenKey((prev) => (prev === currentKey ? null : prev))
                } finally {
                  setCheckingName(false)
                  setSubmitting(false)
                }
              }
              setSubmitting(true)
              try {
                setSubmitError(await onSelectStarter(
                  selectedTemplate.speciesId,
                  trimmedName,
                  isAvatarUnlocked(avatarId, caughtCount) ? avatarId : selectedTemplate.speciesId,
                ))
              } catch {
                setSubmitError(t('cloud.createFailed'))
              } finally {
                setSubmitting(false)
              }
            }}
            className={`starter-start ${nameError !== null || submitting ? 'opacity-70' : ''}`}
          >
            <Compass size={17}/> {submitting ? t('common.saving') : t('starter.start')}
          </button>
        </footer>
      </div>
    </div>
  )
}
