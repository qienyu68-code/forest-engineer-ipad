// The optional directory grant is independent of the primary save database.
// Keep the grant, timestamp and last verified copy identifier, never the JSON.
const DB='sprout-bay.folder.v1',TABLE='settings',KEY='directory'
const SUBDIR='Sprout-Bay-Backups'
const mode={mode:'readwrite'}
const fallback='可用「导出联动备份」下载 JSON。'
const unsupported='当前浏览器不支持自动写入文件夹，'+fallback
const idle='选择电脑上的文件夹后，可在浏览器外保留备份。'
const needsGrant='请重新连接文件夹，或重新选择保存位置。'+fallback
const nonce=()=>Array.from(crypto.getRandomValues(new Uint32Array(3)),v=>v.toString(16).padStart(8,'0')).join('')

// A write to the old folder must never reinstate a disconnected handle, even
// when the other tab disconnected it during a long file write.
function setting(op,value){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB,1)
    let expired=false
    const expire=()=>{expired=true;clearTimeout(timer);reject(Error('目录设置不可用'))}
    const timer=setTimeout(expire,3000)
    req.onblocked=req.onerror=expire
    req.onupgradeneeded=()=>req.result.createObjectStore(TABLE)
    req.onsuccess=()=>{
      const db=req.result
      clearTimeout(timer)
      if(expired){db.close();return}
      let result
      try{
        const tx=db.transaction(TABLE,op==='read'?'readonly':'readwrite')
        tx.onabort=expire
        tx.oncomplete=()=>resolve(result)
        const store=tx.objectStore(TABLE)
        if(op==='set'){store.put(value,KEY);return}
        const read=store.get(KEY)
        read.onsuccess=()=>{
          const saved=read.result
          if(op==='read'){result=saved;return}
          if(!saved||saved.token!==value.token)return
          try{
            if(op==='forget')store.delete(KEY)
            else if(op==='stamp'&&saved.last<=value.last)store.put({...saved,...value},KEY)
          }catch{expire()}
        }
      }catch{expire()}
      finally{db.close()}
    }
  })
}

async function newFile(directory,time,label){
  const stamp=new Date(time+8*3600e3).toISOString().slice(0,23).replace('T','_').replace(/[:.]/g,'-')
  const title=String(label||'').replace(/[^0-9a-zA-Z\u3400-\u9fff-]/g,'').slice(0,18)
  // The API lacks create-exclusive. Use a fresh 96-bit suffix and reject
  // even a zero-byte file that was present at the time of the lookup.
  for(let n=0;n<4;n++){
    const name='Sprout-'+stamp+'-'+(title?title+'-':'')+nonce()+'.json'
    try{await directory.getFileHandle(name,{create:false});continue}
    catch(e){if(e.name!=='NotFoundError')throw e}
    const file=await directory.getFileHandle(name,{create:true})
    if((await file.getFile()).size===0)return file
  }
  throw Error('无法创建新备份')
}

