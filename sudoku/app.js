import { icon } from './icons.js'
import { puzzles } from './puzzles.js'
import { solve } from './engine.js'
import { parseGrid,checkGrid } from './import.js'
import {
  fresh,valid,related,bit,digits,row,col,coord,visible,legal,input,undo,
  toggleAuto,hintFor,applyHint
} from './game.js'

const $ = id => document.getElementById(id)
const on = (id,fn) => $(id).addEventListener('click',fn)
const pressed = (id,b) => $(id).setAttribute('aria-pressed',String(b))
const label = (el,text) => el.setAttribute('aria-label',text)
const pad = (n,size=2) => String(n).padStart(size,'0')
const array = Array.from({length:81},(_,i)=>i)
const modal = () => document.querySelector('dialog[open]')
for (const el of document.querySelectorAll('[data-icon]')) {
  el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon))
}
let toastTimer
function toast(text) {
  $('toast').textContent=text
  $('toast').classList.add('on')
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('toast').classList.remove('on'),1700)
}
const cache = new Map()
let warned=false
function write(key,value) {
  cache.set(key,value)
  try { localStorage.setItem('jiuge:'+key,JSON.stringify(value)) }
  catch {
    if(!warned) toast('浏览器存储不可用，进度仅保留到页面关闭')
    warned=true
  }
}
function read(key,fallback) {
  if(cache.has(key)) return cache.get(key)
  try { return JSON.parse(localStorage.getItem('jiuge:'+key))??fallback }
  catch { return fallback }
}
const system=matchMedia('(prefers-color-scheme: dark)')
let theme=document.documentElement.dataset.theme
function setTheme() {
  const dark=theme ? theme==='dark' : system.matches
  document.documentElement.dataset.theme=dark?'dark':'light'
  document.querySelector('meta[name=theme-color]').content=dark?'#121926':'#f5f7fc'
  $('theme').innerHTML=icon(dark?'sun':'moon')
  label($('theme'),dark?'切换浅色模式':'切换深色模式')
}
setTheme()
system.addEventListener?.('change',setTheme)
on('theme',()=>{
  theme=document.documentElement.dataset.theme==='dark'?'light':'dark'
  try { localStorage.setItem('jiuge:theme',theme) } catch {}
  setTheme()
})

