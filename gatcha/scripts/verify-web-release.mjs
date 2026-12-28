// node scripts/verify-web-release.mjs https://…/oyun/  (gatcha dizininde)
// Dağıtım yapmaz. Yalnız doğrulanan dist için SQL üretir.
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const root = new URL(process.argv[2])
assert(root.protocol === 'https:' || ['localhost','127.0.0.1'].includes(root.hostname))
assert(root.pathname.endsWith('/') && !root.search && !root.hash)
const read = file => readFile(join('dist', file))
const manifest = JSON.parse(await read('asset-manifest.json'))
const {version,codeHash} = manifest
assert(/^v\d{1,5}\.\d{1,5}$/.test(version) && /^[a-f0-9]{16}$/.test(codeHash))
assert(manifest.mandatory && (await read('index.html')).includes('game-build" content="' + codeHash + '"'))
const verify = async (file, path = file) => {
  const url = new URL(path,root)
  const response = await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)})
  assert(response.ok, 'Erişilemiyor ' + url)
  const type = response.headers.get('content-type') ?? ''
  if (file.endsWith('.js')) assert(type.includes('javascript'), file)
  if (file.endsWith('.css')) assert(type.includes('text/css'), file)
  assert(Buffer.from(await response.arrayBuffer()).equals(await read(file)), 'Dağıtım uyuşmuyor ' + url)
}
await verify('asset-manifest.json')
await verify('index.html','./')
const files = (await readdir('dist/assets')).filter(name => /\.(js|css)$/.test(name)).map(name => 'assets/' + name)
assert(files.length)
for (let i=0;i<files.length;i+=4) await Promise.all(files.slice(i,i+4).map(file => verify(file)))
const media = manifest.assets.filter(asset => asset.kind !== 'code')
for (let i=0;i<media.length;i+=4) {
  await Promise.all(media.slice(i,i+4).map(asset => {
    const url = new URL(asset.url,root)
    assert(url.origin === root.origin && url.pathname.startsWith(root.pathname), 'Kaynak yolu dağıtımla uyuşmuyor')
    return verify(url.pathname.slice(root.pathname.length), asset.url)
  }))
}
await verify('index.html')
await verify('asset-manifest.json')
console.log(`insert into public.game_releases(platform,current_version,minimum_version,code_hash)
values ('web','${version}','${version}','${codeHash}')
on conflict(platform) do update set current_version=excluded.current_version,
minimum_version=excluded.minimum_version,code_hash=excluded.code_hash,verified_at=now()
where string_to_array(substr(game_releases.current_version,2),'.')::int[]
  <= string_to_array(substr(excluded.current_version,2),'.')::int[];`)
