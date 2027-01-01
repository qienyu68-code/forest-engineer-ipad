// Keep each recording key separate from the spelling displayed in its sentence.
// Punctuation is attached to its original slot. It never goes into the word bag.
export function splitTiles(text){
  const hits=Array.from(text.matchAll(/([“‘"(]*)([A-Za-z]+(?:['’][A-Za-z]+)*)/g))
  if(hits.length<2||hits.length>6)throw Error('拼句子需要 2 到 6 个单词。')
  let gap=text.slice(0,hits[0].index)
  return hits.map((m,i)=>{
    const end=m.index+m[0].length,next=hits[i+1]
    const tail=text.slice(end,next?.index)
    const suffix=next?tail.trimEnd():tail
    const token=m[2],key=token.toLowerCase().replaceAll('’',"'")
    const part={gap,prefix:m[1],token,key,suffix}
    gap=tail.slice(suffix.length)
    return part
  })
}

export function tiles(text,mix){
  const slots=splitTiles(text)
  const pool=mix(slots.slice())
  // An unlucky shuffle, including swaps of identical copies, must not show
  // the answer. One rotation suffices unless every word is the same.
  if(pool.every((t,i)=>t.key===slots[i].key))pool.push(pool.shift())
  const used=[]
  const fits=n=>!used.includes(n)&&!!pool[n]&&pool[n].key===slots[used.length]?.key
  const pick=n=>{
    if(!Number.isInteger(n)||!pool[n]||used.includes(n))return 'ignore'
    if(!fits(n))return 'miss'
    used.push(n)
    return used.length===slots.length?'done':'placed'
  }
  return {slots,pool,used,fits,pick,undo:()=>used.pop()}
}