const levels=['困难','专家','大师','导入']
const ratings=['数对、三数组等','X-Wing 或 XY-Wing','剑鱼、XYZ-Wing 或组合技巧','仅保存在这台设备']
const savedList=read('custom',[])
const custom=Array.isArray(savedList)?savedList.filter(g=>typeof g==='string' && /^[0-9]{81}$/.test(g) && g.includes('0')):[]
const catalog=()=>[...puzzles,...custom.map(grid=>({grid,level:'导入'}))]
const numberOf=p=>pad(p.level==='导入'?custom.indexOf(p.grid)+1:puzzles.indexOf(p)+1,3)
let puzzle,state,solution,paused=false,won=false,hint=null,revealed=false
let started=null
const rawStatus=read('status',{})
const summary=rawStatus && typeof rawStatus==='object' ? rawStatus : {}
function format(ms) {
  const n=Math.floor(ms/1000), h=Math.floor(n/3600)
  return (h?pad(h)+':':'')+pad(Math.floor(n/60)%60)+':'+pad(n%60)
}
function timer() {
  $('clock').textContent=format(state.elapsed+(started===null?0:performance.now()-started))
}
function syncTimer() {
  const now=performance.now()
  if(started!==null) state.elapsed+=Math.max(0,now-started)
  started=paused || won || modal() || document.hidden ? null : now
  timer()
}
function save() {
  syncTimer()
  write('play:'+puzzle.grid,state)
  const progress=won?'complete':state.history.length?'partial':''
  if(progress!==summary[puzzle.grid]) {
    summary[puzzle.grid]=progress
    write('status',summary)
  }
}
function load(p,reset=false) {
  if(state) save()
  const restored=reset?null:read('play:'+p.grid,null)
  const result=solve(p.grid)
  if(result.count!==1) {
    if(p.grid!==puzzles[0].grid) return load(puzzles[0])
    throw new Error('题目不可用')
  }
  puzzle=p
  solution=result.solution
  state=valid(restored,p.grid)?restored:fresh(p.grid)
  hint=null
  paused=false
  started=null
  $('level').textContent=p.level
  $('number').textContent='#'+numberOf(p)
  label($('choose'),p.level+'第 '+Number(numberOf(p))+' 题，选择题目')
  write('current',p.grid)
  render()
}
function change() {
  hint=null
  render()
}
function makeCells(id,handler) {
  return array.map(i=>{
    const el=document.createElement('button')
    el.className='cell'
    el.tabIndex=-1
    el.addEventListener('click',()=>handler(i))
    $(id).append(el)
    return el
  })
}
const cells=makeCells('board',i=>{
  if(paused||won) return
  state.selected=i
  change()
})
const keys=digits.map(d=>{
  const btn=document.createElement('button')
  btn.className='key'
  btn.innerHTML=d+'<small></small>'
  btn.addEventListener('click',()=>enter(d))
  $('keys').append(btn)
  return btn
})
function paintNotes(mask,match,removed) {
  if(!mask) return ''
  return '<span class="notes">'+digits.map(d=>{
    if(!(mask&bit(d))) return '<i></i>'
    return '<i class="'+(removed&bit(d)?'out':d===match?'lit':'')+'">'+d+'</i>'
  }).join('')+'</span>'
}
function render() {
  const {selected:at,values:v,pencil,auto}=state
  won=v.every((d,i)=>d===solution[i])
  const n=v[at], masks=hint?legal(state):visible(state)
  for(const [i,d] of hint?.known||[]) masks[i]&=~bit(d)
  const removed=Array(81).fill(0)
  if(revealed && hint?.remove) for(const [i,d] of hint.remove) removed[i]|=bit(d)
  const bad=v.map((d,i)=>!!d && v.some((e,j)=>i!==j && e===d && related(i,j)))
  cells.forEach((el,i)=>{
    const given=puzzle.grid[i]!=='0', d=v[i], classes=['cell']
    if(!given) classes.push('user')
    if(hint) {
      if(hint.focus.includes(i)) classes.push('spot')
      if(revealed && (i===hint.place?.[0] || i===hint.clear)) classes.push('target')
      if(removed[i]) classes.push('minus')
    } else if(!won) {
      if(at===i) classes.push('selected')
      else if(d && n===d) classes.push('same')
      else if(related(at,i)) classes.push('peer')
    }
    if(bad[i]) classes.push('bad')
    const notes=digits.filter(d=>masks[i]&bit(d)).join('、')
    const valueLabel=d?(given?'题目数字 ':'已填 ')+d:notes?'候选 '+notes:'空格'
    label(el,'第 '+(row(i)+1)+' 行第 '+(col(i)+1)+' 列，'+valueLabel+(bad[i]?'，冲突':''))
    el.className=classes.join(' ')
    el.tabIndex=at===i?0:-1
    el.setAttribute('aria-pressed',String(at===i))
    el.innerHTML=paused?'':d?String(d):paintNotes(masks[i],hint?0:n,removed[i])
  })
  $('board').inert=paused
  $('resume').hidden=!paused
  $('controls').hidden=!!hint||won
  $('controls').inert=paused
  $('guide').hidden=!hint
  $('solved').hidden=!won
  $('pause').hidden=won
  $('pause').innerHTML=icon(paused?'play':'pause')
  label($('pause'),paused?'继续游戏':'暂停')
  if(won) {
    syncTimer()
    $('result').textContent=puzzle.level+' #'+numberOf(puzzle)+' · 用时 '+format(state.elapsed)
  }
  keys.forEach((el,k)=>{
    const d=k+1, count=Math.max(0,9-v.filter(x=>x===d).length)
    const marked=pencil && (masks[at]&bit(d))
    el.className='key'+(!count?' used':'')+(n===d?' active':'')+(marked?' marked':'')
    el.querySelector('small').textContent=count
    label(el,'数字 '+d+'，还剩 '+count+' 个'+(marked?'，已标记':''))
    el.title='数字 '+d+' 还剩 '+count+' 个'
  })
  pressed('auto',auto)
  pressed('ink',!pencil)
  pressed('pencil',pencil)
  pressed('mobilePencil',pencil)
  $('undo').disabled=!state.history.length
  $('erase').disabled=puzzle.grid[at]!=='0'||(!n&&!masks[at])
  if(hint) {
    $('technique').textContent=hint.technique
    $('explanation').textContent=revealed?hint.detail:hint.lead
    $('advance').textContent=!revealed?'看推理':hint.remove?'排除候选数':hint.place?'填入 '+hint.place[1]:'擦除错数'
  }
  save()
}
function enter(d) {
  if(won||paused||hint) return
  const msg=input(state,puzzle.grid,d)
  if(msg) return toast(msg)
  change()
  if(!won && state.values.every(Boolean)) toast('还有冲突，检查标红的格子')
}
function pencilMode(enabled) {
  state.pencil=enabled
  change()
}
function pause() {
  if(won) return
  paused=!paused
  hint=null
  render()
}
function showHint() {
  if(paused||won) return
  hint=hintFor(state,solution)
  revealed=false
  render()
}
on('ink',()=>pencilMode(false))
on('pencil',()=>pencilMode(true))
on('mobilePencil',()=>pencilMode(!state.pencil))
on('auto',()=>{
  toggleAuto(state)
  change()
  toast(state.auto?'已开启自动铅笔':'已恢复手写笔记')
})
on('pause',pause)
on('resume',pause)
on('undo',()=>{ undo(state);change() })
on('erase',()=>enter(0))
on('hint',showHint)
on('mobileHint',showHint)
on('dismiss',change)
on('closeHint',change)
on('advance',()=>{
  if(!revealed) { revealed=true;render();return }
  const activated=hint.remove && !state.auto
  applyHint(state,hint)
  change()
  if(activated) toast('已排除候选数，并开启自动铅笔')
})
on('next',()=>{
  const pool=puzzles.filter(p=>p.level===puzzle.level)
  if(!pool.length) return openLibrary('困难')
  const i=pool.indexOf(puzzle)
  const next=pool.slice(i+1).concat(pool.slice(0,i)).find(p=>summary[p.grid]!=='complete')
  if(next) load(next)
  else openLibrary(puzzle.level)
})

