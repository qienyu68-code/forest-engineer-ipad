// Beijing school days are shared with the word and letter courses. A route is
// a frozen list of targets. Progress and stars always come from the old receipts.
import {dayNumber,dateTag,plan,bonus,freshIsland} from '../island/rules.mjs'
import {cards,lessons,reward} from '../letters/rules.mjs'
import {editions as works} from 'device:course'
const library=works.map(w=>w.id)
const games=[0,1,2,3,4,5,6],pages=[1,2,3,4,5]
const unique=a=>[...new Set(a)]
const names=lessons.name.flat(),sounds=lessons.sound.flat(),blends=lessons.blend.flat()
const passed=(r,d)=>!!r?.level&&r.last===d&&r.due>d
const today=(p,d)=>p.today?.date===dateTag(d)?p.today:null
const readCount=s=>Object.keys(s.read).length

// Keep one slot for discovery even when several days of revision have accumulated.
// Oldest practice gets a turn as well as items the child has found difficult.
function pick(pool,records,d,limit){
  if(limit<=0)return []
  const active=pool.filter(k=>records[k]&&records[k].due<=d)
  const due=active.sort((x,y)=>{
    const a=records[x],b=records[y]
    return Number(!!a.level)-Number(!!b.level)||a.due-b.due||b.miss-a.miss
  })
  const next=pool.filter(k=>!records[k])
  const weak=due.find(k=>records[k].miss||records[k].passed)
  const review=weak?unique([weak,...due]):due
  // A single remaining slot alternates between revisiting and moving on.
  const first=next.length&&(limit>1||d%2===0)?limit-1:limit
  return [...review.slice(0,first),...next,...review.slice(first)].slice(0,limit)
}
function language(p,d){
  const rows=p.letters?.records||{}
  // If the family upgraded mid-day, include completed 0.9 exercises in the
  // original allowance. A lesson that was started earlier can still finish.
  const completed=ids=>ids.filter(id=>passed(rows[id],d)).slice(0,3)
  const done=completed(names),readyToday=completed([...sounds,...blends])
  const assigned=[...done,...pick(names,rows,d,3-done.length)]
  const ready=sounds.filter(id=>rows[id]||rows['name-'+cards[id].base]?.level||assigned.includes('name-'+cards[id].base))
  const eligible=blends.filter(id=>rows[id]||[...cards[id].word].every(ch=>rows['sound-'+ch]?.level))
  // A blend is introduced only after the individual sounds are familiar.
  // Preserve room for both sound work and blending as the child progresses.
  const count=3-readyToday.length
  const phonemes=pick(ready,rows,d,count)
  const words=pick(eligible,rows,d,count)
  const n=words.length?(ready.some(k=>!rows[k]?.level)?2:1):count
  const take=Math.min(phonemes.length,Math.max(n,count-words.length))
  return {names:assigned,phonics:[...readyToday,...pick(ready,rows,d,take),...pick(eligible,rows,d,count-take)]}
}

function reading(p,d,now,recent){
  const studies=p.studies
  const current=today(p,d)
  const order=unique([p.work,...library]).filter(k=>library.includes(k))
  const ongoing=order.find(k=>pages.some(i=>current?.read[k+'/'+i]))
  const reading=order.find(k=>readCount(studies[k])>0&&readCount(studies[k])<5)
  const fix=k=>games.some(i=>studies[k].review[i])
  const remedy=order.find(fix),unread=library.find(k=>!readCount(studies[k]))
  const rotated=[...library].sort((a,b)=>{
    const used=k=>recent.find(e=>e.work===k)?.day||0
    const due=k=>Math.min(...games.map(i=>studies[k].practice[i]?.due??Infinity))
    return used(a)-used(b)||due(a)-due(b)
  })
  const work=ongoing||reading||remedy||unread||rotated[0]
  const s=studies[work],again=readCount(s)===5
  const retry=games.filter(i=>s.review[i]).sort((x,y)=>(s.mistakes[y]||0)-(s.mistakes[x]||0))[0]
  const due=games.filter(i=>s.practice[i]?.due<=now).sort((x,y)=>s.practice[x].due-s.practice[y].due)[0]
  const fresh=games.find(i=>!s.done[i])
  const least=[...games].sort((x,y)=>(s.practice[x]?.last||0)-(s.practice[y]?.last||0))[0]
  const played=games.find(i=>current?.game[work+'/'+i])
  // Give a due question a second success, then let unseen games take a turn.
  const game=played??retry??(s.practice[due]?.level===1?due:fresh)??due??least
  const reason=game===retry?'retry':!again&&readCount(s)?'resume':!again?'first':game===due?'due':'again'
  return {work,game,again,reason}
}

