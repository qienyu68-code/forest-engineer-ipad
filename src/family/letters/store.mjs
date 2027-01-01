import {crc32,MAX_FILE} from '../../world/src/storage.js'
import {validate,fresh,answer,income,merge} from './rules.mjs'
const fmt='sprout-letters/1'
function sized(s){
  if(new TextEncoder().encode(s).length>MAX_FILE)throw Error('联动备份不能大于 32 MiB。请保留原存档。')
  return s
}
export function extend(Store){
  return class LetterStore extends Store{
    get letters(){return this.profile.letters??fresh()}
    async boot(){await super.boot();validate(this.letters)}
    ledger(p=this.profile){
      const entry=super.ledger(p),extra=income(p.letters)
      return {study:entry.study+extra,spent:entry.spent,balance:entry.balance+extra}
    }
    learnLetter(p,action,d){
      return answer(p.letters??=fresh(),action,d)
    }
    encodeProfile(world,p,slot){
      const old=super.encodeProfile(world,p,slot)
      if(!p.letters)return old
      const data={format:fmt,base:JSON.parse(old),letters:validate(p.letters)}
      return sized(JSON.stringify({...data,crc32:crc32(JSON.stringify(data))}))
    }
    decodeProfile(raw){
      const obj=JSON.parse(sized(raw))
      if(obj?.format!==fmt)return super.decodeProfile(raw)
      const {crc32:sum,...data}=obj
      if(data.base?.format!=='sprout-island/1'||crc32(JSON.stringify(data))!==sum)
        throw Error('字母备份不完整，原存档已保留。')
      const entry=super.decodeProfile(JSON.stringify(data.base))
      entry.letters=validate(data.letters)
      return entry
    }
    mergeProfile(p,entry,slot){
      const records=entry.letters&&merge(structuredClone(p.letters??fresh()),entry.letters)
      super.mergeProfile(p,entry,slot)
      if(records)p.letters=records
    }
    async manage(row,button){
      return (await super.manage(row,button))
        .replace('备份含单词','备份含字母、自然拼读、单词')
        .replace('可导入 0.7 和早期联动 JSON。0.8 的联动备份请用新版恢复。','可导入 0.7、0.8 和早期联动 JSON。含字母或拼读的新备份请用 0.9 恢复。')
    }
  }
}