// Dialogs pause the clock. Closing one always leaves the current puzzle intact.
function show(id) {
  modal()?.close()
  $(id).showModal()
  syncTimer()
}
document.querySelectorAll('dialog').forEach(d=>{
  d.addEventListener('close',syncTimer)
  d.addEventListener('click',e=>{
    if(e.target!==d) return
    const r=d.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) d.close()
  })
  d.querySelector('.close').onclick=()=>d.close()
})
let currentLevel
function list(level) {
  currentLevel=level
  const pool=catalog().filter(p=>p.level===level)
  $('levels').replaceChildren()
  levels.forEach(l=>{
    if(l==='导入'&&!custom.length) return
    const b=document.createElement('button')
    b.textContent=l
    b.setAttribute('aria-pressed',String(level===l))
    b.onclick=()=>list(l)
    $('levels').append(b)
  })
  $('rating').textContent=ratings[levels.indexOf(level)]
  $('completed').textContent=pool.filter(p=>summary[p.grid]==='complete').length+' / '+pool.length+' 已完成'
  $('list').replaceChildren()
  for(const p of pool) {
    const el=document.createElement('button')
    const status=summary[p.grid], here=p.grid===puzzle.grid
    el.textContent=numberOf(p)
    if(status==='complete') el.insertAdjacentHTML('beforeend',icon('check'))
    el.className=(here?'here ':'')+(status||'')
    label(el,level+'第 '+Number(numberOf(p))+' 题'+(here?'，当前题目':'')+
      (status==='complete'?'，已完成':status==='partial'?'，进行中':''))
    el.onclick=()=>{
      $('collection').close()
      if(!here) load(p)
    }
    $('list').append(el)
  }
  $('list').scrollTop=0
  $('random').disabled=pool.every(p=>p.grid===puzzle.grid)
}
function openLibrary(level=puzzle.level) {
  list(level)
  show('collection')
  $('list').querySelector('.here')?.scrollIntoView({block:'nearest'})
}
on('library',()=>openLibrary())
on('choose',()=>openLibrary())
on('random',()=>{
  const pool=catalog().filter(p=>p.level===currentLevel && p.grid!==puzzle.grid)
  const pending=pool.filter(p=>summary[p.grid]!=='complete')
  const choices=pending.length?pending:pool
  const p=choices[Math.floor(Math.random()*choices.length)]
  if(!p) return
  $('collection').close()
  load(p)
})
on('restart',()=>show('confirm'))
on('replay',()=>show('confirm'))
on('cancel',()=>$('confirm').close())
on('reset',()=>{ $('confirm').close();load(puzzle,true) })

