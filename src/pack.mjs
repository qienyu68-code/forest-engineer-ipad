// Only a locally selected, verified data file is accepted. No code or user records.
export const bytes = 61140584
export const fingerprint = '695724cf68b3a740df17eeef5fe5b2fc6a82cb29b253e102b93276fc89ccf894'
const check = (ok, message='课件不完整，请重新选择原来的 .sprout 文件。')=>{
  if (!ok) throw new Error(message)
}
export async function verify(blob){
  check(blob?.size===bytes, '请选择 Sprout-iPad-0.18.sprout。总备份 JSON 请进入书屋后再恢复。')
  check(globalThis.crypto?.subtle,'请用 Safari 打开正式的 HTTPS 网址。')
  const hash=await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  check(Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')===fingerprint)
}
export async function unpack(blob){
  await verify(blob)
  const [magic,line]=(await blob.slice(0,2048).text()).split('\n')
  check(magic==='SPROUT-IPAD1')
  const header=JSON.parse(line)
  check(header.schema===1 && header.entries?.length===11)
  let pos=magic.length+line.length+2
  const take=async size=>{
    check(Number.isSafeInteger(size)&&size>0&&size<=blob.size-pos)
    const chunk=blob.slice(pos,pos+size)
    pos+=size
    return chunk.text()
  }
  const course=JSON.parse(await take(header.meta))
  const nodes=document.createDocumentFragment()
  for (const row of header.entries){
    const block=document.createElement('script')
    block.type='application/json'
    block.id=row.id
    if(row.start){
      block.dataset.start=row.start
      block.dataset.length=row.length
    }
    block.textContent=await take(row.size)
    nodes.appendChild(block)
  }
  check(pos===bytes)
  return {course,nodes}
}

const database='sprout-bay.local-course.v1'
// Some WebKit configurations disallow native Blob values in IndexedDB.
// Keep small ArrayBuffers and commit the entire set in one transaction.
const partSize=4*1024*1024
export async function cache(blob){
  const payload=[]
  if(blob){
    for(let from=0;from<blob.size;from+=partSize)
      payload.push(await blob.slice(from,from+partSize).arrayBuffer())
  }
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(database,1)
    let timedOut=false
    const fail=()=>{timedOut=true;reject(Error('这台设备暂时不能保留课件。'))}
    req.onerror=req.onblocked=fail
    req.onupgradeneeded=()=>req.result.createObjectStore('course')
    req.onsuccess=()=>{
      const db=req.result
      if(timedOut){db.close();return}
      try{
        const tx=db.transaction('course',blob?'readwrite':'readonly')
        const store=tx.objectStore('course')
        const reads=[]
        for(let i=0;i<Math.ceil(bytes/partSize);i++){
          const key=fingerprint+'-'+i
          if(blob)store.put(payload[i],key)
          else reads.push(store.get(key))
        }
        tx.oncomplete=()=>{
          db.close()
          if(blob||reads.some(r=>!r.result))resolve(null)
          else resolve(new Blob(reads.map(r=>r.result),{type:'application/octet-stream'}))
        }
        tx.onabort=()=>{db.close();fail()}
      }catch{db.close();fail()}
    }
  })
}
