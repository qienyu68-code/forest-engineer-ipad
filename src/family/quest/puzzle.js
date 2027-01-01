import {esc} from '../../world/club/ui.js'
import {icon} from '../../world/src/icons.js'
import {tiles} from './tiles.mjs'

const bulb='<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">'+
  '<path fill="#ffda61" d="M8.5 16.5C8.5 13 5 13.2 5 8.5a7 7 0 0 1 14 0c0 4.7-3.5 4.5-3.5 8Z"/><path d="M9 19h6m-4 3h2M12 16v-5M10 9l2 2 2-2"/></svg>'
const button=(op,cls,label,attrs='')=>'<button type="button" class="'+cls+'" data-story="quest:'+op+'" '+attrs+'>'+label+'</button>'

export function puzzle({book,i,options,scene,hear,word,complete,miss}){
  const task=tiles(book.pages[i].en,options.mix)
  const {slots,pool,used}=task
  let locked=false
  function spaces(){
    return slots.map((t,n)=>{
      const filled=n<used.length,next=n===used.length
      const tile=filled?
        button('sound-'+n,'puzSlot puzFilled',esc(t.token),'aria-label="听 '+esc(t.token)+'"'):
        '<span class="puzSlot'+(next?' puzNext':'')+'" aria-hidden="true" style="--letters:'+Math.min(10,t.token.length)+'">'+(n+1)+'</span>'
      return '<span class="puzPiece">'+esc(t.prefix)+tile+esc(t.suffix)+'</span>'
    }).join('')
  }
  function render(){
    return '<div class="puzBoard"><div class="puzPostcard"><div class="puzScene">'+scene(book,i,true,'thumb')+'</div>'+
      button('sentence','puzHear primary',icon('sound')+'再听整句')+'</div>'+
      '<div class="puzWork"><div class="puzPrompt">听一听，按顺序点词块</div>'+
      '<div class="puzSentence" lang="en">'+spaces()+'</div>'+
      '<p class="puzNote" role="status">先找第一个词吧！</p>'+
      '<div class="puzTray" lang="en">'+pool.map(({token},j)=>
        button('tile-'+j,'puzTile',esc(token),used.includes(j)?'disabled':'')).join('')+'</div>'+
      '<div class="puzTools">'+button('undo','puzUndo',icon('undo')+'撤回',used.length?'':'disabled')+
        button('clue','puzClue',bulb+'给我提示')+'</div></div></div>'
  }
  function show(board,note,wrong=-1,clue=false){
    const ready=used.length<slots.length
    board.querySelector('.puzSentence').innerHTML=spaces()
    board.querySelector('.puzNote').textContent=note
    board.querySelector('.puzNote').classList.toggle('puzTry',wrong>=0)
    board.querySelectorAll('.puzTile').forEach((b,n)=>{
      b.disabled=used.includes(n)
      b.classList.toggle('puzMiss',wrong===n)
      b.classList.toggle('puzHinted',clue&&task.fits(n))
    })
    board.querySelector('.puzUndo').disabled=!ready||!used.length
    board.querySelector('.puzClue').disabled=!ready
  }
  async function route(arg){
    const board=options.page.querySelector('.puzBoard')
    if(!board||locked)return
    if(arg==='sentence')return hear()
    if(arg==='undo'){
      if(used.length){
        task.undo()
        show(board,'退回一个词，再拼一遍吧。')
      }
      return
    }
    if(arg==='clue'){
      const next=slots[used.length]
      if(!next)return
      show(board,'听听下一个词，找找发光的词块。',-1,true)
      return word(next.key)
    }
    const m=/^(tile|sound)-(\d+)$/.exec(arg)
    if(!m)return
    const n=Number(m[2])
    if(m[1]==='sound'){
      if(n<used.length)return word(slots[n].key)
      return
    }
    const result=task.pick(n)
    if(result==='ignore')return
    if(result==='miss'){
      locked=true
      try{await miss()}finally{locked=false}
      if(!board.isConnected)return
      show(board,'这个词还得小探险家，再听听整句。',n)
      return word(pool[n].key)
    }
    if(result==='placed'){
      show(board,used.length+1===slots.length?'还差一个词！':'拼对了！接着找下一个。')
      return word(pool[n].key)
    }
    locked=true
    show(board,'拼好啦！')
    try{
      await complete()
    }catch(error){
      // No credit was saved. Keep the rest of the sentence for a retry.
      task.undo()
      locked=false
      if(board.isConnected)show(board,'请再点一次最后的词块。')
      throw error
    }
  }
  return {render,route}
}
