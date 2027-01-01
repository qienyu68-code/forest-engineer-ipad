import {icon,tile} from '../../world/src/icons.js'
import {glyph,esc} from '../../world/club/ui.js'
import {tasks,earned,pending} from '../../world/club/learning.js'
import {works} from '../courses.mjs'
import {adventures} from '../adventures.mjs'
import shelfStyle from './shelf.css'

export const count=s=>tasks.filter(t=>earned(s,t)).length
export const titleOf=(work,t)=>t.kind==='read'?adventures[work].scenes[t.index-1]:t.title
export function shelf(loadCovers){
  let covers={},list='',key='',loading
  async function fetchCovers(info){
    const now=info.library.filter(w=>w.ready).map(w=>w.id).join()
    if(list===now)return
    if(loading)return loading
    loading=loadCovers().then(result=>{covers=result;list=now;key=''}).finally(()=>{loading=null})
    return loading
  }
  function render(root,store){
    const {library}=store.info
    const {mission,work}=store
    const active=works.findIndex(e=>e.id===work),ready=library.filter(w=>w.ready)
    root.getElementById('main').classList.add('multi')
    const pane=root.getElementById('library')
    const values=library.map(b=>({...b,study:b.id===work?store.study:b.study}))
    const now=Date.now()
    const review=values.filter(b=>b.ready&&b.id!==work).find(b=>Object.keys(b.study.review).length||Object.values(b.study.practice).some(p=>p.due<=now))
    const updated=JSON.stringify([work,list,review?.id,values.map(w=>[w.ready,count(w.study),pending(w.study).length,Object.keys(w.study.review),w.study.page])])
    if(updated===key)return
    key=updated
    const hero=root.querySelector('.hero')
    hero.dataset.story=work
    hero.querySelector('h1').textContent=store.edition.title
    hero.querySelector('.tag').innerHTML=glyph('book')+' 绘本冒险　0'+(active+1)
    hero.querySelector('.welcome p').textContent=mission.tag
    const goal=root.querySelector('.goal')
    goal.querySelector('b').textContent=mission.en
    goal.querySelector('.primary').innerHTML=mission.action+icon('arrow')
    goal.querySelector('.plan-art').innerHTML=mission.icons.map(tile).join('')
    pane.hidden=ready.length<2
    if(pane.hidden)return
    const cards=values.map((b,i)=>{
      const n=count(b.study),due=pending(b.study).length,review=Object.keys(b.study.review).length
      const alt=due?due+' 项待领':review?review+' 项复习':n===17?'全书完成':n?n+' / 17':'开始阅读'
      const active=b.id===work
      return '<button class="volume" data-act="volume-'+b.id+'" aria-pressed="'+active+'" '+(!b.ready?'disabled':'')+'>'+
        '<div class="jacket">'+(covers[b.id]?'<div class="cover cover-'+b.id+'"><img alt="" src="data:image/jpeg;base64,'+covers[b.id]+'"></div>':glyph('book'))+
        (active?'<span>'+icon('check')+'</span>':'')+'</div><b>'+esc(b.title)+'</b>'+
        '<div class="stripe"><i style="width:'+n*100/17+'%"></i></div><small>'+(b.ready?alt:'待放入')+'</small></button>'
    }).join('')
    const total=values.reduce((n,w)=>n+count(w.study),0)
    pane.innerHTML='<div class="shelftop"><h2>我的书架</h2><span>'+ready.length+' 册　·　'+total+' / '+(works.length*17)+' 项</span>'+
       (review?'<button data-act="volume-'+review.id+'">复习 '+esc(review.title)+icon('arrow')+'</button>':'')+'</div><div class="volumes">'+cards+'</div>'
  }
  return {style:shelfStyle,fetchCovers,render}
}
