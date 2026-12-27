const icons={
  play:'<rect x="4" y="2" width="13" height="18" rx="3"/><path d="M8 22h9a3 3 0 0 0 3-3V6M10.5 7v8M7 11h7"/>',
  scan:'<path d="M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M2 12h20M8 8h8M8 16h8"/>',
  lessons:'<path d="M12 6c-3-2-6-2.6-10-2v15c4-.8 7-.3 10 1.5 3-1.8 6-2.3 10-1.5V4c-4-.6-7 0-10 2v14.5"/>',
  replay:'<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l3.5 2"/>',
  gear:'<path d="M9.5 3l.6-1h3.8l.8 2.4 2 .9 2.4-1 2.1 3.4-1.7 2.1.2 2.5 2.3 1.8-1.5 3.6-2.9-.2-1.8 1.7-.2 2.5-4 .5-1.3-2.4-2.3-.7L6 20l-2.7-3 1.4-2.5-.6-2.3L2 10.8 3 7h2.9l1.7-1.8L9 5z"/><circle cx="12" cy="12" r="3.5"/>',
  sound:'<path d="M11 4 5.5 9H2v6h3.5l5.5 5zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute:'<path d="M11 4 5.5 9H2v6h3.5l5.5 5zM16 9l6 6m-6 0 6-6"/>',
  plus:'<path d="M4 12h16M12 4v16"/>',
  close:'<path d="M5 5l14 14M19 5 5 19"/>',
  right:'<path d="m9 5 7 7-7 7"/>', left:'<path d="m15 5-7 7 7 7"/>',down:'<path d="m5 9 7 7 7-7"/>',
  ai:'<path d="M10 4c-1 6-3 8-8 9 5 1 7 3 8 9 1-6 3-8 8-9-5-1-7-3-8-9zm9-3v7M15.5 4.5h7"/>',
  check:'<path d="M3 13l6 6L21 5"/>', shield:'<path d="M12 2Q8 5 3 5v6q0 7 9 11 9-4 9-11V5Q16 5 12 2zM8 12l3 3 5-6"/>',
  eye:'<path d="M2 12q10-16 20 0-10 16-20 0z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff:'<path d="M3 3l18 18M9 5q8-2 13 7l-3 4m-4 3Q7 21 2 12l3-4"/>',
  file:'<path d="M14 2H5v20h14V7zm0 0v5h5M9 12h6m-6 4h4"/>',
  chart:'<path d="M4 20V11m8 9V4m8 16V8"/>',
  swap:'<path d="M3 8h18l-5-5M21 16H3l5 5"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M9.2 9a2.9 2.9 0 1 1 4 2.8q-1.2.6-1.2 2.2m0 3v.1"/>',
  info:'<circle cx="12" cy="12" r="9.5"/><path d="M12 11v6m0-10v.2"/>',
  redo:'<path d="M20 9A9 9 0 1 0 21 14M21 3v7h-7"/>',
  up:'<path d="m5 15 7-7 7 7"/>',
  pin:'<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-5-6 5Z"/>',
}
export const icon=(key,n=20)=>`<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[key]}</svg>`
export const logo=`<svg aria-hidden="true" width="46" height="46" viewBox="0 0 64 64" fill="currentColor"><path d="M2 9 36 25 41 39 23 36Z"/><path d="m22 7 23 16-6 7-2-7zM15 51l8-13 18 3-14 7-10 9 1-6zM41 32l7-10 8 1 6 6-9-1-10 12zM8 32l12 5-4 6z"/></svg>`
export const winds='东南西北'
export const tileName=t=>t[0]==='z'?' 东南西北白发中'[t[1]]:(t[1]==='0'?'赤五':' 一二三四五六七八九'[t[1]])+({m:'万',p:'筒',s:'索'})[t[0]]
export const tileKey=t=>t.slice(0,2).replace('0','5')
export const suits=[...'mpsz'].map(s=>Array.from({length:s==='z'?7:9},(_,i)=>s+(i+1)))
const red='#bd2027',black='#142126',navy='#0b3561',green='#006342'
const text=(x,y,n,c,size)=>`<text x="${x}" y="${y}" font-size="${size}" fill="${c}" font-weight="900" text-anchor="middle" stroke="${c}" stroke-width="1.15" font-family="Kaiti SC,STKaiti,KaiTi,Songti SC,Noto Serif CJK SC,serif">${n}</text>`
const pip=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r*.45}" fill="none" stroke="#fff9e0" stroke-width="${r*.18}"/><circle cx="${x}" cy="${y}" r="${r*.14}" fill="#fff9e0"/>`
const bamboo=(x,y,r,c,a=0)=>`<g transform="translate(${x},${y}) rotate(${a}) scale(${r})" fill="${c}"><rect x="-4" y="-13" width="8" height="26" rx="3"/><rect x="-6" y="-14" width="12" height="6" rx="3"/><rect x="-6" y="8" width="12" height="6" rx="3"/><rect x="-6" y="-3" width="12" height="6" rx="3"/><path d="M-2-11V-4m0 6v7" stroke="#fff" opacity=".55" stroke-width="1.5"/></g>`
function face(t){
 const v=+t[1]||5, r=t[1]==='0'
 if(t[0]==='m') return text(32,40,' 一二三四五六七八九'[v],r?red:black,44)+text(32,84,'萬',red,48)
 if(t[0]==='z') return v===5?'<rect x="10" y="12" width="44" height="68" rx="3" stroke="#1c4972" fill="none" stroke-width="5"/><rect x="15" y="17" width="34" height="58" fill="none" stroke="#1c4972" stroke-width="1.6"/>':text(32,66,' 東南西北白發中'[v],v===7?red:v===6?green:black,53)
 if(t==='p1') return pip(32,46,27,navy)+Array.from({length:12},(_,i)=>`<ellipse cx="32" cy="27" rx="2.8" ry="4.8" fill="#f8eacf" transform="rotate(${30*i} 32 46)"/>`).join('')+pip(32,46,11,red)
 if(t==='s1') return '<path d="M21 27Q8 22 11 11q5-6 13 0l6 12q31-2 27 29l-10-8q0 15 9 37L38 61l3 22-17-27Q6 42 21 27" fill="#076747"/><path d="M18 35Q34 15 49 41L29 31q7 7 11 24L23 41l7 11z" fill="#0b3257" stroke="#fffae6" stroke-width="2"/><path d="M11 14 3 19 13 20M26 55l-7 16-8 4 16-2-5-3 9-11" fill="#b72724"/><circle cx="17" cy="14" r="3" fill="white"/><circle cx="16" cy="14" r="1.8"/>'
 const p=t[0]==='p',g=p?navy:green
 if(!p&&v===8) return [18,46].map(x=>bamboo(x-6,24,1.18,g,23)+bamboo(x+6,24,1.18,g,-23)+bamboo(x-6,66,1.18,g,-23)+bamboo(x+6,66,1.18,g,23)).join('')
 const a={2:[[32,24,g],[32,68,green]],3:p?[[15,19,navy],[32,46,red],[49,73,green]]:[[32,24,navy],[17,66,g],[47,66,g]],4:[[17,25,g],[47,25,g],[17,67,g],[47,67,g]],5:[[14,19,g],[50,19,g],[32,46,red],[14,73,g],[50,73,g]],6:[],7:[],9:[]}
 for(let row=0;row<3;row++) {
   const y=17+29*row
   for(let j=0;j<2;j++)a[6].push([17+30*j,y,p&&row===0?green:p?red:g])
   for(let j=0;j<3;j++)a[9].push([12+20*j,y,[p?green:g,red,navy][row]])
 }
 a[7]=p?[[11,13,green],[31,23,green],[52,33,green],[17,52,red],[47,52,red],[17,75,red],[47,75,red]]:[[32,17,red],...a[9].slice(3).map(([x,y])=>[x,y,g])]
 if(p&&v===8)a[8]=Array.from({length:8},(_,i)=>[i%2?47:17,13+22*Math.floor(i/2),navy])
 return a[v].map(([x,y,c])=>p?pip(x,y,[0,0,17,13,13,12.4,12.2,10.4,10.1,9.5][v],r?red:c):bamboo(x,y,v<=4?1.37:v===5?1.02:.9,r?red:c)).join('')
}
export const tileDefs='<svg height="0" width="0" style="position:absolute;pointer-events:none" aria-hidden="true"><defs>'+[...suits.flat(),'m0','p0','s0'].map(t=>`<symbol id="t${t}" viewBox="0 0 64 92">${face(t)}</symbol>`).join('')+'</defs></svg>'
export function tile(t,cls='') {
 return `<span class="tile ${cls}" role="img" aria-label="${tileName(t)}"><svg viewBox="0 0 64 92" aria-hidden="true"><use href="#t${t.slice(0,2)}"/></svg></span>`
}
export const series=tiles=>tiles.map(t=>tile(t)).join('')
export const meld=m=>`<span class="meld">${[...m.matchAll(/(\d)([+=-]?)/g)].map(([_,n,turn],i)=>/^.\d{4}$/.test(m)&&(i===0||i===3)?'<span class="back"></span>':tile(m[0]+n,turn?'from':'')).join('')}</span>`
