'use strict';
const club=typeof schoolBridge==='undefined'?null:schoolBridge;
const mission=club?.mission;
const scope=club?.root||document;
const $=s=>scope.querySelector(s);
const {books,previews}=club?.data||JSON.parse($('#payload').textContent);
if(!club)$('#payload').remove();
const paths={
 book:'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
 game:'M7 6H17Q20 6 21 11L22 17Q22 21 18 19L15 16H9L6 19Q2 21 2 17L3 11Q4 6 7 6ZM6 11H10M8 9V13M16 10H16.1M18 12H18.1',
 mic:'M9 5A3 3 0 0 1 15 5V11A3 3 0 0 1 9 11ZM5 10V11A7 7 0 0 0 19 11V10M12 18V22M9 22H15',
 shelf:'M3 4V20H7V4ZM9 4V20H13V4ZM15 6L18 20L22 19L19 5Z',
 star:'M12 2L15 8L22 9L17 14L18 21L12 18L6 21L7 14L2 9L9 8Z',
 play:'M7 4L20 12L7 20Z',pause:'M6 5H9V19H6ZM15 5H18V19H15Z',
 sound:'M3 9H7L12 5V19L7 15H3ZM16 8Q20 12 16 16M19 5Q25 12 19 19',
 prev:'M15 5L8 12L15 19',next:'M9 5L16 12L9 19',
 zoom:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
 repeat:'M17 2L21 6L17 10M21 6H8Q3 6 3 11M7 22L3 18L7 14M3 18H16Q21 18 21 13',
 check:'M4 12L10 18L21 6',start:'M5 5V19M10 5L21 12L10 19Z'
};
function icon(key,size=20){
 return '<svg aria-hidden="true" viewBox="0 0 24 24" width="'+size+'" height="'+size+'" stroke="currentColor" fill="'+(['play','pause','star'].includes(key)?'currentColor':'none')+'" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="'+paths[key]+'"/></svg>'
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pic=(i,b=book)=>'data:image/jpeg;base64,'+b.images[i];
const cardPic=i=>'data:image/jpeg;base64,'+book.cards[i];
const clock=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');
const key='story.club.family.v1';
let memory={v:1,books:{}},persistent=true;
if(club)memory.books[books[0].rev]=club.get();
else try{const saved=JSON.parse(localStorage.getItem(key));if(saved?.v===1&&saved.books)memory=saved}catch{persistent=false}
let book,course,t,sections,clips,progress,spread,mode=0,view=0,speed=1,loop=false;
let ctx,buffer,node,serial=0,running=false,offset=0,startPoint=0,limit=0,when=0,follow=false;
let record=null,stream=null,voiceURL=null,micToken=0,recTimer;
const dialog=$('dialog'),main=$('#content');
const along=club?.readAlong?.({
 scope,book:()=>book,page:()=>spread,stop:()=>halt(),
 play:(a,b,done)=>play(a,b,true,a,done,true),
 heard:(a,b)=>club.played(a,b)
});
function save(){
 memory.last=book.id;progress.page=spread;
 if(club)club.update(mode,spread,round,voiceTask);
 else try{if(persistent)localStorage.setItem(key,JSON.stringify(memory))}catch{persistent=false}
 $('#memory').textContent=club?club.storage():persistent?'进度保存在本机浏览器':'当前仅保留本次进度';
 $('#report').innerHTML=icon('star')+' 我的进度 · '+Object.keys(progress.done).length+'/7'
}
function info(msg=''){$('#error').hidden=!msg;$('#error').textContent=msg}
function mark(id,ok){
 if(ok)progress.done[id]=true;
 progress.tries[id]=(progress.tries[id]||0)+1;
 if(!ok){progress.review[id]=true;progress.mistakes[id]=(progress.mistakes[id]||0)+1}
 else delete progress.review[id];
 club?.event({kind:"game",index:id,ok});
 save()
}
function choose(id){
 cleanup();book=books.find(b=>b.id===id)||books[0];course=book.course;t=book.track;sections=t.sections;
 clips=Object.fromEntries(t.lines.map(r=>[r.id,r]));buffer=null;loop=false;view=0;
 progress=memory.books[book.rev]??={done:{},review:{},mistakes:{},tries:{},spoken:{},page:1};
 spread=sections[progress.page]?progress.page:1;round=0;voiceTask=0;
 $('#book').textContent=course.title;$('#eyebrow').textContent='STAGE 1　 /　 STORY '+String(books.indexOf(book)+1).padStart(2,'0');
 document.title=course.title+' · 芽芽湾英语书屋';tab(0)
}
function popup(html,wide=false){
 halt();discardVoice();
 if($('#voice')){$('#voice').hidden=true;$('#record').disabled=false;$('#record').textContent='录给自己听';$('#consent').hidden=true;$('#recordHint').textContent='录音只在本次练习中保留。'}dialog.classList.toggle('wide',wide);$('#modal').innerHTML=html;dialog.showModal();dialog.scrollTop=0
}
$('#close').onclick=()=>dialog.close();
$('#shelf').innerHTML=icon('shelf')+(mission?' 本书学习卡':' 六册学习卡');
function guide(){
 if(mission){
   popup('');
   lesson({course,clips:Object.fromEntries(t.lines.map(l=>[l.id,l.text])),
     print:Object.fromEntries(t.mapping.map(m=>[m.scan_id,m.printed]))});
   $('#back').remove();
   return
 }
 popup('<h2>六册学习卡</h2><div class="bookgrid">'+previews.map((v,i)=>'<button data-open="'+i+'"><img src="data:image/jpeg;base64,'+v.cover+'" alt="">'+esc(v.course.title)+'</button>').join('')+'</div><p class="hint">选一本看词句、练习和答案。互动伴读目前开放 当前绘本。</p>');
 dialog.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>lesson(previews[+b.dataset.open]))
}
function lesson(v){
 const c=v.course;
 const pairs=a=>a.map(([en,zh])=>'<div><b>'+esc(en)+'</b>　'+esc(zh)+'</div>').join('');
 $('#modal').innerHTML='<button id="back" class="blue">‹ 六册学习卡</button><div class="status"><h2>'+esc(c.title)+'</h2><p>'+esc(c.summary)+'</p><div class="flow">'+c.tags.map(tag=>'<span class="pill">'+esc(tag)+'</span>').join('')+'</div><p>'+esc(c.goals.join(' '))+'</p><article><h3>重点词 · 原声例句</h3>'+c.focus.map(f=>'<div><b>'+esc(f.en)+'</b>　'+esc(f.zh)+'<br><small>'+esc(v.clips[f.context])+'</small></div>').join('')+'</article><article><h3>常用短语和句型</h3>'+pairs(c.phrases)+pairs(c.patterns)+'</article><h3>理解练习</h3>'+
 c.questions.map(q=>'<article><b>'+(q.skill==='listening'?'听力':'阅读')+'　'+esc(q.question)+'</b><div>'+q.choices.map(esc).join('　/　')+'</div><details><summary>看依据和答案</summary>'+esc((q.skill==='listening'?v.clips:v.print)[q.evidence])+'<br><strong>'+esc(q.choices[q.answer])+'</strong>　'+esc(q.explanation)+'</details></article>').join('')+
 '<article><h3>跟读与角色扮演</h3>'+c.echo.map(id=>'<p>'+esc(v.clips[id])+'</p>').join('')+'<p>'+esc(c.role.prompt)+'</p><p>'+esc(v.clips[c.role.cue])+' → '+esc(c.role.example)+'</p></article><article><h3>复述线索</h3>'+c.retell.map(esc).join('<br>')+'</article></div>';
 $('#back').onclick=guide;dialog.scrollTop=0
}
$('#shelf').onclick=guide;
$('#report').onclick=()=>{
 popup('<h2>我的进度</h2><div class="status">'+books.map(b=>{
 const p=memory.books[b.rev],miss=p?Object.keys(p.review):[];
 return '<article><div class="pair"><h3>'+esc(b.course.title)+'</h3><span>游戏 '+Object.keys(p?.done||{}).length+' / 7</span></div><p>'+esc(b.course.goals.join(' '))+'</p><small>开口练习自评 '+Object.keys(p?.spoken||{}).length+' / 5　·　待复习 '+miss.length+' 项</small>'+(miss.length?'<button class="blue" data-retry="'+b.id+'">再试第一项</button>':'')+'</article>'
 }).join('')+'<small>'+esc(club?.storage()||'进度只在当前浏览器保存。')+' 答对后会从待复习中移除。开口由自己确认。</small></div>');
 dialog.querySelectorAll('[data-retry]').forEach(b=>b.onclick=()=>{
 dialog.close();choose(b.dataset.retry);round=Number(Object.keys(progress.review)[0]);tab(1)
 })
};
function tab(i){
 cleanup();info();mode=i;
 $('#tabs').innerHTML=['读绘本','玩一玩','开口说'].map((s,j)=>'<button aria-pressed="'+(i===j)+'" class="'+(i===j?'on':'')+'">'+icon(['book','game','mic'][j]) +s+'</button>').join('');
 [...$('#tabs').children].forEach((b,j)=>b.onclick=()=>tab(j));
 if(i===0)reader();else if(i===1)game();else speak();
 save()
}
function cleanup(){halt();discardVoice()}
// Native media time stretching keeps speech pitch stable at slower speeds.
// Bound the WAV itself to the current selection so a busy UI cannot overrun a line.
function stretched(audio,a,b){
 const rate=audio.sampleRate,channels=audio.numberOfChannels;
 const left=Math.round(a*rate/1000),right=Math.min(audio.length,Math.round(b*rate/1000));
 const count=Math.max(1,right-left),size=2*channels*count;
 const raw=new ArrayBuffer(44+size),dv=new DataView(raw);
 const str=(at,s)=>{for(let i=0;i<s.length;i++)dv.setUint8(at+i,s.charCodeAt(i))};
 const u32=(p,x)=>dv.setUint32(p,x,true),u16=(p,x)=>dv.setUint16(p,x,true);
 str(0,'RIFF');u32(4,36+size);str(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,channels);u32(24,rate);
 u32(28,rate*2*channels);u16(32,2*channels);u16(34,16);str(36,'data');u32(40,size);
 for(let c=0;c<channels;c++){
   const data=audio.getChannelData(c);
   for(let k=left;k<right;k++)
     dv.setInt16(44+2*((k-left)*channels+c),Math.max(-32767,Math.min(32767,Math.round(data[k]*29490))),true)
 }
 const el=new Audio(URL.createObjectURL(new Blob([raw],{type:'audio/wav'})));
 el.preservesPitch=true;el.playbackRate=speed;return el
}
function freeNode(){
 if(!node)return;node.onended=null;
 if(node instanceof HTMLAudioElement){node.pause();URL.revokeObjectURL(node.src);node.removeAttribute('src')}
 else{node.stop();node.disconnect()}
 node=null
}
function position(){
 if(!running)return offset;
 const elapsed=node instanceof HTMLAudioElement?node.currentTime:Math.max(0,ctx.currentTime-when);
 return Math.min(limit,offset+elapsed*1000)
}
function iconState(){
 if($('#toggle')){
 $('#toggle').innerHTML=icon(running?'pause':'play',25);
 $('#toggle').setAttribute('aria-label',running?'暂停':'播放')
 }
}
function halt(practice=false){
 along?.halt(practice===true);
 if(running){if(follow&&mode===0)club?.played(offset,position());offset=position()}running=false;serial++;
 freeNode();
 iconState()
}
async function play(a,b,sync=false,from=a,finished,practice=false){
 halt(practice);info();stopMic();
 const token=serial;
 try{
 ctx??=new AudioContext();
 await ctx.resume();if(serial!==token)return;
 buffer??=ctx.decodeAudioData(Uint8Array.from(atob(book.src),x=>x.charCodeAt(0)).buffer);
 const audio=await buffer;if(serial!==token)return;
 startPoint=a;offset=from>=b?a:from;limit=b;follow=sync;
 if(speed===1){
    node=ctx.createBufferSource();node.buffer=audio;node.connect(ctx.destination)
 }else node=stretched(audio,offset,b);
 node.onended=()=>{
  if(token!==serial)return;
  if(sync&&mode===0)club?.played(offset,b);
  running=false;freeNode();iconState();
  if(practice){paint(b-1);finished();return}
  along?.clear();
  finished?.();
  if(sync&&loop){play(a,b,true);return}
  offset=a;
  if(sync){if(b===t.audio.duration_ms&&a<sections[5].start_ms){offset=sections[5].start_ms;startPoint=offset}paint(offset)}
 };
 when=ctx.currentTime;running=true;
 if(node instanceof HTMLAudioElement){await node.play();if(token!==serial)return}
 else node.start(0,offset/1000,(b-offset)/1000);
 iconState();
 const tick=()=>{
  if(serial!==token||!running)return;
  if(sync){club?.played(offset,position());paint(Math.min(b-1,position()))}
  else if(along&&mode===2)along.quote(position());
  requestAnimationFrame(tick)
 };tick()
 }catch(e){if(serial===token){halt();info('这次没有播出声音。请确认音量，并在 Safari 中重新轻点播放。')}}
}
function say(id,sync=false){const line=clips[id];play(line.start_ms,line.end_ms,sync)}
const backpack='<svg viewBox="0 0 164 124" aria-hidden="true"><g stroke="#2a4265" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M61 27C61 2 100 2 100 27" fill="none"/><path d="M44 54Q18 69 34 99Q39 102 49 99L55 67M116 52Q145 68 132 98L114 99" fill="#ed784a"/><path d="M44 55Q43 22 80 22Q119 22 120 55L124 97Q125 111 111 111H51Q37 110 39 97Z" fill="#fb914d"/><path d="M54 49Q80 13 109 49" fill="none"/><path d="M47 78Q46 70 56 70H106Q115 70 116 78V99Q116 104 108 104H54Q47 104 47 97Z" fill="#56c3b1"/><path d="M48 82H115M61 82V88" fill="none"/><path d="M81 41L86 49L96 50L88 58L91 67L81 62L72 67L74 57L67 51L77 49Z" fill="#ffdd63" stroke-width="2.5"/></g><g stroke="#d3872e" stroke-width="3" fill="none" stroke-linecap="round"><path d="M19 30V44M12 37H26M143 42V56M136 49H150M127 16L121 24M133 26L141 22M22 68L13 63"/></g></svg>';
function reader(){
 main.innerHTML='<div class="grid"><section class="panel imagePane"><button class="scene" aria-label="放大书页"><img id="art" alt=""><span class="thought">' +backpack+ '<b>看图想一想</b><strong id="ask"></strong></span><span class="zoom">'+icon('zoom',18)+'</span></button><div class="caption" lang="en" id="sub"></div><div class="timeline row"><span id="time"></span><input id="scrub" type="range" step="1" min="0" max="'+t.audio.duration_ms+'" aria-label="朗读位置"><span>'+clock(t.audio.duration_ms)+'</span></div><div class="controls"><button class="blue" id="full">'+icon('start',16)+'整本</button><button class="blue" id="story">正文</button><button class="step" id="prev" aria-label="上一幅">'+icon('prev')+'</button><button class="yellow play" id="toggle"></button><button class="step" id="next" aria-label="下一幅">'+icon('next')+'</button><select id="rate" aria-label="朗读速度">'+[.65,.8,1,1.15,1.3].map(r=>'<option value="'+r+'" '+(speed===r?'selected':'')+'>'+r+'×</option>').join('')+'</select><button id="repeat">'+icon('repeat',17)+'循环</button><button class="blue" id="thispage">本页</button></div></section><aside class="panel textPane" id="text"></aside></div><div class="film">'+sections.map((s,i)=>'<button><img alt="" src="'+pic(i)+'">'+esc(s.label)+'</button>').join('')+'</div>';
 $('.scene').onclick=()=>popup('<img class="large" alt="放大书页" src="'+pic(spread)+'">',true);
 [...$('.film').children].forEach((b,i)=>b.onclick=()=>jump(i));
 $('#prev').onclick=()=>jump(spread-1);$('#next').onclick=()=>jump(spread+1);
 $('#toggle').onclick=()=>running?halt():play(startPoint,limit,true,offset);
 $('#story').onclick=()=>play(t.story_start_ms,t.audio.duration_ms,true);
 $('#full').onclick=()=>play(0,t.audio.duration_ms,true);
 $('#thispage').onclick=()=>play(sections[spread].start_ms,sections[spread].end_ms,true);
 const loopState=()=>{$('#repeat').className=loop?'on':'soft';$('#repeat').setAttribute('aria-pressed',String(loop))};
 loopState();$('#repeat').onclick=()=>{loop=!loop;loopState()};
 $('#rate').onchange=e=>{
 const was=running;halt();speed=+e.target.value;
 if(was)play(startPoint,limit,true,offset)
 };
 let resume=false;
 $('#scrub').oninput=e=>{
 resume=resume||running;halt();offset=startPoint=Math.min(+e.target.value,t.audio.duration_ms-1);limit=t.audio.duration_ms;paint(offset)
 };
 $('#scrub').onchange=()=>{if(resume)play(startPoint,limit,true);resume=false};
 along?.install();
 jump(spread)
}
function jump(i){
 halt();spread=i;const s=sections[i];
 offset=startPoint=i===0?0:i===1?t.story_start_ms:s.start_ms;
 limit=t.audio.duration_ms;follow=true;
 show();paint(offset);iconState()
}
function show(){
 const s=sections[spread],f=course.focus[spread-1];
 $('.scene').className='scene'+(spread===1?' half':spread===5?' half end':'');
 if(mission?.ask)$('#ask').textContent=mission.ask[spread===1?0:1];

 $('#art').src=pic(spread);$('#art').alt=s.label+' · '+s.topic;
 $('#prev').disabled=spread===0;$('#next').disabled=spread===5;
 [...$('.film').children].forEach((b,i)=>{b.className=i===spread?'on':'';b.setAttribute('aria-pressed',String(i===spread))});
 const speech=t.lines.filter(l=>l.pdf===s.pdf&&['intro','dialogue','narrator'].includes(l.kind));
 const paper=t.mapping.filter(m=>m.pdf===s.pdf);
 const original=!view||!spread;
 const audioRow=(l)=>'<button class="line" data-line="'+l.id+'">'+icon('sound',18)+'<span lang="en">'+esc(l.text)+(l.review_note?'<small>这处还需要大人听一听</small>':'')+'</span></button>';
 const paperRow=m=>m.relation==='same'?'<button class="line" data-cue="'+m.scan_id+'">'+icon('sound',18)+esc(m.printed)+'</button>':'<p class="paper">'+esc(m.printed)+'</p>';
 $('#text').innerHTML='<div class="pair"><h2>'+esc(s.topic)+'</h2><span class="pill">'+esc(s.label)+'</span></div>'+(spread?'<div class="switch"><button id="heard" class="'+(original?'on':'')+'">听录音</button><button id="printed" class="'+(!original?'on':'')+'">看原文</button></div>':'')+
 '<div class="lines">'+(original?speech.map(audioRow).join(''):paper.map(paperRow).join(''))+'</div>'+
 (!original?'<small>小喇叭表示原声用词相同。其他文字可以看图读。</small>':'')+
 (f?'<button class="focus" id="word"><small>画面词卡　·　听含这个词的句子</small><span>'+esc(f.en)+'　<small>'+esc(f.zh)+'</small></span>'+icon('sound',23)+'</button>':'<p class="hint">'+esc(course.summary)+'</p>');
 scope.querySelectorAll('[data-line]').forEach(b=>b.onclick=()=>say(b.dataset.line,true));
 scope.querySelectorAll('[data-cue]').forEach(b=>b.onclick=()=>{const m=paper.find(m=>m.scan_id===b.dataset.cue);play(m.start_ms,m.end_ms,true)});
 if(f){
 $('#word').onclick=()=>say(f.context,true);
 $('#heard').onclick=()=>{view=0;show();paint(position())};
 $('#printed').onclick=()=>{view=1;show();paint(position())}
 }
 save()
}
function paint(ms){
 const i=sections.findIndex(s=>ms<s.end_ms);
 if(i>=0&&i!==spread){spread=i;show()}
 const line=t.lines.find(l=>l.start_ms<=ms&&ms<l.end_ms);
 $('#scrub').value=ms;$('#time').textContent=clock(ms);
 const next=t.lines.find(l=>l.start_ms>=ms&&['intro','narrator','dialogue'].includes(l.kind));
 const subtitle=line?.text||(running?'♫':next?.text||'♫');
 if(along)along.paint(line,ms,subtitle,running);
 else $('#sub').textContent=subtitle;
 scope.querySelectorAll('.line').forEach(b=>{
 const active=!!line&&(line.id===b.dataset.line||!!line.scan_id&&line.scan_id===b.dataset.cue);
 if(active&&!b.classList.contains('active')){
 const list=$('.lines'),r=b.getBoundingClientRect(),box=list.getBoundingClientRect();
 if(r.bottom>box.bottom||r.top<box.top)list.scrollTop+=r.top-box.top;
 }
 b.classList.toggle('active',active)
 })
}
let round=0,voiceTask=0;
function shuffle(list){
 const a=[...list];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 if(a.length>1&&a.every((v,k)=>v===list[k]))a.push(a.shift());return a
}
const kinds=['听音选图','故事排序','图片配对','听力 1','听力 2','阅读 1','阅读 2'];
function game(){
 cleanup();club?.update(1,spread,round,voiceTask);
 main.innerHTML='<div class="activity panel"><div class="flow">'+kinds.map((name,i)=>'<button data-round="'+i+'" class="'+(i===round?'primary':'blue')+'">'+(progress.done[i]?icon('check',15):'')+name+'</button>').join('')+'</div><div class="pair"><h2 id="question"></h2><span class="pill">'+(round+1)+' / 7</span></div><div id="challenge"></div><div role="status" id="feedback" class="notice" hidden></div><div class="pair"><button id="redo" class="soft">'+icon('repeat',17)+'再来一次</button><button id="advance" class="yellow">'+(round===6?'去开口说':'下一题')+icon('next',17)+'</button></div></div>';
 scope.querySelectorAll('[data-round]').forEach(b=>b.onclick=()=>{round=+b.dataset.round;game()});
 $('#redo').onclick=game;
 $('#advance').onclick=()=>{if(round===6)tab(2);else{round++;game()}};
 const area=$('#challenge'),title=$('#question');
 let complete=false,needsAudio=false;
 function answer(ok,message){
   if(complete)return;
   if(needsAudio){
     $('#feedback').hidden=false;$('#feedback').textContent='先点「听一听」，等这一句说完再选。';return
   }
   mark(round,ok);complete=ok;
   const note=$('#feedback');note.hidden=false;note.className='notice'+(ok?' good':'');
   note.textContent=(ok?'答对啦！ ':'再试一试。 ')+message;
   if(ok){
     const b=$('[data-round="'+round+'"]');
     b.innerHTML=icon('check',15)+kinds[round];
     area.querySelectorAll('button:not(.listen)').forEach(b=>b.disabled=true)
   }
 }
 function listen(id){
   const playBtn=document.createElement('button');playBtn.className='blue listen';
   playBtn.innerHTML=icon('sound')+' 听一听';needsAudio=!!club
   playBtn.onclick=()=>{
     const line=clips[id]
     play(line.start_ms,line.end_ms,false,line.start_ms,()=>{
       if(needsAudio){needsAudio=false;playBtn.innerHTML=icon('sound')+' 再听一次';$('#feedback').hidden=true}
     })
   }
   area.append(playBtn)
 }
 function cards(order,handler){
   const list=document.createElement('div');list.className='cards';
   order.forEach((i,j)=>{
     const button=document.createElement('button');button.dataset.scene=i;
     button.innerHTML='<img alt="画面 '+(j+1)+'" src="'+cardPic(i)+'"><span>'+('ABC'[j])+'</span>';
     button.onclick=()=>handler(i,button);list.append(button)
   });
   area.append(list)
 }
 if(round===0){
   title.textContent='听一听，哪幅画里发生了这件事？';
   if(mission?.sound){
     const [cue,target,hint,praise]=mission.sound;
     listen(cue);
     const options=[1,2,3,4,5].filter(i=>i!==target);
     cards(shuffle([target,options[0],options[3]]),i=>answer(i===target,i===target?praise:hint));
     return
   }
 }else if(round===1){
   title.textContent='按故事顺序，依次点三幅画。';
   const target=[1,3,5];let k=0;
   cards(shuffle(target),(i,b)=>{
    if(b.classList.contains('selected'))return;
    if(i!==target[k]){answer(false,mission.order[k]);return}
    $('#feedback').hidden=true;
    b.classList.add('selected');b.querySelector('span').textContent='第 '+(++k)+' 幅';
    if(k===3)answer(true,mission.summary)
   })
 }else if(round===2){
   title.textContent='点一个词，再点它对应的画面。';
   const row=document.createElement('div');row.className='flow';
   const indices=mission.pairs;
   const targets=Object.fromEntries(indices.map(i=>[i,course.focus[i-1].en]));
   let pick=null,done=0;
   for(const i of shuffle(indices)){
    const b=document.createElement('button');b.className='soft';b.textContent=targets[i];b.dataset.word=i;
    b.onclick=()=>{if(pick)pick.className='soft';pick=b;b.className='primary';say(course.focus[i-1].context)};
    row.append(b)
   }
   area.append(row);
   cards(shuffle(indices),(i,b)=>{
    if(!pick){$('#feedback').hidden=false;$('#feedback').textContent='先点上面的英文词。';return}
    if(Number(pick.dataset.word)!==i){answer(false,'想想 '+pick.textContent+' 的意思，再选一次。');return}
    b.disabled=pick.disabled=true;b.classList.add('selected');b.querySelector('span').textContent=targets[i];
    pick=null;$('#feedback').hidden=true;
    if(++done===3)answer(true,'三个词都找到了自己的画面。')
   })
 }else{
   const q=course.questions[round-3];title.textContent=q.question;
   if(q.skill==='listening')listen(q.evidence);
   else{
    const m=t.mapping.find(m=>m.scan_id===q.evidence);
    const pdf=sections.findIndex(s=>s.pdf===m.pdf);
    const box=document.createElement('div');box.className='center';
    box.innerHTML='<img class="quizPic" alt="阅读画面" src="'+pic(pdf)+'"><p lang="en" class="quote">'+esc(m.printed)+'</p>';
    area.append(box)
   }
   const list=document.createElement('div');list.className='choices';list.style.marginTop='14px';
   shuffle(q.choices).forEach((choice,i)=>{
    const button=document.createElement('button');button.className='soft';button.textContent='ABC'[i]+'　'+choice;
    button.onclick=()=>{const ok=choice===q.choices[q.answer];if(ok&&!needsAudio)button.className='good';answer(ok,ok?q.explanation:q.skill==='listening'?'点“听一听”再听一遍。':'找找画面下的英文线索。')};
    list.append(button)
   });area.append(list)
 }
}
function stopMic(){
 if(record&&record.state==='recording')record.stop();
 if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}
}
function discardVoice(){
 micToken++;clearTimeout(recTimer);stopMic();record=null;
 const player=$('#voice');if(player){player.pause();player.removeAttribute('src')}
 if(voiceURL)URL.revokeObjectURL(voiceURL);voiceURL=null
}
async function recordNow(){
 halt();discardVoice();const token=micToken,btn=$('#record'),player=$('#voice');
 $('#consent').hidden=true;player.hidden=true;
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
   $('#recordHint').textContent='这里不能录音。可以直接说给家人听。';return
 }
 try{
   btn.disabled=true;
   const audio=await navigator.mediaDevices.getUserMedia({audio:true});
   if(token!==micToken||document.hidden){audio.getTracks().forEach(t=>t.stop());return}
   stream=audio;
   const recorder=new MediaRecorder(stream),chunks=[];
   record=recorder;
   recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   recorder.onstop=()=>{
     if(token!==micToken)return;
     clearTimeout(recTimer);stopMic();record=null;
     btn.textContent='再录一次';btn.className='soft';btn.disabled=false;
     const data=new Blob(chunks,{type:recorder.mimeType});
     if(!data.size){$('#recordHint').textContent='没听到声音，可以直接说给家人听。';return}
     voiceURL=URL.createObjectURL(data);player.src=voiceURL;player.hidden=false;
     $('#recordHint').textContent='听听自己的声音。再听原声，选一个词慢慢说一次。'
   };
   recorder.start();btn.disabled=false;btn.className='mic';btn.textContent='停止录音';
   $('#recordHint').textContent='正在录音。说完点停止，最长 30 秒。';
   recTimer=setTimeout(()=>{if(token===micToken)stopMic()},30000)
 }catch{stopMic();if(token===micToken){btn.disabled=false;$('#recordHint').textContent='没有打开麦克风。直接说给家人听也可以。'}}
}
function speak(){
 cleanup();info();club?.update(2,spread,round,voiceTask);
 const names=['跟读 1','跟读 2','跟读 3','演一演','讲故事'];
 const role=voiceTask===3,retell=voiceTask===4,id=role?course.role.cue:course.echo[voiceTask];
 const line=clips[id],idx=retell?0:sections.findIndex(s=>s.pdf===line.pdf);
 const prompt=retell?'看看三幅图，用自己的话讲一讲。':role?course.role.prompt:'先听一遍，再试着像故事里那样说。';
 const example=retell?course.retell.map(esc).join('<br>'):esc(line.text);
 const art=retell?'<div class="cards">'+[1,3,5].map(i=>'<img src="'+cardPic(i)+'" alt="'+esc(sections[i].topic)+'">').join('')+'</div>':'<img alt="'+esc(sections[idx].topic)+'" src="'+pic(idx)+'" class="quizPic">';
 main.innerHTML='<div class="panel activity"><div class="flow">'+names.map((n,i)=>'<button data-task="'+i+'" class="'+(voiceTask===i?'primary':'blue')+'">'+(progress.spoken[i]?icon('check',16):'')+n+'</button>').join('')+'</div><h2>'+esc(prompt)+'</h2>'+art+'<div class="quote center" lang="en">'+example+'</div>'+(role?'<p class="center">可以这样回答　'+esc(course.role.example)+'</p>':'')+
 '<div class="flow center">'+(retell?'':'<button class="yellow" id="demo">'+icon('sound')+'听原声</button>')+'<button class="soft" id="record">'+icon('mic')+'录给自己听</button><button id="said" class="primary">我说了</button></div><div class="notice" id="consent" hidden>请家长同意后开始。只在这里回放，换练习或离开就清除。<div class="flow"><button id="allow" class="primary">家长同意，开始录音</button><button id="decline" class="soft">不用录音</button></div></div><audio id="voice" controls hidden></audio><p class="hint center" id="recordHint">不录音也可以。说给身边的人听吧！</p><div id="praise" hidden class="notice good" role="status"></div><div class="pair"><button class="blue" id="look">回到绘本</button><button class="yellow" id="more">'+(retell?'看看进度':'下一项')+icon('next',16)+'</button></div></div>';
 scope.querySelectorAll('[data-task]').forEach(b=>b.onclick=()=>{voiceTask=+b.dataset.task;speak()});
 if(!retell)$('#demo').onclick=()=>{$('#voice').pause();say(id)};
 $('#voice').onplay=halt;
 $('#record').onclick=()=>{halt();if(record?.state==='recording'){stopMic();return}$('#consent').hidden=false};
 $('#decline').onclick=()=>{$('#consent').hidden=true};
 $('#allow').onclick=recordNow;
 $('#said').onclick=()=>{
  stopMic();progress.spoken[voiceTask]=true;club?.event({kind:"say",index:voiceTask});save();$('#praise').hidden=false;
  $('#praise').textContent=mission.praise[voiceTask];
  $('[data-task="'+voiceTask+'"]').innerHTML=icon('check',16)+names[voiceTask]
 };
 $('#look').onclick=()=>{spread=idx||1;tab(0)};
 $('#more').onclick=()=>{if(retell)$('#report').click();else{voiceTask++;speak()}}
}
const onVisibility=()=>{if(document.hidden){halt();stopMic()}};
document.addEventListener('visibilitychange',onVisibility);
window.addEventListener('pagehide',cleanup);
choose(memory.last)
if(club)club.connect({
 close(){cleanup();if(dialog.open)dialog.close()},
 dispose(){
   this.close();buffer=null;document.removeEventListener('visibilitychange',onVisibility);
   window.removeEventListener('pagehide',cleanup);ctx?.close().catch(()=>{})
 },
 open(section,index){
   cleanup()
   progress=memory.books[book.rev]=club.get()
   spread=progress.page
   if(section===0&&index!=null)spread=index
   if(section===1&&index!=null)round=index
   if(section===2&&index!=null)voiceTask=index
   tab(section)
 }
})
