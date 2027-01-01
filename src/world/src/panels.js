import {places,resources,materials,items} from './land.js'
import {recipes,deeds,pinTypes} from './simulation.js'
import {icon,tile} from './icons.js'
const get=id=>document.getElementById(id)
const safe=str=>String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const stock=s=>'<div class="baglist">'+Object.keys(resources).map(k=>'<span>'+resources[k]+'<b>'+s.bag[k]+'</b></span>').join('')+'</div>'
const order=(lead,en,zh,right,action='',cls='')=>{
  const tag=action?'button':'div'
  return '<'+tag+' class="orders '+cls+'" '+(action?'data-do="'+action+'"':'')+'>'+lead+'<span><strong>'+en+'</strong><small>'+zh+'</small></span>'+right+'</'+tag+'>'
}
const btn=(action,label,cls='')=>'<button data-do="'+action+'" class="'+cls+'">'+label+'</button>'
const tips=[
  '选木板，点地面或方块的侧面。',
  '从背包选小麦种子，再点一块草地或泥土。',
  '切到互动，点金黄的麦子。也可以点嫩芽帮它浇水。',
  '在草甸点小鸡，送它一份麦子。',
  '从背包里选星灯，给小路或房子装一盏灯。',
  '到草甸找邮差，点 Hi! 用鸡蛋换水晶。'
]
export function panels(lib,view,api){
  const panel=get('panel'),body=get('body'),message=get('message')
  let kind=null,busy=false,version=0
  const say=msg=>{message.textContent=msg;message.hidden=!msg}
  async function show(type,keep=false){
    const previous=body.scrollTop
    if(!panel.open){
      api.pause()
      panel.showModal()
    }
    kind=type
    const here=++version
    const w=lib.world,s=w.state
    say('')
    let title,content=''
    if(type==='map'){
      title='旅行地图 · Explore'
      const coords=({x,y,z})=>'X '+Math.floor(x)+'　Y '+Math.floor(y)+'　Z '+Math.floor(z)
      content='<div class="row">'+btn('pins',icon('pin')+'标记这里','primary')+'<small>'+coords(s.player)+'</small></div>'+
        (s.pins.length?'<h3>我的地点 · My places</h3>'+s.pins.map(({type,player},i)=>{
          const [zh,en,id]=pinTypes[type]
          return '<div class="flag">'+order(tile(id),zh+' · '+en,coords(player),icon('arrow'),'return:'+i)+
            btn('forget:'+i,'收旗')+'</div>'
        }).join(''):'')+
        '<h3>旅行点 · Explore</h3>'+
        places.map((p,i)=>order(tile([1,9,5,4,6][i]),p.title+' · '+p.en,p.desc,s.visits.includes(i)?'<b>去过</b>'+icon('arrow'):icon('arrow'),'visit:'+i)).join('')+
        '<p>还可以一直往远处走，按 H 回风车草甸。</p>'
    }else if(type==='pins'){
      title='插一面旗 · My places'
      content='<p>为这里选个名字。下次从地图点它，就会回到现在的位置。旗子只做标记，建筑由你来搭。</p>'+
        '<div class="grid pinlist">'+pinTypes.map(([zh,en,id],i)=>btn('pin:'+i,tile(id)+zh+'<small>'+en+'</small>')).join('')+
        '<div class="row">'+btn('map','返回地图')+'</div>'
    }else if(type==='bag'){
      title='材料背包 · Backpack'
      const free=s.mode==='free'
      content=(w.wallet?'<h3>★ '+w.wallet.balance+' 颗建造星</h3>'+stock(s)+'<p>每放一块用 1–3 颗星和一份对应材料。清水只用星。撤销放置会返还星，拆除只收集材料。</p>':
        '<div class="modes">'+btn('free','自由建造',free?'active':'')+btn('gather','采集建造',free?'':'active')+'</div>'+
        stock(s)+'<p>'+(free?'材料无限，拆下的材料仍会收进背包。':'每块消耗一份对应的材料，清水免费。拆除可收集材料。')+'</p>')+
        '<div class="grid">'+items.map(i=>{
          const m=materials[i]
          const cost=w.wallet?w.wallet.price(i)+' ★ '+(resources[m.cost]||''):!free?resources[m.cost]||'免费':''
          return btn('pick:'+i,tile(i)+m.zh+'<small>'+m.en+'</small>'+(cost?'<small>'+cost+'</small>':''),i===s.selected?'picked':'')
        }).join('')+'</div>'
    }else if(type==='quest'){
      title='探索卡片 · Try it!'
      content='<p>想试哪张就试哪张，也可以只管搭建。完成后，星星会亮起来。</p>'+deeds.map(([key,en,zh],i)=>{
        const ok=s.achievements.includes(key)
        return order('<div class="num">'+(ok?icon('check'):i+1)+'</div>',en+'　'+zh,tips[i],ok?icon('star'):'','',''+(ok?'done':''))
      }).join('')
    }else if(type==='post'){
      title='企鹅邮局 · Let’s trade!'
      content='<p>What do you need?　选一种你需要的材料吧。</p>'+stock(s)+recipes.map((r,i)=>
        order(tile([22,20,7,3][i]),r.en,resources[r.give]+' × '+r.count+'　→　'+resources[r.get]+' × '+r.amount,
          '<b>'+(s.bag[r.give]>=r.count?'交换':'还缺'+resources[r.give])+'</b>','trade:'+i)).join('')
    }else if(type==='hen'){
      title='咕咕鸡 · Feed me!'
      content='<p>Can I have some wheat?　能分我一份麦子吗？</p>'+stock(s)+
        '<p>现在有 '+s.hens+' 只鸡。每喂一份麦子，收一枚鸡蛋。'+(s.hens<8?'喂两次会孵出一只小鸡，最多养 8 只。':'鸡舍住满啦，还是可以继续收鸡蛋。')+'</p>'+
        '<div class="row">'+btn('feed','Here you are!　喂麦子','secondary')+btn('harvest','我要去收麦子')+'</div>'
    }else if(type==='save'&&lib.server){
      title='家庭存档'
      await lib.flush()
      const left=Math.max(0,Math.ceil((lib.remaining-lib.duration+lib.until-Date.now())/60000))
      content='<p>'+(lib.unconfirmed?'等待网络恢复。请保留本机草稿。':'已同步到家庭服务器。')+'</p><h3>'+safe(lib.baseName)+'</h3><p>今天还可以建造约 '+left+' 分钟。换设备前点「回书屋」，家长可在存档中心备份。</p>'
    }else if(type==='save'){
      get('title').textContent='世界存档 · Save'
      body.textContent='正在读取本机存档…'
      let rows=[]
      try{rows=await lib.rows()}catch{say('暂时读不到存档，仍可导出备份。')}
      if(here!==version)return
      title=get('title').textContent
      content=(lib.autoSave?'<p>自动保存在这个浏览器里。更换设备、移动游戏文件或清理浏览数据前，请先导出备份。导入时会新建一个世界。</p>':
        '<p class="warn">'+safe(lib.warning)+' 下面的临时世界只在本次打开时保留。</p>')+
        (api.backup?'<p>联动备份包含学习进度、领取记录和当前世界。恢复时回书屋，点「存档」。</p>':'')+
        '<div class="row">'+(api.backup?btn('backup','导出联动备份','primary'):'')+btn('export',icon('export')+(api.backup?'仅导出世界':'导出备份'),api.backup?'':'primary')+btn('import',icon('import')+(api.backup?'导入世界':'导入备份'))+
        btn('copy','复制当前世界')+btn('new',icon('plus')+'新世界')+'</div><h3>'+(lib.autoSave?'本机世界':'本次临时世界')+'</h3>'+
        rows.map(r=>order(tile(1),safe(r.label),new Date(r.time).toLocaleString('zh-CN')+' · '+(w.wallet?'建造星模式':r.state?.mode==='gather'?'采集建造':'自由建造'),
        '<b>'+(r.here?'正在玩':'进入')+'</b>',r.here?'':'switch:'+encodeURIComponent(r.slot),r.here?'here':'')).join('')
    }else{
      title='芽芽湾 · Sprout Bay'
      content='<p>欢迎来盖房子！先选一块木板，点地面，再点木板上面，就能一层层搭高。</p>'+
        '<dl class="helpdesk">'+[
          ['走一走','用摇杆、方向键或 WASD。点跳跃或按空格。按 H 回家。'],
          ['看一看','拖动画面转视角，双指捏合或滚轮缩放。按 C 还原视角。'],
          ['搭建','点背包或按 E 换材料。按 1–7 快选，点方块的面来搭建。'],
          ['拆除','点铲子再点方块，或用鼠标右键。弯箭头可撤销、重做最近的搭拆。'],
          ['互动','用小手点种子浇水、点麦穗收获、点方块看英文。找小鸡喂食，找邮差换材料。'],
          ['飞行','点羽毛或按 F。按住上升或空格键飞高，按住下降或 Shift 键飞低。'],
          ['旅行','点左上角或按 M 去五个地方。卡住时可以从地图回家。'],
          ['存档',lib.server?'家庭服务器自动保存，换设备前记得回书屋。':'点右上角的磁盘导出备份。重开后可导入成独立副本。']
        ].map(([a,b])=>'<dt>'+a+'</dt><dd>'+b+'</dd>').join('')+
        '</dl><h3>画面与操作</h3><div class="row">'+btn('quality',view.low?'切换到高清画面':'切换到流畅画面')+
        btn('reset','还原视角')+btn('home','回风车草甸')+'</div>'
    }
    get('title').textContent=title
    body.innerHTML=content
    body.scrollTop=keep?previous:0
  }
  function close(){
    if(!busy&&panel.open){panel.close();api.resume();version++}
  }
  async function swap(action){
    busy=true
    get('close').disabled=true
    let ready=false
    try{
      const world=await action()
      api.replace(world)
      ready=true
    }catch(e){say(e.name==='Error'?e.message:'存档未能打开，原世界仍在，请先导出备份。')}
    finally{busy=false;get('close').disabled=false}
    if(ready){close();api.notify('已经进入另一个世界')}
  }
  async function run(cmd,n){
    if(busy)return
    const w=lib.world
    if(cmd==='pins'||cmd==='map')await show(cmd)
    else if(cmd==='pin'){
      const result=w.pin(+n)
      if(!result.error){await show('map');api.chime(true)}
      say(result.message||result.error)
    }else if(cmd==='forget'){
      const pin=w.state.pins[n]
      body.innerHTML='<p>收起「'+pinTypes[pin.type][0]+'」的地图标记？这里的建筑都会保留。</p>'+
        '<div class="row">'+btn('map','留着','primary')+btn('unpin:'+n,'收起标记')+'</div>'
      say('')
    }else if(cmd==='unpin'){
      w.unpin(+n);await show('map')
    }else if(cmd==='backup'){
      busy=true
      try{await api.backup();say('请在下载列表中确认联动备份已保存。')}
      catch(e){say(e.message)}
      finally{busy=false}
    }else if(cmd==='export'){
      try{lib.exportFile();say('请在浏览器下载列表里确认备份已保存。')}catch(e){say(e.message)}
    }else if(cmd==='import')get('upload').click()
    else if(cmd==='copy'||cmd==='new')await swap(()=>lib.create(cmd))
    else if(cmd==='switch')await swap(()=>lib.switchTo(decodeURIComponent(n)))
    else if(cmd==='free'||cmd==='gather'){
      if(w.wallet)return
      w.state.mode=cmd;w.onChange(true);await show('bag',true)
    }else if(cmd==='trade'||cmd==='feed'){
      const result=cmd==='trade'?w.trade(+n):w.feed()
      if(!result.error)api.chime(true)
      await show(kind,true)
      say(result.error||result.message)
    }else{
      close()
      if(cmd==='visit')api.travel(+n)
      else if(cmd==='return')api.travel(+n,true)
      else if(cmd==='pick')api.pick(+n)
      else if(cmd==='harvest')api.command('use')
      else if(cmd==='quality'){
        view.quality(!view.low);api.notify(view.low?'流畅画面':'高清画面')
      }else api.command(cmd)
    }
  }
  get('upload').onchange=e=>{
    const file=e.target.files[0];e.target.value=''
    if(file&&!busy)swap(()=>lib.create('import',file))
  }
  body.onclick=e=>{
    const code=e.target.closest('button')?.dataset.do
    if(code)run(...code.split(':'))
  }
  get('close').onclick=close
  panel.oncancel=e=>{e.preventDefault();close()}
  panel.onclick=e=>{
    if(e.target!==panel)return
    const r=panel.getBoundingClientRect()
    if(e.clientX<r.x||e.clientX>r.right||e.clientY<r.y||e.clientY>r.bottom)close()
  }
  return {show,close}
}
