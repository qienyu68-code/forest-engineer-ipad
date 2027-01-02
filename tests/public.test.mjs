import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir,lstat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {verify,bytes} from '../src/pack.mjs'
import {splitTiles} from '../src/family/quest/tiles.mjs'
import {fresh} from '../src/world/src/simulation.js'
import {exportWorld,importWorld} from '../src/world/src/storage.js'
const read=p=>readFile(p,'utf8')
test('reject missing, wrong and modified private data before parsing',async()=>{
  await assert.rejects(verify(null))
  await assert.rejects(verify(new Blob(['{}'])))
  await assert.rejects(verify(new Blob([new Uint8Array(bytes)])),/不完整/)
})
test('public source tree contains only code and templates',async()=>{
  for(const rel of await readdir('src',{recursive:true})){
    const file='src/'+rel,info=await lstat(file)
    if(info.isDirectory())continue
    assert(info.isFile()&&info.size<100000&&/\.(m?js|css|html)$/.test(file),file)
    const source=await read(file)
    assert.doesNotMatch(source,/data:[^\n]{0,100}base64,[A-Za-z0-9+/]{125}|<script [^>]*application\/json|-----BEGIN [A-Z ]*PRIVATE KEY|\bfetch\s*\(|XMLHttpRequest|\.sendBeacon\(/i,file)
  }
})
test('publish only the app, enforce local-only course data and reload fresh assets',async()=>{
  const files=await readdir('dist')
  const html=await read('dist/index.html')
  assert.equal(files.length,5)
  for (const path of files){
    assert.match(path,/^(?:app-[0-9a-f]{16}\.(?:js|css)|(?:index|404)\.html|_headers)$/)
    const source=await read('dist/'+path)
    assert(Buffer.byteLength(source)<2500000)
    if(path.startsWith('app-'))assert(html.includes('/'+path))
    assert.doesNotMatch(source,/<script [^>]*application\/json|base64,[A-Za-z0-9+/]{200}/i)
  }
  const headers=await read('dist/_headers')
  for(const source of [headers,html]){
    assert(source.includes("connect-src 'none'"))
    assert(source.includes("form-action 'none'"))
    assert(source.includes("script-src 'self'"))
  }
  assert(headers.includes('Cache-Control: no-cache'))
  assert(html.includes('id="course-file"'))
})
test('release metadata identifies only the source revision',async()=>{
  const html=await read('dist/index.html')
  const sha=process.env.CF_PAGES_COMMIT_SHA
  const id=/^[a-f0-9]{40}$/.test(sha) ? sha : 'local'
  // Fail the production build before publishing an untraceable release.
  if(process.env.CF_PAGES==='1')assert.notEqual(id,'local','Missing Cloudflare Pages Git revision')
  assert.deepEqual(html.match(/<meta name="app-revision"[^>]*>/g),[`<meta name="app-revision" content="${id}">`])
  const headers=await read('dist/_headers')
  const revisions=headers.split('\n').map(line=>line.trim()).filter(line=>/^x-app-revision:/i.test(line))
  assert.deepEqual(revisions,[`X-App-Revision: ${id}`])
})
test('the deployed home page selects exactly the JS and CSS built for this release',async()=>{
  const html=await read('dist/index.html')
  const assets=[...html.matchAll(/(?:src|href)="\/(app-[a-f0-9]{16}\.(?:js|css))"/g)].map(m=>m[1])
  assert.deepEqual(assets.map(file=>file.split('.').pop()).sort(),['css','js'])
  for(const name of assets){
    const digest=createHash('sha256').update(await readFile('dist/'+name)).digest('hex')
    assert.equal(name.split('.')[0],'app-'+digest.slice(0,16))
  }
})
test('Pages limits recording to this origin and blocks framing',async()=>{
  const headers=await read('dist/_headers')
  assert.match(headers,/^\/\*\n/)
  assert(headers.includes('Permissions-Policy: microphone=(self), camera=(), geolocation=()'))
  assert(headers.includes("frame-ancestors 'none'"))
  assert(headers.includes('Referrer-Policy: no-referrer'))
})
test('split tiles respect case and punctuation',()=>{
  const parts=splitTiles('Sun, sky!')
  assert.deepEqual(parts.map(t=>t.key),['sun','sky'])
  assert.equal(parts[1].suffix,'!')
})
test('round trip a generated empty world',()=>{
  const world=fresh()
  const payload=exportWorld(world)
  const result=importWorld(payload)
  assert.equal(result.seed,world.seed)
  assert.deepEqual(result.chunks,world.chunks)
})
