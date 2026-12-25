/**
 * Builds sprite/static asset URLs that work on root domains, subpath deploys
 * (e.g. GitHub Pages `/repo/`), and external CDN/Pages asset origins via `VITE_ASSET_BASE`.
 */
export const hasPartnerGifs = Boolean(
  import.meta.env.DEV
  || ((import.meta.env.VITE_ASSET_BASE as string | undefined) ?? '').trim()
  || import.meta.env.VITE_ENABLE_PARTNER_GIFS === '1',
)

export function resolveSpriteUrl(
  relativePath: string,
  options: { assetBase?: string; baseUrl?: string } = {},
): string {
  const cleanPath = relativePath.replace(/^\/+/, '')
  const rawAssetBase = options.assetBase ?? (import.meta.env.VITE_ASSET_BASE as string | undefined) ?? ''
  const trimmedAssetBase = rawAssetBase.trim().replace(/\/+$/, '')
  if (trimmedAssetBase) {
    return `${trimmedAssetBase}/${cleanPath}`
  }
  const rawBaseUrl = options.baseUrl ?? import.meta.env.BASE_URL ?? '/'
  const normalizedBase = rawBaseUrl.endsWith('/') ? rawBaseUrl : `${rawBaseUrl}/`
  return `${normalizedBase}${cleanPath}`
}

export function spriteUrl(relativePath: string): string {
  return resolveSpriteUrl(relativePath)
}
