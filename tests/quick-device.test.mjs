import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {keys,themes} from '../src/quick/words.mjs'
import {session,exportDevice,splitDevice,readDevice} from '../src/quick/transfer.js'
import {crc32} from '../src/world/src/storage.js'

test('the opening page needs no course or login and offers a saved progress menu', async()=>{
  const html=await readFile('dist/index.html','utf8')
  assert.match(html,/id="wbStart"/)
  assert.match(html,/id="wbSave"/)
  assert.doesNotMatch(html,/id="launch"|选择家庭课件|嗨，小小探险家/)
  assert.match(html,/<dialog [^>]*id="materials"[^>]*>[\s\S]*id="course-file"/)
  assert.equal(themes.length,20)
  assert(themes.every(g=>g.words.length===5&&g.words.every(w=>w.zh&&w.art&&/^[a-z]+$/.test(w.key))))
  assert.equal(new Set(keys).size,100)
})

test('one device envelope checks the outer and both inner checksums, legacy export stays intact',async()=>{
  const {store}=await session()
  const familyRaw=JSON.stringify({format:'sprout-fleet/1'})
  assert.equal(await exportDevice(familyRaw),familyRaw)
  assert.equal((await splitDevice(familyRaw)).familyRaw,familyRaw)
  await store.answer(keys[0],true)
  const raw=await exportDevice(familyRaw)
  const result=await splitDevice(raw)
  assert.equal(result.familyRaw,familyRaw)
  assert.equal(result.info.stars,1)
  assert.equal(result.info.worlds,0)
  await assert.rejects(splitDevice(raw.replace('cat','fish')))
  for(const area of ['quick','bay']){
    const {crc32:sum,...body}=JSON.parse(raw)
    body[area].crc32='bad'
    await assert.rejects(splitDevice(JSON.stringify({...body,crc32:crc32(JSON.stringify(body))})))
  }
  assert.equal(store.snapshot().stars,1)
  await assert.rejects(readDevice({size:128*1024*1024+1}),/128 MiB/)
})
