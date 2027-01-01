import {build} from 'esbuild'
import {readFile,mkdir,writeFile,unlink,readdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const text=path=>readFile(path,'utf8')
const sources={
  'device:course':'course.js',
  'offline:addon':'family/steps/app.js',
  'offline:daily':'family/steps/daily.js',
  'offline:letters':'family/letters/app.js',
  'offline:stories':'family/stories/app.js',
  'offline:listen':'family/steps/lesson.js'
}
const markup='<style>'+(await text('src/reader/theme.css')).replace(':root{',':host{').replace('body{','.book-page{')+
  '</style><div class="book-page">'+await text('src/reader/page.html')+'</div>'
const reader=await text('src/reader/app.js')
const result=await build({
  entryPoints:['src/entry.js'],write:false,metafile:true,bundle:true,format:'iife',
  target:['safari16','chrome110'],minify:true,loader:{'.css':'text'},
  plugins:[{name:'local-only',setup(b){
    b.onResolve({filter:/^(offline|device):/},a=>({path:resolve('src',sources[a.path])}))
    b.onResolve({filter:/^local:reader$/},()=>({path:'reader',namespace:'reader'}))
    b.onLoad({filter:/.*/,namespace:'reader'},()=>({resolveDir:resolve('src'),contents:
      "import {oxford} from './family/readalong/oxford.js';export const markup="+JSON.stringify(markup)+
      ';export function launch(schoolBridge){schoolBridge.readAlong=oxford;'+reader+'\n}'}))
  }}]
})
for(const path of Object.keys(result.metafile.inputs)){
  assert(path==='reader:reader'||/^(src\/|node_modules\/three\/).+\.(css|m?js)$/.test(path),path)
}
const js=result.outputFiles[0].text
const css=(await Promise.all(['world/src/theme','world/club/game','family/island/game','welcome'].map(f=>text('src/'+f+'.css')))).join('\n')+
  '\n#gateway{position:fixed;inset:0;display:grid;place-content:center;text-align:center;z-index:10;font-size:18px;color:#17514b}#campus[hidden]{display:none!important}'
const assets={}
function asset(type,content){
  const path='app-'+createHash('sha256').update(content).digest('hex').slice(0,16)+'.'+type
  assets[path]=content
  return path
}
const policy="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src blob:; font-src data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"
// Limit published version metadata to the commit provided by Pages.
const commit=process.env.CF_PAGES_COMMIT_SHA
const revision=/^[a-f0-9]{40}$/.test(commit) ? commit : 'local'
const html=`<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="app-revision" content="${revision}">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#ddf6ff">
<meta name="robots" content="noindex,nofollow">
<title>芽芽湾 · 英语书屋</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="/${asset('css',css)}">
<script defer src="/${asset('js',js)}"></script>
</head><body class="studying">
${await text('src/splash.html')}
<div id="gateway" role="status">正在打开书屋…</div><div id="campus" hidden></div>
${await text('src/shell.html')}
<!--${await text('node_modules/three/LICENSE')}-->
</body></html>`
assets['index.html']=html
assets['404.html']='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>芽芽湾</title><a href="/">返回芽芽湾</a></html>'
assets['_headers']=`/*
  X-App-Revision: ${revision}
  Content-Security-Policy: ${policy}; frame-ancestors 'none'
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  X-Robots-Tag: noindex, nofollow
  Referrer-Policy: no-referrer
  Permissions-Policy: microphone=(self), camera=(), geolocation=()
  Cache-Control: no-cache
`
const folder='dist'
await mkdir(folder,{recursive:true})
// Remove only our previously generated hashed files, never user input.
for(const file of await readdir(folder)){
  if(/^app-[0-9a-f]{16}\.(?:css|js)$/.test(file)&&!Object.hasOwn(assets,file))
    await unlink(resolve(folder,file))
}
for(const [path,content] of Object.entries(assets)){
  assert(Buffer.byteLength(content)<2_500_000)
  assert(!/\/api\/|base64,[A-Za-z0-9+/]{240}|<script type="application\/json"/.test(content),path)
  await writeFile(resolve(folder,path),content)
}
console.log('Built',Object.keys(assets).join(', '))
