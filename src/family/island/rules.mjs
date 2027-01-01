// Word IDs survive edits to a picture, location or pronunciation.
export function catalog(source){
  const groups=[],by={},stages=[]
  for(const line of source.trim().split(/\r?\n/)){
    if(line.startsWith('#')){
      const [stage,title,symbol]=line.slice(1).split('|')
      if(!stages.includes(stage))stages.push(stage)
      groups.push({id:groups.length,stage:stages.indexOf(stage),title,symbol,words:[]})
    }else{
      const [key,zh,art,...sentence]=line.split(' '),group=groups.at(-1)
      if(!/^[a-z]+$/.test(key)||by[key]||!zh||!art||!sentence.length)throw Error('单词表需检查')
      group.words.push(key)
      by[key]={key,zh,art,example:sentence.join(' '),group:group.id}
    }
  }
  if(stages.length!==5||groups.length!==20||groups.some(g=>g.words.length!==5||!by[g.symbol]))throw Error('主题与词数不匹配')
  return {groups,by,stages,keys:Object.keys(by)}
}
export const dayNumber=(ms=Date.now())=>Math.floor((ms+28800000)/86400000)
export const dateTag=d=>new Date(d*86400000).toISOString().slice(0,10)
export const gap=[0,1,2,4,7,16]
export const gifts=[6,3,3,5,5,8]
export const bonus=level=>gifts[level]??3
export const skill=n=>['未学习','初步掌握','比较熟悉','比较熟悉','熟练掌握','熟练掌握','长期记忆'][Math.min(n,6)]
export const freshIsland=()=>({v:1,words:{},quests:{},books:{},bills:{}})
const check=ok=>{if(!ok)throw Error('单词记录或建造星账目不完整，原存档已保留。')}
const int=(n,lo=0,hi=1e8)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi
const map=x=>x&&Object.getPrototypeOf(x)===Object.prototype
const exact=(x,list)=>map(x)&&Object.keys(x).length===list.length&&list.every(k=>Object.hasOwn(x,k))
const same=(g,x)=>g.words.every(w=>x.words[w]?.level>0)
export const mastered=(a,g)=>same(g,a)
export const passed=(a,g)=>g.words.filter(k=>a.words[k]?.level).length
export function totals(a){
  let study=0,spent=0
  for(const e of Object.values(a.words)){
    for(let j=0;j<Math.min(6,e.level);j++)study+=gifts[j]
    if(e.level>6)study+=(e.level-6)*3
  }
  study+=Object.keys(a.books).length*3+Object.keys(a.quests).length*5
  for(const b of Object.values(a.bills))spent+=b[1]
  return {study,spent,balance:study-spent}
}
export function validateIsland(a,cat){
  check(exact(a,['v','words','quests','books','bills'])&&a.v===1&&[a.words,a.books,a.quests,a.bills].every(map))
  for(const [key,r] of Object.entries(a.words)){
    check(Object.hasOwn(cat.by,key)&&exact(r,['first','level','due','last','parts','mistakes','attempts','fix']))
    check(int(r.first,1,1e6)&&int(r.due,r.first,1e6)&&int(r.last,r.first,1e6)&&int(r.parts,0,2)&&int(r.level,0,10000))
    check(int(r.mistakes)&&int(r.attempts)&&r.attempts>=r.level*2+r.mistakes+(r.parts?1:0)&&typeof r.fix==='boolean')
  }
  for(const g of cat.groups){
    const first=a.words[g.words[0]]?.first
    check(g.words.every(w=>a.words[w]?.first===first))
  }
  for(const [id,d] of Object.entries(a.quests))check(int(+id,0,cat.groups.length-1)&&String(+id)===id&&same(cat.groups[id],a)&&int(d,1,1e6))
  for(const [key,d] of Object.entries(a.books))check(/^(school|morning|rider|haircut|teddy|library)\/[0-6]$/.test(key)&&int(d,1,1e6))
  for(const [client,b] of Object.entries(a.bills)){
    check(/^\d{1,10}(-\d{1,10}){3}$/.test(client)&&Array.isArray(b)&&b.length===2&&int(b[0])&&int(b[1],0,3*b[0]))
  }
  return a
}
export function plan(a,cat,d=dayNumber()){
  const first=g=>a.words[g.words[0]]?.first
  const today=cat.groups.find(g=>first(g)===d)
  const next=cat.groups.find(g=>!first(g))
  const due=cat.keys.filter(k=>{
    const e=a.words[k]
    return e&&e.due<=d&&(e.level||e.first!==d)
  }).sort((x,y)=>Number(a.words[y].fix)-Number(a.words[x].fix)||a.words[x].due-a.words[y].due)
  return {today,next,due,known:cat.keys.filter(k=>a.words[k]?.level).length}
}
export function startGroup(a,cat,id,d=dayNumber()){
  const g=cat.groups[id],today=plan(a,cat,d).today
  if(!g||today&&today!==g)throw Error('今天已有 5 个新词，其他主题可以先看看。')
  if(today)return
  if(a.words[g.words[0]])throw Error('这个主题学过啦，试试复习吧。')
  for(const key of g.words)a.words[key]={first:d,level:0,due:d,last:d,parts:0,mistakes:0,attempts:0,fix:false}
}
// One bit for a successful listen-and-find and one for sight recognition.
// A hint or a tap on a study card never calls this function.
export function answer(a,{word,part,right,level,day},d=dayNumber()){
  const e=a.words[word]
  if(!e||e.level!==level||e.due>d||day!==d||e.last>d)throw Error('学习进度变了，请回单词岛继续。')
  check((part===1||part===2)&&typeof right==='boolean')
  if(e.last!==d)e.parts=0
  if(e.parts&part)return 0
  e.last=d;e.attempts++
  if(!right){e.mistakes++;e.fix=true;return 0}
  e.parts|=part
  if(e.parts!==3)return 0
  const reward=bonus(e.level)
  e.parts=0;e.fix=false;e.level++;e.due=d+(gap[e.level]??30)
  return reward
}
export function winQuest(a,cat,id,d=dayNumber()){
  if(!same(cat.groups[id],a)||a.quests[id])return 0
  a.quests[id]=d
  return 5
}
export function mergeIsland(a,b,cat){
  validateIsland(b,cat)
  for(const [k,r] of Object.entries(b.words)){
    const old=a.words[k]
    if(!old){a.words[k]={...r};continue}
    const later=old.level===r.level?(r.last>old.last||r.last===old.last&&r.attempts>old.attempts):r.level>old.level
    const record=later?{...r}:old
    record.first=Math.min(old.first,r.first)
    record.mistakes=Math.max(old.mistakes,r.mistakes)
    record.attempts=Math.max(old.attempts,r.attempts,record.mistakes+record.level*2+(record.parts?1:0))
    a.words[k]=record
  }
  for(const field of ['books','quests'])a[field]={...b[field],...a[field]}
  // A counter per browser session. Importing a previous backup cannot rewind
  // spending. A later undo is represented by a newer revision of that counter.
  for(const [client,bill] of Object.entries(b.bills)){
    const old=a.bills[client]
    if(!old||bill[0]>old[0])a.bills[client]=[...bill]
    else if(bill[0]===old[0])check(bill[1]===old[1])
  }
  return validateIsland(a,cat)
}
// Prices use immutable terrain IDs. Even water and seeds cost stars.
const premium=new Set([22,23,37])
const special=new Set([8,9,11,12,13,14,15,17,18,19,20,24,26,27,28,29,30,31,32,33,34,38,39])
export const price=id=>premium.has(id)?3:special.has(id)?2:1
