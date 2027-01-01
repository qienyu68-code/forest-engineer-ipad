// Optional hooks for the independent shelf. Original MP3s, page boundaries,
// review notes and the listenTracker remain the authority for these books.
import {marks,cursor,tokenize,phraseBounds} from './words.js'
import words from './words.css'
import style from './oxford.css'

export function oxford({scope,book,page,stop,play,heard}){
  const $=selector=>scope.querySelector(selector)
  const tag=document.createElement('style')
  tag.textContent=words+style
  scope.append(tag)
  // The independent shelf has its own navigation. The global tabs lead to
  // daily stories, so expose the book’s original activity tabs locally.
  $('.title').after($('#tabs'))
  let action=null,highlight=null,mounted=null
  const cueFor=line=>line&&marks['ox-'+book().id+'-'+line.id]
  function clear(){
    highlight?.(-1)
    highlight=mounted=null
    scope.querySelectorAll('.oxTurn').forEach(w=>w.classList.remove('oxTurn'))
  }
  function light(line,host,ms,running,other){
    const cue=cueFor(line)
    if(!cue){if(mounted)clear();return}
    if(mounted?.line!==line||mounted.host!==host||mounted.other!==other){
      clear()
      const groups=[host,other].filter(Boolean).map(tokenize)
        .filter(group=>group.length===cue.spans.length)
      mounted={line,host,other,groups}
      highlight=cursor(groups,cue)
    }
    highlight(running?ms-line.start_ms:-1)
    if(action?.waiting)underline()
  }
  function paint(line,ms,subtitle,running){
    const box=$('#sub')
    let phrase=box.firstElementChild
    if(!phrase||phrase.textContent!==subtitle){
      phrase=document.createElement('span')
      phrase.textContent=subtitle
      box.replaceChildren(phrase)
    }
    let row
    if(line){
      row=$('.line[data-line="'+line.id+'"] [lang=en]')
      if(!row&&line.scan_id){
        const same=$('.line[data-cue="'+line.scan_id+'"]')
        if(same&&same.textContent===line.text){
          const text=same.lastChild
          if(text.nodeType===Node.TEXT_NODE){
            row=document.createElement('span')
            text.replaceWith(row)
            row.append(text)
          }else row=text
        }
      }
    }
    light(line,phrase,ms,running,row)
  }
  function quote(ms){
    const line=book().track.lines.find(l=>l.start_ms<=ms&&ms<l.end_ms)
    light(line,$('.quote.center'),ms,true)
  }
  function underline(){
    const {line,a,b}=action.list[action.i]
    if(mounted?.line!==line)return
    const cue=cueFor(line)
    for(const group of mounted.groups)group.forEach((word,i)=>{
      const [left,right]=cue.spans[i]
      word.classList.toggle('oxTurn',left>=a&&right<=b)
    })
  }
  function display(message){
    const el=$('#oxPractice')
    if(!el)return
    el.hidden=!action
    $('.controls').classList.toggle('inPractice',!!action)
    $('#oxNote').textContent=message
    $('#oxReady').hidden=$('#oxAgain').hidden=!action?.waiting
    if(action?.waiting)underline()
  }
  function halt(keep){
    clear()
    if(action&&!keep){
      action=null
      display('')
    }
  }
  function listen(){
    const task=action
    const {line,a,b}=task.list[task.i]
    task.waiting=false
    display('听一句，再跟着读')
    play(line.start_ms+a,line.start_ms+b,()=>{
      if(action!==task)return
      // Every earlier part of a split line ended naturally in this same task.
      const cue=cueFor(line)
      if(cue.cuts.length&&b===cue.ms)heard(line.start_ms,line.end_ms)
      task.waiting=true
      display('轮到你啦，慢慢读')
    })
  }
  function start(){
    stop()
    const t=book().track,pdf=t.sections[page()].pdf
    const list=t.lines.filter(line=>line.pdf>=pdf&&cueFor(line))
      .flatMap(line=>phraseBounds(cueFor(line)).map(([a,b])=>({line,a,b})))
    if(!list.length)return
    action={list,i:0,waiting:false}
    listen()
  }
  function install(){
    $('#full').lastChild.textContent='整本朗读'
    $('.controls').insertAdjacentHTML('beforeend','<button class="startOx" id="oxFollow">逐句跟读</button>')
    $('.controls').insertAdjacentHTML('afterend',
      '<div id="oxPractice" hidden><strong role="status" id="oxNote"></strong>'+
      '<button id="oxAgain" class="startOx">再听这句</button><button class="primary" id="oxReady">我读好了</button>'+
      '<button class="soft" id="oxEnd">结束</button></div>')
    if(book().track.lines.some(l=>l.review_note)){
      $('.imagePane').insertAdjacentHTML('beforeend','<small class="oxReview">待核听的句子保留原声，逐句跟读时会跳过。</small>')
    }
    $('#oxFollow').onclick=start
    $('#oxEnd').onclick=stop
    $('#oxAgain').onclick=()=>{if(action?.waiting)listen()}
    $('#oxReady').onclick=()=>{
      if(!action?.waiting)return
      if(++action.i===action.list.length)return stop()
      listen()
    }
  }
  return {install,halt,clear,paint,quote}
}
