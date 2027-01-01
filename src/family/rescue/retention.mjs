// A bounded journal. The original save is never a pruning candidate.
export const reasons={
  start:'打开书屋时', play:'进入建造前', edit:'拆改前', game:'建造进度', study:'学习进度',
  change:'切换世界前', import:'导入前', restore:'恢复前', manual:'手动留存', open:'接续世界', disk:'文件夹备份'
}
export const normal={count:18,bytes:48*1024*1024}
export const small={count:4,bytes:384*1024}
export const period=5*60*1000
export const day=t=>Math.floor((t+28800000)/86400000)
const rolling=new Set(['study','game','open','start'])
const protectedOp=new Set(['restore','import','manual'])
// Most recent first, using insertion order even if the system clock changed.
// Keep the first record of an editing session, previous days and other worlds
// ahead of intermediate ordinary saves. All slots share the storage budget.
export function retain(rows,item,limit=normal){
  if(item.size>limit.bytes)throw Error('这份备份较大，请直接导出到电脑。')
  const prior=rows.find(x=>x.slot===item.slot)
  const age=prior?item.time-prior.time:Infinity
  if(prior?.digest===item.digest&&!protectedOp.has(item.reason)&&item.reason!=='edit'&&item.reason!=='play')
    return {skip:true,keep:rows,drop:[]}
  if(prior?.reason===item.reason&&item.digest===prior.digest&&!protectedOp.has(item.reason)&&age>=0&&age<10000)
    return {skip:true,keep:rows,drop:[]}
  const fold=prior&&rolling.has(item.reason)&&prior.reason===item.reason&&day(prior.time)===day(item.time)&&
    item.time-(prior.since??prior.time)<period&&age>=0
  const keep=[{...item,since:fold?prior.since??prior.time:item.time},...rows.filter(x=>!fold||x!==prior)]
  const drop=fold?[prior]:[]
  let bytes=keep.reduce((n,x)=>n+x.size,0)
  while(keep.length>limit.count||bytes>limit.bytes){
    const seen=new Set(),dates=new Set()
    let worst=-1,at=keep.length-1
    for(const [i,row] of keep.entries()){
      const key=day(row.time)
      const recent=i<Math.min(6,Math.ceil(keep.length/2))
      const score=(recent?0:16)+(seen.has(row.slot)?8:0)+(dates.has(key)?4:0)+(rolling.has(row.reason)?2:protectedOp.has(row.reason)?0:1)
      if(i>0&&score>=worst){worst=score;at=i}
      seen.add(row.slot);dates.add(key)
    }
    bytes-=keep[at].size
    drop.push(keep.splice(at,1)[0])
  }
  return {skip:false,keep,drop}
}
export function summary(profile,world,ledger){
  const entries=x=>Object.entries(x||{})
  const completed=entries(profile.island?.words).filter(([,x])=>x.level).length
  const letters=entries(profile.letters?.records).filter(([id,x])=>id.startsWith('name-')&&x.level).length
  const quests=entries(profile.trail?.books).reduce((n,[,x])=>n+x.listen+x.build+x.tell,0)
  const blocks=Object.values(world.chunks).reduce((n,chunk)=>n+Object.keys(chunk).length,0)
  return {stars:Math.max(0,ledger.balance),letters,completed,quests,blocks,wood:world.bag.wood,pins:world.pins?.length||0}
}
