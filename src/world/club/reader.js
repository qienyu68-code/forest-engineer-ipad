import {launch,markup} from 'local:reader'
import {REV} from './learning.js'

// Continuous clips can be played one sentence at a time and in any order.
// Credit only clips heard from start to end. Seeking does not join gaps.
export function listenTracker(track,store){
  const heard=new Set()
  const scenes=track.sections.map(s=>track.lines.filter(l=>l.pdf===s.pdf&&/^S\d+$/.test(l.id)))
  return (from,to)=>{
    for(let i=1;i<scenes.length;i++){
      if(store.readToday?store.readToday(i):store.study.read[i]==='listened')continue
      const lines=scenes[i]
      for(const l of lines)if(from<=l.start_ms&&to>=l.end_ms)heard.add(l.id)
      if(lines.length&&lines.every(l=>heard.has(l.id)))store.event({kind:'read',index:i,listened:true})
    }
  }
}
export function reader(holder,data,store,onView){
  if(data.books?.[0]?.rev!==(store.edition?.revision||REV)||data.books[0].id!==(store.edition?.id||'school'))throw Error('绘本版本不符，请核对课件。')
  const root=holder.attachShadow({mode:'open'})
  const custom='<style>.book-page{background:#f7f8f1;--blue:#087b69;--ice:#def4ec;--ink:#213f45;min-height:70vh}.book-page header{display:none}.book-page .wrap{width:min(1164px,92%)}.title{margin:15px 0}#eyebrow{display:none}.title h1{font-size:34px}.primary{box-shadow:0 3px 0 #055647}#report{font-size:14px}dialog{border:0}.scene svg{display:inline}.activity{max-width:1020px}.activity .flow{gap:7px}.activity .flow button{font-size:15px;padding:10px 14px}@media(max-width:600px){.title h1{font-size:26px}.activity .flow button{font-size:13px;padding:8px 10px}.activity .pair{flex-wrap:wrap}.activity h2{font-size:19px}}</style>'
  root.innerHTML=markup+custom
  const shelf=root.getElementById('shelf')
  if(store.mission)root.querySelector('footer span:last-child').textContent='家庭私用'
  root.querySelector('footer').append(shelf)
  let control
  launch({
    root,data,mission:store.mission,
    get:()=>structuredClone(store.study),
    event:e=>store.event(e),
    storage:()=>store.storageText||(store.slots&&!store.failed?'学习记录保存在本机':'请导出联动备份'),
    played:listenTracker(data.books[0].track,store),
    update:(mode,spread,game,say)=>{
      if(store.study.page!==spread)store.event({kind:'page',index:spread})
      onView(mode,spread,game,say)
    },
    connect:api=>control=api
  })
  return control
}
