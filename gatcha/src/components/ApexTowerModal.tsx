import React, { useState } from 'react'
import { Crown, Shield, ShoppingBag, Sparkles, Swords, Trophy, X } from 'lucide-react'
import {
  TOWER_RELICS,
  TOWER_SHOP_ITEMS,
  rollRelicChoices,
  towerRewardForFloor,
  type ApexTowerState,
  type TowerRelicId,
  type TowerShopItem,
} from '../utils/apexTower'
import { soundEngine } from '../utils/soundEngine'
import './ApexTowerModal.css'

interface ApexTowerModalProps {
  tower: ApexTowerState
  pendingRelicPick: boolean
  canFight: boolean
  onStartFloor: () => void
  onPickRelic: (relicId: TowerRelicId) => void
  onBuyShopItem: (itemId: TowerShopItem['id']) => boolean
  onResetRun: () => void
  onClose: () => void
}

export const ApexTowerModal: React.FC<ApexTowerModalProps> = ({
  tower,
  pendingRelicPick,
  canFight,
  onStartFloor,
  onPickRelic,
  onBuyShopItem,
  onResetRun,
  onClose,
}) => {
  const [tab, setTab] = useState<'climb' | 'shop'>('climb')
  const [relicOptions] = useState(() => rollRelicChoices(tower.relics))
  const [shopNotice, setShopNotice] = useState('')
  const nextFloor = tower.currentFloor + 1
  const reward = towerRewardForFloor(nextFloor)

  return (
    <div className="tower-backdrop" role="dialog" aria-modal="true" aria-labelledby="tower-title" data-apex-tower-modal>
      <div className="tower-card">
        <div className="tower-head">
          <div className="tower-head-left">
            <span className="tower-crest"><Crown size={24} /></span>
            <div>
              <span className="tower-kicker">BATTLE FRONTIER · ROGUELIKE</span>
              <h2 id="tower-title">Apex Kulesi</h2>
            </div>
          </div>
          <button type="button" className="tower-close" onClick={onClose} aria-label="Kapat">
            <X size={18} />
          </button>
        </div>

        <div className="tower-stats">
          <div><span>Aktif Kat</span><strong>{tower.currentFloor > 0 ? `${tower.currentFloor}. Kat` : 'Başlangıç'}</strong></div>
          <div><span><Trophy size={12} /> En Yüksek</span><strong>{tower.bestFloor}. Kat</strong></div>
          <div><span><Sparkles size={12} /> Kule Puanı</span><strong>{tower.points} BP</strong></div>
        </div>

        <div className="tower-tabs">
          <button type="button" className={tab === 'climb' ? 'is-active' : ''} onClick={() => setTab('climb')}>
            <Swords size={14} /> Kule Tırmanışı
          </button>
          <button type="button" className={tab === 'shop' ? 'is-active' : ''} onClick={() => setTab('shop')} data-tower-shop-tab>
            <ShoppingBag size={14} /> BP Mağazası ({tower.points} BP)
          </button>
        </div>

        {tab === 'climb' ? (
          <div className="tower-body">
            {pendingRelicPick && relicOptions.length > 0 ? (
              <div className="tower-relic-draft" data-tower-relic-draft>
                <strong>✨ Kat Zaferi! Koşuna 1 Yadigâr Seç:</strong>
                <div className="tower-relic-grid">
                  {relicOptions.map(relic => (
                    <button
                      key={relic.id}
                      type="button"
                      className="tower-relic-option"
                      onClick={() => {
                        soundEngine.playLevelUp()
                        onPickRelic(relic.id)
                      }}
                      data-pick-relic={relic.id}
                    >
                      <span className="tower-relic-badge">{relic.badge}</span>
                      <strong>{relic.name}</strong>
                      <small>{relic.description}</small>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <div className="tower-next-card">
                  <div>
                    <span className="tower-floor-tag">{reward.isBoss ? '👑 ŞAMPİYON KATI' : `KAT ${nextFloor}`}</span>
                    <strong>{nextFloor}. Kat Meydan Okuması</strong>
                    <p>Ödül: +{reward.points} BP · +{reward.gold} G · 1 Yadigâr Seçimi</p>
                  </div>
                  <button
                    type="button"
                    className="tower-primary"
                    disabled={!canFight}
                    onClick={() => {
                      soundEngine.playEncounter()
                      onStartFloor()
                    }}
                    data-tower-start
                  >
                    <Swords size={15} /> {tower.currentFloor > 0 ? `${nextFloor}. Kata Çık` : 'Tırmanışı Başlat'}
                  </button>
                </div>

                <div className="tower-relics-owned">
                  <span><Shield size={13} /> Aktif Yadigârlar ({tower.relics.length}/4)</span>
                  {tower.relics.length === 0 ? (
                    <p>İlk katı kazanınca 3 yadigârdan 1’ini seçeceksin.</p>
                  ) : (
                    <div className="tower-relic-pills">
                      {tower.relics.map(id => {
                        const def = TOWER_RELICS.find(r => r.id === id)
                        return def ? <span key={id} title={def.description}>✦ {def.name}</span> : null
                      })}
                    </div>
                  )}
                </div>

                {tower.currentFloor > 0 && (
                  <button type="button" className="tower-reset-link" onClick={onResetRun}>
                    Mevcut koşuyu sıfırla ve 1. kattan başla
                  </button>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="tower-shop-list" data-tower-shop>
            {shopNotice && <p className="tower-shop-toast">{shopNotice}</p>}
            {TOWER_SHOP_ITEMS.map(item => {
              const ownedCharm = item.id === 'shinyCharm' && tower.shinyCharm
              const affordable = tower.points >= item.cost && !ownedCharm
              return (
                <div key={item.id} className="tower-shop-row">
                  <div>
                    <strong>{item.name} {ownedCharm && '✓'}</strong>
                    <p>{item.description}</p>
                  </div>
                  <button
                    type="button"
                    className="tower-buy-btn"
                    disabled={!affordable}
                    onClick={() => {
                      if (onBuyShopItem(item.id)) {
                        soundEngine.playCatch()
                        setShopNotice(`${item.name} alındı!`)
                      }
                    }}
                    data-tower-buy={item.id}
                  >
                    {ownedCharm ? 'Alındı' : `${item.cost} BP`}
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