// No award is booked here. Income for display is reconstructed from dated,
// fully passed activities, never the wallet balance (which can go down).
export function earned(p,d){
  const a=p.island||freshIsland()
  let count=0
  for(const [id,r] of Object.entries(p.letters?.records||{}))if(passed(r,d))count+=reward(cards[id],r.level-1)
  for(const r of Object.values(a.words))if(passed(r,d))count+=bonus(r.level-1)
  for(const date of Object.values(a.books))if(date===d)count+=3
  for(const date of Object.values(a.quests))if(date===d)count+=5
  return count
}
export function makeRoute(p,cat,now=Date.now(),recent=[]){
  const day=dayNumber(now),a=p.island||freshIsland()
  const {today:active,next,due}=plan(a,cat,day)
  const earliest=[...due].sort((x,y)=>a.words[x].due-a.words[y].due)
  const reviewed=cat.keys.filter(k=>a.words[k]?.first<day&&passed(a.words[k],day))
  const review=unique([...reviewed,...due.filter(k=>a.words[k].fix||!a.words[k].level).slice(0,3),...earliest]).slice(0,5)
  // New in the steps curriculum. Keep an existing route unchanged through
  // the school day, even after the final review. Direct theme choices win.
  const consolidate=cat.paced&&!active&&(
    due.filter(k=>!a.words[k].level||a.words[k].fix).length>=3||due.length>=10)
  return {v:1,day,...language(p,day),topic:(active||(!consolidate&&next))?.id??null,review,
    book:reading(p,day,now,recent),recent}
}
export function progress(p,cat,route=p.daily){
  const {day,book}=route,a=p.island||freshIsland(),rows=p.letters?.records||{}
  const daily=today(p,day)
  const track=(id,all,records)=>{
    const left=all.filter(k=>!passed(records[k],day))
    return {id,left,total:all.length,done:all.length-left.length}
  }
  const group=cat.groups[route.topic],newWords=group?.words||[]
  const words=track('words',[...route.review,...newWords],a.words)
  words.due=route.review.filter(w=>words.left.includes(w))
  words.newWords=newWords.filter(w=>words.left.includes(w))
  const {work,game,again}=book
  const missing=pages.filter(i=>!(daily?.read[work+'/'+i]||!again&&p.studies[work].read[i]))
  const solved=!!daily?.game[work+'/'+game]
  const story={id:'book',missing,solved,done:5-missing.length+Number(solved),total:6}
  const list=[track('names',route.names,rows),track('phonics',route.phonics,rows),words,story]
  const active=list.filter(t=>t.total)
  const next=active.find(t=>t.done<t.total)
  return {list,words,story,next,done:active.filter(t=>t.done===t.total).length,total:active.length,stars:earned(p,day)}
}
export function updateRoute(p,cat,now=Date.now()){
  const d=dayNumber(now),old=p.daily
  if(!old||old.day!==d){
    let recent=old?.recent||[]
    if(old&&old.day<d){
      const {done,total,stars}=progress(p,cat,old)
      recent=[{day:old.day,work:old.book.work,done,total,stars},...recent]
    }
    p.daily=makeRoute(p,cat,now,recent.filter(r=>r.day<d).slice(0,14))
  }else{
    // The word island may have been opened directly to select a different theme.
    const active=plan(p.island||freshIsland(),cat,d).today
    if(active)p.daily.topic=active.id
  }
  return p.daily
}
const ensure=ok=>{if(!ok)throw Error('每日任务备份不完整，原存档已保留。')}
const exact=(v,keys)=>v&&Object.getPrototypeOf(v)===Object.prototype&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k))
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
const validList=(a,max,values)=>Array.isArray(a)&&a.length<=max&&unique(a).length===a.length&&a.every(k=>values.includes(k))
export function validateRoute(r,cat){
  ensure(exact(r,['v','day','names','phonics','topic','review','book','recent'])&&r.v===1&&int(r.day,1,1e6))
  ensure(validList(r.names,3,names)&&validList(r.phonics,3,[...sounds,...blends]))
  ensure(r.topic===null||int(r.topic,0,cat.groups.length-1))
  ensure(validList(r.review,5,cat.keys)&&r.review.every(w=>cat.by[w].group!==r.topic))
  const b=r.book
  ensure(exact(b,['work','game','again','reason'])&&library.includes(b.work)&&games.includes(b.game)&&typeof b.again==='boolean')
  ensure(['retry','resume','first','due','again'].includes(b.reason))
  ensure(Array.isArray(r.recent)&&r.recent.length<=14)
  let day=r.day
  for(const item of r.recent){
    ensure(exact(item,['day','work','done','total','stars'])&&int(item.day,1,day-1)&&library.includes(item.work))
    ensure(int(item.total,1,4)&&int(item.done,0,item.total)&&int(item.stars,0,1e6))
    day=item.day
  }
  return r
}
export function validateToday(t,studies){
  if(t===null)return t
  ensure(exact(t,['date','read','game','say'])&&typeof t.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(t.date))
  for(const [kind,field] of Object.entries({read:'read',game:'done',say:'spoken'})){
    const entries=t[kind]
    ensure(entries&&Object.getPrototypeOf(entries)===Object.prototype)
    for(const [key,v] of Object.entries(entries)){
      const [work,i]=key.split('/')
      ensure(v===true&&key===work+'/'+i&&library.includes(work)&&/^[0-6]$/.test(i)&&!!studies[work]?.[field][i])
    }
  }
  return t
}
