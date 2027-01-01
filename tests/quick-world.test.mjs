import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openBay} from '../src/quick/world.js'
import {crc32} from '../src/world/src/storage.js'
import {World,fresh} from '../src/world/src/simulation.js'
import {Wallet} from '../src/family/island/wallet.mjs'
import {freshIsland,totals} from '../src/family/island/rules.mjs'

const slot='1-2-3-4'
const active='5-6-7-8'
const client='100-200-300-400'
const row=slot=>({slot,label:'芽芽湾',time:1000,state:{...fresh(),mode:'gather'}})
const sign=body=>({...body,crc32:crc32(JSON.stringify(body))})
const sample=()=>({format:'sprout-quick-world/1',active,rows:[row(slot),row(active)],bills:{}})

test('opening the world store for transfer needs no DOM and creates no empty island',async()=>{
  const store=await openBay(()=>0)
  assert.equal(store.temporary,true) // Node has no IndexedDB
  assert.equal(store.touched,false)
  const data=await store.exportData()
  assert.deepEqual(store.preview(data),{worlds:0,changes:0,spent:0})
  await assert.rejects(store.importData(sign(sample())),/本机存储/)
  assert.deepEqual(await store.exportData(),data)
})

test('all islands share one bill, undo/redo restore the same cost and zero stars cannot build',async()=>{
  const store=await openBay(()=>0)
  const data=sample()
  let earned=0
  const island=freshIsland()
  const owner={island,lib:{},ledger:()=>({balance:earned-totals(island).spent})}
  const wallet=new Wallet(owner,client)
  const worlds=data.rows.map(r=>Object.assign(new World(r.state),{wallet}))
  const pos=[2,12,3]
  for(const w of worlds)assert.match(w.act(pos).error,/建造星/)
  earned=1
  assert.deepEqual(worlds[0].act(pos).at,pos)
  assert.match(worlds[1].act(pos).error,/建造星/)
  assert.deepEqual(worlds[0].history(-1).at,pos)
  assert.equal(wallet.balance,1)
  assert.deepEqual(worlds[0].history(1).at,pos)
  assert.equal(wallet.balance,0)
  data.bills=island.bills
  assert.deepEqual(store.preview(sign(data)),{worlds:2,changes:1,spent:1})
  assert.equal(store.spent,0,'preview is read-only')
})

test('reject tampered worlds, duplicate slots, invalid bills, free mode and extra fields',async()=>{
  const store=await openBay(()=>0)
  const damaged=sign(sample())
  damaged.rows[1].time++
  assert.throws(()=>store.preview(damaged))
  for(const edit of [
    d=>d.format='sprout-bay/1',
    d=>d.active='unknown',
    d=>d.rows[0].slot=active,
    d=>d.rows[0].label='',
    d=>d.rows[0].state.mode='free',
    d=>d.rows[0].state.seed++,
    d=>d.rows[1].state.chunks={'0,0':{'1':10}},
    d=>d.bills[client]=[1,4],
    d=>d.bills[client]=[-1,1],
    d=>d.bills[client]=[2,-1],
    d=>d.bills.bad=[1,1],
    d=>d.stars=100
  ]){
    const data=sample()
    edit(data)
    assert.throws(()=>store.preview(sign(data)))
    await assert.rejects(store.importData(sign(data)))
  }
  assert.equal(store.touched,false)
})
