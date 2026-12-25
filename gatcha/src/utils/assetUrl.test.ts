import { describe, expect, it } from 'vitest'
import { resolveSpriteUrl } from './assetUrl'

describe('resolveSpriteUrl', () => {
  it('varsayılan kök dizin yolunu üretir', () => {
    expect(resolveSpriteUrl('sprites/front/25.webp', { assetBase: '', baseUrl: '/' }))
      .toBe('/sprites/front/25.webp')
    expect(resolveSpriteUrl('/sprites/icon/4.webp', { assetBase: '', baseUrl: '/' }))
      .toBe('/sprites/icon/4.webp')
  })

  it('alt yol (GitHub Pages veya göreli base) ile çalışır', () => {
    expect(resolveSpriteUrl('sprites/moves/tackle.webp', { assetBase: '', baseUrl: '/gatcha/' }))
      .toBe('/gatcha/sprites/moves/tackle.webp')
    expect(resolveSpriteUrl('sprites/front/1.webp', { assetBase: '', baseUrl: './' }))
      .toBe('./sprites/front/1.webp')
    expect(resolveSpriteUrl('sprites/front/1.webp', { assetBase: '', baseUrl: '/gatcha' }))
      .toBe('/gatcha/sprites/front/1.webp')
  })

  it('harici asset CDN/Pages tabanını öncelikli kullanır', () => {
    expect(resolveSpriteUrl('sprites/partner/25.gif', {
      assetBase: 'https://assets.example.pages.dev/',
      baseUrl: '/gatcha/',
    })).toBe('https://assets.example.pages.dev/sprites/partner/25.gif')

    expect(resolveSpriteUrl('/sprites/front/150.webp', {
      assetBase: '  https://cdn.example.com  ',
      baseUrl: './',
    })).toBe('https://cdn.example.com/sprites/front/150.webp')
  })
})
