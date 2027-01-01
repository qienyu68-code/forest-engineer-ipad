import {course} from 'device:course'
// A stable work + task key survives re-imports of this edition. Asset revisions
// control legacy reads, never the amount or frequency of a grant.
export const REV=course.editions[0].revision
export const STUDY='course/school/1'
export const OLD_KEY='story.club.family.v1'
export const names=['听音选图','故事排序','图片配对','听力 1','听力 2','阅读 1','阅读 2']
export const voice=['跟读 1','跟读 2','跟读 3','演一演','讲故事']
const scenes=course.adventures.school.scenes
export const tasks=[
  ...scenes.map((title,i)=>({id:'read'+(i+1),title,kind:'read',index:i+1,gift:{wood:4}})),
  ...names.map((title,i)=>({id:'game'+i,title,kind:'game',index:i,gift:{crystal:1,stone:2}})),
  ...voice.map((title,i)=>({id:'say'+i,title,kind:'say',index:i,gift:{seed:2}}))
]
export const byId=Object.fromEntries(tasks.map(t=>[t.id,t]))
const firstEdition={id:'school',revision:REV}
export const freshStudy=(edition=firstEdition)=>({v:1,work:edition.id,revision:edition.revision,page:1,read:{},done:{},review:{},mistakes:{},tries:{},spoken:{},practice:{},sent:{}})
export const earned=(s,t)=>!!s[t.kind==='read'?'read':t.kind==='say'?'spoken':'done'][t.index]
export const pending=s=>tasks.filter(t=>earned(s,t)&&!s.sent[t.id])
export function amounts(list){
  const bag={}
  for(const {gift} of list)for(const [k,q] of Object.entries(gift))bag[k]=(bag[k]||0)+q
  return bag
}
function ensure(b){if(!b)throw Error('学习记录不完整或版本不符，已保留原有进度。')}
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const valid=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=0&&n<=max
const keys=(o,fields)=>obj(o)&&Object.keys(o).length===fields.length&&fields.every(k=>Object.hasOwn(o,k))
function map(o,lo,hi,test){
  ensure(obj(o))
  for(const [k,v] of Object.entries(o))ensure(String(+k)===k&&valid(+k,hi)&&+k>=lo&&test(v))
}
function checkProgress(s){
  ensure(obj(s)&&valid(s.page,5))
  for(const k of ['done','review','spoken'])map(s[k],0,k==='spoken'?4:6,v=>v===true)
  for(const k of ['tries','mistakes'])map(s[k],0,6,v=>valid(v,1e8))
}
export function fromLegacy(raw){
  const s=freshStudy()
  if(!raw)return s
  const m=JSON.parse(raw)
  ensure(m?.v===1&&obj(m.books))
  if(!Object.hasOwn(m.books,REV))return s
  const p=m.books[REV]
  checkProgress(p)
  for(const key of ['page','done','review','spoken','tries','mistakes'])s[key]=structuredClone(p[key])
  return s
}
export function check(s,edition=firstEdition){
  ensure(keys(s,Object.keys(freshStudy()))&&s.v===1&&s.revision===edition.revision&&s.work===edition.id)
  checkProgress(s)
  map(s.read,1,5,v=>['listened','self'].includes(v))
  map(s.practice,0,6,p=>keys(p,['last','due','level'])&&valid(p.level,4)&&valid(p.last)&&valid(p.due))
  ensure(obj(s.sent))
  for(const [id,r] of Object.entries(s.sent)){
    ensure(Object.hasOwn(byId,id)&&earned(s,byId[id])&&keys(r,['at','label'])&&valid(r.at)&&typeof r.label==='string'&&r.label.length<=96)
  }
  return s
}
const DAY=86400000
export function change(source,event,now=Date.now(),edition=firstEdition){
  const s=structuredClone(source),{kind,index:i}=event
  if(kind==='page'){
    ensure(valid(i,5));s.page=i
  }else if(kind==='read'){
    ensure(valid(i,5)&&i>=1)
    if(!s.read[i]||event.listened)s.read[i]=event.listened?'listened':'self'
  }else if(kind==='say'){
    ensure(valid(i,4));s.spoken[i]=true
  }else if(kind==='game'){
    ensure(valid(i,6)&&typeof event.ok==='boolean')
    s.tries[i]=(s.tries[i]||0)+1
    const prior=s.practice[i]
    if(!event.ok){
      s.mistakes[i]=(s.mistakes[i]||0)+1
      s.review[i]=true
      s.practice[i]={last:now,due:now,level:0}
    }else{
      s.done[i]=true;delete s.review[i]
      const early=prior&&prior.level>0&&prior.due>now
      const level=early?prior.level:Math.min((prior?.level||0)+1,4)
      s.practice[i]={last:now,level,due:early?prior.due:now+[1,3,7,14][level-1]*DAY}
    }
  }else throw Error('未知学习操作')
  return check(s,edition)
}
export function recommend(s,now=Date.now()){
  const games=tasks.filter(t=>t.kind==='game')
  const fix=games.filter(t=>s.review[t.index]).sort((a,b)=>(s.mistakes[b.index]||0)-(s.mistakes[a.index]||0))[0]
  if(fix)return {...fix,why:'上次还想再试试'}
  const due=games.filter(t=>s.practice[t.index]?.due<=now).sort((a,b)=>s.practice[a.index].due-s.practice[b.index].due)[0]
  if(due)return {...due,why:'今天温习一下'}
  const order=['read1','game5','say0','read2','game3','read3','say1','say3','read4','game0','game4','game2','read5','game6','game1','say2','say4']
  const next=order.map(k=>byId[k]).find(t=>!earned(s,t))
  if(next)return {...next,why:'接下来试试'}
  const old=games.find(t=>!s.practice[t.index])
  return old?{...old,why:'回顾以前的练习'}:null
}
// Backups merge monotonically. Counts from copies are never added a second time.
export function mergeStudy(base,incoming,edition=firstEdition){
  check(base,edition);check(incoming,edition)
  const s=structuredClone(base)
  if(!Object.keys(s.tries).length&&!Object.keys(s.read).length&&!Object.keys(s.spoken).length&&s.page===1)s.page=incoming.page
  for(const k of ['read','done','spoken','sent'])s[k]={...incoming[k],...base[k]}
  for(let i=0;i<7;i++){
    const practice=incoming.practice[i],old=s.practice[i]
    const newer=practice?(!old||practice.last>old.last):!old&&(incoming.tries[i]||0)>(s.tries[i]||0)
    if(newer){
      if(practice)s.practice[i]={...practice}
      if(incoming.review[i])s.review[i]=true
      else delete s.review[i]
    }
    for(const field of ['tries','mistakes'])if(Object.hasOwn(incoming[field],i))
      s[field][i]=Math.max(s[field][i]||0,incoming[field][i])
  }
  return check(s,edition)
}
export function grant(s,bag,label,now=Date.now(),edition=firstEdition){
  check(s,edition)
  const eligible=pending(s),gift=amounts(eligible)
  const next=structuredClone(s),stock={...bag}
  for(const [k,n] of Object.entries(gift)){
    if(!valid(stock[k]+n,1e9))throw Error('背包已经满了，先用掉一点材料吧。')
    stock[k]+=n
  }
  for(const t of eligible)next.sent[t.id]={at:now,label}
  return {study:check(next,edition),bag:stock,gift,count:eligible.length}
}
