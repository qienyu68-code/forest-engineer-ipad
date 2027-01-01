import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openQuick,QUICK_LIMIT} from '../src/quick/progress.mjs'
import {crc32} from '../src/world/src/storage.js'
const keys='one two three four five red blue yellow green brown'.split(' ')
const start=Date.parse('2026-09-01T15:59:59.999Z')
const options={now:()=>start}
function memory(){
  const map=new Map()
  return {map,getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)}
}
function storage(t,value){
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{value,configurable:true})
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'localStorage',original)
    else delete globalThis.localStorage
  })
}
function backup(days){
  const body={format:'sprout-quick/1',days}
  return JSON.stringify({...body,crc32:crc32(JSON.stringify(body))})
}

test('today is stable, passes at Beijing midnight and missed days do not erase learning',async t=>{
  storage(t,null)
  let time=start
  const store=await openQuick(keys,{now:()=>time})
  const initial=store.snapshot()
  assert.equal(initial.temporary,true)
  assert.equal(initial.date,'2026-09-01')
  assert.deepEqual(initial.words,keys.slice(0,5))
  assert.equal(initial.answers.one.correct,false)
  assert.equal(initial.stats.one.lastPractice,null)
  assert.equal((await store.answer('one',false)).stars,0)
  assert.equal((await store.answer('one',true)).earned,1)
  assert.equal((await store.answer('one',true)).earned,0)
  assert.equal((await store.answer('one',false)).earned,0)
  assert.deepEqual(store.snapshot().stats.one,{mistakes:1,successes:1,lastPractice:initial.date})
  await assert.rejects(store.answer('green',true))
  await assert.rejects(store.answer('two',1))
  for(const key of keys.slice(1,5))await store.answer(key,true)
  assert.equal(store.snapshot().stars,5)
  assert.deepEqual(store.snapshot().words,initial.words)
  time++
  assert.equal(store.snapshot().date,'2026-09-02')
  await assert.rejects(store.answer('one',true,initial.date))
  assert.deepEqual(store.snapshot().words,keys.slice(5))
  assert.equal((await store.answer('red',true)).stars,6)
  time+=86400000*10
  assert.deepEqual(store.snapshot().words,keys.slice(5))
  for(const key of keys.slice(5))await store.answer(key,true)
  time+=86400000
  assert.deepEqual(store.snapshot().words,keys.slice(0,5))
  assert.equal((await store.answer('one',true)).stars,12)
  assert.equal(store.snapshot().stats.one.successes,2)
})

test('automatic writes survive refresh and serialize answers across browser tabs',async t=>{
  const db=memory()
  storage(t,db)
  db.setItem('sprout-bay.offline.v1.compact','old profile')
  const a=await openQuick(keys,options)
  const b=await openQuick(keys,options)
  const answered=await Promise.all([a.answer('one',true),b.answer('one',true)])
  assert.equal(answered.reduce((n,r)=>n+r.earned,0),1)
  await Promise.all([b.answer('two',false),a.answer('three',true),b.answer('two',true)])
  assert.equal((await a.refresh()).stars,3)
  const copy=a.snapshot()
  copy.answers.one.correct=false
  copy.stats.two.successes=500
  copy.words.length=0
  assert.equal(a.snapshot().answers.one.correct,true)
  const again=await openQuick(keys,options)
  assert.deepEqual(again.snapshot(),a.snapshot())
  assert.equal(again.snapshot().stats.two.mistakes,1)
  assert.equal(again.snapshot().temporary,false)
  assert.equal((await again.answer('three',true)).earned,0)
  assert.equal(db.getItem('sprout-bay.offline.v1.compact'),'old profile')
  assert.deepEqual([...db.map.keys()],['sprout-bay.offline.v1.compact','sprout-bay.quick.v1'])
})

