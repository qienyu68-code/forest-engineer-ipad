import {icon,tile} from '../src/icons.js'
import {resources} from '../src/land.js'
import {amounts,earned,pending,recommend,tasks} from './learning.js'
import {school as art} from 'device:course'

export const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const symbols={
  book:'<path d="M3 5c3-1 6-.4 9 1.6V21c-3-2-6-2.6-9-1.6ZM21 5c-3-1-6-.4-9 1.6V21c3-2 6-2.6 9-1.6Z"/>',
  game:'<path d="M8 6h8a5 5 0 0 1 5 4l1 7q-1 4-4 2l-3-3H9l-3 3q-3 2-4-2l1-7a5 5 0 0 1 5-4ZM6 11h4M8 9v4m7-1h.1M18 10h.1"/>',
  sound:'<path d="M3 14V11a9 9 0 0 1 18 0v3m-18 0h4v7H5q-2 0-2-2zm18 0h-4v7h2q2 0 2-2z"/>',
  talk:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-4 0h8"/>',
  home:'<path d="m2 11 10-9 10 9m-17-2v11h5v-6h4v6h5V9"/>',
  cube:'<path d="m3 7 9-5 9 5v10l-9 5-9-5Zm0 0 9 5 9-5M12 12v10"/>',
  box:'<path d="M3 8h18v4H3zm2 4v9h14v-9M12 8v13m0-13q-9 0-7-4t7 4q9 0 7-4t-7 4Z"/>',
  folder:'<path d="M2 19V6a2 2 0 0 1 2-2h6l3 3h7q2 0 2 2v10q0 2-2 2H4q-2 0-2-2ZM3 11h18"/>'
}
export const glyph=key=>symbols[key]?'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+symbols[key]+'</svg>':icon(key)
const logo='<svg width="49" height="48" viewBox="0 0 52 50" aria-hidden="true"><path d="M5 5v29l21 13 21-13V5L35 13H17Z" fill="#ff974b"/><path fill="#a35436" d="M5 4v8l9-2zm42 0v8l-9-2Z"/><path fill="#ffe3ba" d="M5 25h8l13 6 13-6h8v10L26 47 5 35Z"/><path fill="#263e43" d="M12 18h5v6h-5zm23 0h5v6h-5zM22 26h8v5h-8z"/><path d="m4 31 22 7 22-7v11l-22 7-22-7Z" fill="#21977e"/><path d="m26 38 22-7v11l-22 7Z" fill="#147563"/><path d="m5 31 21 7 21-7" stroke="#fff" stroke-width="2" fill="none"/></svg>'
const resourceIcon={wood:10,stone:3,crystal:22,seed:20}
export const loot=(gift,plus=true)=>Object.entries(gift).map(([name,n])=>'<span class="loot">'+tile(resourceIcon[name])+resources[name]+' <b>'+(plus?'+':'')+n+'</b></span>').join('')
export const totals=list=>loot(amounts(list))
const modes=['home','read','game','say']
export const top=()=>`<div class="topbar"><div class="wrap bar">
<button class="logo" data-act="home">${logo}<span>芽芽湾<small>SPROUT BAY</small></span></button>
<nav>${['我的书屋','读绘本','玩一玩','开口说'].map((s,i)=>'<button data-act="'+modes[i]+'">'+glyph(['home','book','game','talk'][i])+s+'</button>').join('')}</nav>
<div class="utilities"><button data-act="progress" title="查看学习和领取记录">${icon('star')}<span id="recordCount"></span></button><button data-act="manage" title="存档、备份和导入">${icon('save')}存档</button></div>
</div></div>`
export const header=()=>`<div class="hero">
  <div class="sky" aria-hidden="true"><div class="cloud"></div><div class="cloud two"></div><div class="cloud three"></div></div>
  <img class="school" alt="小狐狸站在方块学校门口招手" src="${art}">
  <div class="welcome">
    <div class="tag">${glyph('book')} 绘本冒险　01</div>
    <h1>当前绘本</h1>
    <p>跟小狐狸一起读故事，练英语。</p>
    <div class="buttons"><button class="primary" id="begin" data-act="begin"></button><button data-act="world" class="white">${glyph('cube')}进芽芽湾</button></div>
  </div>
</div>`
const cardArt=[
  '<svg viewBox="0 0 84 78"><path fill="#286643" d="m6 17 30-6 33-3 9 48-33 13L9 63Z"/><path fill="#47b590" d="M3 13 39 18 71 5 78 53 45 66 8 59Z"/><path fill="#fffcde" d="m9 11 17-2q6 0 13 6 13-11 27-11l7 44Q55 49 45 60 32 52 15 55Z"/><path fill="#e4deb4" d="m39 15 6 45Q32 52 15 55L9 11q17-6 30 4Z"/><path fill="#ee9e46" d="M50 9v21l6-5 5 3-2-22Z"/><path d="m18 26 13 2m-12 6 13 2m-12 6 11 2" stroke="#b69256" stroke-width="3" stroke-linecap="round"/></svg>',
  '<svg viewBox="0 0 84 78"><g transform="rotate(-12 42 40)"><rect x="9" y="11" width="42" height="52" rx="6" fill="#32649e"/><rect x="9" y="7" width="42" height="51" rx="6" fill="#72b0f7"/><path d="M18 16h16v8H18zm0 13h22v6H18Z" fill="#e3f5ff"/></g><g transform="rotate(10 50 42)"><rect x="29" y="13" width="44" height="54" rx="6" fill="#ce7f30"/><rect x="29" y="10" width="44" height="53" rx="6" fill="#ffcd5d"/><path d="m51 18 6 11 12 2-9 9 2 13-11-6-11 6 2-13-9-9 12-2Z" fill="#fff9d8"/></g></svg>',
  '<svg viewBox="0 0 84 78"><g transform="rotate(14 42 38)"><path fill="none" d="M42 50v15m-13 2h26M16 28a26 26 0 1 0 52 0" stroke="#495285" stroke-width="7" stroke-linecap="round"/><rect x="25" y="3" width="34" height="42" rx="15" fill="#8660be"/><rect x="25" y="2" width="28" height="40" rx="14" fill="#b189df"/><path d="M26 14h9m-10 8h11m-9 8h8" stroke="#7449a2" stroke-width="3" stroke-linecap="round"/></g></svg>'
]
export function taskCards(s,suggestion=recommend(s),title=t=>t.title){
  return ['read','game','say'].map((kind,i)=>{
    const set=tasks.filter(t=>t.kind===kind),n=set.filter(t=>earned(s,t)).length
    const focus=suggestion?.kind===kind?suggestion:set.find(t=>!earned(s,t))
    return `<button data-act="${focus?.id||kind}" class="task ${kind}">
      <span class="illustration">${cardArt[i]}</span>
      <span class="task-title"><b>${['读绘本','玩一玩','开口说'][i]}</b><span>${n} / ${set.length}</span></span>
      <span class="barline"><i style="width:${n/set.length*100}%"></i></span>
      <small>${focus?(focus.why?.includes('再试')||focus.why?.includes('温习')?'再练 · ':'')+esc(title(focus)):'已完成 · 再来一次'}</small>
      <span class="prize">${loot(i===1?{crystal:1}:set[0].gift)}${glyph('arrow')}</span>
    </button>`
  }).join('')
}
export function board(store){
  const s=store.study,news=pending(s),bag=store.lib.world.state.bag
  return `<div class="head"><h2>建造背包</h2><button data-act="manage">${esc(store.label)} ${glyph('down')}</button></div>
  <section class="box">
    <div class="stock">${loot({wood:bag.wood,crystal:bag.crystal,seed:bag.seed,stone:bag.stone},false)}</div>
    <div class="shipment">${news.length?'<div class="tiny">待领取</div><div>'+totals(news)+'</div>':'<p>'+(Object.keys(s.sent).length?'材料已入包，复习也不扣材料。':'听读一幅，拿到建造用的木材。')+'</p>'}</div>
    <button class="gold wide" data-act="send" ${news.length?'':'disabled'}>${glyph('box')} ${news.length?'领取 '+news.length+' 份材料':'暂无待领材料'}</button>
  </section>`
}
export const depth=()=>`<div class="hero-footer">
 <button data-act="build" class="goal"><span class="plan-art">${tile(10)}${tile(23)}${tile(19)}</span>
 <span><small>芽芽湾建造任务</small><b>一起建造</b><em id="missionHint"></em></span>
 <span class="primary">搭校门 ${glyph('arrow')}</span></button>
</div>`
