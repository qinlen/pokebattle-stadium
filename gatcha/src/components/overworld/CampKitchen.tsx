import React, { useState } from 'react'
import { Flame, Sparkles } from 'lucide-react'
import {
  BERRY_DEFS,
  CAMP_RECIPES,
  berryDefById,
  canCookRecipe,
  recipeById,
  totalBerries,
  type ActiveCampBuff,
  type BerryId,
  type BerryPouch,
  type CampBuffId,
  type CampRecipe,
} from '../../utils/campCooking'
import {
  EGG_CARE_COST,
  EGG_VARIANT_INFO,
  MAX_EGG_SLOTS,
  eggVariantForRegion,
  hatchOriginBonus,
  type MysteryEgg,
} from '../../utils/eggIncubator'
import type { EncounterPeriod } from '../../utils/dayNight'
import { CampArt, EggArt } from '../CampArt'
import { soundEngine } from '../../utils/soundEngine'
import potImg from '../../assets/ui/camp-pot.png'
import basketImg from '../../assets/ui/camp-basket.png'
import './CampKitchen.css'

interface CampKitchenProps {
  berries: BerryPouch
  activeBuff: ActiveCampBuff | null
  onCook: (recipeId: CampBuffId) => boolean
  regionId?: string
  period?: EncounterPeriod
  gold?: number
  eggs?: MysteryEgg[]
  eggsHatched?: number
  onAdoptEgg?: () => boolean
  onHatchEgg?: (eggId: string) => void
}