test('preview is read-only, imports merge and replay cannot duplicate stars or erase local answers',async t=>{
  storage(t,null)
  const a=await openQuick(keys,options),b=await openQuick(keys,options)
  await a.answer('one',false)
  const early=a.exportJSON()
  await a.answer('one',true)
  await a.answer('three',true)
  const file=a.exportJSON()
  await b.answer('one',true)
  await b.answer('two',true)
  const before=b.exportJSON()
  assert.deepEqual(b.preview(file),{version:'sprout-quick/1',days:1,words:2,stars:2})
  assert.equal(b.exportJSON(),before)
  const result=await b.importJSON(file)
  assert.equal(result.stars,3)
  assert.equal(result.earned,0)
  assert.equal(result.stats.one.mistakes,1)
  assert.equal(result.stats.one.successes,1)
  const merged=b.exportJSON()
  await b.importJSON(early)
  await b.importJSON(file)
  assert.equal(b.exportJSON(),merged)
  assert.equal((await b.answer('one',true)).earned,0)
})

test('invalid format, injected keys, impossible dates and broken checksums are rejected before writing',async t=>{
  const db=memory()
  storage(t,db)
  const store=await openQuick(keys,options)
  await store.answer('one',true)
  const before=store.exportJSON()
  const date='2026-09-01'
  const words=keys.slice(0,5),success={correct:true,mistakes:0}
  const row={words,answers:{one:success}}
  for(const raw of [
    null,{},'{}','<script>','a'.repeat(QUICK_LIMIT+1),'{"format":"sprout-fleet/1"}',
    before.replace('"mistakes":0','"mistakes":20'),backup({'2026-02-30':row}),backup({'2026-09-02':row}),
    backup({[date]:{...row,answers:{constructor:success}}}),
    backup({[date]:{...row,answers:{['__proto__']:success}}}),
    backup({[date]:{...row,words:Array(5).fill('one')}}),backup({[date]:{...row,stars:10}}),
    backup({[date]:{...row,answers:{one:{...success,mistakes:-1}}}}),
    backup({[date]:{...row,answers:{one:{...success,correct:'yes'}}}}),
    backup({[date]:{...row,answers:{one:{...success,mistakes:0.1}}}})
  ]){
    assert.throws(()=>store.preview(raw))
    await assert.rejects(store.importJSON(raw))
    assert.equal(store.exportJSON(),before)
    assert.equal(db.getItem('sprout-bay.quick.v1'),before)
  }
})

test('failed local writes do not issue stars, bad existing saves are never replaced',async t=>{
  const db=memory()
  storage(t,db)
  const store=await openQuick(keys,options)
  await store.answer('one',true)
  const original=store.exportJSON()
  db.setItem=()=>{throw Error('quota')}
  await assert.rejects(store.answer('two',true),/quota/)
  assert.equal(store.exportJSON(),original)
  assert.equal(db.getItem('sprout-bay.quick.v1'),original)
  db.map.set('sprout-bay.quick.v1','damaged')
  await assert.rejects(openQuick(keys,options))
  assert.equal(db.getItem('sprout-bay.quick.v1'),'damaged')
})

test('divergent days on two devices keep local plans, preserve every word and cap daily rewards',async t=>{
  storage(t,null)
  const a=await openQuick(keys,options),b=await openQuick([...keys.slice(5),...keys.slice(0,5)],options)
  for(const key of a.snapshot().words)await a.answer(key,true)
  for(const key of b.snapshot().words)await b.answer(key,true)
  await a.importJSON(b.exportJSON())
  const roundtrip=await b.importJSON(a.exportJSON())
  assert.deepEqual(roundtrip.words,keys.slice(5))
  assert.deepEqual(a.snapshot().words,keys.slice(0,5))
  for(const key of keys)assert.equal(roundtrip.stats[key].successes,1)
  assert.equal(roundtrip.stars,5)
  assert.equal((await a.importJSON(b.exportJSON())).stars,5)
})

test('device clock reset does not destroy an existing save',async t=>{
  storage(t,memory())
  const device=await openQuick(keys,options)
  await device.answer('one',true)
  const backup=device.exportJSON()
  const earlier=await openQuick(keys,{now:()=>start-86400000})
  assert.equal(earlier.exportJSON(),backup)
  await assert.rejects(earlier.importJSON(backup))
  assert.equal(earlier.exportJSON(),backup)
})
