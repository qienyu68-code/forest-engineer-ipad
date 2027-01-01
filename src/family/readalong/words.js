const data=document.getElementById('word-times')
export const marks=JSON.parse(data.textContent)
data.remove()
const matcher=/[A-Za-z]+(?:['’][A-Za-z]+)*/g
// Walk only visible text nodes. Preserve markup for the target word, punctuation,
// contractions, artwork, language and accessible names.
export function tokenize(host){
  if(!host)return []
  if(host.querySelector('.spokenWord'))return [...host.querySelectorAll('.spokenWord')]
  const walker=document.createTreeWalker(host,NodeFilter.SHOW_TEXT)
  const nodes=[],words=[]
  while(walker.nextNode())nodes.push(walker.currentNode)
  for(const node of nodes){
    if(node.parentElement.closest('svg,small,.missingWord'))continue
    const text=node.data
    const fragment=document.createDocumentFragment()
    let last=0
    for(const m of text.matchAll(matcher)){
      const word=document.createElement('b')
      word.className='spokenWord'
      word.textContent=m[0]
      words.push(word)
      fragment.append(text.slice(last,m.index),word)
      last=m.index+m[0].length
    }
    if(last){fragment.append(text.slice(last));node.replaceWith(fragment)}
  }
  return words
}
export function cursor(groups,cue){
  let at=-1
  return ms=>{
    const i=ms<0?-1:cue.spans.findIndex(([a,b])=>a<=ms&&ms<b)
    if(i===at)return
    for(const words of groups){
      words[at]?.classList.remove('wordNow')
      words[i]?.classList.add('wordNow')
    }
    at=i
  }
}
export function phraseBounds(cue){
  const t=[0,...cue.cuts,cue.ms]
  return t.slice(1).map((b,i)=>[t[i],b])
}
