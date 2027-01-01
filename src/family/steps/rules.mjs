import {ids,assigned} from '../stories/rules.mjs'
import {sequence} from './course.mjs'
import {dayNumber} from '../island/rules.mjs'

export const parts=['hear','fill','say']
export const fresh=()=>({v:1,items:{}})
export const key=(id,index)=>id+'/'+index
const valid=x=>{if(!x)throw Error('每日一句的记录不完整，请保留原存档。')}
const map=x=>x&&Object.getPrototypeOf(x)===Object.prototype
const exact=(x,list)=>map(x)&&Object.keys(x).length===list.length&&list.every(k=>Object.hasOwn(x,k))
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b
const known=(id,i)=>ids.includes(id)&&int(i,0,4)
const blank=day=>({day,at:0,help:0,miss:0,rounds:0,solo:0,say:0,due:day})
const gaps=[1,1,3,7,14,30]
const interval=r=>r.say===2&&!r.help?gaps[Math.min(5,r.solo)]:1
export function check(steps){
  valid(exact(steps,['v','items'])&&steps.v===1&&map(steps.items))
  for(const [k,r] of Object.entries(steps.items)){
    const [id,n]=k.split('/')
    valid(known(id,+n)&&key(id,+n)===k&&exact(r,Object.keys(blank(1))))
    valid(int(r.day,1,1e6)&&int(r.at,0,3)&&int(r.miss,0,1e7)&&int(r.help,0,7))
    valid(int(r.rounds,0,r.day)&&int(r.solo,0,r.rounds)&&int(r.say,0,2))
    valid(r.help<(1<<Math.min(r.at+1,3))&&(r.at>0||r.help===1))
    if(r.at===3){
      valid(r.say>0&&r.rounds>0&&r.due===r.day+interval(r))
      if(r.say===2)valid(!(r.help&4)&&(r.help||r.solo>0))
    }else valid(!r.say&&r.due===r.day&&r.rounds<r.day)
  }
  return steps
}
// Active recalls count once per study day and only when due. Listening,
// inspecting a page or trying again early does not finish a speaking task.
export function apply(p,{id,index,part,day,kind},now=dayNumber()){
  if(day!==now)throw Error('新的一天开始啦，请回到今日任务。')
  valid(known(id,index)&&int(day,1,1e6))
  if(p.steps)check(p.steps)
  const k=key(id,index),old=p.steps?.items[k]
  if(old&&(old.day>day||old.due>day))throw Error('进度有变化，请回到今日任务。')
  const r=old?.day===day?{...old}:{...blank(day),rounds:old?.rounds||0,solo:old?.solo||0,miss:old?.miss||0}
  if(r.at===3||parts[r.at]!==part)throw Error('这一步已更新，请从今日任务继续。')
  if(kind==='help'||kind==='miss'&&part!=='say'){
    r.help|=1<<r.at
    if(kind==='miss')r.miss=Math.min(1e7,r.miss+1)
  }else if(part==='say'){
    valid(kind==='echo'||kind==='own'&&!(r.help&4))
    r.at=3
    r.say=kind==='echo'?1:2
    r.rounds++
    if(!r.help&&r.say===2)r.solo++
    r.due=day+interval(r)
  }else{
    valid(kind==='right')
    r.at++
  }
  const next={v:1,items:{...p.steps?.items,[k]:r}}
  p.steps=check(next)
  return r
}
// Pick one intact attempt for the same day. Do not add up two copies of
// the same self-assessment or turn partial work on two devices into a pass.
export function combine(a,b){
  const out=structuredClone(check(a))
  for(const [k,r] of Object.entries(check(b).items)){
    const old=out.items[k]
    if(!old){out.items[k]={...r};continue}
    const later=r.day>old.day||r.day===old.day&&(r.at>old.at||r.at===old.at&&r.rounds>old.rounds)
    const picked=later?r:old
    const x=out.items[k]={...picked,miss:Math.max(r.miss,old.miss),rounds:Math.max(r.rounds,old.rounds),solo:Math.max(r.solo,old.solo)}
    if(r.day===old.day){
      x.help|=old.help|r.help
      if(x.at===3&&(x.help&4||r.say===1||old.say===1))x.say=1
    }
    if(x.at===3)x.due=x.day+interval(x)
  }
  return check(out)
}
export function item(p,id,index,d=p.daily.day){
  const word=sequence[id][index],w=p.island?.words[word],r=p.steps?.items[key(id,index)]
  const at=r?.day===d?r.at:0
  const due=!!r&&r.due<=d&&r.day<d
  const ready=!r||r.due<=d
  const assisted=!!r&&(!!r.help||r.at===3&&r.say===1)
  const strength=r?.solo||0
  const choices=assisted||w?.fix||(!strength&&!(w?.level>=2))?2:strength>=2?4:3
  return {id,index,word,w,r,at,due,ready,assisted,choices}
}
export const setFor=(p,id)=>sequence[id].map((_,i)=>item(p,id,i))
export const allFor=p=>ids.flatMap(id=>setFor(p,id))
const byDue=(a,b)=>Number(b.assisted)-Number(a.assisted)||a.r.due-b.r.due||b.r.miss-a.r.miss
export function recommend(p,cat){
  const id=ids[assigned(p.daily,cat)],pool=setFor(p,id)
  // Continue a started sentence first. Unfinished words and mistakes from
  // today's theme are stronger signals than the default story order.
  const ongoing=pool.find(x=>x.r?.day===p.daily.day&&x.at<3)
  const today=pool.find(x=>x.at===3)
  const focus=ongoing||today||pool.filter(x=>x.ready).sort((a,b)=>
    Number(b.due&&b.assisted)-Number(a.due&&a.assisted)||
    Number(!!b.w?.fix)-Number(!!a.w?.fix)||Number(!!a.r)-Number(!!b.r)||
    (a.w?.level||0)-(b.w?.level||0)||(b.w?.mistakes||0)-(a.w?.mistakes||0))[0]||
    pool.sort((a,b)=>a.r.due-b.r.due)[0]
  const prior=allFor(p).filter(x=>!(x.id===id&&x.index===focus.index)&&x.r&&x.ready)
  const review=prior.find(x=>x.r.day===p.daily.day)||prior.sort(byDue)[0]
  return {focus,review}
}
