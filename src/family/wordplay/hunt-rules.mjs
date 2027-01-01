// The five bits in the original catch game refer to pages, not positions in a
// shuffled list. A replay starts with an empty local trail, never a saved reset.
export const resumeHunt=mask=>mask===31?0:mask
export function drawHunt(words,mask,mix){
  const remaining=words.map((_,i)=>i).filter(i=>!(mask&(1<<i)))
  if(!remaining.length)return null
  const index=mix(remaining)[0],word=words[index]
  const others=mix(words.filter(w=>w!==word)).slice(0,2)
  return {index,word,choices:mix([word,...others])}
}
