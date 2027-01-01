import {ids} from '../stories/rules.mjs'

export const modes=['listen','build','tell']
export const titles=['听句选图','拼句子','看图复述']
export const fresh=()=>({v:1,books:{},won:{}})
const blank=()=>({listen:0,build:0,tell:0,miss:0,review:0,last:0})
export const result=(p,id)=>p.trail?.books[id]||blank()
export const count=r=>r.listen+r.build+r.tell
export const income=(trail,day)=>Object.values(trail?.won||{}).filter(d=>day===undefined||d===day).length*3
export const first=r=>modes.find(k=>r[k]<3)
const valid=x=>{if(!x)throw Error('绘本闯关记录不完整，请保留原存档并检查备份。')}
const map=x=>x&&Object.getPrototypeOf(x)===Object.prototype
const exact=(x,keys)=>map(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k))
const int=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b
export const bit=(mode,n)=>1<<(3*modes.indexOf(mode)+n)
export function check(a){
  valid(exact(a,['v','books','won'])&&a.v===1&&map(a.books)&&map(a.won))
  for(const [id,b] of Object.entries(a.books)){
    valid(ids.includes(id)&&exact(b,Object.keys(blank())))
    valid(int(b.last,1,1e6)&&int(b.miss,0,1e7)&&int(b.review,0,63))
    for(const k of modes){
      valid(int(b[k],0,3))
      if(k!=='tell'){
        valid((b[k]===3)===Object.hasOwn(a.won,id+'/'+k))
        // A missed answer can be the current step, never a later one.
        for(let n=b[k]+1;n<3;n++)valid(!(b.review&bit(k,n)))
      }
    }
  }
  for(const [key,d] of Object.entries(a.won)){
    const [id,k]=key.split('/')
    valid(ids.includes(id)&&['listen','build'].includes(k)&&key===id+'/'+k&&a.books[id]?.[k]===3&&int(d,1,a.books[id].last))
  }
  return a
}
// One persistent, ordered 3-step trail per book and activity. Replaying a
// finished step never resets progress. Reading or recording isn't an answer.
export function apply(p,{day,id,mode,n,kind,help=false},today){
  if(day!==today)throw Error('新的一天开始啦，回到今日任务再继续吧。')
  valid(ids.includes(id)&&modes.includes(mode)&&int(n,0,2)&&int(day,1,1e6)&&typeof help==='boolean')
  const b=result(p,id)
  valid(b.last<=day&&n<=b[mode])
  valid(mode==='tell'?kind==='said':kind==='right'||kind==='miss')
  const t=p.trail??=fresh()
  t.books[id]=b
  b.last=day
  if(kind==='miss'){
    b.miss=Math.min(1e7,b.miss+1)
    b.review|=bit(mode,n)
    return 0
  }
  if(mode!=='tell'){
    if(help)b.review|=bit(mode,n)
    else b.review&=~bit(mode,n)
  }
  b[mode]=Math.max(b[mode],n+1)
  const key=id+'/'+mode
  if(mode==='tell'||b[mode]!==3||Object.hasOwn(t.won,key))return 0
  t.won[key]=day
  return 3
}
export function combine(old,incoming){
  check(old);check(incoming)
  const out=structuredClone(old)
  for(const [k,b] of Object.entries(incoming.books)){
    const a=out.books[k]
    if(!a){out.books[k]={...b};continue}
    // Different devices may have played different stages. Keep pending
    // reviews from both copies until answered independently on this device.
    a.review|=b.review
    for(const f of [...modes,'last','miss'])a[f]=Math.max(a[f],b[f])
  }
  for(const [k,d] of Object.entries(incoming.won))out.won[k]=Math.min(out.won[k]??d,d)
  return check(out)
}
