import { beforeEach, describe, expect, it } from 'vitest'
import {
  PARTICLE_POOL_CAPACITY,
  ParticlePool,
  acquireParticlePool,
  particlePoolStats,
  releaseAllParticlePools,
  releaseParticlePool,
} from './move-effects-core'

describe('ParticlePool', () => {
  beforeEach(() => {
    releaseAllParticlePools()
  })

  it('sabit kapasite ayırır ve kapasite dolunca null döner', () => {
    const pool = new ParticlePool(4)
    expect(pool.capacity).toBe(4)
    for (let i = 0; i < 4; i++) expect(pool.spawn()).not.toBeNull()
    expect(pool.spawn()).toBeNull()
    expect(pool.activeCount).toBe(4)
    expect(pool.overflowCount).toBe(1)
    expect(pool.stats()).toEqual({ capacity: 4, active: 4, peak: 4, spawns: 4, overflows: 1 })
  })

  it('release tüm yuvaları serbest bırakır ve havuz yeniden kullanılabilir', () => {
    const pool = new ParticlePool(2)
    pool.spawn()
    pool.spawn()
    pool.release()
    expect(pool.activeCount).toBe(0)
    expect(pool.spawn()).not.toBeNull()
    expect(pool.activeCount).toBe(1)
  })

  it('yuvaları yeniden kullanır, yeni parçacık nesnesi üretmez', () => {
    const pool = new ParticlePool(2)
    const first = pool.spawn()
    const second = pool.spawn()
    pool.release()
    const reused = pool.spawn()
    expect(reused === first || reused === second).toBe(true)
    expect(pool.totalSpawns).toBe(3)
    expect(pool.peakActive).toBe(2)
  })

  it('forEachActive yalnızca etkin parçacıkları gezer', () => {
    const pool = new ParticlePool(3)
    pool.spawn()
    pool.spawn()
    const seen: number[] = []
    pool.forEachActive((particle) => seen.push(particle.index))
    expect(seen).toHaveLength(2)
  })

  it('aynı anahtar aynı havuz örneğini döndürür', () => {
    const a = acquireParticlePool('cast-1')
    const b = acquireParticlePool('cast-1')
    expect(a).toBe(b)
    expect(particlePoolStats().pools).toBe(1)
  })

  it('releaseParticlePool havuzu kaldırır ve durumu sıfırlar', () => {
    const pool = acquireParticlePool('cast-2')
    pool.spawn()
    expect(releaseParticlePool('cast-2')).toBe(true)
    expect(pool.activeCount).toBe(0)
    expect(particlePoolStats().pools).toBe(0)
    expect(releaseParticlePool('cast-2')).toBe(false)
  })

  it('releaseAllParticlePools tüm havuzları bırakır', () => {
    acquireParticlePool('a').spawn()
    acquireParticlePool('b').spawn()
    expect(particlePoolStats()).toMatchObject({ pools: 2, active: 2, capacity: PARTICLE_POOL_CAPACITY * 2 })
    expect(releaseAllParticlePools()).toBe(2)
    expect(particlePoolStats()).toMatchObject({ pools: 0, active: 0, capacity: 0 })
  })

  it('varsayılan kapasite sabittir', () => {
    expect(PARTICLE_POOL_CAPACITY).toBe(64)
    expect(acquireParticlePool('default').capacity).toBe(PARTICLE_POOL_CAPACITY)
  })
})