let draft=Array(81).fill(0), cursor=0, drawing=false, dirty=false
const draftCells=makeCells('draft',i=>{cursor=i;paintDraft()})
for(const d of [...digits,0]) {
  const el=document.createElement('button')
  el.innerHTML=d?String(d):icon('eraser')
  label(el,d?'录入 '+d:'擦除录入')
  el.onclick=()=>typeDraft(d)
  $('draftKeys').append(el)
}
function paintDraft() {
  $('error').textContent=''
  draftCells.forEach((el,i)=>{
    const d=draft[i]
    const conflict=d && draft.some((v,j)=>j!==i && related(i,j) && v===d)
    el.textContent=d||''
    el.tabIndex=i===cursor?0:-1
    label(el,coord(i)+' '+(d||'空'))
    el.className='cell'+(i===cursor?' selected':'')+(conflict?' bad':'')
  })
}
function typeDraft(d) {
  draft[cursor]=d
  dirty=true
  if(d && cursor<80) cursor++
  paintDraft()
}
function count() {
  const n=$('source').value.match(/[0-9０-９._。·□．＿]/g)?.length||0
  $('count').textContent=n+' / 81'
  $('error').textContent=''
}
function importTab(manual) {
  let note=''
  if(manual && !drawing) {
    try {
      draft=Array.from(parseGrid($('source').value),Number)
      dirty=false
    } catch {
      if($('source').value.trim()) {
        note='文字格式不完整，逐格录入将从空盘开始。'
      }
      draft=Array(81).fill(0)
      dirty=false
    }
    cursor=Math.max(0,draft.indexOf(0))
    paintDraft()
  } else if(!manual && drawing && dirty) {
    $('source').value=draft.join('').match(/.{9}/g).join('\n')
  }
  drawing=manual
  $('pasteArea').hidden=drawing
  $('drawArea').hidden=!drawing
  pressed('pasteTab',!drawing)
  pressed('drawTab',drawing)
  count()
  $('error').textContent=note
}
on('pasteTab',()=>importTab(false))
on('drawTab',()=>importTab(true))
on('draftClear',()=>{draft.fill(0);cursor=0;dirty=true;paintDraft()})
$('source').addEventListener('input',count)
on('import',()=>{
  $('error').textContent=''
  show('entry')
})
on('file',()=>$('reader').click())
$('reader').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file) return
  if(file.size>16384) { $('error').textContent='请选择小于 16 KB 的单题文本文件。';return }
  try {
    $('source').value=await file.text()
    count()
  } catch { $('error').textContent='文件读取失败，请直接粘贴题目。' }
}
on('begin',()=>{
  try {
    const grid=drawing?draft.join(''):parseGrid($('source').value)
    checkGrid(grid)
    const known=catalog().find(p=>p.grid===grid)
    if(!known){
      custom.push(grid)
      write('custom',custom)
    }
    $('entry').close()
    drawing=false
    $('source').value=''
    importTab(false)
    load(known || {grid,level:'导入'})
    toast(known?'已打开已有题目':'已导入题库')
  } catch(e) { $('error').textContent=e.message }
})
function move(i,key) {
  return ({
    ArrowUp:Math.max(0,row(i)-1)*9+col(i),
    ArrowDown:Math.min(8,row(i)+1)*9+col(i),
    ArrowRight:row(i)*9+Math.min(8,col(i)+1),
    ArrowLeft:row(i)*9+Math.max(0,col(i)-1)
  })[key]
}
document.addEventListener('keydown',e=>{
  const key=e.key, k=key.toLowerCase()
  const digit=/^[0-9]$/.test(key)?Number(key):['Backspace','Delete'].includes(key)?0:null
  if(e.isComposing || e.altKey) return
  if(modal()) {
    if($('entry').open && drawing && !(e.ctrlKey||e.metaKey)) {
      if(digit!==null) {e.preventDefault();typeDraft(digit)}
      else if(move(cursor,key)!==undefined) {
        e.preventDefault()
        cursor=move(cursor,key)
        paintDraft()
        draftCells[cursor].focus()
      }
    }
    return
  }
  if(won) return
  if(e.metaKey||e.ctrlKey) {
    if(k==='z' && !paused && !hint) {e.preventDefault();$('undo').click()}
    return
  }
  if(key==='Escape') { if(hint)change();else if(paused)pause();return }
  if(paused || hint) return
  if(digit!==null) {e.preventDefault();enter(digit)}
  else if(move(state.selected,key)!==undefined) {
    e.preventDefault()
    state.selected=move(state.selected,key)
    change()
    cells[state.selected].focus({preventScroll:true})
  }
  else if(!e.repeat) {
    if(k==='p')pencilMode(!state.pencil)
    if(k==='a')$('auto').click()
    if(k==='h')showHint()
  }
})
const last=read('current',null)
load(catalog().find(p=>p.grid===last)||puzzles[0])
setInterval(timer,500)
setInterval(()=>{ if(started!==null)save() },15000)
window.addEventListener('pagehide',save)
document.addEventListener('visibilitychange',save)
if('serviceWorker' in navigator && location.protocol!=='file:'){
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>{})
}
