import {mountClub} from '../../world/club/app.js'
import {shelf} from '../web/bookshelf.js'
import {works,edition} from '../courses.mjs'
import {LocalStore} from './store.js'
import style from './offline.css'
import addon from 'offline:addon'

function block(id){
  return document.getElementById('book-'+edition(id).id)
}
async function book(id){
  const data=JSON.parse(block(id).textContent)
  if(data.books[0].id!==id||data.books[0].rev!==edition(id).revision)throw Error('课件不完整，请重新选择家庭课件。')
  return data
}
async function covers(){
  return Object.fromEntries(works.map(({id})=>{
    const el=block(id),start=Number(el.dataset.start)
    return [id,el.textContent.slice(start,start+Number(el.dataset.length))]
  }))
}
const view=shelf(covers)
view.style+=style+(addon.style||'')
const gateway=document.getElementById('gateway')
export const ready=mountClub({local:true,Store:LocalStore,book,shelf:view,...addon}).then(()=>{
  document.getElementById('campus').hidden=false
  gateway.remove()
}).catch(()=>{
  gateway.textContent='书屋未能打开。请保留存档，确认文件完整后用新版 Safari 或 Chrome 重试。'
  addon.recover?.(gateway)
})
