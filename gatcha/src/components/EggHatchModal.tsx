import React, { useEffect, useState } from 'react'
import { Sparkles, Star } from 'lucide-react'
import type { EggVariant, HatchedEggResult } from '../utils/eggIncubator'
import { PokemonSprite } from './PokemonSprite'
import { ivQuality } from '../utils/pokemonStats'
import { soundEngine } from '../utils/soundEngine'
import eggMeadow from '../assets/ui/egg-meadow.png'
import eggTidal from '../assets/ui/egg-tidal.png'
import eggEmber from '../assets/ui/egg-ember.png'
import eggAstral from '../assets/ui/egg-astral.png'
import './EggHatchModal.css'

export const EGG_ART: Record<EggVariant, string> = {
  meadow: eggMeadow,
  tidal: eggTidal,
  ember: eggEmber,
  astral: eggAstral,
}

interface EggHatchModalProps {
  result: HatchedEggResult
  onClose: () => void
}

export const EggHatchModal: React.FC<EggHatchModalProps> = ({ result, onClose }) => {
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    soundEngine.playEvolution()
    const timer = window.setTimeout(() => {
      setRevealed(true)
      if (result.pokemon.shiny) soundEngine.playShiny()
      else soundEngine.playLevelUp()
    }, 1150)
    return () => window.clearTimeout(timer)
  }, [result.pokemon.shiny])

  const iv = ivQuality(result.pokemon.ivs)

  return (
    <div className="egg-hatch-backdrop" role="dialog" aria-modal="true" aria-labelledby="egg-hatch-title" data-egg-hatch-modal>
      <div className={`egg-hatch-card ${revealed ? 'is-revealed' : 'is-cracking'}`}>
        <span className="egg-hatch-kicker">
          <Sparkles size={13} /> {revealed ? 'YUMURTA ÇATLADI!' : 'BİR ŞEY OLUYOR...'}
        </span>
        <h2 id="egg-hatch-title">
          {revealed
            ? `${result.pokemon.shiny ? '✦ Shiny ' : ''}${result.pokemon.name} Dünyaya Geldi!`
            : 'Gizemli Yumurta Çatlıyor...'}
        </h2>

        <div className="egg-hatch-stage">
          <div className="egg-hatch-glow" aria-hidden="true" />
          {!revealed ? (
            <img src={EGG_ART[result.egg.variant]} alt="Çatlayan Yumurta" className="egg-hatch-egg" />
          ) : (
            <div className="egg-hatch-mon">
              <PokemonSprite
                speciesId={result.pokemon.speciesId}
                name={result.pokemon.name}
                shiny={result.pokemon.shiny}
                side="front"
                className="w-32 h-32"
              />
            </div>
          )}
        </div>

        {revealed && (
          <div className="egg-hatch-details">
            <div className="egg-origin-badge">
              <Star size={14} />
              <div>
                <strong>{result.origin.markLabel}</strong>
                <span>Özel Yumurta Hamlesi: <b>{result.origin.moveName}</b></span>
              </div>
            </div>
            <p className="egg-origin-flavor">{result.origin.flavor}</p>
            <div className="egg-stats-strip">
              <span>Seviye <b>Lv.{result.pokemon.level}</b></span>
              <span>IV Kalitesi <b>%{iv.percent}</b></span>
              <span>Hedef <b>{result.addedTo === 'party' ? 'Takıma Eklendi' : 'PC Kutusuna Eklendi'}</b></span>
            </div>
            <button type="button" className="egg-hatch-btn" onClick={onClose} data-egg-hatch-close>
              Harika! Maceraya Devam Et
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