export const CampKitchen: React.FC<CampKitchenProps> = ({
  berries,
  activeBuff,
  onCook,
  regionId = 'verdant-meadow',
  period = 'day',
  gold = 0,
  eggs = [],
  eggsHatched = 0,
  onAdoptEgg,
  onHatchEgg,
}) => {
  const [tab, setTab] = useState<'cook' | 'eggs'>('cook')
  const [cooked, setCooked] = useState<CampRecipe | null>(null)
  const activeRecipe = activeBuff ? recipeById(activeBuff.recipeId) : null
  const berryCount = totalBerries(berries)
  const readyEggs = eggs.filter(e => e.stepsDone >= e.stepsRequired).length
  const nextVariant = eggVariantForRegion(regionId)
  const nextVariantInfo = EGG_VARIANT_INFO[nextVariant]
  const originPreview = hatchOriginBonus(regionId, period)
  const firstFree = eggsHatched === 0 && eggs.length === 0
  const eggCost = firstFree ? 0 : EGG_CARE_COST
  const canAdopt = !!onAdoptEgg && eggs.length < MAX_EGG_SLOTS && gold >= eggCost

  const handleCook = (recipe: CampRecipe) => {
    if (!onCook(recipe.id)) return
    soundEngine.playLevelUp()
    setCooked(recipe)
  }

  return (
    <div className="camp-kitchen" data-camp-kitchen>
      <div className="camp-tabs" role="tablist" aria-label="Kamp bölümleri">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'cook'}
          className={`camp-tab ${tab === 'cook' ? 'is-active' : ''}`}
          onClick={() => setTab('cook')}
          data-camp-tab="cook"
        >
          <img src={potImg} className="size-5 shrink-0" alt="" draggable={false} /> Kamp Mutfağı
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'eggs'}
          className={`camp-tab ${tab === 'eggs' ? 'is-active' : ''}`}
          onClick={() => setTab('eggs')}
          data-camp-tab="eggs"
        >
          <EggArt variant={nextVariant} className="size-5 shrink-0" /> Kuluçka ({eggs.length}/{MAX_EGG_SLOTS})
          {readyEggs > 0 && <span className="camp-tab-ping">!</span>}
        </button>
      </div>

      {tab === 'cook' ? (
        <>
          <div className="camp-pouch-bar">
            <img src={basketImg} alt="Meyve Sepeti" className="camp-mini-art" />
            <div className="camp-pouch-body">
              <div className="camp-pouch-head">
                <strong>Meyve Sepeti</strong>
                <span>{berryCount} meyve</span>
              </div>
              <div className="camp-berry-chips">
                {BERRY_DEFS.map(def => {
                  const count = berries[def.id] ?? 0
                  return (
                    <span
                      key={def.id}
                      className={`camp-berry-chip ${count > 0 ? 'has-stock' : 'is-empty'}`}
                      title={`${def.name} · ${def.regionHint}`}
                    >
                      <CampArt id={def.id} className="camp-berry-art" />
                      {def.name.replace(' Meyvesi', '')} <b>{count}</b>
                    </span>
                  )
                })}
              </div>
            </div>
          </div>

          {activeRecipe && activeBuff && (
            <div className="camp-active-buff" data-active-camp-buff>
              <CampArt id={activeRecipe.id} className="camp-mini-art" />
              <div>
                <strong><Sparkles size={13} /> Aktif Yemek: {activeRecipe.name}</strong>
                <p>{activeRecipe.description} ({activeBuff.remainingBattles} savaş kaldı)</p>
              </div>
            </div>
          )}

          {cooked && (
            <p className="camp-cooked-toast" role="status">
              <CampArt id={cooked.id} className="inline-block size-5 align-middle" /> {cooked.name} sıcak sıcak servis edildi! Takımın savaşa hazır.
            </p>
          )}

          <div className="camp-recipe-list">
            {CAMP_RECIPES.map(recipe => {
              const ready = canCookRecipe(berries, recipe)
              return (
                <div key={recipe.id} className={`camp-recipe-card ${ready ? 'is-ready' : ''}`}>
                  <div className="camp-recipe-info">
                    <div className="camp-recipe-title">
                      <strong className="inline-flex items-center gap-1">
                        <CampArt id={recipe.id} className="size-5 shrink-0" /> {recipe.name}
                      </strong>
                      <span>{recipe.subtitle}</span>
                    </div>
                    <p>{recipe.description}</p>
                    <div className="camp-recipe-cost">
                      {(Object.entries(recipe.ingredients) as [BerryId, number][]).map(([id, need]) => {
                        const def = berryDefById(id)
                        const have = berries[id] ?? 0
                        return (
                          <span key={id} className={have >= need ? 'is-ok' : 'is-low'}>
                            <CampArt id={def.id} className="camp-berry-art" />
                            {def.name.replace(' Meyvesi', '')} {have}/{need}
                          </span>
                        )
                      })}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="camp-cook-btn"
                    disabled={!ready}
                    onClick={() => handleCook(recipe)}
                    data-cook-recipe={recipe.id}
                  >
                    <Flame size={14} /> Pişir
                  </button>
                </div>
              )
            })}
          </div>
        </>
      ) : (
        <div className="camp-eggs-view" data-camp-eggs>
          <div className="camp-origin-preview">
            <EggArt variant={nextVariant} alt={nextVariantInfo.name} className="camp-mini-art" />
            <div>
              <strong>Şu anki Çatlatma Damgası: {originPreview.markLabel}</strong>
              <p>Bu bölgede ({period === 'night' ? 'Gece' : 'Gündüz'}) çatlayan yumurta özel <b>{originPreview.moveName}</b> hamlesiyle doğar!</p>
            </div>
          </div>

          <div className="camp-egg-slots">
            {eggs.length === 0 ? (
              <p className="camp-egg-empty">Kuluçkada henüz yumurta yok. Aşağıdan bölge yumurtası alıp yürüyerek çatlat!</p>
            ) : (
              eggs.map(egg => {
                const info = EGG_VARIANT_INFO[egg.variant]
                const pct = Math.min(100, Math.round((egg.stepsDone / egg.stepsRequired) * 100))
                const ready = egg.stepsDone >= egg.stepsRequired
                return (
                  <div key={egg.id} className={`camp-egg-card ${ready ? 'is-ready' : ''}`} data-egg-card>
                    <EggArt variant={egg.variant} alt={info.name} className="camp-egg-art" />
                    <div className="camp-egg-info">
                      <div className="camp-egg-head">
                        <strong>{info.name}</strong>
                        <span>{egg.stepsDone}/{egg.stepsRequired} adım</span>
                      </div>
                      <div className="camp-egg-bar">
                        <div className="camp-egg-fill" style={{ width: `${pct}%`, background: info.accent }} />
                      </div>
                    </div>
                    {ready && onHatchEgg && (
                      <button
                        type="button"
                        className="camp-cook-btn"
                        onClick={() => onHatchEgg(egg.id)}
                        data-hatch-egg={egg.id}
                      >
                        <Sparkles size={13} /> Çatlat!
                      </button>
                    )}
                  </div>
                )
              })
            )}
          </div>

          <button
            type="button"
            className="camp-adopt-btn"
            disabled={!canAdopt}
            onClick={() => {
              if (onAdoptEgg?.()) soundEngine.playCatch()
            }}
            data-adopt-egg
          >
            <EggArt variant={nextVariant} className="size-5 shrink-0" />
            {eggs.length >= MAX_EGG_SLOTS
              ? 'Kuluçka yuvaları dolu (3/3)'
              : firstFree
              ? `İlk ${nextVariantInfo.name}nı Ücretsiz Al`
              : `${nextVariantInfo.name} Al · ${eggCost} G`}
          </button>
        </div>
      )}
    </div>
  )
}
