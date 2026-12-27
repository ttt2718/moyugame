import {candidates, nextStep, solve} from './engine.js'

export const bit = d => 1 << (d-1)
export const digits = [1,2,3,4,5,6,7,8,9]
export const row = i => Math.floor(i/9)
export const col = i => i%9
export const box = i => Math.floor(i/27)*3 + Math.floor(col(i)/3)
export const related = (a,b) => row(a)===row(b) || col(a)===col(b) || box(a)===box(b)
export const coord = i => 'r'+(row(i)+1)+'c'+(col(i)+1)
const zeros = () => Array(81).fill(0)
const fields = ['values','notes','hidden','cuts']

// Manual notes, user-hidden automatic candidates and proven eliminations are distinct.
// Neither a missing note nor a speculative deletion can manufacture a logical hint.
export function fresh(grid) {
  return {
    values:Array.from(grid,Number), notes:zeros(), hidden:zeros(), cuts:zeros(),
    auto:false, pencil:false, selected:grid[40]==='0'?40:grid.indexOf('0'),
    elapsed:0, history:[]
  }
}
export function valid(s,grid) {
  const index=i=>Number.isInteger(i)&&i>=0&&i<81
  return s && typeof s.pencil==='boolean' && typeof s.auto==='boolean' &&
    Array.isArray(s.history) && s.history.length<=250 && s.history.every(h=>
      h && index(h.selected) && typeof h.auto==='boolean' && Array.isArray(h.diff) &&
      h.diff.length<=324 && h.diff.every(t=>Array.isArray(t) && t.length===3 &&
        Number.isInteger(t[0]) && t[0]>=0 && t[0]<fields.length && index(t[1]) &&
        Number.isInteger(t[2]) && t[2]>=0 && t[2]<=(t[0]?511:9) &&
        (t[0]!==0||!Number(grid[t[1]])||t[2]===Number(grid[t[1]])))) && Number.isInteger(s.selected) &&
    s.selected>=0 && s.selected<81 && Number.isFinite(s.elapsed) &&
    fields.every(k=>Array.isArray(s[k]) && s[k].length===81 && s[k].every((v,i)=>
      Number.isInteger(v) && v>=0 && v<= (k==='values'?9:511) &&
      (k!=='values' || !Number(grid[i]) || v===Number(grid[i]))))
}
export const legal = s => candidates(s.values).map((m,i)=>m & ~s.cuts[i])
export const visible = (s,allowed=legal(s)) =>
  allowed.map((m,i)=>m & (s.auto? ~s.hidden[i] : s.notes[i]))

// Persist only changed cell values per action so the whole game can be undone
// after a reload, including one-click notes and multi-cell hint eliminations.
function commit(s,change) {
  const before = fields.map(k=>s[k].slice())
  const {selected,auto} = s
  change()
  const diff=[]
  fields.forEach((key,k)=>before[k].forEach((v,i)=>{
    if (v!==s[key][i]) diff.push([k,i,v])
  }))
  if (!diff.length && auto===s.auto) return false
  s.history.push({selected,auto,diff})
  if(s.history.length>250) s.history.shift()
  return true
}
export function undo(s) {
  const previous=s.history.pop()
  if(!previous) return
  const {diff,selected,auto}=previous
  for (const [k,i,v] of diff) s[fields[k]][i]=v
  Object.assign(s,{selected,auto})
}
export function toggleAuto(s) {
  commit(s,()=>{s.auto=!s.auto})
}
function fill(s,i,d) {
  s.values[i]=d
  s.notes[i]=0
  s.hidden[i]=0
  // Peer notes are filtered dynamically. Erasing a wrong entry restores them.
}
export function input(s,grid,d) {
  const i=s.selected
  if(Number(grid[i])) return '这是题目给出的数字'
  if(!d){
    if(s.values[i]) commit(s,()=>fill(s,i,0))
    else if(visible(s)[i]) commit(s,()=>{
      if(s.auto) s.hidden[i] |= legal(s)[i]
      else s.notes[i]=0
    })
    return
  }
  if(s.pencil) {
    if(s.values[i]) return '先擦除数字，再标记候选数'
    if(!(legal(s)[i] & bit(d))) return '这个数字已被排除'
    commit(s,()=>{
      if(s.auto) s.hidden[i]^=bit(d)
      else s.notes[i]^=bit(d)
    })
  } else if(d!==s.values[i]) commit(s,()=>fill(s,i,d))
}
export function hintFor(s,solution) {
  const error=s.values.findIndex((d,i)=>d && d!==solution[i])
  if(error!==-1) return {
    technique:'检查填数',focus:[error],clear:error,
    lead:'先检查一下 '+coord(error)+' 的数字。它会让这道题无法完成。',
    detail:coord(error)+' 填入的 '+s.values[error]+' 与唯一解不符。可以先擦掉它，再继续推理。'
  }
  const m=legal(s)
  let h=nextStep(s.values,m)
  // Skip a step only when each deletion was independently proved and the
  // player has already made it using automatic notes.
  const known=[]
  while(s.auto && h?.remove?.length && h.remove.every(([i,d])=>s.hidden[i]&bit(d))) {
    for(const [i,d] of h.remove) { m[i]&=~bit(d); known.push([i,d]) }
    h=nextStep(s.values,m)
  }
  if(h) return known.length ? {...h,known} : h
  if(!s.values.includes(0)) return null
  // Imported puzzles may need a technique outside the human solver. Prove
  // a single elimination, explicitly identifying this exhaustive fallback.
  const i=m.map((mask,i)=>[i,digits.filter(d=>mask&bit(d))]).filter(x=>x[1].length>1)
    .sort((a,b)=>a[1].length-b[1].length)[0][0]
  const d=digits.find(d=>m[i]&bit(d) && d!==solution[i])
  const test=s.values.slice()
  test[i]=d
  if(solve(test).count!==0) throw new Error('无法验证这一步')
  return {technique:'反证排除', focus:[i],remove:[[i,d]],known,
    lead:'常用技巧暂时找不到下一步。试着假设 '+coord(i)+' 填 '+d+'，看看能否完成全盘。',
    detail:'程序逐一检查了 '+coord(i)+' 填 '+d+' 后的所有分支，没有一个能完成数独。因此可以排除 '+d+'。'}
}
export function applyHint(s,h) {
  commit(s,()=>{
    for(const [i,d] of h.known||[]) s.cuts[i]|=bit(d)
    if(h.place) {
      s.selected=h.place[0]
      fill(s,...h.place)
    } else if(h.clear!==undefined) {
      s.selected=h.clear
      fill(s,h.clear,0)
    } else {
      for(const [i,d] of h.remove) {
        s.cuts[i] |= bit(d)
        s.notes[i] &= ~bit(d)
      }
      s.selected=h.remove[0][0]
      s.auto=true
    }
  })
}