export class Folder{
  constructor(onchange=()=>{}){
    this.onchange=onchange
    this.supported=globalThis.isSecureContext!==false&&typeof globalThis.showDirectoryPicker==='function'
    this.entry=null
    this.remembered=false
    this.ready=false
    this.message=this.supported?idle:unsupported
    this.epoch=0
  }
  get status(){
    const e=this.entry
    return {supported:this.supported,connected:!!e,ready:this.ready,name:e?.handle.name||'',
      message:this.message,last:e?.last||0}
  }
  update(message,ready=this.ready){
    this.ready=ready
    this.message=message
    try{this.onchange()}catch{}
    return ready
  }
  connected(){
    return this.update((this.remembered?'':'仅本次打开有效。')+'备份会存入 '+SUBDIR+' 子文件夹。',true)
  }
  async init(){
    if(!this.supported)return false
    const epoch=++this.epoch
    try{
      const saved=await setting('read')
      if(epoch!==this.epoch||!saved?.token||!saved.handle||!Number.isSafeInteger(saved.last)||saved.last<0||saved.last>8639999971200000)return false
      this.entry=saved
      this.remembered=true
      const granted=await saved.handle.queryPermission(mode)
      if(epoch!==this.epoch)return false
      return granted==='granted'?this.connected():this.update(needsGrant,false)
    }catch{
      if(epoch===this.epoch&&this.entry)this.update(needsGrant,false)
      return false
    }
  }
  async choose(){
    if(!this.supported)return false
    const epoch=++this.epoch
    try{
      // Invoke the picker within the caller's click, before awaiting storage.
      const handle=await globalThis.showDirectoryPicker(mode)
      if(await handle.queryPermission(mode)!=='granted')throw Error('没有写权限')
      if(epoch!==this.epoch)return false
      const previous=this.entry,hadGrant=this.remembered
      const entry={handle,token:nonce(),last:0}
      this.entry=entry
      this.ready=false
      this.remembered=true
      try{await setting('set',entry)}
      catch{
        if(this.entry!==entry)return false
        if(hadGrant){
          // Do not silently revert to a different folder on next startup.
          this.entry=previous
          return this.update('未能切换目录。请先断开旧目录，再选择新位置。'+fallback,false)
        }
        this.remembered=false
      }
      if(epoch!==this.epoch||this.entry!==entry)return false
      return this.connected()
    }catch(e){
      if(epoch===this.epoch&&e?.name!=='AbortError')this.update('未能连接新文件夹，原设置保留。'+fallback)
      return false
    }
  }
  async reconnect(){
    const entry=this.entry
    if(!entry)return this.choose()
    const epoch=++this.epoch
    try{
      const grant=await entry.handle.requestPermission(mode)
      if(epoch!==this.epoch||this.entry!==entry)return false
      return grant==='granted'?this.connected():this.update(needsGrant,false)
    }catch{
      if(epoch===this.epoch)this.update(needsGrant,false)
      return false
    }
  }
  async disconnect(){
    const entry=this.entry,remembered=this.remembered,epoch=++this.epoch
    this.entry=null
    this.remembered=false
    this.update('已停止文件夹备份，电脑上的文件仍保留。',false)
    if(entry&&remembered)try{await setting('forget',entry)}catch{
      if(epoch===this.epoch)this.update('本次已停止。浏览器未能忘记目录，请在浏览器设置中撤销文件夹权限。',false)
      return false
    }
    return true
  }
  async write(snapshot){
    const entry=this.entry
    if(!entry||!this.ready)return false
    let stream
    try{
      const {raw,time,label}=snapshot
      if(typeof raw!=='string'||!raw||!Number.isSafeInteger(time))throw Error('备份内容无效')
      if(this.remembered){
        const saved=await setting('read')
        if(this.entry!==entry)return false
        if(saved?.token!==entry.token){
          this.entry=null
          this.remembered=false
          return this.update('另一个窗口已更改文件夹设置，请重新打开书屋。',false)
        }
      }
      const grant=await entry.handle.queryPermission(mode)
      if(this.entry!==entry)return false
      if(grant!=='granted')return this.update(needsGrant,false)
      const directory=await entry.handle.getDirectoryHandle(SUBDIR,{create:true})
      if(this.entry!==entry)return false
      const file=await newFile(directory,time,label)
      if(this.entry!==entry)return false
      stream=await file.createWritable({mode:'exclusive'})
      if(this.entry!==entry)throw Error('已断开')
      await stream.write(raw)
      if(this.entry!==entry)throw Error('已断开')
      await stream.close()
      stream=null
      if(await (await file.getFile()).text()!==raw)throw Error('备份核对失败')
      if(this.entry!==entry)return false
      entry.last=Math.max(time,entry.last)
      if(snapshot.slot&&snapshot.digest)entry.copy={slot:snapshot.slot,digest:snapshot.digest,time}
      if(this.remembered)try{await setting('stamp',entry)}catch{
        if(this.entry===entry)this.update('文件已核对，浏览器未能记住这次的时间。')
        return true
      }
      if(this.entry===entry)this.connected()
      return true
    }catch(e){
      try{await stream?.abort()}catch{}
      if(this.entry===entry)this.update(e?.name==='NotAllowedError'?needsGrant:
        '文件夹备份未完成，请检查剩余空间和权限后重新连接。'+fallback,false)
      return false
    }
  }
}
